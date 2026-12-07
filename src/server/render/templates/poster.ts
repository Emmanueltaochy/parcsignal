import { esc, page } from "../html";
import type { TemplateInput } from "./types";

/** Affichette A4 portrait pour le pare-brise : prix lisible de loin, caractéristiques, contact. */
export function poster(d: TemplateInput, options: string[], accent: string): string {
  const l = d.labels;
  const rows: [string, string | null][] = [
    ["Année", l.year],
    ["1re mise en circulation", l.firstRegistration],
    ["Kilométrage", l.km],
    ["Énergie", l.energy],
    ["Boîte", l.gearbox ? `${l.gearbox}${l.gearboxPicto?.caption.includes("RAPPORTS") ? ` (${l.gearboxPicto.caption.replace(/\D/g, "")} rapports)` : ""}` : null],
    ["Puissance fiscale", l.fiscalPower],
    ["Puissance", l.powerHp?.replace("CH", "ch") ?? null],
    ["Places", l.seats],
  ];
  const css = `
@page{size:A4;margin:0}
html,body{width:210mm;height:297mm;overflow:hidden}
body{font-family:Montserrat,sans-serif;color:#111;display:flex;flex-direction:column}
.top{background:${accent};color:#fff;padding:9mm 12mm 7mm}
.top h1{font:800 italic 30pt/1 'Barlow Condensed'}
.top p{font:600 15pt/1.2 Montserrat;margin-top:2mm}
.photo{height:82mm;overflow:hidden}.photo img{width:100%;height:100%;object-fit:cover}
.price{text-align:center;font:800 64pt/1 'Barlow Condensed';padding:5mm 0 1mm}
.strike{text-align:center;font:600 18pt Montserrat;color:#666;text-decoration:line-through}
table{width:calc(100% - 24mm);margin:4mm 12mm;border-collapse:collapse;font-size:13pt}
td{padding:2mm 0;border-bottom:.3mm solid #ddd}td:last-child{text-align:right;font-weight:700}
.opts{margin:0 12mm;font-size:11pt;line-height:1.4}
.mentions{margin:3mm 12mm 0;font-weight:700;font-size:12pt;line-height:1.5}
.foot{margin-top:auto;background:#111;color:#fff;padding:6mm 12mm;font-size:12pt;line-height:1.5}
.foot b{font-size:15pt}`;
  const clean = (s: string) => s.replace(/^[^\p{L}\p{N}]+/u, "");
  const body = `
<div class="top"><h1>${esc(l.title)}</h1>${l.version ? `<p>${esc(l.version)}</p>` : ""}</div>
${d.bannerPhoto ? `<div class="photo"><img src="${d.bannerPhoto}"></div>` : ""}
${l.price ? `<div class="price">${esc(l.price)}</div>` : ""}
${l.strikePrice ? `<div class="strike">au lieu de ${esc(l.strikePrice)}</div>` : ""}
<table>${rows
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`)
    .join("")}</table>
${options.length ? `<div class="opts"><b>Équipements :</b> ${options.map(esc).join(" · ")}</div>` : ""}
<div class="mentions">${d.garage.fixedMentions.map((m) => esc(clean(m))).join("<br>")}</div>
<div class="foot"><b>${esc(d.garage.name)}</b> — ${esc(d.garage.city)}<br>
${d.garage.phone ? `Tél. ${esc(d.garage.phone)}<br>` : ""}${d.garage.postalAddress ? `${esc(d.garage.postalAddress)}<br>` : ""}${esc(d.garage.openingHoursShort ?? "")}</div>`;
  return page(css, body);
}
