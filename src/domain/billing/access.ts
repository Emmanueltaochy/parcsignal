import { PLANS, TRIAL_DAYS, TRIAL_PLAN, type PlanId } from "./plans";

export interface SubscriptionLike {
  plan: string;
  status: string;
  trialEndsAt: Date | null;
}

export type Access =
  | { ok: true; plan: PlanId; trial: boolean; trialDaysLeft: number | null; warning: "past_due" | null }
  | { ok: false; plan: PlanId; reason: "trial-ended" | "canceled" | "unpaid" };

/**
 * Ce que le garage peut faire selon son abonnement.
 * Essai local de 14 jours sans carte : toutes les fonctions Pro. Ensuite, sans abonnement payé,
 * le garage garde l'accès à son parc (lecture, téléchargements) mais ne crée plus de supports.
 */
export function accessFor(sub: SubscriptionLike | null, now = new Date()): Access {
  if (!sub) return { ok: true, plan: TRIAL_PLAN, trial: true, trialDaysLeft: TRIAL_DAYS, warning: null };
  const plan = (sub.plan in PLANS ? sub.plan : "DECOUVERTE") as PlanId;
  switch (sub.status) {
    case "trialing": {
      const end = sub.trialEndsAt?.getTime() ?? 0;
      if (end <= now.getTime()) return { ok: false, plan, reason: "trial-ended" };
      // Pendant l'essai, Pro (ou la formule choisie si elle est au-dessus).
      const trialPlan: PlanId = plan === "PARC" ? "PARC" : TRIAL_PLAN;
      return { ok: true, plan: trialPlan, trial: true, trialDaysLeft: Math.ceil((end - now.getTime()) / 86_400_000), warning: null };
    }
    case "active":
      return { ok: true, plan, trial: false, trialDaysLeft: null, warning: null };
    case "past_due":
      // Stripe relance le paiement : on laisse travailler, avec un bandeau.
      return { ok: true, plan, trial: false, trialDaysLeft: null, warning: "past_due" };
    case "unpaid":
    case "paused":
    case "incomplete":
    case "incomplete_expired":
      return { ok: false, plan, reason: "unpaid" };
    default:
      return { ok: false, plan, reason: "canceled" };
  }
}

export const can = {
  publish: (a: Access) => a.ok && PLANS[a.plan].autoPublish,
  video: (a: Access) => a.ok && PLANS[a.plan].video,
  seats: (a: Access) => PLANS[a.plan].seats,
};

/**
 * TVA selon le territoire du garage. La Réunion, Guadeloupe, Martinique : 8,5 %.
 * Guyane et Mayotte : TVA non applicable. Métropole : 20 %. Taux manuels (Stripe Tax gère mal les DOM).
 */
export const VAT_RATES: Record<string, number> = { RE: 8.5, GP: 8.5, MQ: 8.5, GF: 0, YT: 0, FR: 20 };

export function vatRate(country: string): number {
  return VAT_RATES[country] ?? 20;
}

/** Prix TTC en centimes, arrondi au centime. */
export function priceWithVatCents(plan: PlanId, country: string): number {
  return Math.round(PLANS[plan].priceEur * 100 * (1 + vatRate(country) / 100));
}

export function formatEur(cents: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}
