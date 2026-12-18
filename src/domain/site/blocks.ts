/**
 * Pages personnalisées du site vitrine : une page est une suite de blocs déjà dessinés.
 * Le garage choisit les blocs et écrit ses textes ; la mise en page, elle, est fixée :
 * chaque page reste belle, quoi qu'on y mette.
 */

export type FieldKind = "text" | "textarea" | "image" | "select";

export interface Field {
  name: string;
  label: string;
  kind: FieldKind;
  max?: number;
  options?: { value: string; label: string }[];
  hint?: string;
}

export interface ListSpec {
  label: string;
  max: number;
  fields: Field[];
}

export interface BlockSpec {
  type: string;
  name: string;
  hint: string;
  fields: Field[];
  list?: ListSpec;
}

const CTA_OPTIONS = [
  { value: "stock", label: "Voir le stock" },
  { value: "appel", label: "Appeler" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "contact", label: "Être rappelé" },
];

const t = (name: string, label: string, max = 120, hint?: string): Field => ({ name, label, kind: "text", max, hint });
const ta = (name: string, label: string, max = 1500): Field => ({ name, label, kind: "textarea", max });
const img = (name = "image", label = "Photo"): Field => ({ name, label, kind: "image" });

export const BLOCKS: BlockSpec[] = [
  {
    type: "hero",
    name: "Grande photo d’ouverture",
    hint: "Photo plein écran, grand titre, bouton.",
    fields: [t("title", "Titre", 90), ta("text", "Sous-titre", 300), img(), { name: "cta", label: "Bouton", kind: "select", options: CTA_OPTIONS }],
  },
  {
    type: "textImage",
    name: "Texte et photo",
    hint: "Présentez le garage, l’équipe, un service.",
    fields: [
      t("kicker", "Petit titre", 40),
      t("title", "Titre", 90),
      ta("text", "Texte", 1500),
      img(),
      { name: "side", label: "Photo", kind: "select", options: [{ value: "droite", label: "À droite" }, { value: "gauche", label: "À gauche" }] },
    ],
  },
  {
    type: "features",
    name: "Atouts",
    hint: "Jusqu’à 6 points forts, numérotés.",
    fields: [t("title", "Titre", 90)],
    list: { label: "Atout", max: 6, fields: [t("title", "Titre", 60), ta("text", "Texte", 300)] },
  },
  {
    type: "stats",
    name: "Chiffres clés",
    hint: "Bandeau de chiffres. {stock} = nombre de VO disponibles.",
    fields: [],
    list: { label: "Chiffre", max: 4, fields: [t("value", "Chiffre", 12), t("label", "Légende", 40)] },
  },
  {
    type: "reviews",
    name: "Avis clients",
    hint: "Recopiez de vrais avis (Google, Facebook), avec l’accord des clients.",
    fields: [t("title", "Titre", 90)],
    list: {
      label: "Avis",
      max: 6,
      fields: [t("name", "Prénom et initiale", 40), ta("text", "Avis", 400), { name: "stars", label: "Note", kind: "select", options: [{ value: "5", label: "5 étoiles" }, { value: "4", label: "4 étoiles" }] }],
    },
  },
  {
    type: "faq",
    name: "Questions fréquentes",
    hint: "Les réponses aux questions qu’on vous pose au téléphone.",
    fields: [t("title", "Titre", 90)],
    list: { label: "Question", max: 8, fields: [t("q", "Question", 140), ta("a", "Réponse", 800)] },
  },
  {
    type: "gallery",
    name: "Galerie photos",
    hint: "Le parc, l’atelier, les livraisons.",
    fields: [t("title", "Titre", 90)],
    list: { label: "Photo", max: 9, fields: [img("image", "Photo"), t("caption", "Légende", 80)] },
  },
  {
    type: "stock",
    name: "Derniers arrivages",
    hint: "Les VO en ligne, mis à jour tout seuls.",
    fields: [t("title", "Titre", 90), { name: "count", label: "Nombre", kind: "select", options: [{ value: "3", label: "3 véhicules" }, { value: "6", label: "6 véhicules" }] }],
  },
  {
    type: "cta",
    name: "Appel à l’action",
    hint: "Bandeau qui invite à appeler ou écrire.",
    fields: [t("title", "Titre", 90), ta("text", "Texte", 300), img("image", "Photo de fond (facultative)")],
  },
  {
    type: "form",
    name: "Formulaire de rappel",
    hint: "Les demandes arrivent dans Prospects.",
    fields: [t("title", "Titre", 90), ta("text", "Texte", 300), t("message", "Message proposé", 200)],
  },
  {
    type: "contact",
    name: "Horaires et accès",
    hint: "Horaires, adresse, itinéraire Waze.",
    fields: [t("title", "Titre", 90)],
  },
];

