import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LocalStorage, assertSafeKey, signLocal, verifyLocal } from "./storage";

describe("stockage local", () => {
  it("écrit, relit, supprime", async () => {
    const s = new LocalStorage(await mkdtemp(join(tmpdir(), "ps-")));
    await s.put("garages/g1/a.jpg", Buffer.from("x"), "image/jpeg");
    expect((await s.get("garages/g1/a.jpg")).toString()).toBe("x");
    await s.delete("garages/g1/a.jpg");
    await expect(s.get("garages/g1/a.jpg")).rejects.toThrow();
  });

  it("refuse les clés qui sortent du stockage", () => {
    expect(() => assertSafeKey("../etc/passwd")).toThrow();
    expect(() => assertSafeKey("/abs")).toThrow();
    expect(() => assertSafeKey("garages/g1/../../x")).toThrow();
  });

  it("signature : valide, expirée, falsifiée", () => {
    const exp = Math.floor(Date.now() / 1000) + 60;
    const sig = signLocal("k.jpg", exp);
    expect(verifyLocal("k.jpg", exp, sig)).toBe(true);
    expect(verifyLocal("autre.jpg", exp, sig)).toBe(false);
    expect(verifyLocal("k.jpg", exp - 3600, signLocal("k.jpg", exp - 3600))).toBe(false);
  });
});
