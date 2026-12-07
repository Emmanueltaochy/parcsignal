/** Formules, alignées sur la landing. Prix en euros HT/mois. */
export const PLANS = {
  DECOUVERTE: { label: "Découverte", priceEur: 59, monthlyVehicles: 5, seats: 1, autoPublish: false, video: false },
  PRO: { label: "Pro", priceEur: 149, monthlyVehicles: 20, seats: 1, autoPublish: true, video: true },
  PARC: { label: "Parc", priceEur: 249, monthlyVehicles: 50, seats: 3, autoPublish: true, video: true },
} as const;

export type PlanId = keyof typeof PLANS;

export const TRIAL_DAYS = 14;
/** Pendant l'essai, toutes les fonctions Pro sont ouvertes. */
export const TRIAL_PLAN: PlanId = "PRO";

/** Décalage (en minutes) du fuseau `tz` par rapport à UTC à l'instant `at`. */
function tzOffsetMinutes(at: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** Début (inclus) et fin (exclue) du mois calendaire de `at`, dans le fuseau du garage, en instants UTC. */
export function monthRange(at: Date, tz: string): { start: Date; end: Date } {
  const local = new Date(at.getTime() + tzOffsetMinutes(at, tz) * 60_000);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth();
  const startGuess = new Date(Date.UTC(y, m, 1));
  const endGuess = new Date(Date.UTC(y, m + 1, 1));
  return {
    start: new Date(startGuess.getTime() - tzOffsetMinutes(startGuess, tz) * 60_000),
    end: new Date(endGuess.getTime() - tzOffsetMinutes(endGuess, tz) * 60_000),
  };
}

export interface QuotaState {
  used: number;
  limit: number;
  remaining: number;
  exceeded: boolean;
}

export function quotaState(used: number, plan: PlanId): QuotaState {
  const limit = PLANS[plan].monthlyVehicles;
  return { used, limit, remaining: Math.max(0, limit - used), exceeded: used >= limit };
}
