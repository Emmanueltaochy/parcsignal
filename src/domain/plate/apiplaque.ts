import type { Energy } from "@/domain/vehicle/facts";
import { cleanModel, splitCommercialName } from "./clean";
import { PlateNotFoundError, PlateProviderError, type PlateData, type PlateLookupResult, type PlateProvider } from "./provider";

/**
 * apiplaqueimmatriculation.com — fournisseur principal.
 * Vérifié le 7 décembre 2026 sur trois plaques réunionnaises (GJ-320-WM, GJ-924-TJ, GJ-614-WM) :
 * marque, modèle, libellé commercial, 1re mise en circulation, énergie, CV, ch, boîte et VIN sont renvoyés.
 * Absents : nombre de places, couleur, nombre de rapports.
 */

export const APIPLAQUE_NAME = "apiplaqueimmatriculation";
/** Pack Standard : 59 € HT pour 800 requêtes. */
export const APIPLAQUE_COST_MICROS = Math.round((59 / 800) * 1_000_000);

const ENERGY: Record<string, Energy> = {
  ESSENCE: "ESSENCE",
  GAZOLE: "DIESEL",
  DIESEL: "DIESEL",
  ELECTRIC: "ELECTRIQUE",
  ELECTRIQUE: "ELECTRIQUE",
  HYBRIDE: "HYBRIDE",
  "HYBRIDE ESSENCE ELECTRIQUE": "HYBRIDE",
  "HYBRIDE RECHARGEABLE": "HYBRIDE_RECHARGEABLE",
  GPL: "GPL",
};

type Raw = { data?: Record<string, string | null | undefined> };

const int = (s: string | null | undefined) => {
  const n = parseInt(String(s ?? "").replace(/\D+/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
const str = (s: string | null | undefined) => (s && s.trim() ? s.trim() : undefined);

export function normalizeApiPlaque(raw: unknown): PlateData {
  const d = (raw as Raw).data ?? {};
  const commercial = str(d.sra_commercial) ?? str(d.version);
  const date = str(d.date1erCir_us);
  const energy = str(d.energieNGC)?.toUpperCase();
  return {
    make: str(d.marque)?.toUpperCase(),
    model: cleanModel(str(d.modele)),
    ...splitCommercialName(commercial),
    commercialName: commercial,
    firstRegistration: date,
    year: date ? Number(date.slice(0, 4)) : undefined,
    energy: energy ? (ENERGY[energy] ?? (energy.includes("HYBRID") ? "HYBRIDE" : "AUTRE")) : undefined,
    fiscalPower: int(d.puisFisc),
    powerHp: int(d.puisFiscReelCH),
    gearbox: d.boite_vitesse === "A" ? "AUTOMATIC" : d.boite_vitesse === "M" ? "MANUAL" : undefined,
    seats: int(d.nr_passagers),
    color: str(d.couleur),
    vin: str(d.vin),
    bodyType: str(d.carrosserie),
  };
}

export class ApiPlaqueProvider implements PlateProvider {
  readonly name = APIPLAQUE_NAME;
  constructor(
    private readonly token: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly baseUrl = "https://api.apiplaqueimmatriculation.com/plaque",
  ) {}

  async lookup(plate: string): Promise<PlateLookupResult> {
    const url = `${this.baseUrl}?immatriculation=${encodeURIComponent(plate)}&token=${encodeURIComponent(this.token)}&pays=FR`;
    let res: Response;
    try {
      res = await this.fetchImpl(url, { method: "POST", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
    } catch (e) {
      throw new PlateProviderError(this.name, `réseau (${(e as Error).message})`);
    }
    if (!res.ok) throw new PlateProviderError(this.name, `HTTP ${res.status}`);
    const raw = (await res.json()) as Raw;
    const err = str(raw.data?.erreur);
    if (err) {
      if (/introuvable|not found|aucun/i.test(err)) throw new PlateNotFoundError(plate);
      throw new PlateProviderError(this.name, err);
    }
    if (!str(raw.data?.marque)) throw new PlateNotFoundError(plate);
    return { plate, provider: this.name, data: normalizeApiPlaque(raw), raw, cached: false, costMicros: APIPLAQUE_COST_MICROS };
  }
}
