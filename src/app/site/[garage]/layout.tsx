import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/700.css";
import "@fontsource/montserrat/800.css";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import "@fontsource/barlow-condensed/700.css";
import type { Metadata } from "next";
import Link from "next/link";
import { publicBase } from "@/lib/publicUrl";
import { notFound } from "next/navigation";
import { loadSiteGarage } from "@/server/site";
import { directionsHref, sitePath, telHref } from "@/domain/site/site";
import { PhoneIcon } from "@/components/site/Icons";
import { TrackedLink } from "@/components/site/Track";
import { loadNavPages } from "@/server/sitePages";

/** Liens canoniques et images de partage sur le domaine public (parcsignal.com). */
export async function generateMetadata(): Promise<Metadata> {
  return { metadataBase: new URL(publicBase()) };
}

const FONTS: Record<string, string> = {
  Montserrat: '"Montserrat", system-ui, sans-serif',
  Poppins: '"Poppins", system-ui, sans-serif',
  "Barlow Condensed": '"Barlow Condensed", "Montserrat", system-ui, sans-serif',
};

export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ garage: string }> }) {
  const { garage: slug } = await params;
  const site = await loadSiteGarage(slug);
  if (!site) notFound();
  const { garage, theme, fonts, logoUrl } = site;
  const tel = telHref(garage.phone, garage.country);
  const pages = await loadNavPages(garage.id);
  const style = {
    "--site-primary": theme.primary,
    "--site-on-primary": theme.onPrimary,
    "--site-dark": theme.dark,
    "--site-light": theme.light,
    "--site-display": FONTS[fonts.display ?? ""] ?? FONTS.Montserrat,
    "--site-body": FONTS[fonts.body ?? ""] ?? FONTS.Montserrat,
  } as React.CSSProperties;

  return (
    <div style={style} className="site min-h-dvh bg-[#f6f6f4] pb-20 text-[#1c1f22] md:pb-0">
      <header className="sticky top-0 z-30 border-b border-black/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2">
          <Link href={sitePath(garage.slug)} className="flex min-h-12 min-w-0 items-center gap-3">
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-contain" />
            )}
            <span className="min-w-0">
              <span className="site-display block truncate text-xl font-extrabold leading-tight">{garage.name}</span>
              <span className="block truncate text-sm opacity-70">Voitures d’occasion · {garage.city}</span>
            </span>
          </Link>
          <div className="hidden items-center gap-2 md:flex">
            <TrackedLink garage={garage.slug} kind="DIRECTIONS" href={directionsHref(garage)} className="min-h-12 rounded-xl px-4 py-3 font-semibold hover:bg-black/5">
              Itinéraire
            </TrackedLink>
            {tel && (
              <TrackedLink garage={garage.slug} kind="CALL" href={tel} className="flex min-h-12 items-center gap-2 rounded-xl bg-[var(--site-primary)] px-4 font-bold text-[var(--site-on-primary)]">
                <PhoneIcon /> {garage.phone}
              </TrackedLink>
            )}
          </div>
        </div>
        {pages.length > 0 && (
          <nav aria-label="Pages du site" className="site-gallery mx-auto flex max-w-6xl gap-1 px-2 pb-2 md:px-4">
            <Link href={`${sitePath(garage.slug)}#stock`} className="flex min-h-11 shrink-0 items-center rounded-full px-4 font-semibold hover:bg-black/5">
              Stock
            </Link>
            {pages.map((p) => (
              <Link key={p.slug} href={`${sitePath(garage.slug)}/${p.slug}`} className="flex min-h-11 shrink-0 items-center rounded-full px-4 font-semibold hover:bg-black/5">
                {p.title}
              </Link>
            ))}
          </nav>
        )}
      </header>
      {children}
      <footer className="mt-12 bg-[var(--site-dark)] px-4 py-10 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 text-sm opacity-90">
          <p className="site-display text-lg font-bold">{garage.legalName ?? garage.name}</p>
          {garage.postalAddress && <p>{garage.postalAddress}</p>}
          {garage.siret && <p>SIRET {garage.siret}</p>}
          <p className="opacity-70">Prix TTC. Photos non contractuelles. Les informations sont données à titre indicatif : demandez la fiche complète au garage.</p>
          <p className="opacity-70">Site réalisé avec ParcSignal.</p>
        </div>
      </footer>
    </div>
  );
}
