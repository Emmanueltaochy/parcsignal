/**
 * Site vitrine du garage : règles pures (visibilité, adresses, filtres, contact, données structurées).
 * Rien n'apparaît sur le site sans la validation du vendeur ni son choix « Publier sur le site ».
 */

export type SiteState = "available" | "reserved" | "sold";

/** Un VO vendu reste affiché « Vendu » quelques jours (preuve que le garage vend), puis disparaît. */
export const SOLD_VISIBLE_DAYS = 7;

export interface SiteCandidate {
  onSite: boolean;
  validatedAt: Date | null;
  status: "DRAFT" | "READY" | "PUBLISHED" | "RESERVED" | "SOLD" | "ARCHIVED";
  soldAt: Date | null;
}

export function siteState(v: SiteCandidate, now: Date): SiteState | null {
  if (!v.onSite || !v.validatedAt) return null;
  switch (v.status) {
    case "READY":
    case "PUBLISHED":
      return "available";
    case "RESERVED":
      return "reserved";
    case "SOLD":
      return v.soldAt && now.getTime() - v.soldAt.getTime() < SOLD_VISIBLE_DAYS * 86_400_000 ? "sold" : null;
    default:
      return null;
  }
}

const deburr = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function slugify(s: string): string {
  return deburr(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** « renault-clio-1-0-tce-90-2022-cmx… » : lisible pour Google, l'identifiant reste à la fin. */
export function vehicleParam(v: { id: string; make: string; model: string; engine?: string | null; year?: number | null }): string {
  const words = slugify([v.make, v.model, v.engine, v.year].filter(Boolean).join(" "));
  return words ? `${words}-${v.id}` : v.id;
}

export function idFromParam(param: string): string {
  return param.split("-").at(-1) ?? param;
}

export const sitePath = (garageSlug: string) => `/site/${garageSlug}`;
export const vehicleSitePath = (garageSlug: string, v: Parameters<typeof vehicleParam>[0]) => `${sitePath(garageSlug)}/${vehicleParam(v)}`;

/** Numéro au format international sans « + » pour wa.me et tel. 0692… à La Réunion → 262692… */
export function internationalNumber(raw: string | null | undefined, country = "RE"): string | null {
  if (!raw) return null;
  let d = raw.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) {
    const prefix = { RE: "262", YT: "262", GP: "590", MQ: "596", GF: "594", FR: "33" }[country] ?? "33";
    d = prefix + d.slice(1);
  }
  return /^\d{8,15}$/.test(d) ? d : null;
}

export function telHref(raw: string | null | undefined, country?: string): string | null {
  const n = internationalNumber(raw, country);
  return n ? `tel:+${n}` : null;
}

export function whatsappHref(raw: string | null | undefined, text: string, country?: string): string | null {
  const n = internationalNumber(raw, country);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
}

export function directionsHref(g: { wazeQuery?: string | null; postalAddress?: string | null; name: string; city: string }): string {
  const q = g.wazeQuery || g.postalAddress || `${g.name} ${g.city}`;
  return `https://waze.com/ul?q=${encodeURIComponent(q)}&navigate=yes`;
}

// ---------------------------------------------------------------------------------------------
// Filtres du stock

export interface StockFilters {
  energy?: string;
  gearbox?: string;
  maxPrice?: number;
  sort: "recent" | "price-asc" | "price-desc" | "km";
}

export function parseFilters(q: Record<string, string | string[] | undefined>): StockFilters {
  const one = (k: string) => (typeof q[k] === "string" ? (q[k] as string) : undefined);
  const max = Number(one("prix"));
  const sort = one("tri");
  return {
    energy: one("energie") || undefined,
    gearbox: one("boite") || undefined,
    maxPrice: Number.isFinite(max) && max > 0 ? max : undefined,
    sort: sort === "prix-croissant" ? "price-asc" : sort === "prix-decroissant" ? "price-desc" : sort === "km" ? "km" : "recent",
  };
}

interface StockItem {
  energy: string | null;
  gearbox: string | null;
  priceCents: number | null;
  mileage: number | null;
  onSiteSince: Date | null;
  state: SiteState;
}

export function filterStock<T extends StockItem>(items: T[], f: StockFilters): T[] {
  const out = items.filter(
    (v) =>
      (!f.energy || v.energy === f.energy) &&
      (!f.gearbox || v.gearbox === f.gearbox) &&
      (!f.maxPrice || (v.priceCents != null && v.priceCents <= f.maxPrice * 100)),
  );
  const price = (v: T) => v.priceCents ?? Number.MAX_SAFE_INTEGER;
  const by: Record<StockFilters["sort"], (a: T, b: T) => number> = {
    recent: (a, b) => (b.onSiteSince?.getTime() ?? 0) - (a.onSiteSince?.getTime() ?? 0),
    "price-asc": (a, b) => price(a) - price(b),
    "price-desc": (a, b) => price(b) - price(a),
    km: (a, b) => (a.mileage ?? Number.MAX_SAFE_INTEGER) - (b.mileage ?? Number.MAX_SAFE_INTEGER),
  };
  // Les VO vendus passent toujours en dernier : on montre d'abord ce qui est disponible.
  return out.sort((a, b) => Number(a.state === "sold") - Number(b.state === "sold") || by[f.sort](a, b));
}

// ---------------------------------------------------------------------------------------------
// Formulaire de contact

export interface LeadInput {
  name: string;
  phone: string | null;
  email: string | null;
  message: string;
}

export function validateLead(form: Record<string, unknown>): { ok: true; lead: LeadInput } | { ok: false; error: string } {
  const s = (k: string) => (typeof form[k] === "string" ? (form[k] as string).trim() : "");
  if (s("site")) return { ok: false, error: "spam" }; // champ piège invisible
  const name = s("nom").slice(0, 80);
  const phone = s("telephone").replace(/[^\d+ ]/g, "").slice(0, 20) || null;
  const email = s("email").slice(0, 120) || null;
  const message = s("message").slice(0, 1000);
  if (!name) return { ok: false, error: "Indiquez votre nom." };
  if (!phone && !email) return { ok: false, error: "Indiquez un téléphone ou un e-mail pour être rappelé." };
  if (phone && phone.replace(/\D/g, "").length < 9) return { ok: false, error: "Numéro de téléphone incomplet." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Adresse e-mail invalide." };
  if (s("consentement") !== "oui") return { ok: false, error: "Cochez la case pour être recontacté." };
  return { ok: true, lead: { name, phone, email, message } };
}

// ---------------------------------------------------------------------------------------------
// Données structurées (schema.org) : Google comprend qu'il s'agit d'une voiture à vendre.

const FUEL: Record<string, string> = {
  ESSENCE: "Gasoline",
  DIESEL: "Diesel",
  HYBRIDE: "Hybrid",
  HYBRIDE_RECHARGEABLE: "Plug-in hybrid",
  ELECTRIQUE: "Electric",
  GPL: "LPG",
};

export function carJsonLd(input: {
  url: string;
  images: string[];
  garage: { name: string; city: string; phone?: string | null; postalAddress?: string | null };
  v: { make: string; model: string; engine?: string | null; trim?: string | null; year?: number | null; mileage?: number | null; priceCents?: number | null; energy?: string | null; gearbox?: string | null; color?: string | null; seats?: number | null; powerHp?: number | null };
  state: SiteState;
  description?: string;
}) {
  const { v } = input;
  return {
    "@context": "https://schema.org",
    "@type": "Car",
    name: [v.make, v.model, v.engine, v.trim].filter(Boolean).join(" "),
    brand: { "@type": "Brand", name: v.make },
    model: v.model,
    url: input.url,
    image: input.images.slice(0, 10),
    ...(input.description ? { description: input.description.slice(0, 5000) } : {}),
    ...(v.year ? { vehicleModelDate: String(v.year) } : {}),
    ...(v.mileage != null ? { mileageFromOdometer: { "@type": "QuantitativeValue", value: v.mileage, unitCode: "KMT" } } : {}),
    ...(v.energy && FUEL[v.energy] ? { fuelType: FUEL[v.energy] } : {}),
    ...(v.gearbox ? { vehicleTransmission: v.gearbox === "AUTOMATIC" ? "Automatic" : "Manual" } : {}),
    ...(v.color ? { color: v.color } : {}),
    ...(v.seats ? { seatingCapacity: v.seats } : {}),
    ...(v.powerHp ? { vehicleEngine: { "@type": "EngineSpecification", enginePower: { "@type": "QuantitativeValue", value: v.powerHp, unitCode: "BHP" } } } : {}),
    itemCondition: "https://schema.org/UsedCondition",
    ...(v.priceCents != null
      ? {
          offers: {
            "@type": "Offer",
            price: (v.priceCents / 100).toFixed(0),
            priceCurrency: "EUR",
            availability: input.state === "available" ? "https://schema.org/InStock" : input.state === "reserved" ? "https://schema.org/LimitedAvailability" : "https://schema.org/SoldOut",
            seller: {
              "@type": "AutoDealer",
              name: input.garage.name,
              ...(input.garage.phone ? { telephone: input.garage.phone } : {}),
              address: { "@type": "PostalAddress", addressLocality: input.garage.city, ...(input.garage.postalAddress ? { streetAddress: input.garage.postalAddress } : {}) },
            },
          },
        }
      : {}),
  };
}

/** Couleurs du site tirées de la charte : chaque garage garde son identité. */
export function siteTheme(colors: Record<string, unknown>): { primary: string; onPrimary: string; dark: string; light: string } {
  const c = (k: string) => (typeof colors[k] === "string" && /^#[0-9a-fA-F]{6}$/.test(colors[k] as string) ? (colors[k] as string) : undefined);
  const primary = c("primary") ?? c("red") ?? c("accent") ?? "#c4f172";
  return {
    primary,
    onPrimary: readableOn(primary),
    dark: c("dark") ?? c("navy") ?? c("text") ?? "#20252a",
    light: c("light") ?? c("background") ?? "#ffffff",
  };
}

/** Texte blanc ou foncé selon la luminance du fond (WCAG). */
export function readableOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  // Contraste avec le blanc (1.05/(L+.05)) contre contraste avec l'encre (#20252a, L≈0.018).
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.068 ? "#ffffff" : "#20252a";
}
