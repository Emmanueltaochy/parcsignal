/**
 * Montage de la vidéo verticale (Reels / stories / TikTok) : une suite d'images avec un léger
 * zoom et des fondus. Durées en secondes. Pas de musique (droits) : le vendeur peut en ajouter
 * dans l'appli au moment de publier.
 */
export interface Timeline {
  perImage: number;
  fade: number;
  fps: number;
  width: number;
  height: number;
}

export const VIDEO_TIMELINE: Timeline = { perImage: 2.6, fade: 0.5, fps: 30, width: 1080, height: 1920 };
export const VIDEO_MAX_IMAGES = 8;

export function videoDuration(n: number, t: Timeline = VIDEO_TIMELINE): number {
  return n <= 0 ? 0 : n * t.perImage - (n - 1) * t.fade;
}

/** Graphe de filtres ffmpeg : zoom lent sur chaque image, puis fondus enchaînés (xfade). */
export function filterGraph(n: number, t: Timeline = VIDEO_TIMELINE): string {
  if (n < 1) throw new Error("Aucune image");
  const frames = Math.round(t.perImage * t.fps);
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    // Zoom alterné (avant / arrière) pour donner du mouvement sans fatiguer l'œil.
    const z = i % 2 === 0 ? `min(1+on*0.0009,1.08)` : `max(1.08-on*0.0009,1)`;
    parts.push(
      `[${i}:v]scale=${t.width * 2}:${t.height * 2},zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${t.width}x${t.height}:fps=${t.fps},setsar=1,format=yuv420p[v${i}]`,
    );
  }
  let last = "v0";
  for (let i = 1; i < n; i++) {
    const offset = (i * (t.perImage - t.fade)).toFixed(3);
    const out = i === n - 1 ? "out" : `x${i}`;
    parts.push(`[${last}][v${i}]xfade=transition=fade:duration=${t.fade}:offset=${offset}[${out}]`);
    last = out;
  }
  if (n === 1) parts[0] = parts[0]!.replace("[v0]", "[out]");
  return parts.join(";");
}
