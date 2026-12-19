import { expect, test } from "@playwright/test";
import { login } from "./helpers";

/** Repart d'un parrainage vide pour Nad Autos (garages filleuls créés par ce test supprimés). */
async function resetReferrals() {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://parcsignal:parcsignal@localhost:5432/parcsignal" });
  await client.connect();
  try {
    await client.query(`DELETE FROM "Garage" WHERE slug LIKE 'garage-filleul-test%'`);
    await client.query(`DELETE FROM "User" WHERE email LIKE 'filleul-%@parcsignal.test'`);
    await client.query(
      `UPDATE "Garage" SET "connectAccountId" = NULL, "connectReady" = false, "selfBillingAcceptedAt" = NULL WHERE slug IN ('nad-autos', 'pop-car')`,
    );
  } finally {
    await client.end();
  }
}

test.beforeEach(resetReferrals);

test("parrainage : lien, inscription du filleul à −10 %, commission de 20 % versée au parrain", async ({ page, browser }) => {
  // Le parrain récupère son lien.
  await login(page);
  await page.goto("/");
  await page.getByRole("link", { name: /Parrainage/ }).click();
  await expect(page.getByRole("heading", { name: "Parrainage" })).toBeVisible();
  const link = (await page.locator("p.font-mono").first().textContent())!.trim();
  expect(link).toMatch(/\/parrain\/[A-Z0-9]+-[A-Z0-9]{4}$/);
  await expect(page.getByText("Pas encore de filleul")).toBeVisible();

  // Le filleul clique sur le lien, s'identifie, crée son garage.
  const ctx = await browser.newContext();
  const filleul = await ctx.newPage();
  await filleul.goto(new URL(link).pathname);
  await expect(filleul.getByRole("heading", { name: "Créer mon garage" })).toBeVisible();
  await expect(filleul.getByText(/Parrainé par NAD AUTOS/)).toBeVisible();
  await login(filleul, `filleul-${test.info().project.name}@parcsignal.test`);
  await expect(filleul.getByRole("heading", { name: "Créer mon garage" })).toBeVisible();
  await filleul.getByLabel("Nom du garage").fill(`Garage Filleul Test ${test.info().project.name}`);
  await filleul.getByLabel("Ville").fill("Le Port");
  await filleul.getByLabel("Adresse du garage").fill("1 rue du Port, 97420 Le Port");
  await filleul.getByLabel("Téléphone du garage").fill("0692 12 34 56");
  await expect(filleul.getByLabel("Code de parrainage (facultatif)")).not.toHaveValue("");
  await filleul.getByRole("button", { name: "Créer mon garage" }).click();
  await expect(filleul.getByRole("link", { name: /Nouveau VO/ })).toBeVisible();

  // Il s'abonne : −10 % affiché, paiement simulé.
  await filleul.goto("/abonnement");
  await expect(filleul.getByText(/Parrainage : −10 %/)).toBeVisible();
  await filleul.getByRole("button", { name: "Choisir Pro" }).click();
  await expect(filleul.getByText("✓ Merci ! Votre formule est active.")).toBeVisible();
  await ctx.close();

  // Le parrain voit son filleul et la commission : 20 % de 134,10 € = 26,82 €, en attente.
  await page.reload();
  await expect(page.getByText(`Garage Filleul Test ${test.info().project.name}`).first()).toBeVisible();
  await expect(page.getByRole("cell", { name: /26,82/ })).toBeVisible();
  await expect(page.getByRole("cell", { name: "En attente" })).toBeVisible();

  // Il relie son compte (simulé) après avoir accepté l'autofacturation : la commission est versée.
  await page.getByRole("button", { name: "Relier mon compte bancaire" }).click();
  await expect(page.getByText("Cochez l’accord d’autofacturation")).toBeVisible();
  await page.getByRole("checkbox", { name: /J’accepte l’autofacturation/ }).check();
  await page.getByRole("button", { name: "Relier mon compte bancaire" }).click();
  await expect(page).toHaveURL(/connect=retour/);
  await expect(page.getByText("✓ Compte bancaire relié")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Versée" })).toBeVisible();
  await page.getByRole("link", { name: /Relevé/ }).click();
  await expect(page.getByRole("heading", { name: /Relevé de commissions/ })).toBeVisible();
  await expect(page.getByText("26,82").last()).toBeVisible();
});

test("un code de parrainage inconnu est refusé à l'inscription", async ({ page }) => {
  await login(page, `filleul-x-${test.info().project.name}@parcsignal.test`);
  await expect(page.getByRole("heading", { name: "Créer mon garage" })).toBeVisible();
  await page.getByLabel("Nom du garage").fill("Garage Filleul Test X");
  await page.getByLabel("Ville").fill("Le Port");
  await page.getByLabel("Adresse du garage").fill("1 rue du Port, 97420 Le Port");
  await page.getByLabel("Téléphone du garage").fill("0692 12 34 56");
  await page.getByLabel("Code de parrainage (facultatif)").fill("FAUX-ZZZZ");
  await page.getByRole("button", { name: "Créer mon garage" }).click();
  await expect(page.getByText(/Code de parrainage inconnu/)).toBeVisible();
});