export const blockSpec = (type: string) => BLOCKS.find((b) => b.type === type);

export interface Block {
  id: string;
  type: string;
  data: Record<string, string>;
  items: Record<string, string>[];
}

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");

function cleanField(f: Field, v: unknown): string {
  if (f.kind === "select") return f.options!.some((o) => o.value === v) ? (v as string) : f.options![0]!.value;
  if (f.kind === "image") return typeof v === "string" && /^garages\/[\w-]+\/site\/[\w.-]+$/.test(v) ? v : "";
  return clip(v, f.max ?? (f.kind === "textarea" ? 1500 : 120));
}

/** Blocs lus depuis la base : tout ce qui ne correspond pas au catalogue est écarté. */
export function parseBlocks(json: unknown): Block[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((raw): Block[] => {
    const r = raw as Partial<Block>;
    const spec = blockSpec(String(r?.type));
    if (!spec || typeof r.id !== "string") return [];
    const data = Object.fromEntries(spec.fields.map((f) => [f.name, cleanField(f, r.data?.[f.name])]));
    const items = spec.list
      ? (Array.isArray(r.items) ? r.items : []).slice(0, spec.list.max).map((it) => Object.fromEntries(spec.list!.fields.map((f) => [f.name, cleanField(f, it?.[f.name])])))
      : [];
    return [{ id: r.id, type: spec.type, data, items }];
  });
}

/** Un élément de liste sans aucun texte ni photo n'est pas affiché. */
export const filledItems = (b: Block) => b.items.filter((it) => Object.entries(it).some(([k, v]) => k !== "stars" && v));

/** Remplace {stock}, {garage} et {ville} dans les textes. */
export function fillTokens(s: string, ctx: { stock: number; garage: string; city: string }): string {
  return s.replace(/\{stock\}/g, String(ctx.stock)).replace(/\{garage\}/g, ctx.garage).replace(/\{ville\}/g, ctx.city);
}

export const HOME_SLUG = "accueil";
const RESERVED = new Set(["p", "api", "admin", "stock", "sitemap", "robots"]);

/** Adresse d'une page : minuscules, chiffres et tirets ; jamais une adresse de fiche VO. */
export function cleanPageSlug(s: string): string | null {
  const slug = s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  if (!slug || RESERVED.has(slug) || /^c[a-z0-9]{20,}$/.test(slug)) return null;
  return slug;
}

// ---------------------------------------------------------------------------------------------
// Modèles de départ : la page naît hors ligne, le garage relit et adapte avant de publier.

type Draft = Omit<Block, "id" | "items"> & { items?: Record<string, string>[] };
const b = (type: string, data: Record<string, string>, items: Record<string, string>[] = []): Draft => ({ type, data, items });

