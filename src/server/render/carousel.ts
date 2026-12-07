import sharp from "sharp";

/**
 * Image de carrousel 4:5 avec fond flou : la photo entière (jamais de voiture coupée) posée sur
 * une version agrandie, floutée et assombrie d'elle-même. Instagram recadre tout le carrousel
 * au ratio de la première image (la bannière 4:5).
 */
export async function blurredFrame(jpeg: Buffer, o: { width: number; height: number; quality: number }): Promise<Buffer> {
  const bg = await sharp(jpeg)
    .resize(Math.round(o.width / 4), Math.round(o.height / 4), { fit: "cover" })
    .blur(12)
    .modulate({ brightness: 0.7 })
    .resize(o.width, o.height)
    .toBuffer();
  const fg = await sharp(jpeg).resize(o.width, o.height, { fit: "inside", withoutEnlargement: false }).toBuffer({ resolveWithObject: true });
  return sharp(bg)
    .composite([{ input: fg.data, left: Math.round((o.width - fg.info.width) / 2), top: Math.round((o.height - fg.info.height) / 2) }])
    .jpeg({ quality: o.quality, mozjpeg: true })
    .toBuffer();
}

/** Photo telle quelle en JPEG (Facebook ne recadre pas), réduite si une largeur maximale est donnée. */
export async function plainJpeg(jpeg: Buffer, o: { maxSide: number | null; quality: number }): Promise<Buffer> {
  const img = sharp(jpeg);
  return (o.maxSide ? img.resize(o.maxSide, o.maxSide, { fit: "inside", withoutEnlargement: true }) : img).jpeg({ quality: o.quality }).toBuffer();
}
