import { normalizeApiPlaque } from "./apiplaque";
import { PlateNotFoundError, type PlateData, type PlateLookupResult, type PlateProvider } from "./provider";
import clio from "./fixtures/apiplaque-GJ-924-TJ.json";
import i10Nad from "./fixtures/apiplaque-GJ-320-WM.json";
import i10Pop from "./fixtures/apiplaque-GJ-614-WM.json";

const KNOWN: Record<string, unknown> = { "GJ-924-TJ": clio, "GJ-320-WM": i10Nad, "GJ-614-WM": i10Pop };

const CATALOG: PlateData[] = [
  { make: "PEUGEOT", model: "208", engine: "1.2 PureTech 100", trim: "Allure", energy: "ESSENCE", fiscalPower: 5, powerHp: 100, gearbox: "MANUAL" },
  { make: "TOYOTA", model: "YARIS", engine: "Hybride 100h", trim: "Chic", energy: "HYBRIDE", fiscalPower: 3, powerHp: 100, gearbox: "AUTOMATIC" },
  { make: "DACIA", model: "SANDERO", engine: "1.0 TCe 90", trim: "Stepway", energy: "ESSENCE", fiscalPower: 5, powerHp: 90, gearbox: "MANUAL" },
  { make: "VOLKSWAGEN", model: "POLO", engine: "1.0 TSI 95", trim: "Life", energy: "ESSENCE", fiscalPower: 5, powerHp: 95, gearbox: "MANUAL" },
  { make: "RENAULT", model: "CAPTUR", engine: "1.5 Blue dCi 115", trim: "Business", energy: "DIESEL", fiscalPower: 6, powerHp: 115, gearbox: "MANUAL" },
];

/**
 * Fournisseur de démonstration, sans réseau :
 * - les trois plaques des échantillons renvoient les vraies réponses enregistrées ;
 * - une plaque commençant par ZZ est « introuvable » (pour tester la saisie manuelle) ;
 * - toute autre plaque renvoie un véhicule plausible, toujours le même pour une même plaque.
 */
export class FakePlateProvider implements PlateProvider {
  readonly name = "demo";
  async lookup(plate: string): Promise<PlateLookupResult> {
    if (plate.startsWith("ZZ")) throw new PlateNotFoundError(plate);
    const known = KNOWN[plate];
    if (known) return { plate, provider: this.name, data: normalizeApiPlaque(known), raw: known, cached: false, costMicros: 0 };
    let h = 0;
    for (const c of plate) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const base = CATALOG[h % CATALOG.length]!;
    const year = 2016 + (h % 8);
    const month = String(1 + (h % 12)).padStart(2, "0");
    const data: PlateData = { ...base, year, firstRegistration: `${year}-${month}-15` };
    return { plate, provider: this.name, data, raw: { demo: data }, cached: false, costMicros: 0 };
  }
}

export const normalizeDemo = (raw: unknown): PlateData =>
  (raw as { demo?: PlateData }).demo ?? normalizeApiPlaque(raw);
