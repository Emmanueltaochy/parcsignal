import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { HOME_SLUG } from "@/domain/site/blocks";
import { siteState, sitePath, vehicleSitePath } from "@/domain/site/site";

export const dynamic = "force-dynamic";

/** Sites vitrines et fiches en ligne, pour Google. L'application elle-même n'est pas indexée. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const garages = await db.garage.findMany({
    where: { siteEnabled: true },
    select: {
      slug: true,
      vehicles: { where: { onSite: true, validatedAt: { not: null } } },
      sitePages: { where: { published: true, NOT: { slug: HOME_SLUG } }, select: { slug: true, updatedAt: true } },
    },
  });
  const url = (p: string) => new URL(p, env.APP_URL).toString();
  return garages.flatMap((g) => [
    { url: url(sitePath(g.slug)), changeFrequency: "daily" as const, priority: 1 },
    ...g.sitePages.map((p) => ({ url: url(`${sitePath(g.slug)}/${p.slug}`), lastModified: p.updatedAt, priority: 0.6 })),
    ...g.vehicles.filter((v) => siteState(v, now)).map((v) => ({ url: url(vehicleSitePath(g.slug, v)), lastModified: v.updatedAt, priority: 0.8 })),
  ]);
}
