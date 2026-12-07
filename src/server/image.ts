import sharp, { type Sharp } from "sharp";
import { HASH_SIZE, dhashFromGray } from "@/domain/photo/dhash";

export async function dhashOf(input: Buffer): Promise<string> {
  const n = HASH_SIZE + 1;
  const { data } = await sharp(input).rotate().grayscale().resize(n, n, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  return dhashFromGray(data);
}

export interface IngestedPhoto {
  jpeg: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
  dhash: string;
}

export class UnsupportedImageError extends Error {}

/**
 * Photo reçue du téléphone : orientation EXIF appliquée, métadonnées (GPS…) retirées,
 * JPEG. `maxSide` limite la taille (null = résolution d'origine, cas Pop Car).
 */
export async function ingestPhoto(input: Buffer, opts: { maxSide: number | null; quality: number }): Promise<IngestedPhoto> {
  let img: Sharp;
  try {
    img = sharp(input, { failOn: "error" }).rotate();
    await img.metadata();
  } catch {
    throw new UnsupportedImageError("Format d’image non pris en charge (utilisez JPEG ou PNG).");
  }
  const resized = opts.maxSide ? img.resize(opts.maxSide, opts.maxSide, { fit: "inside", withoutEnlargement: true }) : img;
  const { data: jpeg, info } = await resized.jpeg({ quality: opts.quality, mozjpeg: true }).toBuffer({ resolveWithObject: true });
  const thumb = await sharp(jpeg).resize(480, 480, { fit: "inside" }).jpeg({ quality: 78 }).toBuffer();
  return { jpeg, thumb, width: info.width, height: info.height, dhash: await dhashOf(jpeg) };
}
