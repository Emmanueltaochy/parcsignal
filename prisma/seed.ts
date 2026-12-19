/**
 * Données de départ : les deux garages pilotes, tirés de samples/<garage>/garage.json,
 * et un compte de démonstration propriétaire des deux.
 * Idempotent : peut être relancé sans dupliquer.
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import { DEFAULT_SETTINGS, POPCAR_SETTINGS } from "../src/domain/garage/settings";
import { normalizeTemplate, pilotGarageFacts, pilotRules, type PilotGarageJson } from "../src/domain/garage/pilots";
import type { Rule } from "../src/domain/text/rules";
import { storage } from "../src/server/storage";
import { POPCAR_LOGO_HOLES, fillLogoHoles } from "../src/server/render/logo";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const readJson = (p: string): PilotGarageJson & Record<string, any> => JSON.parse(readFileSync(p, "utf8"));

const nad = readJson("samples/nadautos/garage.json");
const pop = readJson("samples/popcar/garage.json");

const DEMO_EMAIL = process.env.SEED_DEMO_EMAIL ?? "demo@parcsignal.test";

async function upsertGarage(input: {
  slug: string;
  data: Pick<
    Prisma.GarageUncheckedCreateInput,
    "name" | "city" | "postalAddress" | "phone" | "slogan" | "openingHours" | "openingHoursShort" | "accessDirections" | "wazeQuery" | "settings"
  >;
  brand: { templateSlug: string; colors: object; fonts: object; fixedMentions: string[] };
  textTemplate: string;
  rules: Rule[];
}) {
  const garage = await db.garage.upsert({
    where: { slug: input.slug },
    create: { slug: input.slug, ...input.data },
    update: input.data,
  });
  await db.brand.upsert({
    where: { garageId: garage.id },
    create: { garageId: garage.id, ...input.brand },
    update: input.brand,
  });
  await db.textTemplate.upsert({
    where: { garageId: garage.id },
    create: { garageId: garage.id, body: input.textTemplate },
    update: { body: input.textTemplate },
  });
  await db.garageRule.deleteMany({ where: { garageId: garage.id } });
  await db.garageRule.createMany({
    data: input.rules.map((r) => ({ garageId: garage.id, kind: r.kind, config: r.config, enabled: r.enabled ?? true })),
  });
  return garage;
}

async function main() {
  const nadGarage = await upsertGarage({
    slug: "nad-autos",
    data: {
      name: nad.nom,
      city: "Sainte-Clotilde",
      accessDirections: nad.acces,
      wazeQuery: nad.waze,
      slogan: nad.slogan,
      openingHours: nad.horaires,
      openingHoursShort: "Lun–Ven 8h30–12h15 / 14h–18h • Sam 8h30–12h15 / 14h15–16h30",
      settings: DEFAULT_SETTINGS,
    },
    brand: {
      templateSlug: "nad-autos",
      colors: { primary: nad.couleurs.rouge, dark: nad.couleurs.noir, light: nad.couleurs.blanc },
      fonts: { display: "Barlow Condensed", body: "Montserrat" },
      fixedMentions: pilotGarageFacts(nad).fixedMentions,
    },
    textTemplate: normalizeTemplate("nad-autos", nad.gabarit_texte),
    rules: pilotRules(nad),
  });

  const popGarage = await upsertGarage({
    slug: "pop-car",
    data: {
      name: pop.nom,
      city: "Sainte-Clotilde",
      postalAddress: pop.adresse,
      phone: pop.telephone,
      slogan: pop.slogan,
      openingHours: pop.horaires,
      openingHoursShort: pop.horaires_courts,
      settings: POPCAR_SETTINGS,
    },
    brand: {
      templateSlug: "pop-car",
      colors: { navy: pop.couleurs.navy, red: pop.couleurs.rouge_fonce, background: pop.couleurs.gris_fond, light: pop.couleurs.blanc },
      fonts: { display: "Poppins", body: "Poppins" },
      fixedMentions: pilotGarageFacts(pop).fixedMentions,
    },
    textTemplate: normalizeTemplate("pop-car", pop.gabarit_texte),
    rules: pilotRules(pop),
  });

  // Fichiers de charte : logo et décor de bannière, dans le stockage (S3 ou disque local).
  const s = storage();
  const brandKey = (garageId: string, name: string) => `garages/${garageId}/brand/${name}`;
  const nadLogo = brandKey(nadGarage.id, "logo-rond-provisoire.png");
  await s.put(nadLogo, readFileSync("samples/nadautos/charte/logo-rond-provisoire.png"), "image/png");
  // Décor Nad Autos : à reconstruire (photo de l'emplacement vide demandée au garage). Sans décor,
  // la bannière pose la photo entière.
  await db.brand.update({ where: { garageId: nadGarage.id }, data: { logoKey: nadLogo } });

  const popLogo = brandKey(popGarage.id, "logo-hd-plein.png");
  const popDecor = brandKey(popGarage.id, "fond-banniere.png");
  await s.put(popLogo, await fillLogoHoles(readFileSync("samples/popcar/charte/logo-hd-sans-fond.png"), POPCAR_LOGO_HOLES), "image/png");
  await s.put(popDecor, readFileSync("samples/popcar/charte/fond-banniere.png"), "image/png");
  await db.brand.update({ where: { garageId: popGarage.id }, data: { logoKey: popLogo, bannerBackdropKey: popDecor } });

  const user = await db.user.upsert({
    where: { email: DEMO_EMAIL },
    create: { email: DEMO_EMAIL, name: "Compte démo", emailVerified: new Date() },
    update: {},
  });
  for (const garageId of [nadGarage.id, popGarage.id]) {
    await db.membership.upsert({
      where: { userId_garageId: { userId: user.id, garageId } },
      create: { userId: user.id, garageId, role: "OWNER" },
      update: {},
    });
  }
  console.info(`Seed terminé : ${nadGarage.name}, ${popGarage.name} ; compte démo ${DEMO_EMAIL}`);
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
