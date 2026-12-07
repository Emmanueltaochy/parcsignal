import { esc, page } from "../html";
import { stampHtml, type RenderSpec, type TemplateInput } from "./types";

/**
 * Bannière Pop Car (référence : samples/popcar/references/banniere-actuelle-i10-apercu.png).
 * Mise en page 1586×992, exportée en 3840 px de large. Ordre des calques (README Pop Car) :
 * photo dans la fenêtre transparente du décor → décor → logo HD (« plein » : aplats blancs déjà posés
 * sous les lettres transparentes, voir fillLogoHoles)
 * → voiture détourée, grande → textes.
 */
export const POPCAR_SIZE = { w: 1586, h: 992 };

/** Fenêtre transparente du décor `fond-banniere.png`. */
const WINDOW = { x0: 0, y0: 150, x1: 976, y1: 772 };
/** Logo HD 1536×1024, affiché à cette échelle en haut à gauche. */
const LOGO = { left: -50, top: -30, width: 640 };

/** Centres verticaux des 5 pastilles du décor, et du badge CV. */
const PILLS_Y = [232, 318, 404, 490, 577];

export function popCarBanner(d: TemplateInput): RenderSpec {
  const l = d.labels;
  const navy = d.colors.navy ?? "#002452";
  const red = d.colors.red ?? "#760000";
  const bg = d.colors.background ?? "#CEC3C1";
  const fiscal = l.fiscalPower?.replace(/\s*CV$/, "") ?? "";

  const pills = [
    { value: l.powerHp, sub: null },
    { value: l.energy?.toUpperCase() ?? null, sub: null },
    { value: l.year ? `ANNÉE ${l.year}` : null, sub: l.firstRegistration ? `1ère mise en circulation : ${l.firstRegistration}` : null },
    { value: l.kmUpper, sub: null },
    { value: l.fiscalPower, sub: null },
  ];

  const css = `
body{width:${POPCAR_SIZE.w}px;height:${POPCAR_SIZE.h}px;background:${bg};font-family:Poppins,sans-serif;position:relative;overflow:hidden}
.abs{position:absolute}
.win{left:${WINDOW.x0}px;top:${WINDOW.y0}px;width:${WINDOW.x1 - WINDOW.x0}px;height:${WINDOW.y1 - WINDOW.y0}px;object-fit:cover}
.car{left:0;top:180px;width:990px;height:585px;object-fit:contain;object-position:left bottom;filter:contrast(1.05) saturate(1.06)}
.make{left:1061px;top:20px;font:800 italic 56px/1 Poppins;color:#111}
.model{left:1058px;top:68px;font:800 italic 92px/1 Poppins;color:${red}}
.trim{left:1064px;top:168px;font:700 italic 22px/1 Poppins;color:#111}
.pill{left:1158px;font:700 italic 33px/1 Poppins;color:#fff;white-space:nowrap}
.pillsub{left:1160px;font:500 italic 16px/1 Poppins;color:#fff;white-space:nowrap}
.badge{left:1061px;top:${PILLS_Y[4]! - 26}px;width:52px;text-align:center;font:800 italic 40px/52px Poppins;color:${navy}}
.price{left:1040px;top:620px;width:520px;height:140px;display:flex;align-items:center;justify-content:center;transform:rotate(-3deg);color:#fff}
.price b{font:800 italic 108px/1 Poppins;letter-spacing:-1px}
.price sup{font:800 italic 56px/1 Poppins;align-self:flex-start;margin-top:14px}
.price small{font:700 italic 22px/1 Poppins;align-self:flex-end;margin-bottom:28px;margin-left:4px}`;

  const pillsHtml = pills
    .map((p, i) => {
      if (!p.value) return "";
      const y = PILLS_Y[i]!;
      const top = p.sub ? y - 34 : y - 30;
      return `<div class="abs pill" style="top:${top}px">${esc(p.value)}</div>${p.sub ? `<div class="abs pillsub" style="top:${y + 6}px">${esc(p.sub)}</div>` : ""}`;
    })
    .join("");

  const num = l.priceNumber;
  const body = `
${d.bannerPhoto ? `<img class="abs win" src="${d.bannerPhoto}">` : ""}
${d.backdrop ? `<img class="abs" src="${d.backdrop}" style="left:0;top:0;width:${POPCAR_SIZE.w}px;height:${POPCAR_SIZE.h}px">` : ""}
${d.logo ? `<img class="abs" src="${d.logo}" style="left:${LOGO.left}px;top:${LOGO.top}px;width:${LOGO.width}px">` : ""}
${d.cutout ? `<img class="abs car" src="${d.cutout}">` : ""}
<div class="abs make">${esc(l.make)}</div>
<div class="abs model">${esc(l.model)}</div>
${l.version ? `<div class="abs trim">${esc(l.version)}</div>` : ""}
${pillsHtml}
${fiscal ? `<div class="abs badge">${esc(fiscal)}</div>` : ""}
${num ? `<div class="abs price"><b>${esc(num)}</b><sup>€</sup><small>TTC</small></div>` : ""}
${stampHtml(d.stamp, red)}`;
  return { html: page(css, body), width: POPCAR_SIZE.w, height: POPCAR_SIZE.h };
}
