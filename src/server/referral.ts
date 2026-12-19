import "server-only";
import type Stripe from "stripe";
import type { Garage } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { env, services } from "@/lib/env";
import { cleanReferralCode, commissionCents, earnsCommission, makeReferralCode, periodOf, REFERRAL } from "@/domain/referral/referral";
import { stripe } from "./billing";

/** Code de parrainage du garage, créé à la première demande. */
export async function ensureReferralCode(garage: Pick<Garage, "id" | "name" | "referralCode">): Promise<string> {
  if (garage.referralCode) return garage.referralCode;
  for (let i = 0; i < 5; i++) {
    const code = makeReferralCode(garage.name);
    const done = await db.garage.updateMany({ where: { id: garage.id, referralCode: null }, data: { referralCode: code } }).catch(() => null);
    if (done?.count) return code;
    const again = await db.garage.findUnique({ where: { id: garage.id }, select: { referralCode: true } });
    if (again?.referralCode) return again.referralCode;
  }
  throw new Error("Code de parrainage impossible à créer");
}

/** Garage parrain correspondant au code (null si inconnu). */
export async function referrerByCode(code: string | null | undefined) {
  const clean = cleanReferralCode(code);
  if (!clean) return null;
  return db.garage.findUnique({ where: { referralCode: clean }, select: { id: true, name: true, city: true } });
}

// ——— Coupon du filleul ———

const COUPON_ID = "parrainage-10";

/** Coupon Stripe « −10 % pendant 12 mois » : celui de STRIPE_REFERRAL_COUPON, sinon créé une fois. */
export async function referralCouponId(): Promise<string> {
  if (env.STRIPE_REFERRAL_COUPON) return env.STRIPE_REFERRAL_COUPON;
  const s = stripe();
  try {
    return (await s.coupons.retrieve(COUPON_ID)).id;
  } catch {
    const c = await s.coupons.create({
      id: COUPON_ID,
      name: `Parrainage −${REFERRAL.refereeDiscountPercent} %`,
      percent_off: REFERRAL.refereeDiscountPercent,
      duration: "repeating",
      duration_in_months: REFERRAL.refereeDiscountMonths,
    });
    return c.id;
  }
}

// ——— Commissions ———

/**
 * Enregistre la commission d'une facture payée du filleul (une seule par facture, 12 au plus),
 * puis tente de verser ce que le parrain attend. Rejouable sans doublon.
 */
export async function recordCommission(input: { refereeId: string; invoiceId: string; baseCents: number; paidAt: Date; chargeId?: string }) {
  const referee = await db.garage.findUnique({ where: { id: input.refereeId }, select: { referredById: true, timezone: true } });
  if (!referee?.referredById) return null;
  const existing = await db.referralCommission.findUnique({ where: { invoiceId: input.invoiceId } });
  if (existing) return existing;
  const counted = await db.referralCommission.count({ where: { refereeId: input.refereeId, status: { not: "CANCELED" } } });
  if (!earnsCommission(counted, input.baseCents)) return null;
  const created = await db.referralCommission
    .create({
      data: {
        referrerId: referee.referredById,
        refereeId: input.refereeId,
        invoiceId: input.invoiceId,
        baseCents: input.baseCents,
        amountCents: commissionCents(input.baseCents),
        period: periodOf(input.paidAt, referee.timezone),
      },
    })
    .catch(() => null); // facture déjà traitée en parallèle
  if (created) await payPending(referee.referredById, input.chargeId ? { [input.invoiceId]: input.chargeId } : {});
  return created;
}

/**
 * Verse les commissions en attente du parrain s'il a relié son compte et accepté l'autofacturation.
 * Stripe : un virement (transfer) par commission, adossé au paiement du filleul quand on le connaît.
 * Démo : versement simulé.
 */
export async function payPending(referrerId: string, charges: Record<string, string> = {}) {
  const referrer = await db.garage.findUnique({ where: { id: referrerId }, select: { connectAccountId: true, connectReady: true, selfBillingAcceptedAt: true } });
  if (!referrer?.connectReady || !referrer.connectAccountId || !referrer.selfBillingAcceptedAt) return;
  const pending = await db.referralCommission.findMany({ where: { referrerId, status: { in: ["PENDING", "FAILED"] } }, orderBy: { createdAt: "asc" } });
  for (const c of pending) {
    if (services.stripe !== "live" || c.invoiceId.startsWith("demo_")) {
      await db.referralCommission.update({ where: { id: c.id }, data: { status: "PAID", transferId: `demo_${c.id}`, paidAt: new Date(), error: null } });
      continue;
    }
    try {
      const chargeId = charges[c.invoiceId] ?? (await chargeOfInvoice(c.invoiceId));
      const t = await stripe().transfers.create(
        {
          amount: c.amountCents,
          currency: c.currency,
          destination: referrer.connectAccountId,
          transfer_group: c.invoiceId,
          source_transaction: chargeId ?? undefined,
          description: `Commission de parrainage ${c.period}`,
          metadata: { commissionId: c.id, refereeId: c.refereeId, invoiceId: c.invoiceId },
        },
        { idempotencyKey: `commission-${c.id}` },
      );
      await db.referralCommission.update({ where: { id: c.id }, data: { status: "PAID", transferId: t.id, paidAt: new Date(), error: null } });
    } catch (e) {
      // Fonds pas encore disponibles, compte incomplet… : nouvel essai au prochain passage.
      await db.referralCommission.update({ where: { id: c.id }, data: { status: "FAILED", error: (e as Error).message.slice(0, 300) } });
    }
  }
}

