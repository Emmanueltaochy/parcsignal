import { describe, expect, it, vi } from "vitest";
import { CachedPlateProvider, FallbackPlateProvider, PlateNotFoundError, PlateProviderError, type PlateCacheStore, type PlateProvider } from "./provider";
import { FakePlateProvider, normalizeDemo } from "./fake";

const stub = (name: string, impl: PlateProvider["lookup"]): PlateProvider => ({ name, lookup: vi.fn(impl) });

describe("FallbackPlateProvider", () => {
  it("passe au secours si le principal échoue", async () => {
    const a = stub("a", async () => { throw new PlateProviderError("a", "panne"); });
    const b = stub("b", async (p) => ({ plate: p, provider: "b", data: { make: "X" }, raw: {}, cached: false, costMicros: 1 }));
    const r = await new FallbackPlateProvider([a, b]).lookup("AB-123-CD");
    expect(r.provider).toBe("b");
  });

  it("remonte la dernière erreur si tous échouent", async () => {
    const a = stub("a", async (p) => { throw new PlateNotFoundError(p); });
    await expect(new FallbackPlateProvider([a]).lookup("AB-123-CD")).rejects.toBeInstanceOf(PlateNotFoundError);
  });
});

describe("CachedPlateProvider", () => {
  function memoryStore(): PlateCacheStore & { map: Map<string, { provider: string; payload: unknown; expiresAt: Date }> } {
    const map = new Map();
    return { map, get: async (p) => map.get(p) ?? null, set: async (p, provider, payload, expiresAt) => void map.set(p, { provider, payload, expiresAt }) };
  }

  it("une plaque déjà consultée n'est pas repayée", async () => {
    const inner = new FakePlateProvider();
    const spy = vi.spyOn(inner, "lookup");
    const cache = new CachedPlateProvider(inner, memoryStore(), { demo: normalizeDemo });
    const first = await cache.lookup("GJ-924-TJ");
    const second = await cache.lookup("GJ-924-TJ");
    expect(spy).toHaveBeenCalledOnce();
    expect(second.cached).toBe(true);
    expect(second.costMicros).toBe(0);
    expect(second.data).toEqual(first.data);
  });

  it("une entrée expirée est rafraîchie", async () => {
    let now = new Date("2026-01-01");
    const inner = new FakePlateProvider();
    const spy = vi.spyOn(inner, "lookup");
    const cache = new CachedPlateProvider(inner, memoryStore(), { demo: normalizeDemo }, 30, () => now);
    await cache.lookup("AB-123-CD");
    now = new Date("2026-03-01");
    await cache.lookup("AB-123-CD");
    expect(spy).toHaveBeenCalledTimes(2);
  });
});

describe("FakePlateProvider", () => {
  it("rend les vraies données pour les plaques des échantillons", async () => {
    expect((await new FakePlateProvider().lookup("GJ-924-TJ")).data.model).toBe("CLIO");
  });
  it("est déterministe et sait dire « introuvable »", async () => {
    const f = new FakePlateProvider();
    expect((await f.lookup("AB-123-CD")).data).toEqual((await f.lookup("AB-123-CD")).data);
    await expect(f.lookup("ZZ-123-ZZ")).rejects.toBeInstanceOf(PlateNotFoundError);
  });
});
