import type { Metadata } from "next";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { loadSiteGarage, loadStock } from "@/server/site";
import { blockImages, loadSitePage } from "@/server/sitePages";
import { parseGarageSettings } from "@/domain/garage/settings";
import { HOME_SLUG } from "@/domain/site/blocks";
import { directionsHref, sitePath, telHref, whatsappHref } from "@/domain/site/site";
import { Blocks } from "@/components/site/Blocks";
import { BottomBar } from "@/components/site/BottomBar";

/** Aperçu d'une page hors ligne : réservé aux membres du garage connectés. */
async function canPreview(garageId: string): Promise<boolean> {
  const session = await auth();
  if (!session?.user?.id) return false;
  return (await db.membership.count({ where: { userId: session.user.id, garageId } })) > 0;
}

async function load(garageSlug: string, pageSlug: string, preview: boolean) {
  const site = await loadSiteGarage(garageSlug);
  if (!site || pageSlug === HOME_SLUG) return null;
  const page = await loadSitePage(site.garage.id, pageSlug, preview && (await canPreview(site.garage.id)));
  return page ? { site, page } : null;
}

export async function customPageMetadata(garageSlug: string, pageSlug: string): Promise<Metadata | null> {
  const r = await load(garageSlug, pageSlug, false);
  if (!r) return null;
  const { site, page } = r;
  return {
    title: `${page.title} · ${site.garage.name}`,
    description: page.description ?? `${page.title} : ${site.garage.name}, voitures d’occasion à ${site.garage.city}.`,
    alternates: { canonical: `${sitePath(site.garage.slug)}/${page.slug}` },
  };
}

/** Page personnalisée (blocs). null si elle n'existe pas ou n'est pas en ligne. */
export async function CustomPage({ garageSlug, pageSlug, preview }: { garageSlug: string; pageSlug: string; preview: boolean }) {
  const r = await load(garageSlug, pageSlug, preview);
  if (!r) return null;
  const { site, page } = r;
  const { garage } = site;
  const settings = parseGarageSettings(garage.settings);
  const [images, stock] = await Promise.all([blockImages(page.blocks), loadStock(garage.id, settings.maskPlates)]);
  const tel = telHref(garage.phone, garage.country);
  const wa = whatsappHref(garage.whatsapp ?? garage.phone, `Bonjour ${garage.name}, je vous contacte depuis votre site.`, garage.country);
  const hasForm = page.blocks.some((b) => b.type === "form");
  return (
    <main>
      {!page.published && <p className="bg-amber-300 px-4 py-2 text-center font-bold text-black">Aperçu : cette page n’est pas encore en ligne.</p>}
      <Blocks blocks={page.blocks} ctx={{ garage, images, stock, fallbackImage: stock.find((v) => v.cover)?.cover ?? null }} />
      <BottomBar
        garage={garage.slug}
        tel={tel}
        whatsapp={wa}
        directions={directionsHref(garage)}
        main={hasForm ? { href: "#rappel", label: "Rappel", icon: "mail" } : { href: `${sitePath(garage.slug)}#stock`, label: "Stock", icon: "car" }}
      />
    </main>
  );
}