/** Paiement (charge) d'une facture : permet de verser la commission sans attendre que les fonds soient disponibles. */
async function chargeOfInvoice(invoiceId: string): Promise<string | null> {
  try {
    const inv = await stripe().invoices.retrieve(invoiceId, { expand: ["payments.data.payment.payment_intent"] });
    for (const p of inv.payments?.data ?? []) {
      const pi = p.payment.payment_intent;
      if (pi && typeof pi !== "string" && pi.latest_charge) return typeof pi.latest_charge === "string" ? pi.latest_charge : pi.latest_charge.id;
      if (p.payment.charge) return typeof p.payment.charge === "string" ? p.payment.charge : p.payment.charge.id;
    }
  } catch (e) {
    console.warn(`[parrainage] paiement de ${invoiceId} : ${(e as Error).message}`);
  }
  return null;
}

/** Webhook « invoice.paid » : commission pour le parrain si le garage payeur est un filleul. */
export async function handleInvoicePaid(invoice: Stripe.Invoice) {
  if (!invoice.id || invoice.amount_paid <= 0) return;
  const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
  if (!customerId) return;
  const sub = await db.subscription.findFirst({ where: { stripeCustomerId: customerId }, select: { garageId: true } });
  if (!sub) return;
  // Base : montant HT après remise ; à défaut, le payé TTC moins la TVA.
  const tax = (invoice.total_taxes ?? []).reduce((sum, t) => sum + t.amount, 0);
  const baseCents = invoice.total_excluding_tax ?? invoice.amount_paid - tax;
  const paidAt = new Date((invoice.status_transitions?.paid_at ?? invoice.created) * 1000);
  await recordCommission({ refereeId: sub.garageId, invoiceId: invoice.id, baseCents, paidAt });
}

// ——— Stripe Connect (compte du parrain) ———

/** Lien d'ouverture ou de reprise du compte Stripe Express du parrain. Démo : compte simulé, prêt tout de suite. */
export async function connectOnboardingUrl(garage: Garage, email: string): Promise<string> {
  if (services.stripe !== "live") {
    await db.garage.update({ where: { id: garage.id }, data: { connectAccountId: `acct_demo_${garage.id}`, connectReady: true } });
    await payPending(garage.id);
    return "/parrainage?connect=retour";
  }
  const s = stripe();
  let accountId = garage.connectAccountId;
  if (!accountId) {
    const account = await s.accounts.create({
      type: "express",
      country: "FR",
      email,
      business_type: "company",
      capabilities: { transfers: { requested: true } },
      business_profile: { name: garage.legalName ?? garage.name, mcc: "5521", product_description: "Garage automobile (parrainage ParcSignal)" },
      metadata: { garageId: garage.id },
    });
    accountId = account.id;
    await db.garage.update({ where: { id: garage.id }, data: { connectAccountId: accountId } });
  }
  const link = await s.accountLinks.create({
    account: accountId,
    type: "account_onboarding",
    refresh_url: `${env.APP_URL}/parrainage?connect=reprendre`,
    return_url: `${env.APP_URL}/parrainage?connect=retour`,
  });
  return link.url;
}

/** Relit l'état du compte du parrain chez Stripe, puis verse ce qui attend s'il est prêt. */
export async function refreshConnect(garage: Pick<Garage, "id" | "connectAccountId" | "connectReady">): Promise<boolean> {
  if (!garage.connectAccountId) return false;
  if (services.stripe === "live" && !garage.connectAccountId.startsWith("acct_demo_")) {
    const a = await stripe().accounts.retrieve(garage.connectAccountId);
    const ready = Boolean(a.payouts_enabled && a.capabilities?.transfers === "active");
    if (ready !== garage.connectReady) await db.garage.update({ where: { id: garage.id }, data: { connectReady: ready } });
    if (!ready) return false;
  } else if (!garage.connectReady) return false;
  await payPending(garage.id);
  return true;
}

/** Tableau de bord Stripe Express du parrain (virements, RIB). null en démo. */
export async function connectDashboardUrl(garage: Pick<Garage, "connectAccountId">): Promise<string | null> {
  if (services.stripe !== "live" || !garage.connectAccountId || garage.connectAccountId.startsWith("acct_demo_")) return null;
  return (await stripe().accounts.createLoginLink(garage.connectAccountId)).url;
}
