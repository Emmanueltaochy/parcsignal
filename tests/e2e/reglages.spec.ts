import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("réglages du garage", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.getByLabel("Garage").selectOption("nad-autos").catch(() => {});
    await page.getByRole("link", { name: /Réglages du garage/ }).click();
    await expect(page.getByRole("heading", { name: /Réglages · NAD AUTOS/ })).toBeVisible();
  });

  test("l'aperçu suit le gabarit et signale les règles enfreintes", async ({ page }) => {
    const preview = page.locator("pre");
    await expect(preview).toContainText("🚗 RENAULT CLIO");
    await expect(preview).toContainText("📍 Tapez sur Waze : NAD AUTOS");

    const mentions = page.getByLabel("Mentions fixes");
    await mentions.fill(`${await mentions.inputValue()}\n🔄 Reprise possible`);
    await expect(page.getByText("Expression interdite : « reprise » (« Reprise »)")).toBeVisible();
  });

  test("une variable inconnue bloque l'enregistrement", async ({ page }) => {
    const tpl = page.getByLabel("Gabarit");
    await tpl.fill(`${await tpl.inputValue()}\n{prixx}`);
    await expect(page.getByText("Variable inconnue : {prixx}")).toBeVisible();
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Corrigez" })).toBeVisible();
  });

  test("les modifications sont enregistrées", async ({ page }) => {
    const hours = page.getByLabel("Horaires courts (story)");
    const original = await hours.inputValue();
    await hours.fill("Lun–Sam 8h–18h");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Réglages enregistrés." })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Horaires courts (story)")).toHaveValue("Lun–Sam 8h–18h");
    // remise en état pour les autres parcours
    await page.getByLabel("Horaires courts (story)").fill(original);
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Réglages enregistrés." })).toBeVisible();
  });
});

test("changer de garage : Pop Car, Facebook seulement", async ({ page }) => {
  await login(page);
  await page.getByLabel("Garage").selectOption("pop-car");
  await page.getByRole("button", { name: "Changer" }).click();
  await expect(page.getByRole("heading", { name: "POP Car" })).toBeVisible();
  await page.getByRole("link", { name: /Réglages du garage/ }).click();
  await expect(page.getByLabel("Instagram", { exact: true })).not.toBeChecked();
  await expect(page.getByLabel("Page Facebook")).toBeChecked();
  await expect(page.locator("pre")).toContainText("✨ Citadine fiable");
  await page.goto("/");
  await page.getByLabel("Garage").selectOption("nad-autos");
  await page.getByRole("button", { name: "Changer" }).click();
  await expect(page.getByRole("heading", { name: "NAD AUTOS" })).toBeVisible();
});
