import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Chiffrement AES-256-GCM des secrets stockés en base (jetons Meta).
 * Format : base64(iv[12] | tag[16] | chiffré). Clé : APP_ENCRYPTION_KEY (32 octets en base64).
 */
export function encryptionKey(source: { APP_ENCRYPTION_KEY?: string; AUTH_SECRET?: string; NODE_ENV?: string; META_APP_ID?: string }): Buffer {
  if (source.APP_ENCRYPTION_KEY) {
    const key = Buffer.from(source.APP_ENCRYPTION_KEY, "base64");
    if (key.length !== 32) throw new Error("APP_ENCRYPTION_KEY doit faire 32 octets (openssl rand -base64 32)");
    return key;
  }
  // Dès que de vrais jetons Meta peuvent exister (production, ou application Meta configurée), la clé est obligatoire.
  if (source.NODE_ENV === "production" && source.META_APP_ID) throw new Error("APP_ENCRYPTION_KEY manquante");
  // Développement et démo (Meta simulé) : clé dérivée, ne protège que des jetons factices.
  return createHash("sha256").update(`parcsignal-dev:${source.AUTH_SECRET ?? ""}`).digest();
}

export function encrypt(plain: string, key: Buffer): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64");
}

export function decrypt(payload: string, key: Buffer): string {
  const raw = Buffer.from(payload, "base64");
  const d = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}
