import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import sharp from "sharp";
import { z } from "zod";
import { env, services } from "@/lib/env";
import { VISION_MODEL } from "./vision";

/**
 * Option « plaques masquées » (désactivée par défaut) : Claude localise les plaques,
 * sharp les recouvre d'un aplat aux couleurs du garage. Sans clé IA, la photo reste telle quelle
 * et l'écran de vérification le signale.
 */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Taille envoyée à l'IA : sous les limites du modèle, donc coordonnées en pixels de cette image. */
const SEND_SIDE = 1024;

export async function locatePlates(jpeg: Buffer): Promise<{ boxes: Box[]; costMicros: number } | null> {
  if (services.ai !== "live" || !env.ANTHROPIC_API_KEY) return null;
  const small = await sharp(jpeg).resize(SEND_SIDE, SEND_SIDE, { fit: "inside" }).jpeg({ quality: 85 }).toBuffer({ resolveWithObject: true });
  const schema = z.object({
    plates: z.array(z.object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() })),
  });
  const client = new Anthropic({ timeout: 45_000, maxRetries: 1 });
  const res = await client.beta.messages.parse({
    model: VISION_MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(schema) },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: small.data.toString("base64") } },
          {
            type: "text",
            text: `Cette image fait ${small.info.width}×${small.info.height} pixels. Donne le rectangle de chaque plaque d'immatriculation lisible (coin haut gauche x, y, largeur, hauteur), en pixels absolus de cette image. Liste vide s'il n'y en a pas.`,
          },
        ],
      },
    ],
  });
  const costMicros = Math.round(((res.usage.input_tokens * 4 + res.usage.output_tokens * 20) / 1e6) * 0.92 * 1e6);
  if (res.stop_reason === "refusal" || !res.parsed_output) return { boxes: [], costMicros };
  const meta = await sharp(jpeg).metadata();
  const k = (meta.width ?? small.info.width) / small.info.width;
  const boxes = res.parsed_output.plates.map((p) => ({ x: p.x * k, y: p.y * k, w: p.width * k, h: p.height * k }));
  return { boxes, costMicros };
}

/** Recouvre chaque plaque d'un aplat (marge de 8 %). */
export async function maskBoxes(jpeg: Buffer, boxes: Box[], color: string): Promise<Buffer> {
  if (!boxes.length) return jpeg;
  const meta = await sharp(jpeg).metadata();
  const W = meta.width ?? 0;
  const H = meta.height ?? 0;
  const overlays = boxes.map((b) => {
    const mx = b.w * 0.08;
    const my = b.h * 0.08;
    const left = Math.max(0, Math.round(b.x - mx));
    const top = Math.max(0, Math.round(b.y - my));
    const width = Math.max(1, Math.min(W - left, Math.round(b.w + 2 * mx)));
    const height = Math.max(1, Math.min(H - top, Math.round(b.h + 2 * my)));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" rx="${Math.round(height * 0.15)}" fill="${color}"/></svg>`;
    return { input: Buffer.from(svg), left, top };
  });
  return sharp(jpeg).composite(overlays).jpeg({ quality: 95 }).toBuffer();
}
