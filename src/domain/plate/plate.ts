/**
 * Plaques d'immatriculation françaises (y compris La Réunion : même format SIV).
 * SIV : AA-123-AA, lettres sans I, O ni U ; SS et WW interdits à gauche ; SS interdit à droite.
 */

const LETTER = "[A-HJ-NP-TV-Z]";
const SIV = new RegExp(`^(${LETTER}{2})-?(\\d{3})-?(${LETTER}{2})$`);

/** « gj 320wm » → « GJ-320-WM ». Renvoie null si ce n'est pas une plaque SIV valide. */
export function normalizePlate(input: string): string | null {
  const compact = input.toUpperCase().replace(/[\s\-–—.·]/g, "");
  const m = SIV.exec(compact);
  if (!m) return null;
  const [, left, digits, right] = m as unknown as [string, string, string, string];
  if (left === "SS" || left === "WW" || right === "SS" || digits === "000") return null;
  return `${left}-${digits}-${right}`;
}

/** Confusions fréquentes de l'OCR, corrigées selon la position (lettre ou chiffre attendu). */
const TO_LETTER: Record<string, string> = { "0": "D", "1": "T", "2": "Z", "4": "A", "5": "S", "6": "G", "7": "T", "8": "B", O: "D", I: "T", U: "V" };
const TO_DIGIT: Record<string, string> = { O: "0", D: "0", Q: "0", I: "1", L: "1", T: "1", Z: "2", A: "4", S: "5", G: "6", B: "8" };

function coerce(chunk: string, kind: "letter" | "digit"): string | null {
  let out = "";
  for (const c of chunk) {
    if (kind === "digit") out += /\d/.test(c) ? c : (TO_DIGIT[c] ?? "?");
    else out += /[A-Z]/.test(c) && !"IOU".includes(c) ? c : (TO_LETTER[c] ?? "?");
  }
  return out.includes("?") ? null : out;
}

/**
 * Candidats de plaque dans un texte lu par l'OCR, du plus probable au moins probable.
 * Le texte exact (sans correction) passe avant les lectures corrigées.
 */
export function plateCandidates(ocrText: string): string[] {
  const tokens = ocrText.toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  const glued = tokens.replace(/ /g, "");
  const exact: string[] = [];
  const fixed: string[] = [];
  for (let i = 0; i + 7 <= glued.length; i++) {
    const w = glued.slice(i, i + 7);
    const direct = normalizePlate(w);
    if (direct) {
      exact.push(direct);
      continue;
    }
    const l = coerce(w.slice(0, 2), "letter");
    const d = coerce(w.slice(2, 5), "digit");
    const r = coerce(w.slice(5, 7), "letter");
    const p = l && d && r ? normalizePlate(`${l}${d}${r}`) : null;
    if (p) fixed.push(p);
  }
  return [...new Set([...exact, ...fixed])];
}
