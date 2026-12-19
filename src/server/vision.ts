import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { ViewDef } from "@/domain/garage/settings";
import { env, services } from "@/lib/env";

export interface VisionResult {
  /** Vue reconnue, ou null si l'IA n'a rien conclu (démo, refus, autre chose qu'une vue du garage). */
  view: string | null;
  confidence: number | null;
  /** Défaut de qualité à signaler au vendeur, en français. */
  warning: string | null;
  provider: string;
  costMicros: number;
}

export interface VisionClassifier {
  classify(input: { jpeg: Buffer; views: ViewDef[]; declaredView: string | null }): Promise<VisionResult>;
}

/** Démo : aucune analyse, on fait confiance à la vue choisie par le vendeur. */
export class DemoVisionClassifier implements VisionClassifier {
  async classify({ declaredView }: { declaredView: string | null }): Promise<VisionResult> {
    return { view: declaredView, confidence: null, warning: null, provider: "demo", costMicros: 0 };
  }
}

const ISSUES = {
  none: null,
  blurry: "la photo est floue.",
  too_dark: "la photo est trop sombre.",
  car_cut_off: "la voiture est coupée.",
  not_a_car: "on ne voit pas la voiture.",
} as const;

export const VISION_MODEL = "claude-opus-5-5";
/** Tarif public du modèle, en dollars par million de jetons. */
const PRICE_PER_MTOK = { input: 4, output: 20 };
/** Conversion approximative pour le suivi des coûts (en micro-euros). */
const USD_TO_EUR = 0.92;

const SYSTEM = `Tu contrôles les photos d'annonces de voitures d'occasion prises par un vendeur de garage.
On te donne une photo et la liste des vues attendues par le garage (identifiant : description).
Réponds avec la vue qui correspond le mieux à la photo ("other" si aucune), ta confiance entre 0 et 1,
et le défaut de qualité le plus gênant pour une annonce ("none" s'il n'y en a pas).
Gauche et droite s'entendent du point de vue du conducteur assis dans la voiture :
une vue « avant gauche » montre l'avant et le flanc côté conducteur.`;

/** Production : Claude regarde une miniature (480 px suffit et coûte peu). */
export class ClaudeVisionClassifier implements VisionClassifier {
  private readonly client = new Anthropic({ timeout: 60_000, maxRetries: 1 });

  async classify({ jpeg, views }: { jpeg: Buffer; views: ViewDef[]; declaredView: string | null }): Promise<VisionResult> {
    const ids = views.map((v) => v.id);
    const schema = z.object({
      view: z.enum([...(ids as [string, ...string[]]), "other"]),
      confidence: z.number(),
      issue: z.enum(Object.keys(ISSUES) as [keyof typeof ISSUES, ...(keyof typeof ISSUES)[]]),
    });
    const list = views.map((v) => `- ${v.id} : ${v.label}${v.hint ? ` (${v.hint})` : ""}`).join("\n");

    const response = await this.client.beta.messages.parse({
      model: VISION_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(schema) },
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: jpeg.toString("base64") } },
            { type: "text", text: `Vues attendues :\n${list}` },
          ],
        },
      ],
    });

    const usage = response.usage;
    const usd = (usage.input_tokens * PRICE_PER_MTOK.input + usage.output_tokens * PRICE_PER_MTOK.output) / 1e6;
    const costMicros = Math.round(usd * USD_TO_EUR * 1e6);
    const out = response.stop_reason === "refusal" ? null : response.parsed_output;
    if (!out) return { view: null, confidence: null, warning: null, provider: VISION_MODEL, costMicros };
    return {
      view: out.view === "other" ? null : out.view,
      confidence: Math.min(1, Math.max(0, out.confidence)),
      warning: ISSUES[out.issue],
      provider: VISION_MODEL,
      costMicros,
    };
  }
}

let instance: VisionClassifier | undefined;
export function visionClassifier(): VisionClassifier {
  instance ??= services.ai === "live" && env.ANTHROPIC_API_KEY ? new ClaudeVisionClassifier() : new DemoVisionClassifier();
  return instance;
}
