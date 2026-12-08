/** Mise en forme des libellés SIV (souvent en majuscules, avec la génération) pour l'annonce. */

/** Modèles à la casse particulière. La clé est en majuscules, sans génération. */
const STYLED_MODELS: Record<string, string> = {
  I10: "i10",
  I20: "i20",
  I30: "i30",
  IX20: "ix20",
  IX35: "ix35",
  "UP!": "up!",
  UP: "up!",
  "E-208": "e-208",
  "E-2008": "e-2008",
  "C-HR": "C-HR",
  "T-ROC": "T-ROC",
  "T-CROSS": "T-CROSS",
};

/** Suffixes de génération ajoutés par les bases SIV : « CLIO 5 », « I10 III », « 208 II », « I 10 - 3 ». */
const GENERATION = /\s+(?:-\s+)?(?:[IVX]{1,4}|[2-9])$/;

export function cleanModel(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let m = raw.trim().toUpperCase();
  // Un modèle purement numérique (208, 3008) garde son nom ; seule une génération séparée par un espace est retirée.
  // « DS 3 » ou « C 3 » ne perdent pas leur chiffre : il reste au moins trois caractères.
  if (GENERATION.test(m) && m.replace(GENERATION, "").length > 2) m = m.replace(GENERATION, "");
  // « I 10 » → « i10 » : seulement pour les modèles connus, « DS 3 » garde son espace.
  const compact = m.replace(/\s+/g, "");
  return STYLED_MODELS[m] ?? STYLED_MODELS[compact] ?? m;
}

/** Sigles moteur à la casse du constructeur. */
const ENGINE_TOKENS: Record<string, string> = {
  TCE: "TCe",
  DCI: "dCi",
  BLUEDCI: "Blue dCi",
  HDI: "HDi",
  BLUEHDI: "BlueHDi",
  PURETECH: "PureTech",
  VTI: "VTi",
  THP: "THP",
  TSI: "TSI",
  TFSI: "TFSI",
  TDI: "TDI",
  MPI: "MPi",
  CRDI: "CRDi",
  "T-GDI": "T-GDi",
  ECOBOOST: "EcoBoost",
  HYBRID: "Hybrid",
  "E-TECH": "E-Tech",
  CH: "ch",
  "START/STOP": "Start/Stop",
  "S&S": "S&S",
  BVA: "BVA",
  BVM: "BVM",
  DSG: "DSG",
  CVT: "CVT",
  EDC: "EDC",
};

/** Finitions courantes avec leurs accents (les bases SIV n'en ont pas). */
const TRIM_WORDS: Record<string, string> = {
  EQUILIBRE: "Équilibre",
  EVOLUTION: "Évolution",
  ICONIC: "Iconic",
  INTENS: "Intens",
  ZEN: "Zen",
  LIFE: "Life",
  BUSINESS: "Business",
  LIMITED: "Limited",
  INITIA: "Initia",
  ECO: "Eco",
  EDITION: "Edition",
  ACTIVE: "Active",
  ALLURE: "Allure",
  STYLE: "Style",
  FEEL: "Feel",
  SHINE: "Shine",
  ELEGANCE: "Élégance",
  PREMIUM: "Premium",
  DYNAMIC: "Dynamic",
  DESIGN: "Design",
  CHIC: "Chic",
};

const titleCase = (w: string) => (w.length <= 2 || /\d/.test(w) ? w : w[0] + w.slice(1).toLowerCase());

/**
 * Découpe le libellé commercial (« 1.0 TCE 90 EQUILIBRE ») en motorisation (« 1.0 TCe 90 »)
 * et finition (« Équilibre ») : la motorisation est la partie technique de tête, la finition le reste.
 * Le vendeur corrige si besoin : les bases SIV se trompent parfois de finition.
 */
export function splitCommercialName(raw: string | undefined): { engine?: string; trim?: string } {
  if (!raw) return {};
  const words = raw.trim().split(/\s+/);
  const isTechnical = (w: string) => /\d/.test(w) || w.toUpperCase() in ENGINE_TOKENS;
  let i = 0;
  while (i < words.length && isTechnical(words[i]!)) i++;
  const engine = words
    .slice(0, i)
    .map((w) => ENGINE_TOKENS[w.toUpperCase()] ?? w)
    .join(" ");
  const trim = words
    .slice(i)
    .map((w) => TRIM_WORDS[w.toUpperCase()] ?? titleCase(w))
    .join(" ");
  return { engine: engine || undefined, trim: trim || undefined };
}
