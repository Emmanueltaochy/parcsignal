import { ENERGY_LABELS, formatDateFr, formatPriceEur, formatThousands, type VehicleFacts } from "@/domain/vehicle/facts";

/**
 * Libellés affichés sur les visuels (bannières, story, affichette), calculés une fois à partir
 * de la fiche. Pur : testé contre les bannières de référence des garages pilotes.
 */
export interface VisualLabels {
  make: string; // « RENAULT »
  model: string; // « CLIO »
  /** marque + modèle, casse d'affichage des bannières (majuscules sauf modèles stylisés : i10). */
  title: string;
  engine: string | null; // « TCe 90 »
  trim: string | null; // « Équilibre »
  version: string | null; // « TCe 90 Équilibre »
  year: string | null;
  firstRegistration: string | null; // « 05/10/2022 »
  km: string | null; // « 95 128 km »
  kmUpper: string | null; // « 95 380 KM »
  fiscalPower: string | null; // « 5 CV »
  powerHp: string | null; // « 67 CH »
  energy: string | null; // « Essence »
  gearbox: string | null; // « Manuelle »
  /** Picto boîte : valeur « MANUELLE », légende « BOÎTE » ou « BOÎTE (6 RAPPORTS) ». */
  gearboxPicto: { value: string; caption: string } | null;
  seats: string | null; // « 5 »
  price: string | null; // « 10 900 € »
  priceNumber: string | null; // « 10 900 »
  strikePrice: string | null;
  /** Ligne de caractéristiques de la story : « 95 128 km  |  Essence  |  Manuelle  |  5 places ». */
  storyFeatures: string;
  /** « TCe 90 Équilibre • 2022 » */
  storySubtitle: string;
}

/** Les modèles qui s'écrivent en minuscules (« i10 ») gardent leur casse ; le reste en capitales. */
function displayModel(model: string): string {
  return /^[a-z]/.test(model) ? model : model.toUpperCase();
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function visualLabels(v: VehicleFacts): VisualLabels {
  const engine = v.engine?.trim() || null;
  const trim = v.trim?.trim() || null;
  const version = [engine, trim].filter(Boolean).join(" ") || null;
  const km = v.mileage != null ? `${formatThousands(v.mileage)} km` : null;
  const gearbox = v.gearbox === "AUTOMATIC" ? "Automatique" : v.gearbox === "MANUAL" ? "Manuelle" : null;
  const priceNumber = v.priceCents != null ? formatPriceEur(v.priceCents) : null;
  const year = v.year != null ? String(v.year) : null;
  const energy = v.energy ? ENERGY_LABELS[v.energy] : null;
  const seats = v.seats != null ? String(v.seats) : null;
  return {
    make: v.make.toUpperCase(),
    model: displayModel(v.model),
    title: `${v.make.toUpperCase()} ${displayModel(v.model)}`,
    engine,
    trim,
    version,
    year,
    firstRegistration: v.firstRegistration ? formatDateFr(v.firstRegistration) : null,
    km,
    kmUpper: km ? km.toUpperCase() : null,
    fiscalPower: v.fiscalPower != null ? `${v.fiscalPower} CV` : null,
    powerHp: v.powerHp != null ? `${v.powerHp} CH` : null,
    energy,
    gearbox,
    gearboxPicto: gearbox
      ? { value: gearbox.toUpperCase(), caption: v.gears ? `BOÎTE (${v.gears} RAPPORTS)` : "BOÎTE" }
      : null,
    seats,
    price: priceNumber ? `${priceNumber} €` : null,
    priceNumber,
    strikePrice: v.strikePriceCents != null ? `${formatPriceEur(v.strikePriceCents)} €` : null,
    storyFeatures: [km, energy, gearbox, seats ? `${seats} places` : null].filter(Boolean).join("  |  "),
    storySubtitle: [version, year].filter(Boolean).join(" • "),
  };
}

/** Repli des vues quand une photo manque (spécification de la story Nad Autos, réutilisée partout). */
export const VIEW_FALLBACKS: Record<string, string[]> = {
  "front-left": ["front-left", "front-right"],
  "front-right": ["front-right", "front-left"],
  "rear-right": ["rear-right", "rear-left"],
  "rear-left": ["rear-left", "rear-right"],
  "dash-1": ["dash-1", "dash-2"],
  "dash-2": ["dash-2", "dash-1"],
};

export function pickView<T extends { view: string | null }>(photos: T[], wanted: string[]): T | null {
  for (const w of wanted) {
    for (const id of VIEW_FALLBACKS[w] ?? [w]) {
      const p = photos.find((x) => x.view === id);
      if (p) return p;
    }
  }
  return null;
}

export { cap };
