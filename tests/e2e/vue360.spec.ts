import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { login, resetDemoVehicles } from "./helpers";

const VIDEO = fileURLToPath(new URL("./fixtures/tour-360.webm", import.meta.url));
const SHORT = fileURLToPath(new URL("./fixtures/trop-court.webm", import.meta.url));

/** Un VO validé et en ligne sur le site de Nad Autos. */
async function vehicleOnSite(): Promise<string> {
  const { default: pg } = await import("pg");
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL ?? "postgresql://parcsignal:parcsignal@localhost:5432/parcsignal",
  });
  await client.connect();
  const id = "e2e" + randomUUID().replace(/-/g, "").slice(0, 20);
  try {
    await client.query(
      `INSERT INTO "Vehicle" (id, "garageId", "updatedAt", "validatedAt", status, "onSite", "onSiteSince", make, model, engine, year, energy, gearbox, mileage, "priceCents", options)
       SELECT $1, id, now(), now(), 'PUBLISHED', true, now(), 'PEUGEOT', '208', 'PureTech 100', 2022, 'ESSENCE', 'MANUAL', 31000, 1590000, '{}'
       FROM "Garage" WHERE slug = 'nad-autos'`,
      [id],
    );
  } finally {
    await client.end();
  }
  return id;
}

test("vue 360° : vidéo découpée dans le téléphone, vue qui tourne sur la fiche et sur le site", async ({ page }) => {
  await resetDemoVehicles();
  const id = await vehicleOnSite();
  await login(page);

  await page.goto(`/vo/${id}`);
  await page.getByRole("link", { name: /Vue 360°/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Vue 360°" })).toBeVisible();

  const exterior = page.getByRole("region", { name: "Extérieur" });
  await exterior.getByText("ou choisir une vidéo déjà filmée").locator("input").setInputFiles(SHORT);
  await expect(exterior.getByText(/Vidéo trop courte \(3 s\)/)).toBeVisible();
  await exterior.getByText("ou choisir une vidéo déjà filmée").locator("input").setInputFiles(VIDEO);
  const viewer = exterior.getByRole("slider", { name: /Vue 360° extérieur/ });
  await expect(viewer).toBeVisible({ timeout: 20_000 });
  await expect(viewer).toHaveAttribute("aria-valuemax", "36");

  // Glisser fait tourner la voiture.
  const box = (await viewer.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(viewer).not.toHaveAttribute("aria-valuenow", "1");
  // Clavier.
  await viewer.focus();
  const before = Number(await viewer.getAttribute("aria-valuenow"));
  await page.keyboard.press("ArrowRight");
  await expect(viewer).toHaveAttribute("aria-valuenow", String((before % 36) + 1));

  await page.goto(`/vo/${id}`);
  await expect(page.getByRole("link", { name: "Vue 360° ✓ (extérieur)" })).toBeVisible();

  // Sur le site du garage, la vue 360° ouvre la galerie.
  await page.goto("/site/nad-autos");
  await page.getByRole("link", { name: /PEUGEOT 208/ }).first().click();
  await expect(page.getByRole("slider", { name: /Vue 360° extérieur/ })).toBeVisible();

  // Le tableau de bord signale le 360°.
  await page.goto("/");
  await expect(page.getByTitle("Vue 360° disponible").first()).toBeVisible();

  // Suppression.
  await page.goto(`/vo/${id}/360`);
  await page.getByRole("button", { name: "Supprimer cette vue 360°" }).click();
  await expect(page.getByRole("region", { name: "Extérieur" }).getByText("Filmer le tour")).toBeVisible();
});
