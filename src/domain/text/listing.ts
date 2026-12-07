import type { VehicleFacts } from "@/domain/vehicle/facts";
import { buildVariables, renderTemplate, type AiFields, type GarageFacts, type TemplateVariable } from "./template";
import { checkRules, strikePriceFormat, type Rule, type Violation } from "./rules";

export interface ListingInput {
  template: string;
  rules: Rule[];
  vehicle: VehicleFacts;
  garage: GarageFacts;
  ai?: AiFields;
}

export interface ListingResult {
  text: string;
  missing: TemplateVariable[];
  violations: Violation[];
  /** Publiable seulement sans champ manquant ni règle enfreinte. */
  ok: boolean;
}

/** Texte d'annonce : gabarit rempli par le code, puis contrôle des règles du garage. */
export function buildListing({ template, rules, vehicle, garage, ai }: ListingInput): ListingResult {
  const vars = buildVariables(vehicle, garage, ai);
  const format = strikePriceFormat(rules);
  const { text, missing } = renderTemplate(template, vars, { strikePriceFormat: format });
  return { text, missing, ...finish(text, rules, vars, format, missing) };
}

/** Contrôle d'un texte modifié à la main par le vendeur. */
export function checkEditedListing(
  text: string,
  { rules, vehicle, garage }: Omit<ListingInput, "template" | "ai">,
): Pick<ListingResult, "violations" | "ok"> {
  const vars = buildVariables(vehicle, garage);
  return finish(text, rules, vars, strikePriceFormat(rules), []);
}

function finish(
  text: string,
  rules: Rule[],
  vars: Partial<Record<TemplateVariable, string>>,
  format: string | undefined,
  missing: TemplateVariable[],
) {
  const expectedStrikePriceLine =
    format && vars.ancien_prix ? renderTemplate(format, vars).text : undefined;
  const violations = checkRules(text, rules, { expectedStrikePriceLine });
  return { violations, ok: violations.length === 0 && missing.length === 0 };
}
