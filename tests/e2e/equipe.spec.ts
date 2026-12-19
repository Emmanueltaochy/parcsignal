import { expect, test } from "@playwright/test";
import { login, resetDemoVehicles } from "./helpers";

const EMPLOYEE = "employe.e2e@parcsignal.test";

test("autorisations : le gérant choisit ce que voit l'employé", async ({ page, context }) => {
  await resetDemoVehicles();
  await login(page);
  await page.goto("/abonnement");
  await page.getByRole("button", { name: "Choisir Parc" }).click();
  await expect(page.getByText("Formule Parc", { exact: true })).toBeVisible();

  // Invitation avec les choix par défaut : parc, sans chiffres ni prospects.
  await page.goto("/reglages/equipe");
  await page.getByLabel("Ajouter un employé").fill(EMPLOYEE);
  const invite = page.getByRole("group", { name: "Ce qu’il peut voir et faire" });
  await expect(invite.getByLabel(/Ajouter des VO/)).toBeChecked();
  await expect(invite.getByLabel(/Chiffres du garage/)).not.toBeChecked();
  await expect(invite.getByLabel(/Prospects/)).not.toBeChecked();
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByText(/✓ Ajouté/)).toBeVisible();

  // L'employé : scan et stock, pas de chiffres, pas de prospects.
  await context.clearCookies();
  await login(page, EMPLOYEE);
  await expect(page.getByRole("link", { name: "➕ Nouveau VO" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Chiffres du mois" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Quota du mois" })).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "Navigation" });
  await expect(nav.getByRole("link", { name: "Stock" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Scanner" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Prospects" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Réglages" })).toHaveCount(0);
  await page.goto("/prospects");
  await expect(page).toHaveURL(/\/\?interdit=leads/);
  await expect(page.getByText("Votre compte n’a pas accès à « Prospects »")).toBeVisible();
  await nav.getByRole("link", { name: "Stock" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Stock" })).toBeVisible();

  // Le gérant ajoute les chiffres.
  await context.clearCookies();
  await login(page);
  await page.goto("/reglages/equipe");
  const perms = page.getByRole("form", { name: `Autorisations de ${EMPLOYEE}` });
  await perms.getByLabel(/Chiffres du garage/).check();
  await perms.getByRole("button", { name: "Enregistrer les autorisations" }).click();
  await expect(page.getByText("✓ Autorisations enregistrées.")).toBeVisible();

  await context.clearCookies();
  await login(page, EMPLOYEE);
  await expect(page.getByRole("region", { name: "Chiffres du mois" })).toBeVisible();
});
