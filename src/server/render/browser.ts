import type { Browser } from "playwright";

/**
 * Rendu HTML → image ou PDF avec un Chromium partagé (lancé une fois par processus).
 * Les gabarits sont du HTML autonome : images et polices en data: URL, aucun accès réseau.
 */
let browser: Promise<Browser> | undefined;

async function getBrowser(): Promise<Browser> {
  browser ??= import("playwright").then(({ chromium }) =>
    chromium.launch({ args: ["--no-sandbox", "--font-render-hinting=none"] }),
  );
  const b = await browser;
  if (!b.isConnected()) {
    browser = undefined;
    return getBrowser();
  }
  return b;
}

export interface ImageOptions {
  /** Taille de mise en page, en pixels CSS. */
  width: number;
  height: number;
  /** Largeur de sortie en pixels (la hauteur suit le ratio). Défaut : width. */
  outputWidth?: number;
  format: "jpeg" | "png";
  quality?: number;
}

export async function renderImage(html: string, o: ImageOptions): Promise<Buffer> {
  const b = await getBrowser();
  const page = await b.newPage({ viewport: { width: o.width, height: o.height }, deviceScaleFactor: (o.outputWidth ?? o.width) / o.width });
  try {
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    return await page.screenshot({
      type: o.format,
      quality: o.format === "jpeg" ? (o.quality ?? 92) : undefined,
      clip: { x: 0, y: 0, width: o.width, height: o.height },
    });
  } finally {
    await page.close();
  }
}

export async function renderPdf(html: string): Promise<Buffer> {
  const b = await getBrowser();
  const page = await b.newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    return await page.pdf({ format: "A4", printBackground: true, margin: { top: "0", bottom: "0", left: "0", right: "0" } });
  } finally {
    await page.close();
  }
}

export async function closeBrowser() {
  if (browser) await (await browser).close().catch(() => undefined);
  browser = undefined;
}
