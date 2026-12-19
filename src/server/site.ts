import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { publicUrl } from "@/lib/publicUrl";
import { storage } from "./storage";
import { listSpins } from "./spin";
import { parseGarageSettings } from "@/domain/garage/settings";
import { siteState, siteTheme, type SiteState } from "@/domain/site/site";
import type { LeadKind } from "@/generated/prisma/client";

/** Liens publics : valables une semaine, renouvelés à chaque affichage de la page. */
export const PUBLIC_TTL = 7 * 24 * 3600;

export const loadSiteGarage = cache(async (slug: string) => {
  const garage = await db.garage.findUnique({ where: { slug }, include: { brand: true } });
  if (!garage || !garage.siteEnabled) return null;
  const s = storage();
  const logoUrl = garage.brand?.logoKey ? await s.displayUrl(garage.brand.logoKey, PUBLIC_TTL) : null;
  return {
    garage,
    logoUrl,
    theme: siteTheme((garage.brand?.colors ?? {}) as Record<string, unknown>),
    fonts: (garage.brand?.fonts ?? {}) as { display?: string; body?: string },
    mentions: garage.brand?.fixedMentions ?? [],
  };
});

const SITE_SELECT = {
  id: true,
  make: true,
  model: true,
  engine: true,
  trim: true,
  year: true,
  mileage: true,
  priceCents: true,
  strikePriceCents: true,
  energy: true,
  gearbox: true,
  status: true,
  onSite: true,
  onSiteSince: true,
  validatedAt: true,
  soldAt: true,
} as const;

/** Image de vignette : 1re photo du carrousel (déjà masquée si l'option est active), sinon la photo d'origine. */
async function coverUrl(vehicleId: string, maskPlates: boolean): Promise<string | null> {
  const s = storage();
  const item = await db.asset.findFirst({ where: { vehicleId, kind: "CAROUSEL_ITEM", status: "DONE", NOT: { storageKey: null } }, orderBy: { variant: "asc" } });
  if (item?.storageKey) return s.displayUrl(item.storageKey, PUBLIC_TTL);
  if (maskPlates) return null;
  const photo = await db.photo.findFirst({ where: { vehicleId, NOT: { storageKey: "" } }, orderBy: { position: "asc" } });
  return photo ? s.displayUrl(photo.storageKey.replace(/\.jpg$/, "-thumb.jpg"), PUBLIC_TTL) : null;
}

export async function loadStock(garageId: string, maskPlates: boolean) {
  const now = new Date();
  const rows = await db.vehicle.findMany({ where: { garageId, onSite: true, validatedAt: { not: null } }, select: SITE_SELECT, take: 300 });
  const visible = rows.map((v) => ({ ...v, state: siteState(v, now) })).filter((v): v is typeof v & { state: SiteState } => v.state !== null);
  return Promise.all(visible.map(async (v) => ({ ...v, cover: await coverUrl(v.id, maskPlates) })));
}

/** Fiche publique : photos (carrousel), bannière, vidéo, texte. null si le VO n'est pas sur le site. */
export async function loadSiteVehicle(garageId: string, id: string) {
  const v = await db.vehicle.findFirst({ where: { id, garageId }, include: { listingText: true, assets: true, photos: { orderBy: { position: "asc" } }, garage: true } });
  if (!v) return null;
  const state = siteState(v, new Date());
  if (!state) return null;
  const settings = parseGarageSettings(v.garage.settings);
  const s = storage();
  const done = (kind: string) => v.assets.filter((a) => a.kind === kind && a.status === "DONE" && a.storageKey).sort((a, b) => a.variant.localeCompare(b.variant));
  let images = await Promise.all(done("CAROUSEL_ITEM").map((a) => s.displayUrl(a.storageKey!, PUBLIC_TTL)));
  if (images.length === 0 && !settings.maskPlates) {
    images = await Promise.all(v.photos.filter((p) => p.storageKey).map((p) => s.displayUrl(p.storageKey, PUBLIC_TTL)));
  }
  const banner = done("BANNER")[0];
  // Avec bannière (choix du vendeur) : elle ouvre la galerie de la fiche.
  if (banner && v.bannerOnSite) images = [await s.displayUrl(banner.storageKey!, PUBLIC_TTL), ...images];
  const video = done("VIDEO")[0];
  return {
    vehicle: v,
    state,
    images,
    bannerUrl: banner ? await s.displayUrl(banner.storageKey!, PUBLIC_TTL) : null,
    // Lien absolu pour les aperçus de partage (WhatsApp, Facebook).
    bannerShareUrl: banner ? absolute(await s.signedUrl(banner.storageKey!, PUBLIC_TTL)) : null,
    videoUrl: video ? await s.displayUrl(video.storageKey!, PUBLIC_TTL) : null,
    description: v.listingText?.body ?? null,
    spins: await listSpins(v, PUBLIC_TTL),
  };
}

export function absolute(url: string): string {
  return url.startsWith("http") ? url : publicUrl(url);
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp/i;

export async function countView(vehicleId: string, userAgent: string | null) {
  if (userAgent && BOT.test(userAgent)) return;
  await db.vehicle.update({ where: { id: vehicleId }, data: { siteViews: { increment: 1 } } }).catch(() => {});
}

/** Limite simple par adresse IP (mémoire du processus) : de quoi décourager les robots. */
const hits = new Map<string, number[]>();
export function rateLimited(key: string, max = 10, windowMs = 10 * 60_000): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}

export async function recordLead(input: {
  garageId: string;
  vehicleId: string | null;
  kind: LeadKind;
  name?: string;
  phone?: string | null;
  email?: string | null;
  message?: string;
}) {
  const lead = await db.lead.create({ data: input });
  if (input.kind === "FORM") await notifyGarage(lead.id).catch((e) => console.error("[site] notification", e));
  return lead;
}

/** Prévient le garage d'une nouvelle demande : e-mail si un SMTP est configuré, sinon le journal. */
async function notifyGarage(leadId: string) {
  const lead = await db.lead.findUniqueOrThrow({ where: { id: leadId }, include: { garage: true, vehicle: true } });
  const to = lead.garage.publicEmail;
  const what = lead.vehicle ? `${lead.vehicle.make} ${lead.vehicle.model}` : "le garage";
  const text = [
    `Nouvelle demande pour ${what}`,
    `Nom : ${lead.name ?? "-"}`,
    `Téléphone : ${lead.phone ?? "-"}`,
    `E-mail : ${lead.email ?? "-"}`,
    "",
    lead.message ?? "",
    "",
    `Voir les prospects : ${env.APP_URL}/prospects`,
  ].join("\n");
  if (!to || !env.EMAIL_SERVER) {
    console.info(`[site] demande reçue pour ${lead.garage.name} (${what})${to ? "" : " — aucune adresse de réception réglée"}`);
    return;
  }
  const { createTransport } = await import("nodemailer");
  await createTransport(env.EMAIL_SERVER).sendMail({ from: env.EMAIL_FROM, to, replyTo: lead.email ?? undefined, subject: `ParcSignal · Demande pour ${what}`, text });
}
