import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("connexion par code (webapp) puis accueil du garage", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/connexion$/);
  await login(page);
  await expect(page.getByRole("heading", { name: "NAD AUTOS" })).toBeVisible();
  await expect(page.getByText("VO ce mois")).toBeVisible();
  await expect(page.getByRole("link", { name: /Nouveau VO/ })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Mode démo");
});

test("un mauvais code est refusé sans connecter", async ({ page }) => {
  await page.goto("/connexion");
  await page.getByLabel("Votre e-mail").fill("demo@parcsignal.test");
  await page.getByRole("button", { name: "Recevoir mon code" }).click();
  await expect(page.getByText("demo@parcsignal.test")).toBeVisible();
  await page.getByLabel("Code reçu").fill("000000");
  await page.getByRole("button", { name: "Me connecter" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Code incorrect ou expiré" })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL(/\/connexion$/);
});

test("après 6 mauvais codes, l'adresse est bloquée un quart d'heure", async ({ page }) => {
  const email = `essais-${test.info().project.name}-${Date.now()}@parcsignal.test`;
  for (let i = 0; i < 6; i++) {
    await page.goto(`/api/auth/callback/nodemailer?token=00000${i}&email=${encodeURIComponent(email)}`);
    await expect(page.locator("#code-err")).toContainText("Code incorrect");
  }
  await page.goto(`/api/auth/callback/nodemailer?token=123456&email=${encodeURIComponent(email)}`);
  await expect(page.locator("#code-err")).toContainText("Trop d'essais");
});
