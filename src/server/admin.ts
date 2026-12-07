import "server-only";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireUserId } from "@/lib/session";
import { accessFor } from "@/domain/billing/access";
import { PLANS, monthRange } from "@/domain/billing/plans";

export function isSuperAdminEmail(email: string, list = env.SUPERADMIN_EMAILS): boolean {
  return (list ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}

/** Réservé à l'équipe ParcSignal : 404 pour tous les autres (la page n'existe pas pour eux). */
export async function requireSuperAdmin() {
  const userId = await requireUserId();
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.isSuperAdmin && !isSuperAdminEmail(user.email)) notFound();
  return user;
}

export const COST_LABELS = { PLATE: "Plaques", AI_TEXT: "IA texte", AI_VISION: "IA photos", BG_REMOVAL: "Détourage", VIDEO_CPU: "Vidéo" } as const;
type CostKey = keyof typeof COST_LABELS;

export interface GarageCostRow {
  id: string;
  name: string;
  plan: string;
  status: string;
  vehicles: number;
  costs: Record<CostKey, number>; // en euros
  totalCost: number;
  revenueHt: number;
  margin: number;
}

/** Coûts du mois par garage (fuseau de La Réunion), face au chiffre d'affaires HT de la formule. */
export async function costReport(at = new Date()) {
  const { start, end } = monthRange(at, "Indian/Reunion");
  const garages = await db.garage.findMany({ include: { subscription: true }, orderBy: { name: "asc" } });
  const [costs, vehicles] = await Promise.all([
    db.costEvent.groupBy({ by: ["garageId", "kind"], where: { createdAt: { gte: start, lt: end } }, _sum: { amountMicros: true }, _count: true }),
    db.vehicle.groupBy({ by: ["garageId"], where: { generatedAt: { gte: start, lt: end } }, _count: true }),
  ]);
  const rows: GarageCostRow[] = garages.map((g) => {
    const c = Object.fromEntries(Object.keys(COST_LABELS).map((k) => [k, 0])) as Record<CostKey, number>;
    for (const e of costs.filter((x) => x.garageId === g.id)) c[e.kind as CostKey] = Number(e._sum.amountMicros ?? 0n) / 1e6;
    const totalCost = Object.values(c).reduce((a, b) => a + b, 0);
    const access = accessFor(g.subscription, at);
    const paying = g.subscription && ["active", "past_due"].includes(g.subscription.status);
    const revenueHt = paying ? PLANS[access.plan].priceEur : 0;
    return {
      id: g.id,
      name: g.name,
      plan: g.subscription ? `${PLANS[access.plan].label}${access.ok && access.trial ? " (essai)" : ""}` : "—",
      status: g.subscription?.status ?? "aucun",
      vehicles: vehicles.find((v) => v.garageId === g.id)?._count ?? 0,
      costs: c,
      totalCost,
      revenueHt,
      margin: revenueHt - totalCost,
    };
  });
  const totals = {
    vehicles: rows.reduce((a, r) => a + r.vehicles, 0),
    cost: rows.reduce((a, r) => a + r.totalCost, 0),
    revenue: rows.reduce((a, r) => a + r.revenueHt, 0),
  };
  return { start, rows, totals, costPerVehicle: totals.vehicles ? totals.cost / totals.vehicles : 0 };
}
