import "server-only";
import { db } from "@/lib/db";
import { services } from "@/lib/env";
import { can } from "@/domain/billing/access";
import { boostSchema } from "@/domain/ads/boost";
import { adsAdapter } from "./meta/ads";
import { garageAccess } from "./billing";

export type BoostResult = { ok: true } | { error: "indisponible" | "formule" | "publication" | "valeurs"; message?: string };

export async function boostPublication(publicationId: string, raw: Record<string, unknown>): Promise<BoostResult> {
  const ads = adsAdapter(services.meta === "live");
  if (!ads) return { error: "indisponible" };
  const pub = await db.publication.findUniqueOrThrow({ where: { id: publicationId }, include: { vehicle: true } });
  if (pub.channel !== "FACEBOOK_FEED" || pub.status !== "PUBLISHED" || !pub.externalId) return { error: "publication" };
  if (!can.publish(await garageAccess(pub.vehicle.garageId))) return { error: "formule" };
  const parsed = boostSchema.safeParse(raw);
  if (!parsed.success) return { error: "valeurs", message: parsed.error.issues[0]?.message };
  const boost = await db.boost.create({
    data: { publicationId, dailyBudgetCents: parsed.data.dailyBudgetEur * 100, days: parsed.data.days, radiusKm: parsed.data.radiusKm },
  });
  try {
    const { externalId } = await ads.boostPost({ garageId: pub.vehicle.garageId, postId: pub.externalId, boost: parsed.data });
    await db.boost.update({ where: { id: boost.id }, data: { status: "active", externalId } });
    return { ok: true };
  } catch (e) {
    await db.boost.update({ where: { id: boost.id }, data: { status: "failed", lastError: e instanceof Error ? e.message : String(e) } });
    return { error: "indisponible", message: e instanceof Error ? e.message : undefined };
  }
}
