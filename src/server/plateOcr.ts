import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import sharp from "sharp";
import { z } from "zod";
import { normalizePlate } from "@/domain/plate/plate";
import { env, services } from "@/lib/env";
import { VISION_MODEL } from "./vision";

/**
 * Lecture de plaque par Claude, à partir d'une photo prise dans l'appli.
 * Bien plus fiable que l'OCR du téléphone au soleil, à l'ombre ou de biais.
 * Aucune « correction » de caractère : une plaque douteuse n'est pas renvoyée.
 * null : IA non configurée (l'appli garde alors la lecture dans le téléphone).
 */
export async function readPlateWithAi(image: Buffer): Promise<{ plates: string[]; costMicros: number } | null> {
  if (services.ai !== "live" || !env.ANTHROPIC_API_KEY) return null;
  const jpeg = await sharp(image).rotate().resize(1280, 1280, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  const schema = z.object({ plates: z.array(z.string()) });
  const res = await new Anthropic().beta.messages.parse({
    model: VISION_MODEL,
    max_tokens: 2000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(schema) },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: jpeg.toString("base64") } },
          {
            type: "text",
            text: "Recopie la plaque d'immatriculation française visible sur cette photo (format AA-123-AA : 2 lettres, 3 chiffres, 2 lettres). Recopie exactement les caractères que tu vois, sans deviner ni corriger. Si un caractère est caché ou illisible, ne renvoie pas cette plaque. Liste vide s'il n'y a aucune plaque entièrement lisible.",
          },
        ],
      },
    ],
  });
  const costMicros = Math.round(((res.usage.input_tokens * 4 + res.usage.output_tokens * 20) / 1e6) * 0.92 * 1e6);
  if (res.stop_reason === "refusal" || !res.parsed_output) return { plates: [], costMicros };
  const plates = [...new Set(res.parsed_output.plates.map((p) => normalizePlate(p)).filter((p): p is string => Boolean(p)))];
  return { plates, costMicros };
}
