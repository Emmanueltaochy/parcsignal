import { esc, page } from "../html";
import { ICONS } from "../icons";
import type { RenderSpec, TemplateInput } from "./types";

/**
 * Story 1080×1920 (mise en page), d'après samples/nadautos/story-spec.md (positions du modèle Canva).
 * Un seul gabarit paramétré : couleurs, logo, pied de page. Exportée à la largeur du garage
 * (1080 Nad Autos, 2160 Pop Car).
 */
export interface StoryStyle {
  band: string; // couleur des bandeaux
  bandOpacity: number;
  accent: string; // pastille prix + filet
  /** Pied : Waze (Nad Autos) ou adresse postale (Pop Car, jamais « Waze »). */
  footer: "waze" | "address";
  logoTopRight: boolean;
}

export const STORY_STYLES: Record<string, StoryStyle> = {
  "nad-autos": { band: "#0B0B0B", bandOpacity: 0.82, accent: "#D7192A", footer: "waze", logoTopRight: false },
  "pop-car": { band: "#002452", bandOpacity: 0.85, accent: "#760000", footer: "address", logoTopRight: true },
};

function hexToRgba(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function story(d: TemplateInput, style: StoryStyle): RenderSpec {
  const l = d.labels;
  const band = hexToRgba(style.band, style.bandOpacity);
  const modelSize = l.title.length > 18 ? 44 : 54;
  const photo = (src: string | null, top: number, h: number, pos: string) =>
    src
      ? `<div class="ph" style="top:${top}px;height:${h}px"><img src="${src}" style="object-position:${pos}"></div>`
      : `<div class="ph" style="top:${top}px;height:${h}px;background:#ddd"></div>`;

  const footer =
    style.footer === "waze"
      ? `<div class="f1">${ICONS.pin}<span>Waze : ${esc(d.garage.wazeQuery ?? d.garage.name)} — ${esc(d.garage.city)}</span></div>
         <div class="f2">${esc(d.garage.openingHoursShort ?? "")}</div>`
      : `<div class="f1" style="top:1772px">${ICONS.pin}<span>${esc(d.garage.name.toUpperCase())} — ${esc(d.garage.city)}</span></div>
         <div class="f2" style="top:1828px">${esc(d.garage.postalAddress ?? "")}</div>
         <div class="f2" style="top:1868px">${esc(d.garage.openingHoursShort ?? "")}</div>`;

  const css = `
body{width:1080px;height:1920px;background:#fff;font-family:Montserrat,sans-serif;position:relative}
.ph{position:absolute;left:0;width:1080px;overflow:hidden}
.ph img{width:100%;height:100%;object-fit:cover}
.b{position:absolute;left:0;width:1080px;background:${band}}
.model{position:absolute;left:40px;top:538px;width:640px;font:700 ${modelSize}px/1.1 Montserrat;color:#fff;white-space:nowrap;overflow:hidden}
.sub{position:absolute;left:40px;top:608px;width:640px;font:500 34px/1.2 Montserrat;color:#D9D9D9;white-space:nowrap}
.price{position:absolute;left:690px;top:545px;width:350px;height:100px;border-radius:14px;background:${style.accent};color:#fff;
 display:flex;align-items:center;justify-content:center;font:700 58px/1 Montserrat}
.feat{position:absolute;left:30px;top:1277px;width:1020px;text-align:center;font:700 40px/1.2 Montserrat;color:#fff;white-space:pre}
.f1{position:absolute;left:40px;top:1782px;width:1000px;display:flex;justify-content:center;align-items:center;gap:10px;font:700 40px/1.2 Montserrat;color:#fff}
.f1 svg{width:44px;height:44px;color:${style.accent}}
.f2{position:absolute;left:40px;top:1847px;width:1000px;text-align:center;font:500 30px/1.2 Montserrat;color:#D9D9D9}
.logo{position:absolute;right:24px;top:24px;width:300px}`;

  const body = `
${photo(d.story.rear, 1301, 619, "50% 30%")}
${photo(d.story.dash, 668, 633, "50% 40%")}
${photo(d.story.front, 0, 755, "49% 35%")}
<div class="b" style="top:520px;height:150px"></div>
<div class="b" style="top:1238px;height:126px"></div>
<div class="b" style="top:1760px;height:160px"></div>
<div style="position:absolute;left:0;top:1754px;width:1080px;height:6px;background:${style.accent}"></div>
<div class="model">${esc(l.title)}</div>
<div class="sub">${esc(l.storySubtitle)}</div>
${l.price ? `<div class="price">${esc(l.price)}</div>` : ""}
<div class="feat">${esc(l.storyFeatures)}</div>
${footer}
${style.logoTopRight && d.logo ? `<img class="logo" src="${d.logo}">` : ""}`;
  return { html: page(css, body), width: 1080, height: 1920 };
}
