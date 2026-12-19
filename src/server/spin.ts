import "server-only";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { db } from "@/lib/db";
import { SPIN_MAX_FRAMES, SPIN_MAX_SIDE, SPIN_MIN_FRAMES, spinFrameKey, type SpinKind } from "@/domain/spin/spin";
import { storage } from "./storage";

export class SpinError extends Error {}

export interface SpinView {
  kind: SpinKind;
  frames: string[];
  width: number;
  height: number;
}

/**
 * Enregistre un 360° (images déjà extraites par le téléphone). Chaque image est relue
 * et réencodée (métadonnées retirées, taille bornée). Refaire un 360° remplace le précédent.
 */
export async function saveSpin(input: { vehicle: { id: string; garageId: string }; kind: SpinKind; frames: Buffer[] }) {
  const { vehicle, kind, frames } = input;
  if (frames.length < SPIN_MIN_FRAMES || frames.length > SPIN_MAX_FRAMES)
    throw new SpinError(`Il faut entre ${SPIN_MIN_FRAMES} et ${SPIN_MAX_FRAMES} images (reçu ${frames.length}).`);

  let width = 0;
  let height = 0;
  const jpegs: Buffer[] = [];
  for (const f of frames) {
    try {
      const { data, info } = await sharp(f, { failOn: "error" })
        .rotate()
        .resize(SPIN_MAX_SIDE, SPIN_MAX_SIDE, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 80, mozjpeg: true })
        .toBuffer({ resolveWithObject: true });
      if (!width) ({ width, height } = info);
      jpegs.push(data);
    } catch {
      throw new SpinError("Une image du 360° est illisible. Refilmez la vidéo.");
    }
  }

  // Nouvelles images sous un nouvel identifiant, puis bascule en une fois : la fiche
  // n'affiche jamais un 360° à moitié écrit.
  const id = `sp${randomBytes(10).toString("hex")}`;
  const s = storage();
  await Promise.all(jpegs.map((j, i) => s.put(spinFrameKey(vehicle.garageId, vehicle.id, id, i), j, "image/jpeg")));
  const previous = await db.spin.findUnique({ where: { vehicleId_kind: { vehicleId: vehicle.id, kind } } });
  await db.$transaction([
    ...(previous ? [db.spin.delete({ where: { id: previous.id } })] : []),
    db.spin.create({ data: { id, vehicleId: vehicle.id, kind, frameCount: jpegs.length, width, height } }),
  ]);
  if (previous) await deleteFrames(vehicle.garageId, vehicle.id, previous.id, previous.frameCount);
  return { id, kind, frameCount: jpegs.length };
}

async function deleteFrames(garageId: string, vehicleId: string, spinId: string, count: number) {
  const s = storage();
  await Promise.all(Array.from({ length: count }, (_, i) => s.delete(spinFrameKey(garageId, vehicleId, spinId, i)).catch(() => undefined)));
}

export async function deleteSpin(vehicle: { id: string; garageId: string }, kind: SpinKind) {
  const spin = await db.spin.findUnique({ where: { vehicleId_kind: { vehicleId: vehicle.id, kind } } });
  if (!spin) return;
  await db.spin.delete({ where: { id: spin.id } });
  await deleteFrames(vehicle.garageId, vehicle.id, spin.id, spin.frameCount);
}

/** Les 360° terminés d'un VO, extérieur d'abord, avec les liens des images. */
export async function listSpins(vehicle: { id: string; garageId: string }, ttlSeconds = 6 * 3600): Promise<SpinView[]> {
  const spins = await db.spin.findMany({ where: { vehicleId: vehicle.id, frameCount: { gt: 0 } } });
  const s = storage();
  const order: SpinKind[] = ["EXTERIOR", "INTERIOR"];
  return Promise.all(
    spins
      .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
      .map(async (sp) => ({
        kind: sp.kind,
        width: sp.width,
        height: sp.height,
        frames: await Promise.all(Array.from({ length: sp.frameCount }, (_, i) => s.displayUrl(spinFrameKey(vehicle.garageId, vehicle.id, sp.id, i), ttlSeconds))),
      })),
  );
}
