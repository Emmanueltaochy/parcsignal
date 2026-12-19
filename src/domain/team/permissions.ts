/**
 * Autorisations d'un employé, choisies par le gérant. Le gérant (OWNER) a tout.
 * Les réglages, l'abonnement, l'équipe et le parrainage restent réservés au gérant.
 */
export const PERMISSIONS = [
  { id: "scan", label: "Ajouter des VO", detail: "Scanner la plaque, prendre les photos et la vue 360°." },
  { id: "stock", label: "Voir et modifier le stock", detail: "Ouvrir les fiches du parc, corriger prix, kilométrage, finition." },
  { id: "publish", label: "Préparer et publier", detail: "Supports, textes, validation, réseaux, site, kits Leboncoin." },
  { id: "status", label: "Réservé / vendu", detail: "Changer le statut d’un VO." },
  { id: "leads", label: "Prospects", detail: "Voir les demandes et les appels des clients (noms, téléphones)." },
  { id: "stats", label: "Chiffres du garage", detail: "Valeur du stock, ventes du mois, contacts, vues, quota, temps gagné." },
] as const;

export type Permission = (typeof PERMISSIONS)[number]["id"];

export const ALL_PERMISSIONS: Permission[] = PERMISSIONS.map((p) => p.id);
/** Proposé par défaut pour un nouvel employé : il travaille sur le parc, sans les chiffres ni les clients. */
export const DEFAULT_SELLER_PERMISSIONS: Permission[] = ["scan", "stock", "status"];

export function isPermission(v: unknown): v is Permission {
  return typeof v === "string" && (ALL_PERMISSIONS as string[]).includes(v);
}

/** Nettoie une liste reçue d'un formulaire ou de la base (valeurs inconnues ignorées, sans doublon, dans l'ordre). */
export function cleanPermissions(values: readonly unknown[]): Permission[] {
  const set = new Set(values.filter(isPermission));
  return ALL_PERMISSIONS.filter((p) => set.has(p));
}

export interface MemberLike {
  role: "OWNER" | "SELLER";
  permissions: readonly string[];
}

export function hasPermission(m: MemberLike, p: Permission): boolean {
  return m.role === "OWNER" || m.permissions.includes(p);
}

/** Ouvrir une fiche VO : il faut le stock, ou l'ajout (pour finir la fiche qu'on vient de scanner). */
export function canOpenVehicle(m: MemberLike): boolean {
  return hasPermission(m, "stock") || hasPermission(m, "scan");
}

export const permissionLabel = (p: Permission) => PERMISSIONS.find((x) => x.id === p)!.label;
