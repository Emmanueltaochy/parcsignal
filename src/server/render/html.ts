import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Échappe une valeur insérée dans le HTML d'un gabarit. */
export function esc(s: string | number | null | undefined): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const dataUrl = (buf: Buffer, mime: string) => `data:${mime};base64,${buf.toString("base64")}`;

const FONT_FILES: [family: string, pkg: string, file: string, weight: number, style: "normal" | "italic"][] = [
  ["Poppins", "poppins", "poppins-latin-400-normal", 400, "normal"],
  ["Poppins", "poppins", "poppins-latin-600-normal", 600, "normal"],
  ["Poppins", "poppins", "poppins-latin-700-normal", 700, "normal"],
  ["Poppins", "poppins", "poppins-latin-700-italic", 700, "italic"],
  ["Poppins", "poppins", "poppins-latin-800-italic", 800, "italic"],
  ["Poppins", "poppins", "poppins-latin-800-normal", 800, "normal"],
  ["Barlow Condensed", "barlow-condensed", "barlow-condensed-latin-700-italic", 700, "italic"],
  ["Barlow Condensed", "barlow-condensed", "barlow-condensed-latin-800-italic", 800, "italic"],
  ["Barlow Condensed", "barlow-condensed", "barlow-condensed-latin-700-normal", 700, "normal"],
  ["Montserrat", "montserrat", "montserrat-latin-500-normal", 500, "normal"],
  ["Montserrat", "montserrat", "montserrat-latin-600-normal", 600, "normal"],
  ["Montserrat", "montserrat", "montserrat-latin-700-normal", 700, "normal"],
  ["Montserrat", "montserrat", "montserrat-latin-700-italic", 700, "italic"],
  ["Montserrat", "montserrat", "montserrat-latin-800-normal", 800, "normal"],
];

let fontCss: string | undefined;
/** Polices OFL embarquées (paquets @fontsource), pour un rendu identique partout. */
export function fontFaces(): string {
  fontCss ??= FONT_FILES.map(([family, pkg, file, weight, style]) => {
    const buf = readFileSync(join(process.cwd(), "node_modules/@fontsource", pkg, "files", `${file}.woff2`));
    return `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};src:url(${dataUrl(buf, "font/woff2")}) format("woff2");}`;
  }).join("\n");
  return fontCss;
}

export function page(css: string, body: string): string {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${fontFaces()}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:100%;height:100%;overflow:hidden}
${css}</style></head><body>${body}</body></html>`;
}
