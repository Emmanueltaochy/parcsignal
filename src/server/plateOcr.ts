import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import sharp from "sharp";
import { z } from "zod";
import { normalizePlate } from "@/domain/plate/plate";
import { env, services } from "@/lib/env";
import { VISION_MODEL } from "./vision";

/** Modèle rapide pour la lecture courante (environ une seconde). */
export const PLATE_FAST_MODEL = "claude-haiku-5-5";

const PROMPT =
  "Recopie la plaque d'immatriculation française visible sur cette photo (format AA-123-AA : 2 lettres, 3 chiffres, 2 lettres). La plaque peut être petite, de biais, au soleil ou à l'ombre. Recopie exactement les caractères que tu vois, sans deviner ni corriger. Si un caractère est caché ou illisible, ne renvoie pas cette plaque. Liste vide s'il n'y a aucune plaque entièrement lisible.";

const schema = z.object({ plates: z.array(z.string()) });

function content(jpeg: Buffer) {
  return [
    { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: jpeg.toString("base64") } },
    { type: "text" as const, text: PROMPT },
  ];
}

function platesOf(output: { plates: string[] } | null | undefined): string[] {
  if (!output) return [];
  return [...new Set(output.plates.map((p) => normalizePlate(p)).filter((p): p is string => Boolean(p)))];
}

/** Lecture rapide (Haiku, sans réflexion) : c'est elle qui rend le scan quasi immédiat. */
async function readFast(jpeg: Buffer) {
  const res = await new Anthropic({ timeout: 20_000, maxRetries: 1 }).beta.messages.parse({
    model: PLATE_FAST_MODEL,
    max_tokens: 300,
    thinking: { type: "disabled" },
    output_config: { effort: "low", format: betaZodOutputFormat(schema) },
    messages: [{ role: "user", content: content(jpeg) }],
  });
  // Haiku 5.5 : 0,10 $ / 0,50 $ par million de jetons (≈ 0,92 € le dollar).
  const costMicros = Math.round(((res.usage.input_tokens * 0.1 + res.usage.output_tokens * 0.5) / 1e6) * 0.92 * 1e6);
  return { plates: res.stop_reason === "refusal" ? [] : platesOf(res.parsed_output), costMicros };
}

/** Lecture approfondie (modèle principal) : seulement quand la lecture rapide n'a rien trouvé sur une photo choisie. */
async function readThorough(jpeg: Buffer) {
  const res = await new Anthropic({ timeout: 20_000, maxRetries: 1 }).beta.messages.parse({
    model: VISION_MODEL,
    max_tokens: 2000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(schema) },
    messages: [{ role: "user", content: content(jpeg) }],
  });
  const costMicros = Math.round(((res.usage.input_tokens * 4 + res.usage.output_tokens * 20) / 1e6) * 0.92 * 1e6);
  return { plates: res.stop_reason === "refusal" ? [] : platesOf(res.parsed_output), costMicros };
}

/**
 * Lecture de plaque par Claude, à partir d'une image de la caméra ou d'une photo.
 * Bien plus fiable que l'OCR du téléphone au soleil, à l'ombre ou de biais.
 * Aucune « correction » de caractère : une plaque douteuse n'est pas renvoyée.
 * `thorough` : si la lecture rapide ne trouve rien, on relit avec le modèle principal
 * (photo prise exprès ou bouton « Lire » ; pas pendant le scan automatique).
 * null : IA non configurée (l'appli garde alors la lecture dans le téléphone).
 */
export async function readPlateWithAi(image: Buffer, opts: { thorough?: boolean } = {}): Promise<{ plates: string[]; costMicros: number } | null> {
  if (services.ai !== "live" || !env.ANTHROPIC_API_KEY) return null;
  const jpeg = await sharp(image).rotate().resize(1280, 1280, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  const fast = await readFast(jpeg).catch((e) => {
    console.warn(`[scan] lecture rapide : ${(e as Error).message}`);
    return { plates: [] as string[], costMicros: 0 };
  });
  if (fast.plates.length > 0 || !opts.thorough) return fast;
  const deep = await readThorough(jpeg);
  return { plates: deep.plates, costMicros: fast.costMicros + deep.costMicros };
}
