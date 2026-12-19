import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { VisualLabels } from "@/domain/render/labels";
import { checkRules, type Rule } from "@/domain/text/rules";
import { env, services } from "@/lib/env";

export const TEXT_MODEL = "claude-opus-5-5";

export interface HookResult {
  hook: string;
  provider: string;
  costMicros: number;
}

/** Accroches de démonstration : déterministes, sans aucune promesse interdite. */
const DEMO_HOOKS = [
  "Une voiture bien entretenue, prête à prendre la route !",
  "Idéale au quotidien, économique et agréable à conduire.",
  "Un bon plan à saisir rapidement !",
  "Confortable, fiable et prête à partir.",
];

function demoHook(l: VisualLabels): string {
  const seed = [...l.title].reduce((a, c) => a + c.charCodeAt(0), 0);
  return DEMO_HOOKS[seed % DEMO_HOOKS.length]!;
}

/**
 * L'accroche (seule ligne rédigée par l'IA, chez Pop Car) : une phrase courte et positive.
 * Contrôlée par les règles du garage ; si elle enfreint une règle après deux essais,
 * on prend une accroche neutre plutôt que de publier un texte fautif.
 */
export async function writeHook(l: VisualLabels, rules: Rule[], forbiddenHint: string[]): Promise<HookResult> {
  if (services.ai !== "live" || !env.ANTHROPIC_API_KEY) return { hook: demoHook(l), provider: "demo", costMicros: 0 };

  const client = new Anthropic({ timeout: 30_000, maxRetries: 1 });
  const schema = z.object({ accroche: z.string() });
  let costMicros = 0;
  const facts = [l.title, l.version, l.year && `année ${l.year}`, l.km, l.energy, l.gearbox && `boîte ${l.gearbox.toLowerCase()}`]
    .filter(Boolean)
    .join(", ");
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await client.beta.messages
      .parse({
      model: TEXT_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(schema) },
      system:
        "Tu écris l'accroche d'une annonce de voiture d'occasion pour un petit garage de La Réunion. " +
        "Une seule phrase en français, 12 mots au plus, positive et concrète, sans émoji, sans prix ni chiffre, " +
        "sans superlatif invérifiable. N'invente aucun équipement, aucune couleur et aucune garantie. " +
        `Mots interdits : ${forbiddenHint.join(", ") || "aucun"}.`,
      messages: [{ role: "user", content: `Voiture : ${facts}.` }],
      })
      .catch((e: Error) => {
        console.warn(`[texte] accroche IA indisponible : ${e.message}`);
        return null;
      });
    if (!res) break;
    costMicros += Math.round(((res.usage.input_tokens * 4 + res.usage.output_tokens * 20) / 1e6) * 0.92 * 1e6);
    const hook = res.stop_reason === "refusal" ? null : res.parsed_output?.accroche.trim().replace(/^["«\s]+|["»\s]+$/g, "");
    if (hook && checkRules(hook, rules.filter((r) => r.kind === "FORBIDDEN_PHRASE")).length === 0) {
      return { hook, provider: TEXT_MODEL, costMicros };
    }
  }
  return { hook: demoHook(l), provider: TEXT_MODEL, costMicros };
}
