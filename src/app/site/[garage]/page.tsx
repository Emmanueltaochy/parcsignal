import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadSiteGarage, loadStock } from "@/server/site";
import { parseGarageSettings } from "@/domain/garage/settings";
import { directionsHref, filterStock, parseFilters, telHref, vehicleSitePath, whatsappHref } from "@/domain/site/site";
import { ENERGY_LABELS } from "@/domain/vehicle/facts";
import { BottomBar } from "@/components/site/BottomBar";
import { VehicleCard } from "@/components/site/VehicleCard";
import { TrackedLink } from "@/components/site/Track";
import { WhatsAppIcon } from "@/components/site/Icons";
import { Blocks } from "@/components/site/Blocks";
import { blockImages, loadSitePage } from "@/server/sitePages";
import { HOME_SLUG } from "@/domain/site/blocks";

type Props = { params: Promise<{ garage: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await loadSiteGarage((await params).garage);
  if (!site) return {};
  const { garage } = site;
  return {
    title: `${garage.name} · Voitures d’occasion à ${garage.city}`,
    description: garage.slogan ?? `Le stock de ${garage.name} à ${garage.city} : photos, vidéos, prix et caractéristiques. Appelez ou écrivez au garage en un geste.`,
    alternates: { canonical: `/site/${garage.slug}` },
  };
}

export default async function SiteHome({ params, searchParams }: Props) {
  const { garage: slug } = await params;
  const site = await loadSiteGarage(slug);
  if (!site) notFound();
  const { garage, mentions } = site;
  const settings = parseGarageSettings(garage.settings);
  const all = await loadStock(garage.id, settings.maskPlates);
  const filters = parseFilters(await searchParams);
  const stock = filterStock(all, filters);
  const available = all.filter((v) => v.state !== "sold").length;
  const energies = [...new Set(all.map((v) => v.energy).filter((e): e is NonNullable<typeof e> => Boolean(e)))];
  const tel = telHref(garage.phone, garage.country);
  const wa = whatsappHref(garage.whatsapp ?? garage.phone, `Bonjour ${garage.name}, je vous contacte depuis votre site.`, garage.country);
  const home = await loadSitePage(garage.id, HOME_SLUG);
  const homeImages = home ? await blockImages(home.blocks) : {};
  const heroImage = all.find((v) => v.state === "available" && v.cover)?.cover ?? null;
  const select = "min-h-12 rounded-xl border-2 border-black/10 bg-white px-3 text-base";

  return (
    <main>
      <section className="relative isolate overflow-hidden bg-[var(--site-dark)] text-white">
        {heroImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={heroImage} alt="" fetchPriority="high" className="site-kenburns absolute inset-0 -z-10 h-full w-full object-cover opacity-45" />
        )}
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,var(--site-dark)_15%,transparent_85%)] opacity-90" />
        <div className="absolute -bottom-32 -left-24 -z-10 h-96 w-96 rounded-full bg-[var(--site-primary)] opacity-30 blur-3xl" />
        <div className="mx-auto flex min-h-[62svh] max-w-6xl flex-col justify-end gap-5 px-4 pb-12 pt-20 md:pb-20">
          <span className="h-1.5 w-20 rounded-full bg-[var(--site-primary)]" />
          <p className="text-sm font-semibold uppercase tracking-[.25em] opacity-80">{garage.city}</p>
          <h1 className="site-display site-rise max-w-4xl text-[clamp(2.5rem,6.5vw,5.2rem)] font-extrabold leading-[1]">{garage.slogan ?? `Les voitures d’occasion de ${garage.name}`}</h1>
          <p className="text-lg opacity-90">
            <strong className="text-[var(--site-primary)] [filter:brightness(1.2)]">{available}</strong> véhicule{available > 1 ? "s" : ""} disponible{available > 1 ? "s" : ""} sur le parc
          </p>
          {mentions.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {mentions.slice(0, 4).map((m) => (
                <li key={m} className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">
                  {m}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-3">
            <a href="#stock" className="flex min-h-14 items-center rounded-xl bg-[var(--site-primary)] px-6 text-lg font-extrabold text-[var(--site-on-primary)]">
              Voir le stock
            </a>
            {wa && (
              <TrackedLink garage={garage.slug} kind="WHATSAPP" href={wa} className="flex min-h-14 items-center gap-2 rounded-xl border-2 border-white/40 px-5 text-lg font-bold">
                <WhatsAppIcon /> WhatsApp
              </TrackedLink>
            )}
          </div>
        </div>
      </section>

      <section id="stock" className="mx-auto flex max-w-6xl scroll-mt-20 flex-col gap-5 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="site-display text-3xl font-extrabold">Notre stock</h2>
          <form className="flex flex-wrap gap-2" aria-label="Filtrer le stock">
            {energies.length > 1 && (
              <select name="energie" defaultValue={filters.energy ?? ""} aria-label="Énergie" className={select}>
                <option value="">Toutes énergies</option>
                {energies.map((e) => (
                  <option key={e} value={e}>
                    {ENERGY_LABELS[e]}
                  </option>
                ))}
              </select>
            )}
            <select name="boite" defaultValue={filters.gearbox ?? ""} aria-label="Boîte" className={select}>
              <option value="">Toutes boîtes</option>
              <option value="MANUAL">Manuelle</option>
              <option value="AUTOMATIC">Automatique</option>
            </select>
            <input name="prix" type="number" inputMode="numeric" min={0} step={500} defaultValue={filters.maxPrice ?? ""} placeholder="Prix max (€)" aria-label="Prix maximum" className={`${select} w-36`} />
            <select name="tri" defaultValue={{ recent: "", "price-asc": "prix-croissant", "price-desc": "prix-decroissant", km: "km" }[filters.sort]} aria-label="Trier" className={select}>
              <option value="">Arrivages récents</option>
              <option value="prix-croissant">Prix croissant</option>
              <option value="prix-decroissant">Prix décroissant</option>
              <option value="km">Kilométrage</option>
            </select>
            <button className="min-h-12 rounded-xl bg-[var(--site-dark)] px-5 font-bold text-white">Filtrer</button>
          </form>
        </div>
        {stock.length === 0 ? (
          <p className="rounded-2xl bg-white p-6 text-lg">
            {all.length === 0 ? "Les prochains arrivages arrivent bientôt. Appelez-nous pour connaître le stock du moment." : "Aucun véhicule ne correspond à ces critères."}
          </p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {stock.map((v) => (
              <VehicleCard key={v.id} v={v} href={vehicleSitePath(garage.slug, v)} />
            ))}
          </div>
        )}
      </section>

      {home && <Blocks blocks={home.blocks} ctx={{ garage, images: homeImages, stock: all, fallbackImage: heroImage }} />}

      <section className="mx-auto grid max-w-6xl gap-5 px-4 py-4 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 ring-1 ring-black/5">
          <h2 className="site-display mb-3 text-2xl font-extrabold">Horaires</h2>
          <ul className="flex flex-col gap-1">
            {garage.openingHours.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl bg-white p-6 ring-1 ring-black/5">
          <h2 className="site-display text-2xl font-extrabold">Venir au garage</h2>
          {garage.postalAddress && <p>{garage.postalAddress}</p>}
          {garage.accessDirections && <p className="opacity-80">{garage.accessDirections}</p>}
          <TrackedLink garage={garage.slug} kind="DIRECTIONS" href={directionsHref(garage)} className="mt-auto flex min-h-12 items-center justify-center rounded-xl bg-[var(--site-dark)] font-bold text-white">
            Itinéraire avec Waze
          </TrackedLink>
        </div>
      </section>

      <BottomBar garage={garage.slug} tel={tel} whatsapp={wa} directions={directionsHref(garage)} main={{ href: "#stock", label: "Stock", icon: "car" }} />
    </main>
  );
}
