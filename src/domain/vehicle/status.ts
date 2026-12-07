export type VehicleStatus = "DRAFT" | "READY" | "PUBLISHED" | "RESERVED" | "SOLD" | "ARCHIVED";

/** Actions proposées au vendeur selon l'état du VO. */
export type StatusAction = "reserve" | "sell" | "relist" | "archive";

export const STATUS_ACTION_LABELS: Record<StatusAction, string> = {
  reserve: "Réservé",
  sell: "Vendu",
  relist: "Remettre en vente",
  archive: "Archiver",
};

export function statusActions(s: VehicleStatus): StatusAction[] {
  switch (s) {
    case "RESERVED":
      return ["sell", "relist", "archive"];
    case "SOLD":
      return ["relist", "archive"];
    case "ARCHIVED":
      return ["relist"];
    default:
      return ["reserve", "sell", "archive"];
  }
}

/** Nouvel état ; « remettre en vente » revient à En ligne si le VO a déjà été publié. */
export function applyStatusAction(a: StatusAction, wasPublished: boolean): VehicleStatus {
  return { reserve: "RESERVED", sell: "SOLD", archive: "ARCHIVED", relist: wasPublished ? "PUBLISHED" : "READY" }[a] as VehicleStatus;
}

/** Tampon posé sur les visuels (bannière, story) pour annoncer la vente ou la réservation. */
export function stampFor(s: VehicleStatus): "VENDU" | "RÉSERVÉ" | null {
  return s === "SOLD" ? "VENDU" : s === "RESERVED" ? "RÉSERVÉ" : null;
}

export const STALE_AFTER_DAYS = 21;

export interface StaleCandidate {
  id: string;
  status: VehicleStatus;
  lastPublishedAt: Date | null;
}

/**
 * VO à relancer : en ligne depuis 3 semaines sans être vendu. On propose de republier
 * (nouvelle photo en tête, prix ajusté) : c'est au vendeur de décider, rien n'est automatique.
 */
export function staleVehicles<T extends StaleCandidate>(list: T[], now = new Date(), days = STALE_AFTER_DAYS): (T & { daysOnline: number })[] {
  return list
    .filter((v) => v.status === "PUBLISHED" && v.lastPublishedAt)
    .map((v) => ({ ...v, daysOnline: Math.floor((now.getTime() - v.lastPublishedAt!.getTime()) / 86_400_000) }))
    .filter((v) => v.daysOnline >= days)
    .sort((a, b) => b.daysOnline - a.daysOnline);
}
