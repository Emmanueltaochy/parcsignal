import { BANNER_SIZES, type BannerVariant } from "@/domain/render/bannerStyles";
import { readableOn } from "@/domain/site/site";
import { esc, page } from "../html";
import { ICONS } from "../icons";
import { stampHtml, type RenderSpec, type TemplateInput } from "./types";

/**
 * Quatre styles de bannière construits à partir de la charte du garage (logo + couleurs).
 * Chacun existe en 4:5, carré et paysage. Unité `u` : 1 en 4:5, plus petite en carré et en paysage,
 * pour garder les mêmes proportions de texte.
 */

interface Ctx {
  d: TemplateInput;
  w: number;
  h: number;
  u: number;
  land: boolean;
  primary: string;
  onPrimary: string;
  dark: string;
  specs: { icon: string; value: string }[];
}

function hex(c: unknown): string | undefined {
  return typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c) ? c : undefined;
}

function ctx(d: TemplateInput, variant: BannerVariant): Ctx {
  const { w, h } = BANNER_SIZES[variant];
  const c = d.colors;
  const primary = hex(c.primary) ?? hex(c.red) ?? hex(c.accent) ?? "#E8101A";
  const l = d.labels;
  const specs = [
    { icon: ICONS.calendar, value: l.year },
    { icon: ICONS.gauge, value: l.km },
    { icon: ICONS.fuel, value: l.energy },
    { icon: ICONS.gearbox, value: l.gearbox },
    { icon: ICONS.engine, value: l.powerHp ?? l.fiscalPower },
  ].filter((s): s is { icon: string; value: string } => !!s.value);
  return {
    d,
    w,
    h,
    u: variant === "landscape" ? h / 1000 : Math.min(w, h * 0.8) / 1080,
    land: variant === "landscape",
    primary,
    onPrimary: readableOn(primary),
    dark: hex(c.dark) ?? hex(c.navy) ?? hex(c.text) ?? "#111418",
    specs,
  };
}

const px = (n: number) => `${Math.round(n)}px`;

function photo(d: TemplateInput, extra = ""): string {
  return d.bannerPhoto ? `<img class="ph" src="${d.bannerPhoto}" style="${extra}">` : `<div class="ph" style="background:#555;${extra}"></div>`;
}

function logo(d: TemplateInput, cls: string): string {
  return d.logo ? `<div class="${cls}"><img src="${d.logo}"></div>` : `<div class="${cls} txt">${esc(d.garage.name)}</div>`;
}

const BASE = `.ph{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.chip img{width:100%;height:100%;object-fit:contain}
.txt{display:flex;align-items:center;justify-content:center;text-align:center;font-family:Montserrat;font-weight:800;color:#111}
.nw{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`;

