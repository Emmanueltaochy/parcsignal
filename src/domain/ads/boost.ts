import { z } from "zod";

/**
 * Boost local : diffuser une publication Facebook déjà en ligne auprès des gens autour du garage.
 * Bornes volontairement serrées (petits budgets, île de 70 km de large). Aucune promesse de portée.
 */
export const boostSchema = z.object({
  dailyBudgetEur: z.coerce.number().int().min(2, "2 € par jour minimum").max(50, "50 € par jour maximum"),
  days: z.coerce.number().int().min(1).max(14, "14 jours maximum"),
  radiusKm: z.coerce.number().int().min(5, "5 km minimum").max(60, "60 km maximum"),
});
export type BoostInput = z.infer<typeof boostSchema>;

export const BOOST_DEFAULTS: BoostInput = { dailyBudgetEur: 5, days: 3, radiusKm: 20 };

export function boostTotalEur(b: BoostInput): number {
  return b.dailyBudgetEur * b.days;
}
