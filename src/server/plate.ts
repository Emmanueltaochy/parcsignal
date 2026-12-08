import "server-only";
import { db } from "@/lib/db";
import { env, services } from "@/lib/env";
import { APIPLAQUE_NAME, ApiPlaqueProvider, normalizeApiPlaque } from "@/domain/plate/apiplaque";
import { IMMATAPI_NAME, ImmatApiProvider, normalizeImmatApi } from "@/domain/plate/immatapi";
import { FakePlateProvider, normalizeDemo } from "@/domain/plate/fake";
import {
  CachedPlateProvider,
  FallbackPlateProvider,
  type PlateCacheStore,
  type PlateLookupResult,
  type PlateProvider,
} from "@/domain/plate/provider";

const prismaCache: PlateCacheStore = {
  async get(plate) {
    const row = await db.plateLookup.findUnique({ where: { plateNormalized: plate } });
    return row ? { provider: row.provider, payload: row.payload, expiresAt: row.expiresAt } : null;
  },
  async set(plate, provider, payload, expiresAt) {
    const data = { provider, payload: payload as object, fetchedAt: new Date(), expiresAt };
    await db.plateLookup.upsert({ where: { plateNormalized: plate }, create: { plateNormalized: plate, ...data }, update: data });
  },
};

let provider: PlateProvider | undefined;

/**
 * Fournisseurs essayés dans l'ordre, derrière le cache : ImmatriculationAPI (à l'usage) d'abord,
 * puis apiplaqueimmatriculation.com si son jeton est renseigné. Sans aucune clé : démo.
 */
export function plateProvider(): PlateProvider {
  if (provider) return provider;
  const chain: PlateProvider[] = [];
  if (services.plate === "live" && env.IMMATAPI_USERNAME) chain.push(new ImmatApiProvider(env.IMMATAPI_USERNAME));
  if (services.plate === "live" && env.APIPLAQUE_TOKEN) chain.push(new ApiPlaqueProvider(env.APIPLAQUE_TOKEN));
  if (chain.length === 0) chain.push(new FakePlateProvider());
  provider = new CachedPlateProvider(new FallbackPlateProvider(chain), prismaCache, {
    [IMMATAPI_NAME]: normalizeImmatApi,
    [APIPLAQUE_NAME]: normalizeApiPlaque,
    demo: normalizeDemo,
  });
  return provider;
}

/** Consulte la plaque et enregistre le coût réel pour le garage. */
export async function lookupPlate(garageId: string, plate: string): Promise<PlateLookupResult> {
  const res = await plateProvider().lookup(plate);
  if (res.costMicros > 0) {
    await db.costEvent.create({
      data: { garageId, kind: "PLATE", provider: res.provider, amountMicros: BigInt(res.costMicros) },
    });
  }
  return res;
}
