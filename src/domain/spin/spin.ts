/**
 * Vue 360° faite à partir d'une vidéo : le vendeur filme le tour de la voiture (extérieur)
 * ou tourne le téléphone assis au volant (intérieur). Le téléphone découpe la vidéo
 * en images régulières ; la fiche les enchaîne quand l'acheteur fait glisser le doigt.
 */
export type SpinKind = "EXTERIOR" | "INTERIOR";

export const SPIN = {
  EXTERIOR: { frames: 36, minSeconds: 8, maxSeconds: 120, label: "Extérieur" },
  INTERIOR: { frames: 24, minSeconds: 5, maxSeconds: 90, label: "Intérieur" },
} as const satisfies Record<SpinKind, { frames: number; minSeconds: number; maxSeconds: number; label: string }>;

/** Côté le plus long d'une image du 360° (assez net sur la fiche, léger à charger). */
export const SPIN_MAX_SIDE = 1280;
export const SPIN_MIN_FRAMES = 12;
export const SPIN_MAX_FRAMES = 72;
/** Poids maximal d'une image envoyée. */
export const SPIN_MAX_FRAME_BYTES = 2 * 1024 * 1024;

export function isSpinKind(v: unknown): v is SpinKind {
  return v === "EXTERIOR" || v === "INTERIOR";
}

export type DurationCheck = { ok: true } | { ok: false; message: string };

export function checkDuration(kind: SpinKind, seconds: number): DurationCheck {
  const c = SPIN[kind];
  if (!Number.isFinite(seconds) || seconds <= 0) return { ok: false, message: "Vidéo illisible sur ce téléphone. Refilmez avec l’appareil photo." };
  if (seconds < c.minSeconds)
    return { ok: false, message: `Vidéo trop courte (${Math.round(seconds)} s). Prenez au moins ${c.minSeconds} secondes pour faire le tour.` };
  if (seconds > c.maxSeconds) return { ok: false, message: `Vidéo trop longue (${Math.round(seconds)} s). ${c.maxSeconds} secondes au plus.` };
  return { ok: true };
}

/**
 * Instants (en secondes) des images à extraire, répartis régulièrement.
 * On saute un peu le début et la fin (le doigt sur le bouton fait bouger l'image),
 * et la dernière image n'est pas celle du départ : la boucle reste fluide.
 */
export function frameTimes(durationSeconds: number, count: number): number[] {
  const margin = Math.min(0.6, durationSeconds * 0.03);
  const start = margin;
  const span = Math.max(0, durationSeconds - 2 * margin);
  return Array.from({ length: count }, (_, i) => Math.round((start + (span * i) / count) * 1000) / 1000);
}

/** Taille d'extraction : on garde les proportions de la vidéo, côté le plus long limité. */
export function frameSize(width: number, height: number, maxSide = SPIN_MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Image affichée après un glissement de `dx` pixels sur une vue large de `width` pixels :
 * une largeur complète fait un tour entier. Glisser vers la gauche fait tourner la voiture
 * dans le sens de la prise de vue.
 */
export function frameAfterDrag(startFrame: number, dx: number, width: number, count: number): number {
  if (count <= 0) return 0;
  const step = Math.round((-dx / Math.max(1, width)) * count);
  return (((startFrame + step) % count) + count) % count;
}

export const spinFrameKey = (garageId: string, vehicleId: string, spinId: string, index: number) =>
  `garages/${garageId}/vehicles/${vehicleId}/spins/${spinId}/${String(index).padStart(2, "0")}.jpg`;
