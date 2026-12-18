import type { Energy } from "@/domain/vehicle/facts";
import { cleanModel, splitCommercialName } from "./clean";
import { PlateNotFoundError, PlateProviderError, type PlateData, type PlateLookupResult, type PlateProvider } from "./provider";

/**
 * ImmatriculationAPI (RegCheck, regcheck.org.uk) — paiement à l'usage, sans abonnement.
 * Vérifié le 8 décembre 2026 sur GJ-924-TJ, GJ-320-WM et GJ-614-WM :
 * marque, modèle, libellé, 1re mise en circulation, énergie, CV, puissance (en kW), VIN ;
 * souvent la boîte avec le nombre de rapports et le nombre de places (pas toujours, et parfois faux).
 * Le « username » du compte sert de clé : il ne sort jamais du serveur.
 */

export const IMMATAPI_NAME = "immatriculationapi";
/** Crédits achetés par blocs de 100 : 0,20 € la consultation. */
export const IMMATAPI_COST_MICROS = 200_000;

const ENERGY: Record<string, Energy> = {
  ESSENCE: "ESSENCE",
  E: "ESSENCE",
  ES: "ESSENCE",
  GAZOLE: "DIESEL",
  DIESEL: "DIESEL",
  D: "DIESEL",
  GO: "DIESEL",
  ELECTRIQUE: "ELECTRIQUE",
  ELECTRIC: "ELECTRIQUE",
  EL: "ELECTRIQUE",
  HYBRIDE: "HYBRIDE",
  "HYBRIDE RECHARGEABLE": "HYBRIDE_RECHARGEABLE",
  GPL: "GPL",
};

type Text = { CurrentTextValue?: string | number | null };
export interface ImmatApiVehicle {
  Description?: string;
  RegistrationYear?: string;
  RegistrationDate?: string;
  CarMake?: Text;
  CarModel?: Text;
  MakeDescription?: Text;
  ModelDescription?: Text;
  FuelType?: Text;
  BodyStyle?: Text;
  ExtendedData?: Record<string, string | null | undefined>;
}

const str = (s: unknown) => (typeof s === "string" && s.trim() ? s.trim() : undefined);
const int = (s: unknown) => {
  const n = parseInt(String(s ?? "").replace(/\D+/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
const text = (t: Text | undefined) => str(t?.CurrentTextValue);

const XML_ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" };

/** Extrait le JSON de `<vehicleJson>` ; la réponse XML complète n'est pas conservée. */
export function parseImmatApiXml(xml: string): ImmatApiVehicle | null {
  const m = /<vehicleJson>([\s\S]*?)<\/vehicleJson>/.exec(xml);
  if (!m || !m[1]!.trim()) return null;
  const json = m[1]!.replace(/&(?:amp|lt|gt|quot|apos);/g, (e) => XML_ENTITIES[e]!);
  try {
    return JSON.parse(json) as ImmatApiVehicle;
  } catch {
    return null;
  }
}

/** « III 1.0 MPi » → « 1.0 MPi » ; « 1.0i - 12V TURBO TCE 90 » → « 1.0 TCE 90 ». */
function tidyVersion(raw: string): string {
  return raw
    .replace(/^[IVX]{1,4}\s+/, "")
    .replace(/\s+-\s+\d{1,2}V\b/i, "")
    .replace(/\bTURBO\b\s*/i, "")
    .replace(/\b(\d\.\d)i\b/i, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** « 30092022 » → « 2022-09-30 ». */
function frDate(s: string | undefined): string | undefined {
  const m = s ? /^(\d{2})(\d{2})(\d{4})$/.exec(s) : null;
  return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
}

export function normalizeImmatApi(raw: unknown): PlateData {
  const v = (typeof raw === "string" ? parseImmatApiXml(raw) : (raw as ImmatApiVehicle | null)) ?? {};
  const x = v.ExtendedData ?? {};
  const commercial = str(x.libVersion) ?? str(x.version);
  const tidy = commercial ? tidyVersion(commercial) : undefined;
  const date = (str(v.RegistrationDate) && /^\d{4}-\d{2}-\d{2}$/.test(v.RegistrationDate!) ? v.RegistrationDate : undefined) ?? frDate(str(x.datePremiereMiseCirculation));
  const fuel = (text(v.FuelType) ?? str(x.carburantVersion))?.toUpperCase();
  const box = /^([AM])\s*(\d)?$/i.exec(str(x.boiteDeVitesse) ?? "");
  const kw = int(x.puissanceDyn);
  return {
    make: (text(v.CarMake) ?? text(v.MakeDescription) ?? str(x.marque))?.toUpperCase(),
    model: cleanModel(text(v.CarModel) ?? text(v.ModelDescription) ?? str(x.libelleModele)),
    ...splitCommercialName(tidy),
    commercialName: commercial,
    firstRegistration: date,
    year: date ? Number(date.slice(0, 4)) : int(v.RegistrationYear),
    energy: fuel ? (ENERGY[fuel] ?? (fuel.includes("HYBRID") ? "HYBRIDE" : "AUTRE")) : undefined,
    fiscalPower: int(x.puissance),
    powerHp: kw ? Math.round(kw * 1.36) : undefined,
    gearbox: box ? (box[1]!.toUpperCase() === "A" ? "AUTOMATIC" : "MANUAL") : undefined,
    gears: box?.[2] ? Number(box[2]) : undefined,
    seats: int(x.nbPlace),
    vin: str(x.numSerieMoteur),
    bodyType: text(v.BodyStyle),
  };
}

/**
 * RegCheck interroge le SIV en direct : une plaque jamais consultée peut prendre plus de 10 s
 * (vu en production le 18 décembre 2026 sur EC-770-BF). On attend donc jusqu'à 25 s.
 */
export const IMMATAPI_TIMEOUT_MS = 25_000;

export class ImmatApiProvider implements PlateProvider {
  readonly name = IMMATAPI_NAME;
  constructor(
    private readonly username: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly baseUrl = "https://www.regcheck.org.uk/api/reg.asmx/CheckFrance",
  ) {}

  async lookup(plate: string): Promise<PlateLookupResult> {
    const reg = plate.replace(/[^A-Z0-9]/gi, "").toUpperCase();
    const url = `${this.baseUrl}?RegistrationNumber=${encodeURIComponent(reg)}&username=${encodeURIComponent(this.username)}`;
    let res: Response;
    let body: string;
    try {
      res = await this.fetchImpl(url, { headers: { Accept: "application/xml" }, signal: AbortSignal.timeout(IMMATAPI_TIMEOUT_MS) });
      body = await res.text();
    } catch (e) {
      const err = e as Error;
      const why = err.name === "TimeoutError" ? `pas de réponse en ${IMMATAPI_TIMEOUT_MS / 1000} s` : err.message;
      throw new PlateProviderError(this.name, `réseau (${why})`);
    }
    if (!res.ok) {
      if (/not found|no (?:vehicle|result|data)|introuvable|invalid (?:search|registration)/i.test(body)) throw new PlateNotFoundError(plate);
      // Le message d'erreur est tronqué et ne contient jamais l'URL (donc jamais le username).
      const msg = body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
      throw new PlateProviderError(this.name, `HTTP ${res.status}${msg ? ` — ${msg}` : ""}`);
    }
    const raw = parseImmatApiXml(body);
    if (!raw || !text(raw.CarMake) && !str(raw.Description)) throw new PlateNotFoundError(plate);
    return { plate, provider: this.name, data: normalizeImmatApi(raw), raw, cached: false, costMicros: IMMATAPI_COST_MICROS };
  }
}