/** Épuré : fond clair, photo dans une carte arrondie, prix dans un bloc de couleur. */
function epure(x: Ctx): string {
  const { d, w, h, u, land, primary, onPrimary, dark } = x;
  const l = d.labels;
  const m = 44 * u;
  const head = 120 * u;
  const css = `${BASE}
body{width:${px(w)};height:${px(h)};background:#F4F4F1;font-family:Montserrat,sans-serif;color:${dark};position:relative}
.head{position:absolute;left:${px(m)};right:${px(m)};top:0;height:${px(head)};display:flex;align-items:center;justify-content:space-between}
.chip{height:${px(92 * u)};width:${px(240 * u)};display:flex;align-items:center}
.chip.txt{font-size:${px(34 * u)};justify-content:flex-start}
.city{font:700 ${px(24 * u)}/1 Montserrat;letter-spacing:${px(4 * u)};text-transform:uppercase;opacity:.6}
.card{position:absolute;overflow:hidden;border-radius:${px(34 * u)};box-shadow:0 ${px(18 * u)} ${px(40 * u)} rgba(0,0,0,.18);
 ${land ? `left:${px(m)};top:${px(head)};width:${px(w * 0.52)};bottom:${px(m)}` : `left:${px(m)};right:${px(m)};top:${px(head)};height:${px(h * (h > w ? 0.57 : 0.5))}`}}
.info{position:absolute;display:flex;flex-direction:column;gap:${px(18 * u)};
 ${land ? `left:${px(w * 0.52 + m * 1.5)};right:${px(m)};top:${px(head)};bottom:${px(m)}` : `left:${px(m)};right:${px(m)};top:${px(head + h * (h > w ? 0.57 : 0.5) + 34 * u)};bottom:${px(m)}`}}
.title{font:800 ${px((land ? 64 : 78) * u)}/1 Montserrat;letter-spacing:-1px}
.ver{font:600 ${px(32 * u)}/1.15 Montserrat;opacity:.65}
.specs{display:flex;flex-wrap:wrap;gap:${px(12 * u)}}
.sp{display:flex;align-items:center;gap:${px(10 * u)};background:#fff;border:2px solid rgba(0,0,0,.08);border-radius:999px;padding:${px(10 * u)} ${px(20 * u)};font:700 ${px(26 * u)}/1 Montserrat}
.sp svg{width:${px(32 * u)};height:${px(32 * u)}}
.price{margin-top:auto;display:flex;align-items:center;justify-content:space-between;background:${primary};color:${onPrimary};border-radius:${px(28 * u)};padding:${px(22 * u)} ${px(36 * u)}}
.price b{font:800 ${px((land ? 76 : 92) * u)}/1 Montserrat;letter-spacing:-2px;white-space:nowrap}
.price s{font:600 ${px(34 * u)}/1 Montserrat;opacity:.75}
.price span{font:700 ${px(24 * u)}/1.2 Montserrat;text-align:right;text-transform:uppercase;letter-spacing:${px(2 * u)}}`;
  const specs = x.specs.slice(0, land ? 5 : 4);
  const body = `
<div class="head">${logo(d, "chip")}<div class="city">${esc(d.garage.city)}</div></div>
<div class="card">${photo(d)}</div>
<div class="info">
  <div class="title nw">${esc(l.title)}</div>
  ${l.version ? `<div class="ver nw">${esc(l.version)}</div>` : ""}
  <div class="specs">${specs.map((s) => `<div class="sp">${s.icon}${esc(s.value)}</div>`).join("")}</div>
  ${l.price ? `<div class="price"><div>${l.strikePrice ? `<s>${esc(l.strikePrice)}</s><br>` : ""}<b>${esc(l.price)}</b></div>${d.garage.phone && !land ? `<span>${esc(d.garage.phone)}</span>` : ""}</div>` : ""}
</div>`;
  return page(css, body + stampHtml(d.stamp, primary));
}

