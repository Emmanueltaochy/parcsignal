import "server-only";
import { db } from "@/lib/db";
import { staleVehicles } from "@/domain/vehicle/status";
import { storage } from "./storage";

export const PARC_FILTERS = [
  { id: "tous", label: "Tous" },
  { id: "enligne", label: "En ligne" },
  { id: "brouillon", label: "Brouillons" },
  { id: "valider", label: "À valider" },
  { id: "reserve", label: "Réservés" },
  { id: "vendu", label: "Vendus" },
  { id: "relancer", label: "À relancer" },
] as const;
export type ParcFilter = (typeof PARC_FILTERS)[number]["id"];

export const isParcFilter = (v: unknown): v is ParcFilter => PARC_FILTERS.some((f) => f.id === v);

/** Le parc du garage (hors archivés), avec ce qu'il faut pour la liste et le tableau de bord. */
export async function loadParc(garageId: string) {
  const vehicles = await db.vehicle.findMany({
    where: { garageId, status: { not: "ARCHIVED" } },
    orderBy: { createdAt: "desc" },
    take: 300,
    include: {
      photos: { orderBy: { position: "asc" }, take: 1, select: { storageKey: true } },
      spins: { where: { frameCount: { gt: 0 } }, select: { kind: true } },
      publications: { where: { status: "PUBLISHED" }, orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
    },
  });
  const stale = staleVehicles(vehicles.map((v) => ({ ...v, lastPublishedAt: v.publications[0]?.updatedAt ?? null })));
  return { vehicles, stale, staleIds: new Set(stale.map((v) => v.id)) };
}

export type ParcVehicle = Awaited<ReturnType<typeof loadParc>>["vehicles"][number];

export function filterParc(vehicles: ParcVehicle[], filter: ParcFilter, staleIds: Set<string>, query = ""): ParcVehicle[] {
  const q = query.trim().toLowerCase().replace(/[\s-]/g, "");
  return vehicles.filter((v) => {
    if (q && ![v.plate, v.make, v.model, v.stockRef].some((x) => x?.toLowerCase().replace(/[\s-]/g, "").includes(q))) return false;
    switch (filter) {
      case "enligne":
        return v.status === "PUBLISHED";
      case "brouillon":
        return v.status === "DRAFT" && !v.generatedAt;
      case "valider":
        return Boolean(v.generatedAt && !v.validatedAt) && v.status !== "SOLD";
      case "reserve":
        return v.status === "RESERVED";
      case "vendu":
        return v.status === "SOLD";
      case "relancer":
        return staleIds.has(v.id);
      default:
        return v.status !== "SOLD";
    }
  });
}

/** Vignettes des premières photos (60 au plus : la liste reste rapide). */
export async function parcThumbs(vehicles: ParcVehicle[]): Promise<Map<string, string | null>> {
  const s = storage();
  return new Map(
    await Promise.all(
      vehicles.slice(0, 60).map(async (v) => [v.id, v.photos[0] ? await s.displayUrl(v.photos[0].storageKey.replace(/\.jpg$/, "-thumb.jpg")) : null] as const),
    ),
  );
}
