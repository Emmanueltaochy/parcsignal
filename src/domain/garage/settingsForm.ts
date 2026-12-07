import { z } from "zod";
import type { Rule } from "@/domain/text/rules";
import { unknownVariables } from "@/domain/text/template";

/** Formulaire « Réglages du garage » : validation partagée entre le navigateur (aperçu) et le serveur. */

const lines = z
  .string()
  .default("")
  .transform((s) =>
    s
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean),
  );

const text = (max: number) => z.string().trim().max(max).default("");

export const settingsFormSchema = z
  .object({
    name: z.string().trim().min(1, "Nom obligatoire").max(80),
    city: z.string().trim().min(1, "Ville obligatoire").max(80),
    postalAddress: text(200),
    phone: text(30),
    wazeQuery: text(80),
    accessDirections: text(600),
    openingHours: lines,
    openingHoursShort: text(120),
    fixedMentions: lines,
    template: z.string().trim().min(1, "Le gabarit est vide").max(4000),
    forbidden: lines,
    required: lines,
    strikeFormat: text(200),
    sameText: z.boolean(),
    instagram: z.boolean(),
    facebook: z.boolean(),
    maskPlates: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const unknown = unknownVariables(v.template);
    if (unknown.length) {
      ctx.addIssue({
        code: "custom",
        path: ["template"],
        message: `Variable inconnue : ${unknown.map((u) => `{${u}}`).join(", ")}`,
      });
    }
    if (v.strikeFormat && !(v.strikeFormat.includes("{prix}") && v.strikeFormat.includes("{ancien_prix}"))) {
      ctx.addIssue({
        code: "custom",
        path: ["strikeFormat"],
        message: "Le format doit contenir {prix} et {ancien_prix}",
      });
    }
  });

export type SettingsFormInput = z.input<typeof settingsFormSchema>;
export type SettingsFormValues = z.output<typeof settingsFormSchema>;

export function formDataToInput(fd: FormData): SettingsFormInput {
  const s = (k: string) => String(fd.get(k) ?? "");
  const b = (k: string) => fd.get(k) === "on";
  return {
    name: s("name"),
    city: s("city"),
    postalAddress: s("postalAddress"),
    phone: s("phone"),
    wazeQuery: s("wazeQuery"),
    accessDirections: s("accessDirections"),
    openingHours: s("openingHours"),
    openingHoursShort: s("openingHoursShort"),
    fixedMentions: s("fixedMentions"),
    template: s("template"),
    forbidden: s("forbidden"),
    required: s("required"),
    strikeFormat: s("strikeFormat"),
    sameText: b("sameText"),
    instagram: b("instagram"),
    facebook: b("facebook"),
    maskPlates: b("maskPlates"),
  };
}

/** Règles typées à partir du formulaire. */
export function rulesFromForm(v: Pick<SettingsFormValues, "forbidden" | "required" | "strikeFormat" | "sameText">): Rule[] {
  const rules: Rule[] = [];
  if (v.forbidden.length) rules.push({ kind: "FORBIDDEN_PHRASE", config: { phrases: v.forbidden } });
  if (v.required.length) rules.push({ kind: "REQUIRED_PHRASE", config: { phrases: v.required } });
  if (v.strikeFormat) rules.push({ kind: "STRIKE_PRICE_FORMAT", config: { format: v.strikeFormat } });
  if (v.sameText) rules.push({ kind: "SAME_TEXT_ALL_CHANNELS", config: { channels: ["INSTAGRAM_FEED", "FACEBOOK_FEED"] } });
  return rules;
}

/** Valeurs du formulaire à partir des règles en base (une seule règle de chaque type). */
export function formFromRules(rules: Rule[]) {
  const phrases = (k: "FORBIDDEN_PHRASE" | "REQUIRED_PHRASE") =>
    rules.flatMap((r) => (r.kind === k && r.enabled !== false ? r.config.phrases : []));
  const strike = rules.find((r) => r.kind === "STRIKE_PRICE_FORMAT");
  return {
    forbidden: phrases("FORBIDDEN_PHRASE").join("\n"),
    required: phrases("REQUIRED_PHRASE").join("\n"),
    strikeFormat: strike?.kind === "STRIKE_PRICE_FORMAT" ? strike.config.format : "",
    sameText: rules.some((r) => r.kind === "SAME_TEXT_ALL_CHANNELS" && r.enabled !== false),
  };
}