/** Impact : grande photo, bandeau en biais à la couleur du garage, prix géant. La voiture reste dégagée. */
function impact(x: Ctx): string {
  const { d, w, h, u, land, primary, onPrimary, dark } = x;
  const l = d.labels;
  const slabH = h * (h > w ? 0.33 : 0.38);
  const panelW = w * 0.4;
  const css = land
    ? `${BASE}
body{width:${px(w)};height:${px(h)};background:${dark};font-family:Montserrat,sans-serif;color:#fff;position:relative;overflow:hidden}
.pbox{position:absolute;left:0;top:0;bottom:0;width:${px(w - panelW + 90 * u)};overflow:hidden}
.slab2{position:absolute;top:0;bottom:0;right:0;width:${px(panelW + 16 * u)};background:${dark};clip-path:polygon(${px(90 * u)} 0,100% 0,100% 100%,0 100%)}
.slab{position:absolute;top:0;bottom:0;right:0;width:${px(panelW)};background:${primary};color:${onPrimary};clip-path:polygon(${px(90 * u)} 0,100% 0,100% 100%,0 100%);
 display:flex;flex-direction:column;justify-content:center;gap:${px(18 * u)};padding:${px(50 * u)} ${px(44 * u)} ${px(50 * u)} ${px(110 * u)}}
.tag{position:absolute;top:${px(36 * u)};left:${px(36 * u)};background:${dark};color:#fff;font:800 italic ${px(28 * u)}/1 'Barlow Condensed';letter-spacing:${px(3 * u)};padding:${px(10 * u)} ${px(20 * u)};transform:skewX(-10deg);text-transform:uppercase}
.chip{position:absolute;top:${px(30 * u)};left:${px(w - panelW - 190 * u)};width:${px(190 * u)};height:${px(104 * u)};background:#fff;border-radius:${px(18 * u)};padding:${px(10 * u)};box-shadow:0 ${px(8 * u)} ${px(24 * u)} rgba(0,0,0,.3)}
.chip.txt{font-size:${px(28 * u)}}
.ttl{font:800 italic ${px(96 * u)}/0.95 'Barlow Condensed';text-transform:uppercase}
.ver{font:700 ${px(28 * u)}/1.1 Montserrat}
.specs{display:flex;flex-wrap:wrap;gap:${px(6 * u)} ${px(18 * u)};font:700 ${px(24 * u)}/1.3 Montserrat}
.specs span+span::before{content:"•";margin-right:${px(18 * u)};opacity:.6}
.price{align-self:flex-start;margin-top:${px(14 * u)};background:${dark};color:#fff;transform:rotate(-4deg);padding:${px(14 * u)} ${px(28 * u)};box-shadow:0 ${px(10 * u)} ${px(30 * u)} rgba(0,0,0,.35)}
.price b{display:block;font:800 italic ${px(100 * u)}/0.95 'Barlow Condensed';white-space:nowrap}
.price s{display:block;font:700 ${px(24 * u)}/1 Montserrat;opacity:.7}`
    : `${BASE}
body{width:${px(w)};height:${px(h)};background:${dark};font-family:Montserrat,sans-serif;color:#fff;position:relative;overflow:hidden}
.pbox{position:absolute;left:0;right:0;top:0;height:${px(h - slabH + 70 * u)};overflow:hidden}
.pbox .ph{object-position:center 65%}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.3) 0%,rgba(0,0,0,0) 18%)}
.chip{position:absolute;top:${px(36 * u)};right:${px(36 * u)};width:${px(210 * u)};height:${px(120 * u)};background:#fff;border-radius:${px(20 * u)};padding:${px(12 * u)};box-shadow:0 ${px(8 * u)} ${px(24 * u)} rgba(0,0,0,.3)}
.chip.txt{font-size:${px(30 * u)}}
.tag{position:absolute;top:${px(40 * u)};left:${px(40 * u)};background:${dark};color:#fff;font:800 italic ${px(30 * u)}/1 'Barlow Condensed';letter-spacing:${px(3 * u)};padding:${px(12 * u)} ${px(22 * u)};transform:skewX(-10deg);text-transform:uppercase}
.slab{position:absolute;left:0;right:0;bottom:0;height:${px(slabH)};background:${primary};color:${onPrimary};clip-path:polygon(0 ${px(70 * u)},100% 0,100% 100%,0 100%)}
.slab2{position:absolute;left:0;right:0;bottom:0;height:${px(slabH + 16 * u)};background:${dark};clip-path:polygon(0 ${px(70 * u)},100% 0,100% ${px(16 * u)},0 ${px(86 * u)})}
.ttl{position:absolute;left:${px(44 * u)};bottom:${px(slabH - 170 * u)};right:${px(w * 0.4)};font:800 italic ${px(100 * u)}/0.95 'Barlow Condensed';text-transform:uppercase}
.ver{position:absolute;left:${px(48 * u)};bottom:${px(slabH - 210 * u)};right:${px(w * 0.4)};font:700 ${px(30 * u)}/1 Montserrat}
.specs{position:absolute;left:${px(48 * u)};bottom:${px(40 * u)};right:${px(w * 0.42)};display:flex;flex-wrap:wrap;gap:${px(8 * u)} ${px(22 * u)};font:700 ${px(26 * u)}/1.25 Montserrat}
.specs span+span::before{content:"•";margin-right:${px(22 * u)};opacity:.6}
.price{position:absolute;right:${px(36 * u)};bottom:${px(44 * u)};background:${dark};color:#fff;transform:rotate(-4deg);padding:${px(18 * u)} ${px(34 * u)};box-shadow:0 ${px(10 * u)} ${px(30 * u)} rgba(0,0,0,.35)}
.price b{display:block;font:800 italic ${px(118 * u)}/0.95 'Barlow Condensed';white-space:nowrap}
.price s{display:block;font:700 ${px(28 * u)}/1 Montserrat;opacity:.7}`;
  const specs = `<div class="specs">${x.specs.slice(0, 4).map((s) => `<span>${esc(s.value)}</span>`).join("")}</div>`;
  const title = `<div class="ttl nw">${esc(l.title)}</div>${l.version ? `<div class="ver nw">${esc(l.version)}</div>` : ""}`;
  const price = l.price ? `<div class="price">${l.strikePrice ? `<s>${esc(l.strikePrice)}</s>` : ""}<b>${esc(l.price)}</b></div>` : "";
  const body = land
    ? `<div class="pbox">${photo(d)}</div><div class="tag">${esc(d.garage.city)}</div>${logo(d, "chip")}
<div class="slab2"></div><div class="slab">${title}${specs}${price}</div>`
    : `<div class="pbox">${photo(d)}<div class="shade"></div></div><div class="tag">${esc(d.garage.city)}</div>${logo(d, "chip")}
<div class="slab2"></div><div class="slab">${specs}</div>
<div style="color:${onPrimary}">${title}</div>${price}`;
  return page(css, body + stampHtml(d.stamp, primary));
}

