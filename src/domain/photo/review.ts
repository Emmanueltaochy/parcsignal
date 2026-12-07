import type { ViewDef } from "@/domain/garage/settings";
import { hammingDistance, DUPLICATE_THRESHOLD } from "./dhash";

/** Ce dont le récapitulatif a besoin d'une photo enregistrée. */
export interface PhotoForReview {
  id: string;
  view: string | null;
  dhash: string;
  /** Vue reconnue par l'IA (null : pas encore analysée, ou démo). */
  aiView: string | null;
  aiConfidence: number | null;
  aiWarning: string | null;
}

export type PhotoAlert =
  | { kind: "missing"; view: string }
  | { kind: "duplicate"; photoIds: [string, string]; views: [string | null, string | null] }
  | { kind: "wrong-view"; photoId: string; view: string; detected: string }
  | { kind: "quality"; photoId: string; view: string | null; message: string };

/** En dessous, l'IA hésite : on ne dérange pas le vendeur. */
export const WRONG_VIEW_MIN_CONFIDENCE = 0.7;

/**
 * Alertes du récapitulatif : vues obligatoires manquantes, doublons (empreinte visuelle),
 * vue douteuse (l'IA voit autre chose que la vue annoncée), qualité (floue, sombre…).
 * Les alertes n'empêchent pas de continuer : le vendeur décide.
 */
export function reviewPhotos(views: ViewDef[], photos: PhotoForReview[]): PhotoAlert[] {
  const alerts: PhotoAlert[] = [];
  const taken = new Set(photos.map((p) => p.view));
  for (const v of views) if (v.required && !taken.has(v.id)) alerts.push({ kind: "missing", view: v.id });

  for (let i = 0; i < photos.length; i++) {
    for (let j = i + 1; j < photos.length; j++) {
      const a = photos[i]!;
      const b = photos[j]!;
      if (hammingDistance(a.dhash, b.dhash) <= DUPLICATE_THRESHOLD) {
        alerts.push({ kind: "duplicate", photoIds: [a.id, b.id], views: [a.view, b.view] });
      }
    }
  }

  const known = new Set(views.map((v) => v.id));
  for (const p of photos) {
    if (
      p.view &&
      p.aiView &&
      p.aiView !== p.view &&
      known.has(p.aiView) &&
      !sameFamily(p.view, p.aiView) &&
      (p.aiConfidence ?? 0) >= WRONG_VIEW_MIN_CONFIDENCE
    ) {
      alerts.push({ kind: "wrong-view", photoId: p.id, view: p.view, detected: p.aiView });
    }
    if (p.aiWarning) alerts.push({ kind: "quality", photoId: p.id, view: p.view, message: p.aiWarning });
  }
  return alerts;
}

/**
 * Deux vues de la même famille (« tdb-1 » / « tdb-2 », « libre-1 » / « libre-2 ») sont
 * interchangeables : pas d'alerte si l'IA les confond.
 */
function sameFamily(a: string, b: string): boolean {
  const base = (s: string) => s.replace(/-\d+$/, "");
  return /-\d+$/.test(a) && /-\d+$/.test(b) && base(a) === base(b);
}

/** Première vue à prendre (obligatoire ou non) ; null quand tout est fait ou passé. */
export function nextView(views: ViewDef[], takenViews: Iterable<string | null>, skipped: Iterable<string> = []): ViewDef | null {
  const done = new Set<string | null>([...takenViews, ...skipped]);
  return views.find((v) => !done.has(v.id)) ?? null;
}

/** Libellé d'une alerte, pour le vendeur. */
export function alertText(a: PhotoAlert, label: (view: string | null) => string): string {
  switch (a.kind) {
    case "missing":
      return `Il manque la vue « ${label(a.view)} ».`;
    case "duplicate":
      return `« ${label(a.views[0])} » et « ${label(a.views[1])} » semblent être la même photo.`;
    case "wrong-view":
      return `La photo « ${label(a.view)} » ressemble plutôt à « ${label(a.detected)} ».`;
    case "quality":
      return `« ${label(a.view)} » : ${a.message}`;
  }
}
