/**
 * Empreinte perceptuelle (dHash) : compare la luminosité de pixels voisins sur une image réduite.
 * Insensible au ré-encodage, au redimensionnement et aux petites retouches ; deux photos différentes
 * de la même voiture restent éloignées. On combine un dHash horizontal et vertical (2 × 64 bits).
 */

export const HASH_SIZE = 8;

/** `gray` : (HASH_SIZE+1) × (HASH_SIZE+1) pixels en niveaux de gris, ligne par ligne. */
export function dhashFromGray(gray: Uint8Array | number[]): string {
  const n = HASH_SIZE + 1;
  if (gray.length !== n * n) throw new Error(`Attendu ${n * n} pixels`);
  let bits = "";
  for (let y = 0; y < HASH_SIZE; y++) for (let x = 0; x < HASH_SIZE; x++) bits += gray[y * n + x]! < gray[y * n + x + 1]! ? "1" : "0";
  for (let y = 0; y < HASH_SIZE; y++) for (let x = 0; x < HASH_SIZE; x++) bits += gray[y * n + x]! < gray[(y + 1) * n + x]! ? "1" : "0";
  let hex = "";
  for (let i = 0; i < bits.length; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

export function hammingDistance(a: string, b: string): number {
  if (a.length !== b.length) return Infinity;
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i]!, 16) ^ parseInt(b[i]!, 16);
    while (x) {
      d += x & 1;
      x >>= 1;
    }
  }
  return d;
}

/** Seuil sur 128 bits, calibré sur les photos réelles des pilotes (voir dhash.test.ts). */
export const DUPLICATE_THRESHOLD = 12;

export function isDuplicate(a: string, b: string): boolean {
  return hammingDistance(a, b) <= DUPLICATE_THRESHOLD;
}

/** Paires de doublons dans une liste d'empreintes (indices). */
export function findDuplicates(hashes: string[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < hashes.length; i++) for (let j = i + 1; j < hashes.length; j++) if (isDuplicate(hashes[i]!, hashes[j]!)) out.push([i, j]);
  return out;
}