/** Premium : fond sombre, photo fondue, filets fins à la couleur du garage. */
function premium(x: Ctx): string {
  const { d, w, h, u, land, primary } = x;
  const l = d.labels;
  const bg = "#0E1013";
  const photoBox = land ? `left:0;top:0;bottom:0;width:${px(w * 0.62)}` : `left:0;right:0;top:0;height:${px(h * (h > w ? 0.64 : 0.6))}`;
  const fade = land ? `linear-gradient(90deg,rgba(14,16,19,0) 80%,${bg} 100%)` : `linear-gradient(180deg,rgba(14,16,19,.25) 0%,rgba(14,16,19,0) 25%,rgba(14,16,19,0) 82%,${bg} 100%)`;
  const info = land ? `left:${px(w * 0.6)};right:${px(56 * u)};top:${px(70 * u)};bottom:${px(56 * u)}` : `left:${px(60 * u)};right:${px(60 * u)};top:${px(h * (h > w ? 0.64 : 0.6) - 30 * u)};bottom:${px(56 * u)}`;
  const css = `${BASE}
body{width:${px(w)};height:${px(h)};background:${bg};font-family:Montserrat,sans-serif;color:#fff;position:relative;overflow:hidden}
.pbox{position:absolute;${photoBox};overflow:hidden}
.fade{position:absolute;inset:0;background:${fade}}
.chip{position:absolute;top:${px(40 * u)};left:${px(40 * u)};width:${px(190 * u)};height:${px(104 * u)};background:rgba(255,255,255,.94);border-radius:${px(14 * u)};padding:${px(10 * u)}}
.chip.txt{font-size:${px(28 * u)}}
.info{position:absolute;${info};display:flex;flex-direction:column;gap:${px(16 * u)}}
.kick{font:700 ${px(22 * u)}/1 Montserrat;letter-spacing:${px(8 * u)};text-transform:uppercase;color:${primary};display:flex;align-items:center;gap:${px(16 * u)}}
.kick::before{content:"";width:${px(56 * u)};height:2px;background:${primary}}
.title{font:700 ${px(64 * u)}/1.05 Montserrat;letter-spacing:${px(5 * u)};text-transform:uppercase}
.ver{font:500 ${px(28 * u)}/1.2 Montserrat;color:rgba(255,255,255,.7);letter-spacing:${px(1 * u)}}
.grid{display:grid;grid-template-columns:repeat(${land ? 2 : 4},1fr);border-top:1px solid rgba(255,255,255,.18);border-bottom:1px solid rgba(255,255,255,.18);margin-top:${px(8 * u)}}
.g{display:flex;flex-direction:column;align-items:center;gap:${px(8 * u)};padding:${px(18 * u)} ${px(6 * u)};font:600 ${px(24 * u)}/1.1 Montserrat;text-align:center}
.g svg{width:${px(34 * u)};height:${px(34 * u)};color:${primary}}
.foot{margin-top:auto;display:flex;align-items:flex-end;justify-content:space-between;gap:${px(20 * u)}}
.price{border:2px solid ${primary};padding:${px(16 * u)} ${px(30 * u)};font:700 ${px(64 * u)}/1 Montserrat;letter-spacing:${px(1 * u)};white-space:nowrap}
.price s{display:block;font:500 ${px(24 * u)}/1.2 Montserrat;opacity:.6}
.who{font:600 ${px(22 * u)}/1.4 Montserrat;color:rgba(255,255,255,.7);text-align:right}`;
  const body = `
<div class="pbox">${photo(d)}<div class="fade"></div></div>
${logo(d, "chip")}
<div class="info">
  <div class="kick">${esc(d.garage.name)}</div>
  <div class="title nw">${esc(l.title)}</div>
  ${l.version ? `<div class="ver nw">${esc(l.version)}</div>` : ""}
  <div class="grid">${x.specs.slice(0, 4).map((s) => `<div class="g">${s.icon}<span>${esc(s.value)}</span></div>`).join("")}</div>
  <div class="foot">${l.price ? `<div class="price">${l.strikePrice ? `<s>${esc(l.strikePrice)}</s>` : ""}${esc(l.price)}</div>` : "<div></div>"}
  <div class="who">${esc(d.garage.city)}${d.garage.phone ? `<br>${esc(d.garage.phone)}` : ""}</div></div>
</div>`;
  return page(css, body + stampHtml(d.stamp, primary));
}

