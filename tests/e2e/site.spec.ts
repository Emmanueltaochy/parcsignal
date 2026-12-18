import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { login, resetDemoVehicles } from "./helpers";

/** Un VO déjà validé par le vendeur (les supports ont leurs propres parcours). */
async function validatedVehicle(): Promise<string> {
  const { default: pg } = await import("pg");
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL ?? "postgresql://parcsignal:parcsignal@localhost:5432/parcsignal",
  });
  await client.connect();
  const id = "e2e" + randomUUID().replace(/-/g, "").slice(0, 20);
  try {
    await client.query(
      `INSERT INTO "Vehicle" (id, "garageId", "updatedAt", "validatedAt", status, make, model, engine, year, energy, gearbox, mileage, "priceCents", options)
       SELECT $1, id, now(), now(), 'READY', 'RENAULT', 'CLIO', 'TCe 90', 2021, 'ESSENCE', 'MANUAL', 42000, 1290000, '{}'
       FROM "Garage" WHERE slug = 'nad-autos'`,
      [id],
    );
  } finally {
    await client.end();
  }
  return id;
}

test("site du garage : mise en ligne au choix, fiche publique, demande de rappel dans Prospects", async ({ page }) => {
  await resetDemoVehicles();
  const id = await validatedVehicle();

  // Pas en ligne tant que le vendeur ne l'a pas choisi.
  await page.goto("/site/nad-autos");
  await expect(page.getByText("RENAULT CLIO")).toHaveCount(0);

  await login(page);
  await page.goto(`/vo/${id}/publier`);
  await page.getByRole("button", { name: "Mettre en ligne sur le site" }).click();
  await expect(page.getByText("✓ En ligne sur votre site.")).toBeVisible();
  // Bannière au choix : photos seules sur les réseaux, bannière sur le site.
  const social = page.getByRole("group", { name: "Bannière sur les réseaux" });
  await social.getByRole("button", { name: /Photos seules/ }).click();
  await expect(social.getByRole("button", { name: /Photos seules/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Le carrousel ne montre que les photos.")).toBeVisible();
  await expect(page.getByRole("group", { name: "Bannière sur le site" }).getByRole("button", { name: /Avec bannière/ })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/site/nad-autos");
  await page.getByRole("link", { name: /RENAULT CLIO/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: /RENAULT CLIO/ })).toBeVisible();
  await expect(page.getByText(/12\s?900\s€/).first()).toBeVisible();

  await page.getByLabel("Votre nom").fill("Client E2E");
  await page.getByLabel("Téléphone", { exact: true }).fill("0692 11 22 33");
  await page.getByLabel(/J’accepte que le garage me recontacte/).check();
  await page.getByRole("button", { name: "Être rappelé par le garage" }).click();
  await expect(page.getByText("Merci ! Le garage vous recontacte très vite.")).toBeVisible();

  await page.goto("/prospects");
  await expect(page.getByText("Client E2E")).toBeVisible();
});
