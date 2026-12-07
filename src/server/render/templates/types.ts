import type { VisualLabels } from "@/domain/render/labels";

/** Tout ce qu'un gabarit reçoit. Images en data: URL (le rendu ne touche pas au réseau). */
export interface TemplateInput {
  labels: VisualLabels;
  garage: {
    name: string;
    city: string;
    phone: string | null;
    postalAddress: string | null;
    wazeQuery: string | null;
    openingHours: string[];
    openingHoursShort: string | null;
    slogan: string | null;
    fixedMentions: string[];
  };
  colors: Record<string, string>;
  logo: string | null;
  /** Décor fixe de la bannière (fichier de charte). */
  backdrop: string | null;
  /** Photo de la vue bannière (avant droit, repli avant gauche). */
  bannerPhoto: string | null;
  /** Voiture détourée (PNG transparent), si le détourage est disponible. */
  cutout: string | null;
  story: { front: string | null; dash: string | null; rear: string | null };
  /** Bandeau « VENDU » / « RÉSERVÉ » posé sur la bannière (Phase 3). */
  stamp: "VENDU" | "RÉSERVÉ" | null;
}

export interface RenderSpec {
  html: string;
  width: number;
  height: number;
}

export function stampHtml(stamp: TemplateInput["stamp"], color: string): string {
  if (!stamp) return "";
  return `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:50">
  <div style="transform:rotate(-12deg);border:10px solid ${color};color:${color};background:rgba(255,255,255,.88);font:800 italic 150px/1 'Barlow Condensed',sans-serif;padding:10px 60px;letter-spacing:4px">${stamp}</div></div>`;
}
