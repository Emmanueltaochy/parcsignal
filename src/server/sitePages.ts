import "server-only";
import { cache } from "react";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { db } from "@/lib/db";
import { HOME_SLUG, parseBlocks, type Block } from "@/domain/site/blocks";
import { storage } from "./storage";
import { PUBLIC_TTL } from "./site";

/** Pages publiées, dans l'ordre du menu (la page « accueil » n'est pas dans le menu). */
export const loadNavPages = cache(async (garageId: string) =>
  db.sitePage.findMany({
    where: { garageId, published: true, NOT: { slug: HOME_SLUG } },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { slug: true, title: true },
  }),
);

/** Une page du site ; hors ligne, seulement en aperçu pour le garage. */
export async function loadSitePage(garageId: string, slug: string, preview = false) {
  const page = await db.sitePage.findUnique({ where: { garageId_slug: { garageId, slug } } });
  if (!page || (!page.published && !preview)) return null;
  return { ...page, blocks: parseBlocks(page.blocks) };
}

/** Adresses d'affichage de toutes les photos des blocs. */
export async function blockImages(blocks: Block[]): Promise<Record<string, string>> {
  const keys = new Set<string>();
  for (const b of blocks) {
    if (b.data.image) keys.add(b.data.image);
    for (const it of b.items) if (it.image) keys.add(it.image);
  }
  const s = storage();
  return Object.fromEntries(await Promise.all([...keys].map(async (k) => [k, await s.displayUrl(k, PUBLIC_TTL)] as const)));
}

export const MAX_SITE_IMAGE_BYTES = 20 * 1024 * 1024;

/** Photo envoyée depuis l'éditeur : redressée, réduite à 2000 px, en JPEG. */
export async function saveSiteImage(garageId: string, file: File): Promise<string | null> {
  if (!file.size || file.size > MAX_SITE_IMAGE_BYTES || !file.type.startsWith("image/")) return null;
  const jpeg = await sharp(Buffer.from(await file.arrayBuffer()))
    .rotate()
    .resize(2000, 2000, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  const key = `garages/${garageId}/site/${randomUUID()}.jpg`;
  await storage().put(key, jpeg, "image/jpeg");
  return key;
}
