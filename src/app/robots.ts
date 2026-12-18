import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { publicBase } from "@/lib/publicUrl";

export const dynamic = "force-dynamic";

/** Domaine public (landing + sites vitrines) : tout est indexable. Application : seuls les sites. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get("host") ?? "";
  const isPublic = new URL(publicBase()).host === host;
  return {
    rules: isPublic ? { userAgent: "*", allow: "/", disallow: "/api/" } : { userAgent: "*", allow: "/site/", disallow: "/" },
    sitemap: `${publicBase()}/sitemap.xml`,
  };
}
