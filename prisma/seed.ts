/**
 * Données de départ : les deux garages pilotes, tirés de samples/<garage>/garage.json,
 * et un compte de démonstration propriétaire des deux.
 * Idempotent : peut être relancé sans dupliquer.
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, RuleKind } from "../src/generated/prisma/client";
import { DEFAULT_SETTINGS, POPCAR_SETTINGS } from "../src/domain/garage/settings";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));

const nad = readJson("samples/nadautos/garage.json");
const pop = readJson("samples/popcar/garage.json");

const DEMO_EMAIL = process.env.SEED_DEMO_EMAIL ?? "demo@parcsignal.test";

async function upsertGarage(input: {
  slug: string;
  data: Omit<Parameters<typeof db.garage.create>[0]["data"], "slug">;
  brand: { templateSlug: string; colors: object; fonts: object; fixedMentions: string[] };
  textTemplate: string;
  rules: { kind: RuleKind; config: object }[];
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
  await db.garageRule.createMany({ data: input.rules.map((r) => ({ garageId: garage.id, ...r })) });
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
      fixedMentions: nad.mentions_fixes,
    },
    textTemplate: nad.gabarit_texte,
    rules: [
      { kind: RuleKind.FORBIDDEN_PHRASE, config: { phrases: nad.regles.expressions_interdites } },
      { kind: RuleKind.FORBIDDEN_PHRASE, config: { phrases: ["garantie"], label: "Ne jamais mentionner la garantie" } },
      { kind: RuleKind.SAME_TEXT_ALL_CHANNELS, config: { channels: ["INSTAGRAM_FEED", "FACEBOOK_FEED"] } },
      { kind: RuleKind.STRIKE_PRICE_FORMAT, config: { format: nad.regles.prix_barre_format } },
    ],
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
      fixedMentions: pop.regles.mentions_obligatoires,
    },
    textTemplate: pop.gabarit_texte,
    rules: [
      { kind: RuleKind.FORBIDDEN_PHRASE, config: { phrases: pop.regles.expressions_interdites } },
      { kind: RuleKind.REQUIRED_PHRASE, config: { phrases: pop.regles.mentions_obligatoires } },
    ],
  });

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
