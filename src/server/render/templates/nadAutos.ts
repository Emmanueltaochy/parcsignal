import { esc, page } from "../html";
import { ICONS } from "../icons";
import { stampHtml, type RenderSpec, type TemplateInput } from "./types";

/**
 * Bannière Nad Autos (références : samples/nadautos/{clio,i10,troc}/00-banniere.png).
 * Deux formats : 4:5 (1080×1350) et 1:1 (1080×1080). Mise en page fidèle, valeurs issues de la fiche.
 * Sert aussi de gabarit « générique » paramétré par les couleurs de la charte.
 */
const LAYOUTS = {
  "4x5": { w: 1080, h: 1350, photo: 953, band: 127, pictos: 138, foot: 132 },
  "1x1": { w: 1080, h: 1080, photo: 695, band: 115, pictos: 135, foot: 135 },
} as const;
export type NadVariant = keyof typeof LAYOUTS;

export function nadAutosBanner(d: TemplateInput, variant: NadVariant): RenderSpec {
  const L = LAYOUTS[variant];
  const red = d.colors.primary ?? "#E8101A";
  const black = d.colors.dark ?? "#0B0C0B";
  const l = d.labels;
  const titleSize = l.title.length > 16 ? 50 : 58;

  const pictos = [
    { icon: ICONS.calendar, value: l.year, caption: "ANNÉE" },
    { icon: ICONS.gauge, value: l.km, caption: "KILOMÉTRAGE" },
    { icon: ICONS.engine, value: l.fiscalPower, caption: "PUISSANCE FISCALE" },
    { icon: ICONS.gearbox, value: l.gearboxPicto?.value ?? null, caption: l.gearboxPicto?.caption ?? "BOÎTE" },
    { icon: ICONS.fuel, value: l.energy?.toUpperCase() ?? null, caption: "ÉNERGIE" },
    { icon: ICONS.seat, value: l.seats, caption: "PLACES" },
  ].filter((p) => p.value);

  // Voiture détourée sur le décor si les deux existent ; sinon la photo entière.
  const photoLayer =
    d.cutout && d.backdrop
      ? `<img class="cover" src="${d.backdrop}"><div class="shadow"></div><img class="car" src="${d.cutout}">`
      : d.bannerPhoto
        ? `<img class="cover" src="${d.bannerPhoto}">`
        : `<div class="cover" style="background:#333"></div>`;

  const css = `
body{width:${L.w}px;height:${L.h}px;background:${black};font-family:Montserrat,sans-serif;color:#fff;position:relative}
.frame{position:absolute;inset:0;border:8px solid ${red};z-index:40;pointer-events:none}
.photo{position:absolute;left:0;top:0;width:${L.w}px;height:${L.photo}px;overflow:hidden}
.cover{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.car{position:absolute;left:5%;right:5%;bottom:3%;width:90%;height:80%;object-fit:contain;object-position:center bottom;filter:contrast(1.06) saturate(1.08)}
.shadow{position:absolute;left:14%;right:14%;bottom:2%;height:7%;background:radial-gradient(ellipse at center,rgba(0,0,0,.55),rgba(0,0,0,0) 70%)}
.band{position:absolute;left:0;top:${L.photo}px;width:${L.w}px;height:${L.band}px;background:${black};border-top:5px solid ${red};border-bottom:3px solid ${red}}
.title{position:absolute;left:34px;top:8px;font:800 italic ${titleSize}px/1 'Barlow Condensed',sans-serif;letter-spacing:.5px;white-space:nowrap;max-width:420px}
.sub{position:absolute;left:38px;top:${L.band * 0.56}px;display:flex;align-items:center;gap:16px}
.engine{font:600 italic 30px/1 Montserrat,sans-serif}
.trim{background:${red};font:800 italic 28px/1 'Barlow Condensed',sans-serif;padding:6px 20px;border-radius:10px;text-transform:uppercase;letter-spacing:.5px}
.logo{position:absolute;left:${L.w / 2 - 82}px;top:${L.photo - 38}px;width:164px;height:164px;border-radius:50%;border:5px solid ${red};background:#fff;overflow:hidden;z-index:30;box-shadow:0 0 0 4px ${black}}
.logo img{width:100%;height:100%;object-fit:cover}
.logo .txt{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:${black};font:800 italic 44px/0.9 'Barlow Condensed';text-align:center}
.price{position:absolute;right:-10px;top:14px;height:${L.band - 34}px;padding:0 40px 0 46px;background:${red};transform:skewX(-14deg);display:flex;align-items:center}
.price span{transform:skewX(14deg);font:800 italic 60px/1 'Barlow Condensed',sans-serif;white-space:nowrap}
.pictos{position:absolute;left:0;top:${L.photo + L.band}px;width:${L.w}px;height:${L.pictos}px;display:flex;align-items:center;padding:0 14px;background:${black}}
.p{flex:1;display:flex;flex-direction:column;align-items:center;text-align:center;border-right:3px solid ${red};height:76%;justify-content:center;gap:3px}
.p:last-child{border-right:none}
.p svg{width:40px;height:40px;color:#fff;margin-bottom:4px}
.p b{font:800 24px/1 Montserrat,sans-serif;white-space:nowrap}
.p i{font:600 italic 15px/1.1 Montserrat,sans-serif;color:#e6e6e6;white-space:nowrap}
.foot{position:absolute;left:0;bottom:0;width:${L.w}px;height:${L.foot}px;display:flex;align-items:center;justify-content:space-around;
 background:repeating-linear-gradient(115deg,${black} 0 26px,#3a0507 26px 30px),${black};border-top:4px solid ${red}}
.f{display:flex;align-items:center;gap:20px;font:800 30px/1.08 Montserrat,sans-serif}
.f svg{width:72px;height:72px;color:#fff}
.slash{font:800 italic 90px/1 'Barlow Condensed';color:${red}}`;

  const body = `
<div class="photo">${photoLayer}</div>
<div class="band">
  <div class="title">${esc(l.title)}</div>
  <div class="sub">${l.engine ? `<span class="engine">${esc(l.engine)}</span>` : ""}${l.trim ? `<span class="trim">${esc(l.trim)}</span>` : ""}</div>
  ${l.price ? `<div class="price"><span>TARIF : ${esc(l.price)}</span></div>` : ""}
</div>
<div class="logo">${d.logo ? `<img src="${d.logo}">` : `<div class="txt">${esc(d.garage.name)}</div>`}</div>
<div class="pictos">${pictos.map((p) => `<div class="p">${p.icon}<b>${esc(p.value)}</b><i>${esc(p.caption).replace(" (", "<br>(")}</i></div>`).join("")}</div>
<div class="foot">
  <div class="f">${ICONS.check}<span>VÉHICULE<br>RÉVISÉ / CT</span></div>
  <div class="slash">/</div>
  <div class="f">${ICONS.euro}<span>FINANCEMENT<br>POSSIBLE</span></div>
</div>
<div class="frame"></div>
${stampHtml(d.stamp, red)}`;
  return { html: page(css, body), width: L.w, height: L.h };
}
