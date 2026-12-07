import { z } from "zod";

/** Règles de garage : stockées en base (GarageRule), contrôlées après chaque génération et chaque modification. */

export const ruleConfigSchemas = {
  FORBIDDEN_PHRASE: z.object({ phrases: z.array(z.string().min(1)).min(1), label: z.string().optional() }),
  REQUIRED_PHRASE: z.object({ phrases: z.array(z.string().min(1)).min(1), label: z.string().optional() }),
  STRIKE_PRICE_FORMAT: z.object({ format: z.string().includes("{prix}").includes("{ancien_prix}") }),
  SAME_TEXT_ALL_CHANNELS: z.object({ channels: z.array(z.string()).min(2) }),
} as const;

export type RuleKind = keyof typeof ruleConfigSchemas;
export type RuleConfig<K extends RuleKind> = z.infer<(typeof ruleConfigSchemas)[K]>;

export type Rule = {
  [K in RuleKind]: { id?: string; kind: K; config: RuleConfig<K>; enabled?: boolean };
}[RuleKind];

export function parseRule(input: { id?: string; kind: string; config: unknown; enabled?: boolean }): Rule {
  const kind = input.kind as RuleKind;
  const schema = ruleConfigSchemas[kind];
  if (!schema) throw new Error(`Type de règle inconnu : ${input.kind}`);
  return { id: input.id, kind, config: schema.parse(input.config), enabled: input.enabled ?? true } as Rule;
}

export interface Violation {
  ruleId?: string;
  kind: RuleKind;
  message: string;
  /** Passage fautif, tel qu'il apparaît dans le texte. */
  match?: string;
  index?: number;
}

/**
 * Minuscules et sans accents, caractère par caractère : la longueur est conservée,
 * donc un indice trouvé dans le texte normalisé vaut dans le texte d'origine.
 */
export function foldForSearch(s: string): string {
  let out = "";
  for (const ch of s) {
    const base = ch.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    out += base.length === ch.length ? base : ch.toLowerCase().slice(0, ch.length).padEnd(ch.length, " ");
  }
  return out;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Mot ou expression entière, au singulier ou au pluriel : « garantie » attrape « Garanties », pas « garanti ». */
function phraseRegex(phrase: string): RegExp {
  const body = foldForSearch(phrase.trim()).split(/\s+/).map(escape).join("\\s+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${body}s?(?![\\p{L}\\p{N}])`, "gu");
}

export function findPhrase(text: string, phrase: string): { index: number; match: string }[] {
  const folded = foldForSearch(text);
  return [...folded.matchAll(phraseRegex(phrase))].map((m) => ({
    index: m.index!,
    match: text.slice(m.index!, m.index! + m[0].length),
  }));
}

export interface CheckContext {
  /** Prix barré renseigné : la ligne prix doit suivre le format du garage. */
  expectedStrikePriceLine?: string;
  /** Textes par canal, pour la règle « même texte partout ». */
  channelTexts?: Record<string, string>;
}

export function checkRules(text: string, rules: Rule[], ctx: CheckContext = {}): Violation[] {
  const out: Violation[] = [];
  for (const rule of rules) {
    if (rule.enabled === false) continue;
    switch (rule.kind) {
      case "FORBIDDEN_PHRASE":
        for (const phrase of rule.config.phrases) {
          for (const hit of findPhrase(text, phrase)) {
            out.push({
              ruleId: rule.id,
              kind: rule.kind,
              message: rule.config.label ?? `Expression interdite : « ${phrase} »`,
              ...hit,
            });
          }
        }
        break;
      case "REQUIRED_PHRASE": {
        const normalized = text.replace(/\s+/g, " ");
        for (const phrase of rule.config.phrases) {
          if (!normalized.includes(phrase.replace(/\s+/g, " "))) {
            out.push({ ruleId: rule.id, kind: rule.kind, message: rule.config.label ?? `Mention obligatoire absente : « ${phrase} »` });
          }
        }
        break;
      }
      case "STRIKE_PRICE_FORMAT":
        if (ctx.expectedStrikePriceLine && !text.includes(ctx.expectedStrikePriceLine)) {
          out.push({ ruleId: rule.id, kind: rule.kind, message: `Le prix barré doit s’écrire : ${ctx.expectedStrikePriceLine}` });
        }
        break;
      case "SAME_TEXT_ALL_CHANNELS": {
        const texts = rule.config.channels.map((c) => ctx.channelTexts?.[c]).filter((t): t is string => t !== undefined);
        if (texts.length > 1 && texts.some((t) => t !== texts[0])) {
          out.push({ ruleId: rule.id, kind: rule.kind, message: "Le texte doit être identique sur Instagram et Facebook." });
        }
        break;
      }
    }
  }
  return out.sort((a, b) => (a.index ?? Infinity) - (b.index ?? Infinity));
}

/** Format de la ligne prix barré, rempli avec les prix. */
export function strikePriceFormat(rules: Rule[]): string | undefined {
  const r = rules.find((x) => x.kind === "STRIKE_PRICE_FORMAT" && x.enabled !== false);
  return r?.kind === "STRIKE_PRICE_FORMAT" ? r.config.format : undefined;
}
