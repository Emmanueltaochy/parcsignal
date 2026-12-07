import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("connexion par lien magique puis accueil du garage", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/connexion$/);
  await login(page);
  await expect(page.getByRole("heading", { name: "NAD AUTOS" })).toBeVisible();
  await expect(page.getByText("VO ce mois")).toBeVisible();
  await expect(page.getByRole("button", { name: /Nouveau VO/ })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Mode démo");
});
