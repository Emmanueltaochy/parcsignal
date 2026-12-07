import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

/**
 * Parcours : connexion par lien magique en mode démo (le lien est écrit dans le journal du serveur),
 * puis arrivée sur « Mon parc ».
 * Prérequis : base seedée, serveur démarré avec SERVER_LOG pointant vers son journal.
 */
const SERVER_LOG = process.env.SERVER_LOG ?? "server.log";

test("connexion par lien magique puis accueil du garage", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/connexion$/);
  await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();

  await page.getByLabel("Votre e-mail").fill("demo@parcsignal.test");
  await page.getByRole("button", { name: "Recevoir mon lien" }).click();
  await expect(page.getByRole("heading", { name: "Regardez vos e-mails" })).toBeVisible();

  let link: string | undefined;
  await expect
    .poll(async () => {
      const log = await readFile(SERVER_LOG, "utf8");
      const matches = [...log.matchAll(/^(http\S+\/api\/auth\/callback\/nodemailer\S+)$/gm)];
      link = matches.at(-1)?.[1];
      return link;
    })
    .toBeTruthy();

  await page.goto(link!);
  await expect(page.getByRole("heading", { name: "NAD AUTOS" })).toBeVisible();
  await expect(page.getByText("VO ce mois")).toBeVisible();
  await expect(page.getByRole("button", { name: /Nouveau VO/ })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Mode démo");
});
