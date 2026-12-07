import {
  ENERGY_LABELS,
  GEARBOX_LABELS,
  formatDateFr,
  formatPriceEur,
  formatThousands,
  versionLabel,
  type VehicleFacts,
} from "@/domain/vehicle/facts";

/** Ce que le gabarit sait du garage. */
export interface GarageFacts {
  name: string;
  wazeQuery?: string | null;
  accessDirections?: string | null;
  openingHours: string[];
  phone?: string | null;
  postalAddress?: string | null;
  fixedMentions: string[];
}

/** Champs rédigés par l'IA (ex. l'accroche Pop Car). Tout le reste est rempli par le code. */
export type AiFields = Partial<Record<"accroche", string>>;

/**
 * Vocabulaire des gabarits. Un gabarit de garage ne peut utiliser que ces variables :
 * une faute de frappe est signalée à l'enregistrement, jamais publiée.
 */
export const TEMPLATE_VARIABLES = {
  MARQUE: "Marque en majuscules (RENAULT)",
  MODELE: "Modèle tel que saisi (CLIO, i10)",
  version: "Motorisation + finition (TCe 90 Équilibre)",
  motorisation: "Motorisation (TCe 90)",
  finition: "Finition (Équilibre)",
  annee: "Année (2022)",
  mec: "1re mise en circulation (05/10/2022)",
  km: "Kilométrage (95 128)",
  energie: "Énergie (Essence)",
  boite: "manuelle ou automatique",
  rapports: "« (6 rapports) » si connu, sinon rien",
  places: "Nombre de places",
  ch: "Puissance en ch",
  cv: "Puissance fiscale",
  prix: "Prix (10 900)",
  ancien_prix: "Prix barré (12 900)",
  mentions_fixes: "Mentions fixes du garage, une par ligne",
  waze: "Recherche Waze",
  acces: "Indications d'accès",
  horaires: "Horaires, une ligne par période",
  telephone: "Téléphone",
  adresse: "Adresse postale",
  garage: "Nom du garage",
  accroche: "Phrase d'accroche rédigée par l'IA",
} as const;

export type TemplateVariable = keyof typeof TEMPLATE_VARIABLES;

/** Variables qui peuvent légitimement être vides. */
const OPTIONAL: ReadonlySet<TemplateVariable> = new Set(["rapports", "finition", "ancien_prix"]);

const PLACEHOLDER = /\{([^{}\s]+)\}/gu;

export function buildVariables(
  v: VehicleFacts,
  g: GarageFacts,
  ai: AiFields = {},
): Partial<Record<TemplateVariable, string>> {
  const s = (x: unknown) => (x === null || x === undefined || x === "" ? undefined : String(x));
  return {
    MARQUE: s(v.make?.toUpperCase()),
    MODELE: s(v.model),
    version: versionLabel(v),
    motorisation: s(v.engine),
    finition: s(v.trim),
    annee: s(v.year),
    mec: v.firstRegistration ? formatDateFr(v.firstRegistration) : undefined,
    km: v.mileage != null ? formatThousands(v.mileage) : undefined,
    energie: v.energy ? ENERGY_LABELS[v.energy] : undefined,
    boite: v.gearbox ? GEARBOX_LABELS[v.gearbox] : undefined,
    rapports: v.gears ? ` (${v.gears} rapports)` : "",
    places: s(v.seats),
    ch: s(v.powerHp),
    cv: s(v.fiscalPower),
    prix: v.priceCents != null ? formatPriceEur(v.priceCents) : undefined,
    ancien_prix: v.strikePriceCents != null ? formatPriceEur(v.strikePriceCents) : undefined,
    mentions_fixes: g.fixedMentions.length ? g.fixedMentions.join("\n") : undefined,
    waze: s(g.wazeQuery),
    acces: s(g.accessDirections),
    horaires: g.openingHours.length ? g.openingHours.join("\n") : undefined,
    telephone: s(g.phone),
    adresse: s(g.postalAddress),
    garage: s(g.name),
    accroche: s(ai.accroche?.trim()),
  };
}

export interface RenderResult {
  text: string;
  /** Variables requises sans valeur : la fiche est incomplète. */
  missing: TemplateVariable[];
}

/** Variables du gabarit absentes du vocabulaire (fautes de frappe). */
export function unknownVariables(template: string): string[] {
  const out = new Set<string>();
  for (const [, name] of template.matchAll(PLACEHOLDER)) {
    if (!(name! in TEMPLATE_VARIABLES)) out.add(name!);
  }
  return [...out];
}

export function usedVariables(template: string): TemplateVariable[] {
  return [...new Set([...template.matchAll(PLACEHOLDER)].map((m) => m[1] as TemplateVariable))].filter(
    (n) => n in TEMPLATE_VARIABLES,
  );
}

export interface RenderOptions {
  /** Format de ligne prix quand un prix barré existe, ex. « 💰 {prix} € au lieu de {ancien_prix} € ». */
  strikePriceFormat?: string;
}

export function renderTemplate(
  template: string,
  vars: Partial<Record<TemplateVariable, string>>,
  opts: RenderOptions = {},
): RenderResult {
  let tpl = template.replace(/\r\n/g, "\n");

  // Prix barré : la première ligne qui affiche {prix} est remplacée par le format du garage.
  if (opts.strikePriceFormat && vars.ancien_prix) {
    const lines = tpl.split("\n");
    const i = lines.findIndex((l) => l.includes("{prix}"));
    if (i >= 0) lines[i] = opts.strikePriceFormat;
    tpl = lines.join("\n");
  }

  const missing = new Set<TemplateVariable>();
  const text = tpl.replace(PLACEHOLDER, (whole, name: string) => {
    if (!(name in TEMPLATE_VARIABLES)) return whole; // laissé visible : signalé par unknownVariables
    const key = name as TemplateVariable;
    const value = vars[key];
    if (value === undefined) {
      if (!OPTIONAL.has(key)) missing.add(key);
      return "";
    }
    return value;
  });
  return { text: text.trim(), missing: [...missing] };
}
