/**
 * Rendu des gabarits avec les données pilotes, pour comparer à l'œil avec samples/.
 * Usage : npx tsx scripts/preview-templates.ts <dossier de sortie>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { visualLabels } from "../src/domain/render/labels";
import { closeBrowser, renderImage, renderPdf } from "../src/server/render/browser";
import { dataUrl } from "../src/server/render/html";
import { nadAutosBanner } from "../src/server/render/templates/nadAutos";
import { popCarBanner } from "../src/server/render/templates/popCar";
import { poster } from "../src/server/render/templates/poster";
import { STORY_STYLES, story } from "../src/server/render/templates/story";
import type { TemplateInput } from "../src/server/render/templates/types";
import { blurredFrame } from "../src/server/render/carousel";
import { POPCAR_LOGO_HOLES, fillLogoHoles } from "../src/server/render/logo";

const out = process.argv[2] ?? ".data/preview";
mkdirSync(out, { recursive: true });
const img = (p: string) => dataUrl(readFileSync(p), p.endsWith(".png") ? "image/png" : "image/jpeg");

const nadGarage = {
  name: "NAD AUTOS", city: "Sainte-Clotilde", phone: null, postalAddress: null, wazeQuery: "NAD AUTOS",
  openingHours: [], openingHoursShort: "Lun–Ven 8h30–12h15 / 14h–18h • Sam 8h30–12h15 / 14h15–16h30", slogan: null,
  fixedMentions: ["✅ Véhicule révisé / CT", "💳 Financement possible en partenariat avec maison de crédit — CDI obligatoire"],
};
const clio: TemplateInput = {
  labels: visualLabels({ make: "RENAULT", model: "CLIO", engine: "TCe 90", trim: "Équilibre", year: 2022, energy: "ESSENCE", fiscalPower: 5, gearbox: "MANUAL", gears: 6, seats: 5, mileage: 95128, priceCents: 1090000, firstRegistration: "2022-09-30" }),
  garage: nadGarage,
  colors: { primary: "#E8101A", dark: "#0B0C0B" },
  logo: img("samples/nadautos/charte/logo-rond-provisoire.png"),
  backdrop: null,
  bannerPhoto: img("samples/nadautos/clio/02-avant-droit.jpg"),
  cutout: null,
  story: { front: img("samples/nadautos/clio/01-avant-gauche.jpg"), dash: img("samples/nadautos/clio/05-tdb-1.jpg"), rear: img("samples/nadautos/clio/04-arriere-droit.jpg") },
  stamp: null,
};
const pop: TemplateInput = {
  labels: visualLabels({ make: "HYUNDAI", model: "i10", engine: "1.0 67", trim: "ECO Initia", year: 2022, energy: "ESSENCE", fiscalPower: 4, powerHp: 67, gearbox: "MANUAL", seats: 4, mileage: 95380, priceCents: 790000, firstRegistration: "2022-10-05" }),
  garage: { ...nadGarage, name: "POP Car", wazeQuery: null, phone: "06 92 51 51 69", postalAddress: "9 bis Avenue Eudoxie Nonge, 97490 Sainte-Clotilde", openingHoursShort: "Lun–Ven 8h30–12h / 14h–18h • Sam 8h30–12h45" },
  colors: { navy: "#002452", red: "#760000", background: "#CEC3C1" },
  logo: img("samples/popcar/charte/logo-hd-sans-fond.png"),
  backdrop: img("samples/popcar/charte/fond-banniere.png"),
  bannerPhoto: img("samples/popcar/i10/02-avant-droit.jpg"),
  cutout: null,
  story: { front: img("samples/popcar/i10/01-avant-gauche.jpg"), dash: img("samples/popcar/i10/05-tdb.jpg"), rear: img("samples/popcar/i10/03-arriere-gauche.jpg") },
  stamp: null,
};

async function main() {
  pop.logo = dataUrl(await fillLogoHoles(readFileSync("samples/popcar/charte/logo-hd-sans-fond.png"), POPCAR_LOGO_HOLES), "image/png");
  for (const v of ["4x5", "1x1"] as const) {
    const s = nadAutosBanner(clio, v);
    writeFileSync(join(out, `nad-banniere-${v}.jpg`), await renderImage(s.html, { width: s.width, height: s.height, format: "jpeg", quality: 92 }));
  }
  const p = popCarBanner(pop);
  writeFileSync(join(out, "pop-banniere.jpg"), await renderImage(p.html, { width: p.width, height: p.height, outputWidth: 3840, format: "jpeg", quality: 100 }));
  const s1 = story(clio, STORY_STYLES["nad-autos"]!);
  writeFileSync(join(out, "nad-story.jpg"), await renderImage(s1.html, { width: 1080, height: 1920, format: "jpeg", quality: 95 }));
  const s2 = story(pop, STORY_STYLES["pop-car"]!);
  writeFileSync(join(out, "pop-story.jpg"), await renderImage(s2.html, { width: 1080, height: 1920, outputWidth: 2160, format: "jpeg", quality: 100 }));
  writeFileSync(join(out, "nad-affichette.pdf"), await renderPdf(poster(clio, ["Climatisation", "Bluetooth"], "#E8101A")));
  writeFileSync(join(out, "carrousel-1.jpg"), await blurredFrame(readFileSync("samples/nadautos/clio/05-tdb-1.jpg"), { width: 1080, height: 1350, quality: 90 }));
  await closeBrowser();
}
main();