export const PAGE_TEMPLATES: { id: string; name: string; hint: string; slug: string; title: string; blocks: Draft[] }[] = [
  {
    id: "garage",
    name: "Le garage",
    hint: "Votre histoire, l’équipe, vos clients.",
    slug: "le-garage",
    title: "Le garage",
    blocks: [
      b("hero", { title: "{garage}, votre garage à {ville}", text: "Des voitures choisies une par une, préparées avant la vente et présentées sans détour.", cta: "stock" }),
      b("textImage", { kicker: "Notre histoire", title: "Un garage de proximité", text: "Racontez ici comment le garage a commencé, ce qui vous tient à cœur et comment vous choisissez vos véhicules.", side: "droite" }),
      b("stats", {}, [
        { value: "{stock}", label: "véhicules disponibles" },
        { value: "", label: "années d’expérience" },
        { value: "", label: "clients satisfaits" },
      ]),
      b("reviews", { title: "Ils nous ont fait confiance" }),
      b("cta", { title: "Venez les essayer", text: "Passez au garage ou appelez-nous : on vous répond tout de suite." }),
    ],
  },
  {
    id: "financement",
    name: "Financement",
    hint: "Expliquez vos solutions de paiement.",
    slug: "financement",
    title: "Financement",
    blocks: [
      b("hero", { title: "Financer votre voiture", text: "Décrivez ici les solutions que vous proposez, avec vos partenaires.", cta: "contact" }),
      b("features", { title: "Comment ça se passe" }, [
        { title: "Vous choisissez", text: "Le véhicule qui vous plaît, sur place ou sur le site." },
        { title: "On étudie", text: "Votre demande avec vous, sans engagement." },
        { title: "Vous repartez", text: "Une fois l’accord obtenu, au volant de votre voiture." },
      ]),
      b("faq", { title: "Vos questions" }, [{ q: "Quels documents prévoir ?", a: "Indiquez ici la liste des pièces à apporter." }]),
      b("form", { title: "Parlons de votre projet", text: "Laissez vos coordonnées, on vous rappelle.", message: "Bonjour, je souhaite des informations sur le financement." }),
    ],
  },
  {
    id: "reprise",
    name: "Reprise de votre véhicule",
    hint: "Si vous reprenez les véhicules de vos clients.",
    slug: "reprise",
    title: "Reprise de votre véhicule",
    blocks: [
      b("hero", { title: "Votre voiture actuelle nous intéresse", text: "Expliquez ici comment vous estimez les véhicules de vos clients.", cta: "contact" }),
      b("features", { title: "En trois étapes" }, [
        { title: "Vous nous écrivez", text: "Marque, modèle, année et kilométrage." },
        { title: "On regarde ensemble", text: "Au garage, avec vous." },
        { title: "Vous décidez", text: "Sans obligation." },
      ]),
      b("form", { title: "Faites estimer votre véhicule", text: "Indiquez votre véhicule dans le message.", message: "Bonjour, je souhaite faire estimer mon véhicule : " }),
    ],
  },
  {
    id: "contact",
    name: "Contact",
    hint: "Horaires, accès et formulaire.",
    slug: "contact",
    title: "Contact",
    blocks: [
      b("hero", { title: "Passez nous voir", text: "On vous accueille au garage, ou on vous rappelle quand vous voulez.", cta: "appel" }),
      b("contact", { title: "Horaires et accès" }),
      b("form", { title: "Être rappelé", text: "Laissez votre numéro, on vous rappelle rapidement.", message: "Bonjour, pouvez-vous me rappeler ?" }),
    ],
  },
  {
    id: "accueil",
    name: "Blocs de la page d’accueil",
    hint: "Ajoutés sous le stock : chiffres, avis, présentation.",
    slug: HOME_SLUG,
    title: "Accueil",
    blocks: [
      b("stats", {}, [{ value: "{stock}", label: "véhicules disponibles" }]),
      b("textImage", { kicker: "Le garage", title: "Bienvenue chez {garage}", text: "Présentez le garage en quelques lignes.", side: "droite" }),
      b("reviews", { title: "Avis clients" }),
    ],
  },
  { id: "vide", name: "Page vide", hint: "Partez de zéro, bloc par bloc.", slug: "nouvelle-page", title: "Nouvelle page", blocks: [b("hero", { title: "", text: "", cta: "stock" })] },
];

export function newBlockId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** Blocs d'un modèle, nettoyés comme ceux lus en base. */
export function templateBlocks(id: string): Block[] {
  const tpl = PAGE_TEMPLATES.find((p) => p.id === id);
  return parseBlocks((tpl?.blocks ?? []).map((d) => ({ ...d, id: newBlockId() })));
}

/** Un bloc envoyé par l'éditeur (FormData à plat : champ, item.N.champ). */
export function blockFromForm(type: string, id: string, form: Record<string, unknown>, images: Record<string, string>): Block | null {
  const spec = blockSpec(type);
  if (!spec) return null;
  const val = (key: string, f: Field) => (f.kind === "image" ? (images[key] ?? form[key]) : form[key]);
  const data = Object.fromEntries(spec.fields.map((f) => [f.name, val(f.name, f)]));
  const items = spec.list ? Array.from({ length: spec.list.max }, (_, i) => Object.fromEntries(spec.list!.fields.map((f) => [f.name, val(`item.${i}.${f.name}`, f)]))) : [];
  const block = parseBlocks([{ id, type, data, items }])[0];
  return block ? { ...block, items: filledItems(block) } : null;
}
