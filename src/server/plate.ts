import "server-only";
import { db } from "@/lib/db";
import { env, services } from "@/lib/env";
import { APIPLAQUE_NAME, ApiPlaqueProvider, normalizeApiPlaque } from "@/domain/plate/apiplaque";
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
 * Fournisseur principal + secours + cache. Seul apiplaqueimmatriculation.com est branché :
 * le fournisseur de secours s'ajoute dans la liste quand sa clé et son format de réponse sont vérifiés.
 */
export function plateProvider(): PlateProvider {
  if (provider) return provider;
  const chain: PlateProvider[] = [];
  if (services.plate === "live" && env.APIPLAQUE_TOKEN) chain.push(new ApiPlaqueProvider(env.APIPLAQUE_TOKEN));
  if (chain.length === 0) chain.push(new FakePlateProvider());
  provider = new CachedPlateProvider(new FallbackPlateProvider(chain), prismaCache, {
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
