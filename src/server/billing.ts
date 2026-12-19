import "server-only";
import Stripe from "stripe";
import type { Garage, Subscription } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { env, services } from "@/lib/env";
import { accessFor, type Access } from "@/domain/billing/access";
import { PLANS, TRIAL_DAYS, monthRange, quotaState, type PlanId } from "@/domain/billing/plans";
import { REFERRAL } from "@/domain/referral/referral";

let client: Stripe | undefined;
export function stripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) throw new Error("Stripe non configuré");
  return (client ??= new Stripe(env.STRIPE_SECRET_KEY));
}

export function priceIdFor(plan: PlanId): string | undefined {
  return { DECOUVERTE: env.STRIPE_PRICE_DECOUVERTE, PRO: env.STRIPE_PRICE_PRO, PARC: env.STRIPE_PRICE_PARC }[plan];
}

export function planForPrice(priceId: string | undefined): PlanId | null {
  if (!priceId) return null;
  return (Object.keys(PLANS) as PlanId[]).find((p) => priceIdFor(p) === priceId) ?? null;
}

/** « RE=txr_1,FR=txr_2 » → identifiant du taux pour le territoire du garage. */
export function taxRateIdFor(country: string, spec = env.STRIPE_TAX_RATES): string | undefined {
  const map = Object.fromEntries((spec ?? "").split(",").map((kv) => kv.trim().split("=") as [string, string]).filter(([k, v]) => k && v));
  return map[country] ?? map.FR;
}

/** Essai local de 14 jours, sans carte, créé au premier accès du garage. */
export async function ensureSubscription(garageId: string): Promise<Subscription> {
  const existing = await db.subscription.findUnique({ where: { garageId } });
  if (existing) return existing;
  return db.subscription.upsert({
    where: { garageId },
    create: { garageId, plan: "PRO", status: "trialing", trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86_400_000) },
    update: {},
  });
}

export async function garageAccess(garageId: string): Promise<Access> {
  return accessFor(await ensureSubscription(garageId));
}

export async function monthUsage(garage: Pick<Garage, "id" | "timezone">, plan: PlanId, now = new Date()) {
  const { start, end } = monthRange(now, garage.timezone);
  const used = await db.vehicle.count({ where: { garageId: garage.id, generatedAt: { gte: start, lt: end } } });
  return quotaState(used, plan);
}

/**
 * Passage à une formule payante. Stripe : page de paiement hébergée (Checkout), avec le taux de TVA
 * du territoire et la fin d'essai conservée. Démo : abonnement activé tout de suite.
 */
export async function startCheckout(garage: Garage, plan: PlanId, email: string): Promise<string> {
  const sub = await ensureSubscription(garage.id);
  if (services.stripe !== "live") {
    await db.subscription.update({ where: { garageId: garage.id }, data: { plan, status: "active", trialEndsAt: null, currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000) } });
    // Démo : un premier mois « payé », avec la remise filleul, pour voir la commission du parrain.
    if (garage.referredById) {
      const { recordCommission } = await import("./referral");
      const baseCents = Math.round(PLANS[plan].priceEur * 100 * (1 - REFERRAL.refereeDiscountPercent / 100));
      await recordCommission({ refereeId: garage.id, invoiceId: `demo_${garage.id}_${Date.now()}`, baseCents, paidAt: new Date() });
    }
    return "/abonnement?ok=1";
  }
  const price = priceIdFor(plan);
  if (!price) throw new Error(`STRIPE_PRICE_${plan} manquant`);
  const s = stripe();
  let customerId = sub.stripeCustomerId;
  if (!customerId) {
    const c = await s.customers.create({
      email,
      name: garage.legalName ?? garage.name,
      address: { country: garage.country, city: garage.city, line1: garage.postalAddress ?? undefined },
      metadata: { garageId: garage.id },
    });
    customerId = c.id;
    await db.subscription.update({ where: { garageId: garage.id }, data: { stripeCustomerId: customerId } });
  }
  const taxRate = taxRateIdFor(garage.country);
  const trialEnd = sub.status === "trialing" && sub.trialEndsAt && sub.trialEndsAt.getTime() > Date.now() + 49 * 3600_000 ? Math.floor(sub.trialEndsAt.getTime() / 1000) : undefined;
  // Filleul : −10 % pendant 12 mois (coupon Stripe).
  const discounts = garage.referredById ? [{ coupon: await (await import("./referral")).referralCouponId() }] : undefined;
  const session = await s.checkout.sessions.create({
    mode: "subscription",
    discounts,
    customer: customerId,
    line_items: [{ price, quantity: 1, tax_rates: taxRate ? [taxRate] : undefined }],
    subscription_data: { metadata: { garageId: garage.id }, trial_end: trialEnd },
    client_reference_id: garage.id,
    locale: "fr",
    success_url: `${env.APP_URL}/abonnement?ok=1`,
    cancel_url: `${env.APP_URL}/abonnement`,
  });
  return session.url!;
}

/** Portail Stripe : carte, factures, résiliation. null en démo. */
export async function portalUrl(garageId: string): Promise<string | null> {
  if (services.stripe !== "live") return null;
  const sub = await db.subscription.findUnique({ where: { garageId } });
  if (!sub?.stripeCustomerId) return null;
  const p = await stripe().billingPortal.sessions.create({ customer: sub.stripeCustomerId, return_url: `${env.APP_URL}/abonnement`, locale: "fr" });
  return p.url;
}

export function verifyWebhook(raw: string, signature: string | null): Stripe.Event {
  if (!env.STRIPE_WEBHOOK_SECRET || !signature) throw new Error("Signature manquante");
  return stripe().webhooks.constructEvent(raw, signature, env.STRIPE_WEBHOOK_SECRET);
}

/** Met l'abonnement local en phase avec Stripe (événements rejouables sans effet de bord). */
export async function syncSubscription(sub: Stripe.Subscription): Promise<void> {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const garageId =
    sub.metadata?.garageId ?? (await db.subscription.findFirst({ where: { stripeCustomerId: customerId }, select: { garageId: true } }))?.garageId;
  if (!garageId) {
    console.warn(`[stripe] abonnement ${sub.id} sans garage`);
    return;
  }
  const item = sub.items.data[0];
  const plan = planForPrice(item?.price.id);
  const periodEnd = item?.current_period_end;
  await db.subscription.upsert({
    where: { garageId },
    create: {
      garageId,
      plan: plan ?? "DECOUVERTE",
      status: sub.status,
      stripeCustomerId: customerId,
      stripeSubscriptionId: sub.id,
      trialEndsAt: sub.trial_end ? new Date(sub.trial_end * 1000) : null,
      currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
    },
    update: {
      ...(plan ? { plan } : {}),
      status: sub.status,
      stripeCustomerId: customerId,
      stripeSubscriptionId: sub.id,
      trialEndsAt: sub.trial_end ? new Date(sub.trial_end * 1000) : null,
      currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
    },
  });
}

export async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      await syncSubscription(event.data.object);
      break;
    case "checkout.session.completed": {
      const id = event.data.object.subscription;
      if (id) await syncSubscription(await stripe().subscriptions.retrieve(typeof id === "string" ? id : id.id));
      break;
    }
    case "invoice.paid":
      await (await import("./referral")).handleInvoicePaid(event.data.object);
      break;
    default:
      break;
  }
}
