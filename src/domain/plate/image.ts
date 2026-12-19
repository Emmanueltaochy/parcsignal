/**
 * Préparation d'image pour lire une plaque malgré le soleil et les ombres.
 * Fonctions pures sur des niveaux de gris (un octet par pixel), testables sans navigateur.
 */

/** RGBA (ImageData.data) → niveaux de gris (luminance). */
export function toGray(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length / 4);
  for (let i = 0, j = 0; j < out.length; i += 4, j++) {
    out[j] = (rgba[i]! * 299 + rgba[i + 1]! * 587 + rgba[i + 2]! * 114) / 1000;
  }
  return out;
}

/**
 * Étire l'histogramme entre les centiles bas et haut : une plaque délavée par le soleil
 * ou terne à l'ombre retrouve du contraste, sans saturer comme un contraste fixe.
 */
export function autoLevels(gray: Uint8ClampedArray, low = 0.02, high = 0.98): Uint8ClampedArray {
  const hist = new Uint32Array(256);
  for (const v of gray) hist[v]!++;
  const n = gray.length;
  let lo = 0;
  let hi = 255;
  for (let acc = 0, v = 0; v < 256; v++) {
    acc += hist[v]!;
    if (acc >= n * low) {
      lo = v;
      break;
    }
  }
  for (let acc = 0, v = 255; v >= 0; v--) {
    acc += hist[v]!;
    if (acc >= n * (1 - high)) {
      hi = v;
      break;
    }
  }
  const out = new Uint8ClampedArray(n);
  if (hi - lo < 8) return out.fill(255);
  const k = 255 / (hi - lo);
  for (let i = 0; i < n; i++) out[i] = (gray[i]! - lo) * k;
  return out;
}

/**
 * Seuil adaptatif (méthode de Bradley, image intégrale) : chaque pixel est comparé
 * à la moyenne de son voisinage, pas à un seuil global. Une plaque mi-ombre mi-soleil
 * donne alors des caractères noirs sur fond blanc des deux côtés.
 * `window` : taille du voisinage en pixels ; `t` : écart à la moyenne pour passer en noir.
 */
export function adaptiveThreshold(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
  window = Math.max(15, Math.round(width / 10)),
  t = 0.15,
): Uint8ClampedArray {
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += gray[y * width + x]!;
      integral[(y + 1) * (width + 1) + x + 1] = integral[y * (width + 1) + x + 1]! + row;
    }
  }
  const half = Math.floor(window / 2);
  const out = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - half);
    const y1 = Math.min(height - 1, y + half);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - half);
      const x1 = Math.min(width - 1, x + half);
      const count = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * (width + 1) + x1 + 1]! -
        integral[y0 * (width + 1) + x1 + 1]! -
        integral[(y1 + 1) * (width + 1) + x0]! +
        integral[y0 * (width + 1) + x0]!;
      out[y * width + x] = gray[y * width + x]! * count <= sum * (1 - t) ? 0 : 255;
    }
  }
  return out;
}

/**
 * Efface l'ombre : le fond (blanc de la plaque) est estimé par un maximum local plus large
 * que les traits des caractères, puis chaque pixel est divisé par ce fond. Une zone à l'ombre
 * et une zone au soleil reviennent au même blanc, les caractères restent noirs.
 */
export function flattenBackground(gray: Uint8ClampedArray, width: number, height: number, radius = Math.max(4, Math.round(height * 0.08))): Uint8ClampedArray {
  const horiz = new Uint8ClampedArray(gray.length);
  const bg = new Uint8ClampedArray(gray.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let m = 0;
      for (let k = Math.max(0, x - radius), end = Math.min(width - 1, x + radius); k <= end; k++) m = Math.max(m, gray[y * width + k]!);
      horiz[y * width + x] = m;
    }
  }
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      let m = 0;
      for (let k = Math.max(0, y - radius), end = Math.min(height - 1, y + radius); k <= end; k++) m = Math.max(m, horiz[k * width + x]!);
      bg[y * width + x] = m;
    }
  }
  const out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i++) out[i] = bg[i] ? (gray[i]! / bg[i]!) * 255 : 255;
  return autoLevels(out);
}

/** Classe les plaques lues sur plusieurs versions de l'image : la plus souvent lue d'abord. */
export function rankReads(reads: string[][]): { plate: string; votes: number }[] {
  const votes = new Map<string, number>();
  const first = new Map<string, number>();
  reads.forEach((candidates, i) =>
    candidates.forEach((p, rank) => {
      // La meilleure proposition d'une lecture compte pour une voix, les suivantes pour une demi.
      votes.set(p, (votes.get(p) ?? 0) + (rank === 0 ? 1 : 0.5));
      if (!first.has(p)) first.set(p, i * 100 + rank);
    }),
  );
  return [...votes.entries()]
    .map(([plate, v]) => ({ plate, votes: v }))
    .sort((a, b) => b.votes - a.votes || first.get(a.plate)! - first.get(b.plate)!);
}
