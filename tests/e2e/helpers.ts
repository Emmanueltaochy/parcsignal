import { expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const SERVER_LOG = process.env.SERVER_LOG ?? "server.log";

/** Connexion par code en mode démo : le code est lu dans le journal du serveur, puis tapé comme dans la webapp. */
export async function login(page: Page, email = "demo@parcsignal.test") {
  const before = (await readFile(SERVER_LOG, "utf8")).length;
  await page.goto("/connexion");
  await page.getByLabel("Votre e-mail").fill(email);
  await page.getByRole("button", { name: "Recevoir mon code" }).click();
  await expect(page.getByRole("heading", { name: "Regardez vos e-mails" })).toBeVisible();
  let code: string | undefined;
  await expect
    .poll(async () => {
      const log = (await readFile(SERVER_LOG, "utf8")).slice(before);
      code = [...log.matchAll(/Lien de connexion pour \S+ \(code (\d{6})\)/g)].at(-1)?.[1];
      return code;
    })
    .toBeTruthy();
  await page.getByLabel("Code reçu").fill(code!);
  await page.getByRole("button", { name: "Me connecter" }).click();
}

/** Repart d'un parc vide pour les garages de démonstration. Jamais en production. */
export async function resetDemoVehicles() {
  if (process.env.NODE_ENV === "production") throw new Error("Refusé en production");
  const { default: pg } = await import("pg");
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL ?? "postgresql://parcsignal:parcsignal@localhost:5432/parcsignal",
  });
  await client.connect();
  try {
    await client.query(
      `DELETE FROM "SitePage" WHERE "garageId" IN (SELECT id FROM "Garage" WHERE slug IN ('nad-autos', 'pop-car'))`,
    );
    await client.query(
      `DELETE FROM "Lead" WHERE "garageId" IN (SELECT id FROM "Garage" WHERE slug IN ('nad-autos', 'pop-car'))`,
    );
    await client.query(
      `DELETE FROM "Vehicle" WHERE "garageId" IN (SELECT id FROM "Garage" WHERE slug IN ('nad-autos', 'pop-car'))`,
    );
    await client.query(
      `DELETE FROM "Membership" WHERE role = 'SELLER' AND "garageId" IN (SELECT id FROM "Garage" WHERE slug IN ('nad-autos', 'pop-car'))`,
    );
    await client.query(
      `DELETE FROM "Subscription" WHERE "garageId" IN (SELECT id FROM "Garage" WHERE slug IN ('nad-autos', 'pop-car'))`,
    );
    await client.query(
      `DELETE FROM "ChannelConnection" WHERE "garageId" IN (SELECT id FROM "Garage" WHERE slug IN ('nad-autos', 'pop-car'))`,
    );
  } finally {
    await client.end();
  }
}
