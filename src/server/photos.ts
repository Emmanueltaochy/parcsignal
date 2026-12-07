import "server-only";
import type { PhotoSource } from "@/generated/prisma/client";
import { parseGarageSettings, type GarageSettings } from "@/domain/garage/settings";
import { DUPLICATE_THRESHOLD, hammingDistance } from "@/domain/photo/dhash";
import { db } from "@/lib/db";
import { getQueue } from "@/lib/queue";
import { ingestPhoto } from "./image";
import { storage } from "./storage";
import { visionClassifier } from "./vision";

/** Taille maximale gardée quand le garage ne demande pas les photos d'origine. */
export const STORED_MAX_SIDE = 2560;
export const MAX_UPLOAD_BYTES = 30 * 1024 * 1024;

export const photoKey = (garageId: string, vehicleId: string, photoId: string, variant: "full" | "thumb") =>
  `garages/${garageId}/vehicles/${vehicleId}/photos/${photoId}${variant === "thumb" ? "-thumb" : ""}.jpg`;
const thumbKeyOf = (storageKey: string) => storageKey.replace(/\.jpg$/, "-thumb.jpg");

export class UnknownViewError extends Error {}

export interface SavedPhoto {
  id: string;
  view: string;
  /** Vue d'une autre photo du VO qui semble identique (doublon), sinon null. */
  duplicateOf: string | null;
}

/**
 * Enregistre la photo d'une vue. Reprendre une vue remplace la photo précédente.
 * L'analyse IA (vue reconnue, qualité) part en tâche de fond : l'envoi reste rapide.
 */
export async function savePhoto(input: {
  vehicle: { id: string; garageId: string };
  settings: GarageSettings;
  view: string;
  source: PhotoSource;
  file: Buffer;
}): Promise<SavedPhoto> {
  const { vehicle, settings, view } = input;
  const position = settings.views.findIndex((v) => v.id === view);
  if (position < 0) throw new UnknownViewError(`Vue inconnue : ${view}`);

  const keep = settings.export.keepOriginalPhotos;
  const img = await ingestPhoto(input.file, { maxSide: keep ? null : STORED_MAX_SIDE, quality: keep ? 100 : 90 });

  const previous = await db.photo.findMany({ where: { vehicleId: vehicle.id, view } });
  const others = await db.photo.findMany({ where: { vehicleId: vehicle.id, NOT: { view } }, select: { view: true, dhash: true } });

  const photo = await db.photo.create({
    data: { vehicleId: vehicle.id, view, position, storageKey: "", width: img.width, height: img.height, dhash: img.dhash, source: input.source },
  });
  const key = photoKey(vehicle.garageId, vehicle.id, photo.id, "full");
  const s = storage();
  await Promise.all([s.put(key, img.jpeg, "image/jpeg"), s.put(thumbKeyOf(key), img.thumb, "image/jpeg")]);
  await db.photo.update({ where: { id: photo.id }, data: { storageKey: key } });

  for (const old of previous) await deletePhotoFiles(old.storageKey);
  if (previous.length) await db.photo.deleteMany({ where: { id: { in: previous.map((p) => p.id) } } });

  await (await getQueue()).add("classifyPhoto", { photoId: photo.id }, { attempts: 2 });

  const dup = others.find((o) => hammingDistance(o.dhash, img.dhash) <= DUPLICATE_THRESHOLD);
  return { id: photo.id, view, duplicateOf: dup?.view ?? null };
}

async function deletePhotoFiles(storageKey: string) {
  if (!storageKey) return;
  const s = storage();
  await Promise.all([s.delete(storageKey), s.delete(thumbKeyOf(storageKey))]).catch(() => undefined);
}

export async function deletePhoto(vehicleId: string, photoId: string) {
  const photo = await db.photo.findFirst({ where: { id: photoId, vehicleId } });
  if (!photo) return;
  await db.photo.delete({ where: { id: photo.id } });
  await deletePhotoFiles(photo.storageKey);
}

/** Tâche de fond : l'IA vérifie que la photo montre bien la vue annoncée, et sa qualité. */
export async function classifyPhoto(photoId: string) {
  const photo = await db.photo.findUnique({ where: { id: photoId }, include: { vehicle: { include: { garage: true } } } });
  if (!photo?.storageKey) return; // remplacée entre-temps
  const settings = parseGarageSettings(photo.vehicle.garage.settings);
  const jpeg = await storage().get(thumbKeyOf(photo.storageKey));
  const res = await visionClassifier().classify({ jpeg, views: settings.views, declaredView: photo.view });
  await db.photo.updateMany({
    where: { id: photo.id },
    data: { aiView: res.view, aiConfidence: res.confidence, aiWarning: res.warning },
  });
  if (res.costMicros > 0) {
    await db.costEvent.create({
      data: {
        garageId: photo.vehicle.garageId,
        vehicleId: photo.vehicleId,
        kind: "AI_VISION",
        provider: res.provider,
        amountMicros: BigInt(res.costMicros),
      },
    });
  }
}

export interface PhotoView {
  id: string;
  view: string | null;
  dhash: string;
  aiView: string | null;
  aiConfidence: number | null;
  aiWarning: string | null;
  thumbUrl: string;
}

export async function listPhotos(vehicleId: string): Promise<PhotoView[]> {
  const photos = await db.photo.findMany({ where: { vehicleId, NOT: { storageKey: "" } }, orderBy: { position: "asc" } });
  const s = storage();
  return Promise.all(
    photos.map(async (p) => ({
      id: p.id,
      view: p.view,
      dhash: p.dhash,
      aiView: p.aiView,
      aiConfidence: p.aiConfidence,
      aiWarning: p.aiWarning,
      thumbUrl: await s.displayUrl(thumbKeyOf(p.storageKey), 6 * 3600),
    })),
  );
}
