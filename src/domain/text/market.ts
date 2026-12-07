import type { VisualLabels } from "@/domain/render/labels";

/**
 * Kits « prêt à copier » pour Leboncoin et Facebook Marketplace (aucune automatisation des sites).
 * Titre sans émoji, texte débarrassé des émojis de début de ligne et des mentions Waze
 * (inutiles hors des réseaux du garage).
 */
export const MARKET_TITLE_MAX = 100;

const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu;

export function stripEmojis(s: string): string {
  return s.replace(EMOJI, "").replace(/[ \t]{2,}/g, " ").trim();
}

export function marketTitle(l: VisualLabels): string {
  const parts = [l.title.replace(/\s+/g, " "), l.version, l.year, l.km].filter(Boolean) as string[];
  let title = parts.join(" ");
  while (title.length > MARKET_TITLE_MAX && parts.length > 1) {
    parts.splice(parts.length === 4 ? 1 : parts.length - 1, 1);
    title = parts.join(" ");
  }
  return stripEmojis(title).slice(0, MARKET_TITLE_MAX);
}

export function marketBody(listing: string): string {
  return listing
    .split("\n")
    .filter((line) => !/waze/i.test(line))
    .map((line) => stripEmojis(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
