import "server-only";
import type { PublicationChannel } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { decrypt, encrypt, encryptionKey } from "@/lib/crypto";
import { getQueue } from "@/lib/queue";
import { parseGarageSettings } from "@/domain/garage/settings";
import { planPublications, retryDelayMs } from "@/domain/publish/plan";
import { MetaError, metaPublisher, type Published, type Target } from "./meta/graph";
import { storage } from "./storage";
import { garageAccess } from "./billing";
import { can } from "@/domain/billing/access";

const key = () => encryptionKey(env);
export const sealToken = (token: string) => encrypt(token, key());
export const openToken = (enc: string) => decrypt(enc, key());

export async function metaConnection(garageId: string) {
  return db.channelConnection.findUnique({ where: { garageId_kind: { garageId, kind: "META" } } });
}

export async function saveMetaConnection(garageId: string, c: { fbPageId: string; igUserId: string | null; token: string; scopes: string[] }) {
  const data = { fbPageId: c.fbPageId, igUserId: c.igUserId, accessTokenEnc: sealToken(c.token), scopes: c.scopes, status: "active", expiresAt: null };
  await db.channelConnection.upsert({ where: { garageId_kind: { garageId, kind: "META" } }, create: { garageId, kind: "META", ...data }, update: data });
}

export type ScheduleResult =
  | { ok: true; count: number }
  | { error: "pas-valide" | "pas-connecte" | "aucun-canal" | "instagram-absent" | "date" | "formule" };

/** Programme (ou publie tout de suite) le VO validé sur les réseaux activés par le garage. */
export async function schedulePublications(
  vehicleId: string,
  at: Date,
  now = new Date(),
  only: { instagram: boolean; facebook: boolean } = { instagram: true, facebook: true },
): Promise<ScheduleResult> {
  const vehicle = await db.vehicle.findUniqueOrThrow({ where: { id: vehicleId }, include: { garage: true } });
  if (!vehicle.validatedAt) return { error: "pas-valide" };
  if (!can.publish(await garageAccess(vehicle.garageId))) return { error: "formule" };
  if (at.getTime() < now.getTime() - 60_000) return { error: "date" };
  const settings = parseGarageSettings(vehicle.garage.settings);
  const plan = planPublications(settings, at, only);
  if (plan.length === 0) return { error: "aucun-canal" };
  const conn = await metaConnection(vehicle.garageId);
  if (!conn || conn.status !== "active") return { error: "pas-connecte" };
  if (plan.some((p) => p.channel.startsWith("INSTAGRAM")) && !conn.igUserId) return { error: "instagram-absent" };

  // Une nouvelle programmation remplace l'ancienne (jamais de doublon sur le mur du garage).
  await db.publication.updateMany({ where: { vehicleId, status: "SCHEDULED" }, data: { status: "CANCELLED" } });
  const queue = await getQueue();
  for (const p of plan) {
    const pub = await db.publication.create({ data: { vehicleId, channel: p.channel, scheduledAt: p.scheduledAt } });
    const jobId = `pub-${pub.id}-0`;
    await db.publication.update({ where: { id: pub.id }, data: { jobId } });
    await queue.add("publish", { publicationId: pub.id }, { delayMs: Math.max(0, p.scheduledAt.getTime() - now.getTime()), jobId, attempts: 1 });
  }
  return { ok: true, count: plan.length };
}

async function mediaFor(vehicleId: string, channel: PublicationChannel, garageSlug: string, withBanner = true): Promise<string[]> {
  const assets = await db.asset.findMany({ where: { vehicleId, status: "DONE", kind: { in: ["BANNER", "CAROUSEL_ITEM", "STORY"] } } });
  const s = storage();
  const url = (k: string) => s.signedUrl(k, 24 * 3600);
  if (channel === "INSTAGRAM_STORY" || channel === "FACEBOOK_STORY") {
    const story = assets.find((a) => a.kind === "STORY");
    if (!story?.storageKey) throw new MetaError("La story n'est pas prête.", null, false, false);
    return [await url(story.storageKey)];
  }
  const banners = assets.filter((a) => a.kind === "BANNER");
  // Instagram : 4:5 (le carrousel suit ce format). Facebook : paysage chez Pop Car, sinon 4:5.
  const pref = channel === "INSTAGRAM_FEED" ? ["4x5", "1x1"] : garageSlug === "pop-car" ? ["landscape", "4x5"] : ["4x5", "1x1", "landscape"];
  const banner = pref.map((v) => banners.find((b) => b.variant === v)).find(Boolean) ?? banners[0];
  const items = assets.filter((a) => a.kind === "CAROUSEL_ITEM").sort((a, b) => a.variant.localeCompare(b.variant));
  // « Photos seules » : le vendeur a choisi de publier sans bannière sur les réseaux.
  const keys = [withBanner ? banner : undefined, ...items].filter((a) => a?.storageKey).map((a) => a!.storageKey!);
  if (keys.length === 0) throw new MetaError("Aucune image prête à publier.", null, false, false);
  return Promise.all(keys.slice(0, 10).map(url));
}

