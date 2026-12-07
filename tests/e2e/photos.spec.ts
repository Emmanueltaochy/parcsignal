import { expect, test } from "@playwright/test";
import { login, resetDemoVehicles } from "./helpers";

const CLIO = "samples/nadautos/clio";

test.describe("prise de vue guidée", () => {
  test.beforeEach(async ({ page }) => {
    await resetDemoVehicles();
    await login(page);
    await page.goto("/vo/nouveau");
    await page.getByLabel("Plaque d’immatriculation").fill("GJ-924-TJ");
    await page.getByRole("button", { name: "Remplir la fiche", exact: true }).click();
    await expect(page.getByRole("heading", { name: "RENAULT CLIO" })).toBeVisible();
    await page.getByRole("link", { name: "Photos (0/10)" }).click();
    await expect(page.getByRole("heading", { name: "Photos", exact: true })).toBeVisible();
  });

  async function send(page: import("@playwright/test").Page, view: string, file: string) {
    await expect(page.getByRole("heading", { name: view, exact: true })).toBeVisible();
    await page.getByLabel("Choisir dans la galerie").setInputFiles(`${CLIO}/${file}`);
  }

  test("vue par vue, doublon signalé, récapitulatif, suppression", async ({ page }) => {
    await expect(page.getByText("Vue 1 sur 10")).toBeVisible();
    await send(page, "Avant gauche", "01-avant-gauche.jpg");
    await send(page, "Avant droit", "02-avant-droit.jpg");
    await send(page, "Arrière gauche", "03-arriere-gauche.jpg");
    await send(page, "Arrière droit", "doublon-de-03.jpg");

    // Le doublon est signalé tout de suite, sur l'écran suivant.
    await expect(page.getByRole("status").filter({ hasText: "ressemble beaucoup" })).toContainText("« Arrière droit » ressemble beaucoup à « Arrière gauche »");
    await expect(page.getByRole("heading", { name: "Tableau de bord", exact: true })).toBeVisible();
    await expect(page.getByText("4 photos prises")).toBeVisible();

    await page.getByRole("button", { name: "Voir le récapitulatif" }).click();
    const toCheck = page.getByRole("list", { name: "À vérifier" });
    await expect(toCheck).toContainText("« Arrière gauche » et « Arrière droit » semblent être la même photo.");
    await expect(toCheck).toContainText("Il manque 4 vues obligatoires.");
    await expect(toCheck).not.toContainText("Photo libre");
    await expect(page.getByRole("img", { name: "Avant gauche" })).toBeVisible();

    await page.getByRole("button", { name: "Supprimer Arrière droit" }).click();
    await expect(toCheck).not.toContainText("même photo");
    await expect(toCheck).toContainText("Il manque 5 vues obligatoires.");

    // Retour à la fiche : le compteur suit.
    await page.getByRole("link", { name: /Fiche RENAULT CLIO/ }).click();
    await expect(page.getByRole("link", { name: "Photos (3/10)" })).toBeVisible();
  });

  test("vue facultative : on peut la passer", async ({ page }) => {
    await page.goto(page.url() + "?vue=free-1");
    await expect(page.getByRole("heading", { name: /Photo libre/ })).toBeVisible();
    await expect(page.getByText("(facultative)")).toBeVisible();
    await page.getByRole("button", { name: "Passer" }).click();
    await expect(page.getByText("Vue 1 sur 10")).toBeVisible();
  });

  test("fichier qui n'est pas une image : message clair", async ({ page }) => {
    await page.getByLabel("Choisir dans la galerie").setInputFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("pas une image") });
    await expect(page.getByRole("alert").filter({ hasText: "Format" })).toContainText("Format d’image non pris en charge");
    await expect(page.getByRole("heading", { name: "Avant gauche", exact: true })).toBeVisible();
  });
});
