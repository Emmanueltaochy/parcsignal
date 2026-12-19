import { expect, test } from "@playwright/test";
import { login, resetDemoVehicles } from "./helpers";

const CLIO = "samples/nadautos/clio";

test.describe("supports, vérification, kits", () => {
  test.setTimeout(120_000);
  test.beforeEach(async () => {
    await resetDemoVehicles();
  });

  test("parcours complet : fiche → photo → supports → validation → téléchargements → kit", async ({ page }) => {
    await login(page);
    await page.goto("/vo/nouveau");
    await page.getByLabel("Plaque d’immatriculation").fill("GJ-924-TJ");
    await page.getByRole("button", { name: "Remplir la fiche", exact: true }).click();
    await expect(page.getByRole("heading", { name: "RENAULT CLIO" })).toBeVisible();
    await page.locator('input[name="mileage"]').fill("31000");
    await page.locator('input[name="priceEur"]').fill("14990");
    await page.locator('input[name="seats"]').fill("5");
    await page.getByRole("button", { name: "Enregistrer la fiche" }).click();
    await expect(page.getByText("✓ Fiche complète")).toBeVisible();

    await page.getByRole("link", { name: /Photos \(0\// }).click();
    await page.waitForURL(/\/photos$/);
    await page.goto(page.url() + "?vue=front-right");
    const uploaded = page.waitForResponse((r) => r.url().includes("/photos") && r.request().method() === "POST");
    await page.getByLabel("Choisir dans la galerie").setInputFiles(`${CLIO}/02-avant-droit.jpg`);
    expect((await uploaded).ok()).toBe(true);
    await page.getByRole("button", { name: "Voir le récapitulatif" }).click();
    await page.getByRole("link", { name: "Créer les supports →" }).click();

    await page.getByRole("button", { name: "Créer les supports" }).click();
    await expect(page.getByRole("img", { name: "Bannière 4x5" })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByRole("img", { name: "Story" })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByLabel("Texte de l’annonce (Instagram et Facebook)")).toContainText("CLIO", { ignoreCase: true });

    // Règle du garage : un mot interdit bloque la validation.
    const body = page.getByLabel("Texte de l’annonce (Instagram et Facebook)");
    const original = await body.inputValue();
    await body.fill(original + "\nGarantie constructeur 2 ans");
    await page.getByRole("button", { name: "Enregistrer le texte" }).click();
    await expect(page.getByRole("list", { name: "Règles enfreintes" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Tout est bon ✓" })).toBeDisabled();
    await body.fill(original);
    await page.getByRole("button", { name: "Enregistrer le texte" }).click();
    await expect(page.getByText("✓ Le texte respecte les règles du garage.")).toBeVisible();

    await page.getByRole("button", { name: "Tout est bon ✓" }).click();
    await expect(page.getByText("✓ Validé. Vous pouvez publier")).toBeVisible();

    await page.getByRole("link", { name: "Téléchargements" }).click();
    const zip = page.waitForEvent("download");
    await page.getByRole("link", { name: "Tout télécharger (ZIP)" }).click();
    expect((await zip).suggestedFilename()).toMatch(/supports\.zip$/);

    await page.goto(page.url().replace("/telechargements", "/kits?canal=leboncoin"));
    await expect(page.getByRole("heading", { name: "Kit Leboncoin" })).toBeVisible();
    await expect(page.getByText(/RENAULT CLIO/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Copier la description" })).toBeVisible();

    // Publication (Meta simulé en démo) : il faut d'abord connecter Facebook.
    await page.goto(page.url().replace(/\/kits.*$/, "/publier"));
    await expect(page.getByText("Facebook n’est pas encore connecté.")).toBeVisible();
    const publishUrl = page.url();
    await page.getByRole("link", { name: "Connecter Facebook" }).click();
    await expect(page.getByRole("heading", { name: "Facebook et Instagram" })).toBeVisible();
    await page.getByRole("link", { name: "Connecter Facebook" }).click();
    await expect(page.getByText("✓ Facebook est connecté.")).toBeVisible();
    await page.goto(publishUrl);
    await page.getByRole("button", { name: "Publier" }).click();
    await expect(page.getByText("✓ C’est parti.")).toBeVisible();
    const suivi = page.getByRole("list", { name: "Suivi" });
    await expect(suivi.getByText("✓ Publiée")).toHaveCount(2, { timeout: 15_000 });
    await expect(suivi.getByText("Programmée")).toHaveCount(2); // stories, 3 min après

    // Programmer plus tard remplace la programmation en cours.
    await page.getByLabel("Programmer (heure de La Réunion)").check();
    await page.getByLabel("Date et heure").fill("2099-01-15T18:30");
    await page.getByRole("button", { name: "Publier" }).click();
    await expect(suivi.getByText("Programmée")).toHaveCount(4);
    await page.getByRole("button", { name: "Annuler" }).first().click();
    await expect(suivi.getByText("Programmée")).toHaveCount(3);

    // Boost local (simulé en démo) sur la publication Facebook.
    await page.getByText("Booster autour du garage").click();
    await page.getByRole("button", { name: "Booster (simulé)" }).click();
    await expect(page.getByText("✓ Boost lancé (simulé).")).toBeVisible();
    await expect(page.getByText(/Boost : 5 €\/jour, 3 j, 20 km · en cours/)).toBeVisible();

    // Vidéo verticale (formule Pro pendant l'essai).
    const studioUrl = publishUrl.replace("/publier", "/studio");
    await page.goto(studioUrl);
    await page.getByRole("button", { name: "Créer la vidéo" }).click();
    await expect(page.getByLabel("Vidéo verticale")).toBeVisible({ timeout: 60_000 });

    // Vendu : les visuels sont refaits avec le bandeau, à valider à nouveau ; plus rien de programmé.
    await page.goto(publishUrl.replace("/publier", ""));
    await page.getByRole("button", { name: "Vendu" }).click();
    await page.waitForURL(/\/studio$/);
    await expect(page.getByRole("button", { name: "Tout est bon ✓" })).toBeVisible({ timeout: 30_000 });
    await page.goto(publishUrl);
    await expect(suivi.getByText("Programmée")).toHaveCount(0);
    await page.goto(publishUrl.replace("/publier", ""));
    await expect(page.getByText("Statut : Vendu")).toBeVisible();
  });
});
