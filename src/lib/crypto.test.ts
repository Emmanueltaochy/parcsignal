import { describe, expect, it } from "vitest";
import { decrypt, encrypt, encryptionKey } from "./crypto";

describe("chiffrement des jetons", () => {
  const key = encryptionKey({ APP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64") });
  it("aller-retour", () => {
    const enc = encrypt("EAAB-jeton", key);
    expect(enc).not.toContain("EAAB");
    expect(decrypt(enc, key)).toBe("EAAB-jeton");
  });
  it("refuse un texte altéré", () => {
    const enc = Buffer.from(encrypt("secret", key), "base64");
    enc[enc.length - 1]! ^= 1;
    expect(() => decrypt(enc.toString("base64"), key)).toThrow();
  });
  it("clé obligatoire en production, de bonne taille", () => {
    expect(() => encryptionKey({ NODE_ENV: "production", META_APP_ID: "123" })).toThrow(/manquante/);
    expect(() => encryptionKey({ APP_ENCRYPTION_KEY: "abcd" })).toThrow(/32 octets/);
    expect(encryptionKey({ AUTH_SECRET: "x" })).toHaveLength(32);
  });
});
