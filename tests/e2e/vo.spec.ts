import { expect, test } from "@playwright/test";
import { login, resetDemoVehicles } from "./helpers";

test.describe("nouveau VO depuis la plaque", () => {
  test.beforeEach(async ({ page }) => {
    await resetDemoVehicles();
    await login(page);
    await page.getByRole("link", { name: /Nouveau VO/ }).click();
    await expect(page.getByRole("heading", { name: "Nouveau VO" })).toBeVisible();
  });

  test("plaque réunionnaise → fiche pré-remplie → compléter km, prix, places", async ({ page }) => {
    await page.getByLabel("Plaque d’immatriculation").fill("gj 924 tj");
    await page.getByRole("button", { name: "Remplir la fiche", exact: true }).click();

    await expect(page.getByRole("heading", { name: "RENAULT CLIO" })).toBeVisible();
    await expect(page.getByText("GJ-924-TJ")).toBeVisible();
    await expect(page.getByText(/Fiche remplie depuis la plaque/)).toBeVisible();
    await expect(page.getByLabel("Finition")).toHaveValue("Équilibre");
    await expect(page.getByText("À compléter : Places, Kilométrage, Prix")).toBeVisible();

    await page.getByLabel("Kilométrage").fill("95 128");
    await page.getByLabel(/^Prix( à compléter)?$/).fill("10900");
    await page.getByLabel("Places").fill("5");
    await page.getByLabel("Climatisation", { exact: true }).check();
    await page.getByRole("button", { name: "Enregistrer la fiche" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Fiche enregistrée." })).toBeVisible();
    await expect(page.getByText("✓ Fiche complète")).toBeVisible();

    await page.goto("/");
    await expect(page.getByRole("link", { name: /RENAULT CLIO.*GJ-924-TJ · 95 128 km.*10 900 €/ }).first()).toBeVisible();
  });

  test("même plaque deux fois : la fiche existante est rouverte", async ({ page }) => {
    await page.getByLabel("Plaque d’immatriculation").fill("GK-040-FH");
    await page.getByRole("button", { name: "Remplir la fiche", exact: true }).click();
    await expect(page.getByText(/Fiche remplie depuis la plaque/)).toBeVisible();
    const first = page.url().split("?")[0];
    await page.goto("/vo/nouveau");
    await page.getByLabel("Plaque d’immatriculation").fill("GK040FH");
    await page.getByRole("button", { name: "Remplir la fiche", exact: true }).click();
    await expect(page.getByText(/déjà dans votre parc/)).toBeVisible();
    expect(page.url().split("?")[0]).toBe(first);
  });

  test("plaque invalide : message clair, rien n'est créé", async ({ page }) => {
    await page.getByLabel("Plaque d’immatriculation").fill("AB-12-CD");
    await page.getByRole("button", { name: "Remplir la fiche", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Plaque invalide" })).toHaveText("Plaque invalide. Format attendu : AB-123-CD.");
  });

  test("plaque introuvable : la fiche s'ouvre vide, à remplir", async ({ page }) => {
    await page.getByLabel("Plaque d’immatriculation").fill("ZZ-123-ZZ");
    await page.getByRole("button", { name: "Remplir la fiche", exact: true }).click();
    await expect(page.getByText(/Plaque introuvable/)).toBeVisible();
    await expect(page.getByLabel("Marque")).toHaveValue("");
  });

  test("service plaque indisponible : « Réessayer la recherche » relance la consultation", async ({ page }) => {
    await page.getByLabel("Plaque d’immatriculation").fill("GJ-321-WM");
    await page.getByRole("button", { name: "Remplir la fiche", exact: true }).click();
    await expect(page.getByText(/Fiche remplie depuis la plaque/)).toBeVisible();
    await page.goto(page.url().split("?")[0] + "?plaque=indisponible");
    await page.getByRole("button", { name: "Réessayer la recherche" }).click();
    await expect(page.getByText(/Fiche remplie depuis la plaque/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Réessayer la recherche" })).toHaveCount(0);
  });

  test("prix barré inférieur au prix : refusé", async ({ page }) => {
    await page.getByLabel("Plaque d’immatriculation").fill("GJ-320-WM");
    await page.getByRole("button", { name: "Remplir la fiche", exact: true }).click();
    await expect(page.getByLabel("Modèle")).toHaveValue("i10");
    await page.getByLabel(/^Prix( à compléter)?$/).fill("8900");
    await page.getByLabel("Prix barré (facultatif)").fill("7900");
    await page.getByRole("button", { name: "Enregistrer la fiche" }).click();
    await expect(page.getByText("Le prix barré doit être supérieur au prix")).toBeVisible();
  });
});