/** Promo : pastille prix ronde qui déborde sur la photo, caractéristiques cochées, pied de contact. */
function promo(x: Ctx): string {
  const { d, w, h, u, land, primary, onPrimary, dark } = x;
  const l = d.labels;
  const footH = 96 * u;
  const photoH = land ? h - footH : h * (h > w ? 0.56 : 0.5);
  const r = 150 * u;
  const css = `${BASE}
body{width:${px(w)};height:${px(h)};background:${dark};font-family:Montserrat,sans-serif;color:#fff;position:relative;overflow:hidden}
.pbox{position:absolute;left:0;top:0;${land ? `width:${px(w * 0.58)};height:${px(photoH)}` : `right:0;height:${px(photoH)}`};overflow:hidden}
.chip{position:absolute;top:${px(30 * u)};left:${px(30 * u)};width:${px(200 * u)};height:${px(110 * u)};background:#fff;border-radius:${px(18 * u)};padding:${px(10 * u)};box-shadow:0 ${px(6 * u)} ${px(20 * u)} rgba(0,0,0,.25)}
.chip.txt{font-size:${px(28 * u)}}
.sticker{position:absolute;width:${px(r * 2)};height:${px(r * 2)};border-radius:50%;background:${primary};color:${onPrimary};display:flex;flex-direction:column;align-items:center;justify-content:center;transform:rotate(-10deg);
 box-shadow:0 0 0 ${px(8 * u)} #fff,0 ${px(14 * u)} ${px(36 * u)} rgba(0,0,0,.4);
 ${land ? `left:${px(w * 0.58 + (w * 0.42 - r * 2) / 2)};top:${px(h - footH - r * 2 - 36 * u)}` : `right:${px(48 * u)};top:${px(photoH - r * 0.45)}`}}
.sticker i{font:700 italic ${px(26 * u)}/1 Montserrat;text-transform:uppercase;letter-spacing:${px(2 * u)}}
.sticker b{font:800 italic ${px(r * 0.46)}/1 'Barlow Condensed';white-space:nowrap}
.sticker s{font:600 ${px(22 * u)}/1 Montserrat;opacity:.75}
.info{position:absolute;display:flex;flex-direction:column;gap:${px(16 * u)};
 ${land ? `left:${px(w * 0.58 + 44 * u)};right:${px(44 * u)};top:${px(50 * u)};bottom:${px(footH + r * 2 + 50 * u)}` : `left:${px(48 * u)};right:${px(48 * u + r * 2)};top:${px(photoH + 40 * u)};bottom:${px(footH + 24 * u)}`}}
.title{font:800 italic ${px(90 * u)}/0.95 'Barlow Condensed';text-transform:uppercase}
.ver{font:600 ${px(28 * u)}/1.15 Montserrat;opacity:.75}
.ticks{display:grid;grid-template-columns:${land ? "1fr" : "1fr 1fr"};gap:${px(12 * u)} ${px(26 * u)};margin-top:${px(8 * u)}}
.t{display:flex;align-items:center;gap:${px(12 * u)};font:700 ${px(28 * u)}/1.1 Montserrat}
.t svg{width:${px(38 * u)};height:${px(38 * u)};flex:none;color:${primary}}
.foot{position:absolute;left:0;right:0;bottom:0;height:${px(footH)};background:${primary};color:${onPrimary};display:flex;align-items:center;justify-content:center;gap:${px(40 * u)};font:800 ${px(32 * u)}/1 Montserrat;letter-spacing:${px(1 * u)}}
.foot svg{width:${px(40 * u)};height:${px(40 * u)}}`;
  const ticks = x.specs.slice(0, 4);
  const body = `
<div class="pbox">${photo(d)}${logo(d, "chip")}</div>
<div class="info">
  <div class="title nw">${esc(l.title)}</div>
  ${l.version ? `<div class="ver nw">${esc(l.version)}</div>` : ""}
  <div class="ticks">${ticks.map((s) => `<div class="t">${ICONS.check}<span class="nw">${esc(s.value)}</span></div>`).join("")}</div>
</div>
${l.price ? `<div class="sticker"><i>Prix</i><b>${esc(l.price)}</b>${l.strikePrice ? `<s>au lieu de ${esc(l.strikePrice)}</s>` : ""}</div>` : ""}
<div class="foot"><span>${esc(d.garage.name.toUpperCase())}</span>${d.garage.phone ? `<span>${esc(d.garage.phone)}</span>` : `<span>${esc(d.garage.city.toUpperCase())}</span>`}</div>`;
  return page(css, body + stampHtml(d.stamp, primary));
}

const RENDERERS = { epure, impact, premium, promo } as const;
export type ChartedStyle = keyof typeof RENDERERS;

export function styledBanner(style: ChartedStyle, d: TemplateInput, variant: BannerVariant): RenderSpec {
  const x = ctx(d, variant);
  return { html: RENDERERS[style](x), width: x.w, height: x.h };
}
