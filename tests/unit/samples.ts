/** Lecture des échantillons réels (samples/) pour les tests de non-régression. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PilotGarageJson } from "@/domain/garage/pilots";
import type { Energy, VehicleFacts } from "@/domain/vehicle/facts";

const ROOT = join(__dirname, "..", "..", "samples");

export const readSample = (path: string) => readFileSync(join(ROOT, path), "utf8");
export const readGarage = (garage: string): PilotGarageJson => JSON.parse(readSample(`${garage}/garage.json`));

/** Le texte publié, sans la note éventuelle ajoutée par l'agence sous le texte. */
export function publishedText(path: string): string {
  return readSample(path)
    .replace(/\n+\(L'accroche ci-dessus[^)]*\)\s*$/, "")
    .trimEnd();
}

/** La version publiée découpée en motorisation + finition, comme le vendeur la saisira. */
const SPLITS: Record<string, { engine: string; trim?: string }> = {
  "nadautos/clio": { engine: "TCe 90", trim: "Équilibre" },
  "nadautos/troc": { engine: "1.0 TSI 110 Start/Stop BVM6" },
  "nadautos/i10": { engine: "1.0 67 ch", trim: "Eco Initia" },
  "popcar/i10": { engine: "1.0 67", trim: "ECO Initia" },
};

const ENERGY: Record<string, Energy> = { Essence: "ESSENCE", Diesel: "DIESEL", Hybride: "HYBRIDE" };

export function readVehicle(dir: string): VehicleFacts {
  const j = JSON.parse(readSample(`${dir}/vehicule.json`));
  const num = (s: string | number | null | undefined) =>
    s === null || s === undefined ? null : Number(String(s).replace(/\s/g, ""));
  const mec = j.mec ? (j.mec as string).split("/").reverse().join("-") : null;
  const gears = /\((\d+) rapports\)/.exec(j.rapports ?? "")?.[1];
  return {
    make: j.marque,
    model: j.modele,
    ...SPLITS[dir],
    year: j.annee,
    firstRegistration: mec,
    energy: ENERGY[j.energie],
    fiscalPower: j.cv,
    powerHp: j.ch ?? null,
    gearbox: j.boite === "automatique" ? "AUTOMATIC" : "MANUAL",
    gears: gears ? Number(gears) : null,
    seats: j.places,
    mileage: num(j.km),
    priceCents: num(j.prix)! * 100,
  };
}
