/** Données d'un VO, indépendantes de la base : ce que les gabarits et les règles consomment. */

export type Energy = "ESSENCE" | "DIESEL" | "HYBRIDE" | "HYBRIDE_RECHARGEABLE" | "ELECTRIQUE" | "GPL" | "AUTRE";
export type Gearbox = "MANUAL" | "AUTOMATIC";

export interface VehicleFacts {
  make: string;
  model: string;
  engine?: string | null; // motorisation : « TCe 90 »
  trim?: string | null; // finition : « Équilibre »
  year?: number | null;
  firstRegistration?: Date | string | null; // AAAA-MM-JJ
  energy?: Energy | null;
  fiscalPower?: number | null;
  powerHp?: number | null;
  gearbox?: Gearbox | null;
  gears?: number | null;
  seats?: number | null;
  mileage?: number | null;
  priceCents?: number | null;
  strikePriceCents?: number | null;
}

export const ENERGY_LABELS: Record<Energy, string> = {
  ESSENCE: "Essence",
  DIESEL: "Diesel",
  HYBRIDE: "Hybride",
  HYBRIDE_RECHARGEABLE: "Hybride rechargeable",
  ELECTRIQUE: "Électrique",
  GPL: "GPL",
  AUTRE: "Autre",
};

export const GEARBOX_LABELS: Record<Gearbox, string> = { MANUAL: "manuelle", AUTOMATIC: "automatique" };

/** « 95128 » → « 95 128 » (espace simple, comme dans les annonces publiées). */
export function formatThousands(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** Prix en euros entiers : 1090000 centimes → « 10 900 ». Les centimes sont ignorés (les annonces n'en affichent jamais). */
export function formatPriceEur(cents: number): string {
  return formatThousands(Math.round(cents / 100));
}

/** 2022-10-05 → « 05/10/2022 ». */
export function formatDateFr(d: Date | string): string {
  const date = typeof d === "string" ? new Date(`${d.slice(0, 10)}T00:00:00Z`) : d;
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${date.getUTCFullYear()}`;
}

/** Version complète affichée : motorisation + finition. */
export function versionLabel(v: Pick<VehicleFacts, "engine" | "trim">): string | undefined {
  const s = [v.engine, v.trim].filter((x) => x && x.trim()).join(" ").trim();
  return s || undefined;
}
