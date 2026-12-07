import { expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const SERVER_LOG = process.env.SERVER_LOG ?? "server.log";

/** Connexion par lien magique en mode démo : le lien est lu dans le journal du serveur. */
export async function login(page: Page, email = "demo@parcsignal.test") {
  const before = (await readFile(SERVER_LOG, "utf8")).length;
  await page.goto("/connexion");
  await page.getByLabel("Votre e-mail").fill(email);
  await page.getByRole("button", { name: "Recevoir mon lien" }).click();
  await expect(page.getByRole("heading", { name: "Regardez vos e-mails" })).toBeVisible();
  let link: string | undefined;
  await expect
    .poll(async () => {
      const log = (await readFile(SERVER_LOG, "utf8")).slice(before);
      link = [...log.matchAll(/^(http\S+\/api\/auth\/callback\/nodemailer\S+)$/gm)].at(-1)?.[1];
      return link;
    })
    .toBeTruthy();
  await page.goto(link!);
}
