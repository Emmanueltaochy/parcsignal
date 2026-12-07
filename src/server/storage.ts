import "server-only";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env, services } from "@/lib/env";

/**
 * Stockage des photos et des rendus.
 * - production : S3 compatible (Scaleway Object Storage, région fr-par), URL pré-signées ;
 * - démo : disque local ./.data/storage, servi par /api/fichiers avec une signature HMAC.
 * Les clés sont de la forme garages/<garageId>/vehicles/<vehicleId>/...
 */
export interface Storage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  /** URL lisible sans session (Meta la télécharge), valable `ttlSeconds`. */
  signedUrl(key: string, ttlSeconds?: number): Promise<string>;
  /** URL pour l'interface (relative en local, pour suivre l'hôte de la page). */
  displayUrl(key: string, ttlSeconds?: number): Promise<string>;
  /** Lien qui télécharge le fichier sous ce nom. */
  downloadUrl(key: string, filename: string, ttlSeconds?: number): Promise<string>;
}

const safeName = (n: string) => n.replace(/[^\w.-]/g, "_");

const SAFE_KEY = /^[a-zA-Z0-9][a-zA-Z0-9/_.-]*$/;
export function assertSafeKey(key: string) {
  if (!SAFE_KEY.test(key) || key.includes("..")) throw new Error(`Clé de stockage invalide : ${key}`);
}

const signingSecret = () => env.AUTH_SECRET ?? "dev-only-insecure-secret";

export function signLocal(key: string, expires: number): string {
  return createHmac("sha256", signingSecret()).update(`${key}:${expires}`).digest("base64url");
}

export function verifyLocal(key: string, expires: number, sig: string): boolean {
  if (!Number.isFinite(expires) || expires < Date.now() / 1000) return false;
  const expected = Buffer.from(signLocal(key, expires));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export class LocalStorage implements Storage {
  constructor(private readonly root = resolve(".data/storage")) {}
  private path(key: string) {
    assertSafeKey(key);
    const p = resolve(join(this.root, key));
    if (!p.startsWith(this.root + sep)) throw new Error("Chemin hors du stockage");
    return p;
  }
  async put(key: string, body: Buffer, _contentType?: string) {
    const p = this.path(key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, body);
  }
  async get(key: string) {
    return readFile(this.path(key));
  }
  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }
  async signedUrl(key: string, ttlSeconds = 3600) {
    return `${env.APP_URL}${await this.displayUrl(key, ttlSeconds)}`;
  }
  async displayUrl(key: string, ttlSeconds = 3600) {
    assertSafeKey(key);
    const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
    return `/api/fichiers/${key}?e=${expires}&s=${signLocal(key, expires)}`;
  }
  async downloadUrl(key: string, filename: string, ttlSeconds = 3600) {
    return `${await this.displayUrl(key, ttlSeconds)}&dl=${encodeURIComponent(safeName(filename))}`;
  }
}

export class S3Storage implements Storage {
  private client: Promise<import("@aws-sdk/client-s3").S3Client>;
  constructor(private readonly bucket: string) {
    this.client = import("@aws-sdk/client-s3").then(
      ({ S3Client }) =>
        new S3Client({
          region: env.S3_REGION,
          endpoint: env.S3_ENDPOINT,
          forcePathStyle: Boolean(env.S3_ENDPOINT?.includes("localhost")),
          credentials: { accessKeyId: env.S3_ACCESS_KEY_ID!, secretAccessKey: env.S3_SECRET_ACCESS_KEY! },
        }),
    );
  }
  async put(key: string, body: Buffer, contentType: string) {
    assertSafeKey(key);
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    await (await this.client).send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }));
  }
  async get(key: string) {
    const { GetObjectCommand } = await import("@aws-sdk/client-s3");
    const res = await (await this.client).send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return Buffer.from(await res.Body!.transformToByteArray());
  }
  async delete(key: string) {
    const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
    await (await this.client).send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
  async signedUrl(key: string, ttlSeconds = 3600) {
    const [{ GetObjectCommand }, { getSignedUrl }] = await Promise.all([
      import("@aws-sdk/client-s3"),
      import("@aws-sdk/s3-request-presigner"),
    ]);
    return getSignedUrl(await this.client, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn: ttlSeconds });
  }
  displayUrl(key: string, ttlSeconds = 3600) {
    return this.signedUrl(key, ttlSeconds);
  }
  async downloadUrl(key: string, filename: string, ttlSeconds = 3600) {
    const [{ GetObjectCommand }, { getSignedUrl }] = await Promise.all([
      import("@aws-sdk/client-s3"),
      import("@aws-sdk/s3-request-presigner"),
    ]);
    const cmd = new GetObjectCommand({ Bucket: this.bucket, Key: key, ResponseContentDisposition: `attachment; filename="${safeName(filename)}"` });
    return getSignedUrl(await this.client, cmd, { expiresIn: ttlSeconds });
  }
}

let instance: Storage | undefined;
export function storage(): Storage {
  instance ??= services.storage === "live" && env.S3_BUCKET ? new S3Storage(env.S3_BUCKET) : new LocalStorage();
  return instance;
}
