import type { Energy, Gearbox } from "@/domain/vehicle/facts";

/** Données SIV normalisées, quel que soit le fournisseur. Tout est facultatif : chaque API renvoie ce qu'elle a. */
export interface PlateData {
  make?: string;
  model?: string;
  engine?: string;
  trim?: string;
  /** Libellé commercial brut, utile au vendeur pour corriger la finition. */
  commercialName?: string;
  firstRegistration?: string; // AAAA-MM-JJ
  year?: number;
  energy?: Energy;
  fiscalPower?: number;
  powerHp?: number;
  gearbox?: Gearbox;
  gears?: number;
  seats?: number;
  color?: string;
  vin?: string;
  bodyType?: string;
}

export interface PlateLookupResult {
  plate: string;
  provider: string;
  data: PlateData;
  /** Réponse brute, conservée en cache pour pouvoir re-normaliser plus tard. */
  raw: unknown;
  cached: boolean;
  /** Coût de l'appel, en micro-euros (0 si cache ou démo). */
  costMicros: number;
}

export class PlateNotFoundError extends Error {
  constructor(public readonly plate: string) {
    super(`Plaque inconnue : ${plate}`);
  }
}

export class PlateProviderError extends Error {
  constructor(
    public readonly provider: string,
    message: string,
  ) {
    super(`${provider} : ${message}`);
  }
}

export interface PlateProvider {
  readonly name: string;
  /** Plaque déjà normalisée (AA-123-AA). Lève PlateNotFoundError ou PlateProviderError. */
  lookup(plate: string): Promise<PlateLookupResult>;
}

/** Essaie les fournisseurs dans l'ordre ; une plaque inconnue chez l'un est tentée chez le suivant. */
export class FallbackPlateProvider implements PlateProvider {
  readonly name: string;
  constructor(private readonly providers: PlateProvider[]) {
    this.name = providers.map((p) => p.name).join("→");
  }
  async lookup(plate: string): Promise<PlateLookupResult> {
    let last: unknown = new PlateNotFoundError(plate);
    for (const p of this.providers) {
      try {
        return await p.lookup(plate);
      } catch (e) {
        last = e;
      }
    }
    throw last;
  }
}

export interface PlateCacheStore {
  get(plate: string): Promise<{ provider: string; payload: unknown; expiresAt: Date } | null>;
  set(plate: string, provider: string, payload: unknown, expiresAt: Date): Promise<void>;
}

/** Une plaque déjà consultée n'est pas repayée pendant `ttlDays`. */
export class CachedPlateProvider implements PlateProvider {
  readonly name: string;
  constructor(
    private readonly inner: PlateProvider,
    private readonly store: PlateCacheStore,
    private readonly normalizers: Record<string, (raw: unknown) => PlateData>,
    private readonly ttlDays = 180,
    private readonly now = () => new Date(),
  ) {
    this.name = `cache(${inner.name})`;
  }

  async lookup(plate: string): Promise<PlateLookupResult> {
    const hit = await this.store.get(plate);
    const normalize = hit ? this.normalizers[hit.provider] : undefined;
    if (hit && normalize && hit.expiresAt > this.now()) {
      return { plate, provider: hit.provider, data: normalize(hit.payload), raw: hit.payload, cached: true, costMicros: 0 };
    }
    const res = await this.inner.lookup(plate);
    await this.store.set(plate, res.provider, res.raw, new Date(this.now().getTime() + this.ttlDays * 86_400_000));
    return res;
  }
}
