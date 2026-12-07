import sharp from "sharp";

/** Trous du logo HD Pop Car (lettres « POP » et « Car » transparentes), en pixels du fichier 1536×1024. */
export const POPCAR_LOGO_HOLES: [number, number, number, number][] = [
  [408, 376, 668, 725],
  [675, 343, 968, 664],
  [974, 310, 1230, 644],
  [832, 649, 1115, 780],
];

/**
 * Pose des aplats blancs sous les zones transparentes d'un logo, puis le logo par-dessus.
 * Fait une fois, au moment où le logo est enregistré dans la charte.
 */
export async function fillLogoHoles(png: Buffer, holes: [number, number, number, number][]): Promise<Buffer> {
  const meta = await sharp(png).metadata();
  const W = meta.width ?? 0;
  const H = meta.height ?? 0;
  const rects = holes.map(([x0, y0, x1, y1]) => `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="#fff"/>`).join("");
  const plates = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${rects}</svg>`);
  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: plates }, { input: png }])
    .png()
    .toBuffer();
}
