import { z } from "zod";

const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: optional,
  DEMO_MODE: optional,
  APP_URL: z.string().default("http://localhost:3000"),
  /** Adresse publique des sites vitrines (ex. https://parcsignal.com). Vide : celle de l'application. */
  PUBLIC_SITE_URL: optional,
  AUTH_SECRET: optional,
  AUTH_GOOGLE_ID: optional,
  AUTH_GOOGLE_SECRET: optional,
  EMAIL_SERVER: optional,
  EMAIL_FROM: z.string().default("ParcSignal <connexion@example.com>"),
  APP_ENCRYPTION_KEY: optional,
  REDIS_URL: optional,
  S3_ENDPOINT: optional,
  S3_REGION: z.string().default("fr-par"),
  S3_BUCKET: optional,
  S3_ACCESS_KEY_ID: optional,
  S3_SECRET_ACCESS_KEY: optional,
  IMMATAPI_USERNAME: optional,
  APIPLAQUE_TOKEN: optional,
  PHOTOROOM_API_KEY: optional,
  ANTHROPIC_API_KEY: optional,
  META_APP_ID: optional,
  META_APP_SECRET: optional,
  META_GRAPH_VERSION: z.string().default("v24.0"),
  STRIPE_SECRET_KEY: optional,
  STRIPE_WEBHOOK_SECRET: optional,
  STRIPE_PRICE_DECOUVERTE: optional,
  STRIPE_PRICE_PRO: optional,
  STRIPE_PRICE_PARC: optional,
  /** Taux de TVA Stripe par territoire : « RE=txr_…,FR=txr_… » */
  STRIPE_TAX_RATES: optional,
  /** Coupon « −10 % pendant 12 mois » du filleul ; sans lui, ParcSignal crée « parrainage-10 ». */
  STRIPE_REFERRAL_COUPON: optional,
  /** Identité de la société qui édite ParcSignal (relevés d'autofacturation du parrainage). */
  PLATFORM_LEGAL_NAME: optional,
  PLATFORM_ADDRESS: optional,
  PLATFORM_SIRET: optional,
  /** E-mails des administrateurs ParcSignal (tableau des coûts), séparés par des virgules. */
  SUPERADMIN_EMAILS: optional,
});

export type Env = z.infer<typeof schema>;

export type ServiceMode = "live" | "demo";

export interface Services {
  plate: ServiceMode;
  backgroundRemoval: ServiceMode;
  ai: ServiceMode;
  storage: ServiceMode;
  queue: "redis" | "memory";
  email: ServiceMode;
  meta: ServiceMode;
  stripe: ServiceMode;
}

/**
 * Chaque service passe en démo si sa clé manque, ou partout si DEMO_MODE=true.
 * Ainsi l'application tourne sans aucune clé.
 */
export function resolveServices(env: Env): Services {
  const forceDemo = env.DEMO_MODE === "true" || env.DEMO_MODE === "1";
  const mode = (configured: boolean): ServiceMode => (!forceDemo && configured ? "live" : "demo");
  return {
    plate: mode(Boolean(env.IMMATAPI_USERNAME || env.APIPLAQUE_TOKEN)),
    backgroundRemoval: mode(Boolean(env.PHOTOROOM_API_KEY)),
    ai: mode(Boolean(env.ANTHROPIC_API_KEY)),
    storage: mode(Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY)),
    queue: env.REDIS_URL ? "redis" : "memory",
    email: mode(Boolean(env.EMAIL_SERVER)),
    meta: mode(Boolean(env.META_APP_ID && env.META_APP_SECRET)),
    stripe: mode(Boolean(env.STRIPE_SECRET_KEY)),
  };
}

export function isFullyLive(s: Services): boolean {
  return Object.entries(s).every(([k, v]) => (k === "queue" ? v === "redis" : v === "live"));
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  return schema.parse(source);
}

export const env = parseEnv(process.env);
export const services = resolveServices(env);
