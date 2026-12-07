import { buildVariables, renderTemplate, type GarageFacts, type TemplateVariable } from "@/domain/text/template";
import type { VehicleFacts } from "./facts";

/** Champs de la fiche, avec leur libellé pour le vendeur. */
export type VehicleField =
  | "make" | "model" | "engine" | "trim" | "year" | "firstRegistration" | "energy" | "fiscalPower"
  | "powerHp" | "gearbox" | "seats" | "mileage" | "priceCents";

export const FIELD_LABELS: Record<VehicleField, string> = {
  make: "Marque",
  model: "Modèle",
  engine: "Motorisation",
  trim: "Finition",
  year: "Année",
  firstRegistration: "Mise en circulation",
  energy: "Énergie",
  fiscalPower: "Puissance fiscale",
  powerHp: "Puissance (ch)",
  gearbox: "Boîte",
  seats: "Places",
  mileage: "Kilométrage",
  priceCents: "Prix",
};

/** Les 6 pictos de bannière + nom + prix : toujours requis. */
const ALWAYS: VehicleField[] = ["make", "model", "year", "mileage", "fiscalPower", "gearbox", "energy", "seats", "priceCents"];

const FROM_VARIABLE: Partial<Record<TemplateVariable, VehicleField>> = {
  MARQUE: "make",
  MODELE: "model",
  version: "engine",
  motorisation: "engine",
  annee: "year",
  mec: "firstRegistration",
  km: "mileage",
  energie: "energy",
  boite: "gearbox",
  places: "seats",
  ch: "powerHp",
  cv: "fiscalPower",
  prix: "priceCents",
};

/** Ce qui manque avant de pouvoir générer les supports, dans l'ordre de la fiche. */
export function missingForGeneration(v: VehicleFacts, template: string, garage: GarageFacts): VehicleField[] {
  const missing = new Set<VehicleField>();
  for (const f of ALWAYS) {
    const value = (v as unknown as Record<string, unknown>)[f];
    if (value === null || value === undefined || value === "") missing.add(f);
  }
  const { missing: vars } = renderTemplate(template, buildVariables(v, garage, { accroche: "x" }));
  for (const name of vars) {
    const f = FROM_VARIABLE[name];
    if (f) missing.add(f);
  }
  const order = Object.keys(FIELD_LABELS) as VehicleField[];
  return order.filter((f) => missing.has(f));
}
