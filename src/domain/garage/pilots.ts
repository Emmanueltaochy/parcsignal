/**
 * Conversion des fiches garage fournies par les pilotes (samples/<garage>/garage.json)
 * vers le modèle ParcSignal : gabarit au vocabulaire commun, règles typées.
 * Utilisé par le seed et par les tests de non-régression.
 */
import type { Rule } from "@/domain/text/rules";
import type { GarageFacts } from "@/domain/text/template";

export interface PilotGarageJson {
  nom: string;
  gabarit_texte: string;
  waze?: string;
  acces?: string;
  adresse?: string;
  telephone?: string;
  horaires: string[];
  mentions_fixes?: string[];
  regles: {
    expressions_interdites?: string[];
    mentions_obligatoires?: string[];
    prix_barre_format?: string;
    texte_instagram_identique_facebook?: boolean;
    ne_pas_mentionner?: string[];
  };
}

/** Le gabarit Pop Car appelle {finition} la version complète (« 1.0 67 ECO Initia ») : on la renomme {version}. */
export function normalizeTemplate(slug: string, raw: string): string {
  return slug === "pop-car" ? raw.replaceAll("{finition}", "{version}") : raw;
}

export function pilotRules(json: PilotGarageJson): Rule[] {
  const r = json.regles;
  const rules: Rule[] = [];
  // « Ne pas mentionner la garantie » devient une expression interdite comme les autres.
  const forbidden = [...(r.expressions_interdites ?? [])];
  if (r.ne_pas_mentionner?.some((x) => x.startsWith("garantie")) && !forbidden.includes("garantie")) {
    forbidden.push("garantie");
  }
  if (forbidden.length) rules.push({ kind: "FORBIDDEN_PHRASE", config: { phrases: forbidden } });
  if (r.mentions_obligatoires?.length) {
    rules.push({ kind: "REQUIRED_PHRASE", config: { phrases: r.mentions_obligatoires } });
  }
  if (r.prix_barre_format) {
    rules.push({ kind: "STRIKE_PRICE_FORMAT", config: { format: r.prix_barre_format } });
  }
  if (r.texte_instagram_identique_facebook) {
    rules.push({ kind: "SAME_TEXT_ALL_CHANNELS", config: { channels: ["INSTAGRAM_FEED", "FACEBOOK_FEED"] } });
  }
  return rules;
}

export function pilotGarageFacts(json: PilotGarageJson): GarageFacts {
  return {
    name: json.nom,
    wazeQuery: json.waze,
    accessDirections: json.acces,
    postalAddress: json.adresse,
    phone: json.telephone,
    openingHours: json.horaires,
    fixedMentions: json.mentions_fixes ?? json.regles.mentions_obligatoires ?? [],
  };
}