/** Tâche de fond : publie une publication programmée. Réessaie seule les erreurs passagères. */
export async function runPublication(publicationId: string): Promise<void> {
  const pub = await db.publication.findUnique({ where: { id: publicationId }, include: { vehicle: { include: { garage: true, listingText: true } } } });
  if (!pub || pub.status !== "SCHEDULED") return; // annulée, déjà faite ou remplacée
  if (pub.scheduledAt.getTime() > Date.now() + 60_000) return; // jamais en avance (tâche relancée trop tôt)
  const claimed = await db.publication.updateMany({ where: { id: pub.id, status: "SCHEDULED" }, data: { status: "RUNNING", attempts: { increment: 1 } } });
  if (claimed.count === 0) return;
  const attempt = pub.attempts + 1;
  const v = pub.vehicle;
  try {
    if (!v.validatedAt) throw new MetaError("Le VO n'est plus validé (supports modifiés) : validez-le à nouveau.", null, false, false);
    const conn = await metaConnection(v.garageId);
    if (!conn || conn.status !== "active") throw new MetaError("Facebook n'est pas connecté : connectez-le dans les réglages.", null, false, true);
    const target: Target = { fbPageId: conn.fbPageId, igUserId: conn.igUserId, token: openToken(conn.accessTokenEnc) };
    const media = await mediaFor(v.id, pub.channel, v.garage.slug, v.bannerOnSocial);
    const text = v.listingText?.body ?? "";
    const m = metaPublisher();
    let res: Published;
    switch (pub.channel) {
      case "INSTAGRAM_FEED":
        res = await m.instagramCarousel(target, media, text);
        break;
      case "INSTAGRAM_STORY":
        res = await m.instagramStory(target, media[0]!);
        break;
      case "FACEBOOK_FEED":
        res = await m.facebookFeed(target, media, text);
        break;
      case "FACEBOOK_STORY":
        res = await m.facebookStory(target, media[0]!);
        break;
    }
    await db.publication.update({ where: { id: pub.id }, data: { status: "PUBLISHED", externalId: res.externalId, permalink: res.permalink, lastError: null } });
    if (v.status === "READY" || v.status === "DRAFT") await db.vehicle.update({ where: { id: v.id }, data: { status: "PUBLISHED" } });
    await db.auditLog.create({ data: { garageId: v.garageId, action: "publication.published", entity: "Publication", entityId: pub.id, data: { channel: pub.channel, externalId: res.externalId } } });
  } catch (err) {
    const e = err instanceof MetaError ? err : new MetaError("Erreur inattendue pendant la publication : nouvel essai automatique.", null, true, false);
    if (!(err instanceof MetaError)) console.error("[publish]", err);
    if (e.authProblem) await db.channelConnection.updateMany({ where: { garageId: v.garageId, kind: "META" }, data: { status: "expired" } });
    const delay = e.transient ? retryDelayMs(attempt) : null;
    if (delay !== null) {
      const jobId = `pub-${pub.id}-${attempt}`;
      await db.publication.update({ where: { id: pub.id }, data: { status: "SCHEDULED", lastError: e.message, jobId } });
      await (await getQueue()).add("publish", { publicationId: pub.id }, { delayMs: delay, jobId, attempts: 1 });
    } else {
      await db.publication.update({ where: { id: pub.id }, data: { status: "FAILED", lastError: e.message } });
    }
  }
}

/** Nouvel essai manuel d'une publication en échec. */
export async function retryPublication(publicationId: string) {
  const pub = await db.publication.update({ where: { id: publicationId }, data: { status: "SCHEDULED", attempts: 0, scheduledAt: new Date() } });
  const jobId = `pub-${pub.id}-r${Date.now()}`;
  await db.publication.update({ where: { id: pub.id }, data: { jobId } });
  await (await getQueue()).add("publish", { publicationId: pub.id }, { jobId, attempts: 1 });
}

export async function cancelPublication(publicationId: string) {
  await db.publication.updateMany({ where: { id: publicationId, status: "SCHEDULED" }, data: { status: "CANCELLED" } });
}

/**
 * Au démarrage du worker : relance les publications dont l'heure est passée
 * (redémarrage, ou file en mémoire perdue). Les autres gardent leur tâche différée.
 */
export async function recoverPublications(now = new Date()) {
  const late = await db.publication.findMany({ where: { status: { in: ["SCHEDULED", "RUNNING"] }, scheduledAt: { lte: now } } });
  const queue = await getQueue();
  for (const p of late) {
    if (p.status === "RUNNING") await db.publication.update({ where: { id: p.id }, data: { status: "SCHEDULED" } });
    await queue.add("publish", { publicationId: p.id }, { jobId: `pub-${p.id}-recover-${now.getTime()}`, attempts: 1 });
  }
  return late.length;
}
