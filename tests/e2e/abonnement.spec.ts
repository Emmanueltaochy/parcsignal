import { expect, test } from "@playwright/test";
import { login, resetDemoVehicles } from "./helpers";

test.beforeEach(async () => {
  await resetDemoVehicles();
});

test("essai sans carte, prix TTC à La Réunion, passage en Découverte (paiement simulé)", async ({ page }) => {
  await login(page);
  await page.goto("/reglages");
  await page.getByRole("link", { name: "Abonnement" }).click();
  await expect(page.getByText("Essai gratuit : encore 14 jours (fonctions Pro)")).toBeVisible();
  await expect(page.getByText(/0 VO sur 20/)).toBeVisible();
  const formules = page.getByRole("region", { name: "Formules" });
  await expect(formules.getByText(/soit 64,02\s€ TTC \(TVA 8,5 %\)/)).toBeVisible();
  await expect(formules.getByText(/soit 161,67\s€ TTC/)).toBeVisible();

  await page.getByRole("button", { name: "Choisir Découverte" }).click();
  await expect(page.getByText("✓ Merci ! Votre formule est active.")).toBeVisible();
  await expect(page.getByText("Formule Découverte", { exact: true })).toBeVisible();
  await expect(page.getByText(/0 VO sur 5/)).toBeVisible();
  await expect(page.getByText("✓ Votre formule")).toBeVisible();
});

test("tableau des coûts : invisible pour un garage", async ({ page }) => {
  await login(page);
  const res = await page.goto("/admin");
  expect(res?.status()).toBe(404);
});

test("équipe : une place en Pro, trois en Parc", async ({ page }) => {
  await login(page);
  await page.goto("/reglages/equipe");
  await expect(page.getByText("1 / 1 utilisateur")).toBeVisible();
  await expect(page.getByText("Pour ajouter un vendeur, passez à la formule Parc")).toBeVisible();

  await page.goto("/abonnement");
  await page.getByRole("button", { name: "Choisir Parc" }).click();
  await expect(page.getByText("Formule Parc", { exact: true })).toBeVisible();

  await page.goto("/reglages/equipe");
  await expect(page.getByText("1 / 3 utilisateurs")).toBeVisible();
  await page.getByLabel("Ajouter un vendeur").fill("vendeur.e2e@parcsignal.test");
  await page.getByRole("button", { name: "Ajouter" }).click();
  await expect(page.getByText(/✓ Ajouté/)).toBeVisible();
  await expect(page.getByText("2 / 3 utilisateurs")).toBeVisible();
  await page.getByRole("button", { name: "Retirer vendeur.e2e@parcsignal.test" }).click();
  await expect(page.getByText("1 / 3 utilisateurs")).toBeVisible();
});
