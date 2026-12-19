import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { absolute, countView, loadSiteGarage, loadSiteVehicle, loadStock } from "@/server/site";
import { parseGarageSettings } from "@/domain/garage/settings";
import { carJsonLd, directionsHref, idFromParam, sitePath, telHref, vehicleParam, vehicleSitePath, whatsappHref } from "@/domain/site/site";
import { ENERGY_LABELS, GEARBOX_LABELS, formatDateFr, formatPriceEur, formatThousands } from "@/domain/vehicle/facts";
import { BottomBar } from "@/components/site/BottomBar";
import { STATE_BADGE, VehicleCard } from "@/components/site/VehicleCard";
import { TrackedLink } from "@/components/site/Track";
import { MapIcon, PhoneIcon, WhatsAppIcon } from "@/components/site/Icons";
import { LeadForm } from "./LeadForm";
import { SpinGallery } from "@/components/SpinViewer";
import { CustomPage, customPageMetadata } from "./CustomPage";

type Props = { params: Promise<{ garage: string; vo: string }>; searchParams: Promise<{ apercu?: string }> };

async function load(p: Props["params"]) {
  const { garage: slug, vo } = await p;
  const site = await loadSiteGarage(slug);
  if (!site) return null;
  const data = await loadSiteVehicle(site.garage.id, idFromParam(vo));
  return data ? { site, data, vo } : null;
}

const title = (v: { make: string; model: string; engine: string | null; year: number | null }) => [v.make, v.model, v.engine, v.year].filter(Boolean).join(" ");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await load(params);
  if (!r) {
    const { garage, vo } = await params;
    return (await customPageMetadata(garage, vo)) ?? { title: "Page introuvable" };
  }
  const { site, data } = r;
  const v = data.vehicle;
  const price = v.priceCents != null ? ` – ${formatPriceEur(v.priceCents)} €` : "";
  const description = [v.year, v.mileage != null ? `${formatThousands(v.mileage)} km` : null, v.energy ? ENERGY_LABELS[v.energy] : null, `chez ${site.garage.name} à ${site.garage.city}`]
    .filter(Boolean)
    .join(" · ");
  const image = data.bannerShareUrl ?? (data.images[0] ? absolute(data.images[0]) : undefined);
  return {
    title: `${title(v)}${price} · ${site.garage.name}`,
    description,
    alternates: { canonical: vehicleSitePath(site.garage.slug, v) },
    openGraph: { title: `${v.make} ${v.model}${price}`, description, type: "website", images: image ? [{ url: image }] : undefined },
  };
}

export default async function SiteVehicle({ params, searchParams }: Props) {
  const r = await load(params);
  if (!r) {
    // Pas un VO : peut-être une page du garage (« /site/nad-autos/financement »).
    const { garage, vo } = await params;
    const page = await CustomPage({ garageSlug: garage, pageSlug: vo, preview: (await searchParams).apercu === "1" });
    if (page) return page;
    notFound();
  }
  const { site, data, vo } = r;
  const { garage, mentions } = site;
  const v = data.vehicle;
  // Une adresse dont le libellé a changé (modèle corrigé…) renvoie vers la bonne.
  if (vo !== vehicleParam(v)) permanentRedirect(vehicleSitePath(garage.slug, v));
  await countView(v.id, (await headers()).get("user-agent"));

  const price = v.priceCents != null ? `${formatPriceEur(v.priceCents)} €` : null;
  const name = `${v.make} ${v.model}`;
  const tel = telHref(garage.phone, garage.country);
  const wa = whatsappHref(garage.whatsapp ?? garage.phone, `Bonjour, je suis intéressé(e) par la ${name}${price ? ` à ${price}` : ""} vue sur votre site. Est-elle toujours disponible ?`, garage.country);
  const settings = parseGarageSettings(garage.settings);
  const others = (await loadStock(garage.id, settings.maskPlates)).filter((o) => o.id !== v.id && o.state === "available").slice(0, 3);
  const badge = STATE_BADGE[data.state];
  const facts = [
    ["Année", v.year],
    ["1re mise en circulation", v.firstRegistration ? formatDateFr(v.firstRegistration) : null],
    ["Kilométrage", v.mileage != null ? `${formatThousands(v.mileage)} km` : null],
    ["Énergie", v.energy ? ENERGY_LABELS[v.energy] : null],
    ["Boîte", v.gearbox ? `${GEARBOX_LABELS[v.gearbox]}${v.gears ? ` ${v.gears} rapports` : ""}` : null],
    ["Puissance", v.powerHp ? `${v.powerHp} ch` : null],
    ["Puissance fiscale", v.fiscalPower ? `${v.fiscalPower} CV` : null],
    ["Places", v.seats],
    ["Couleur", v.color],
  ].filter((f): f is [string, string | number] => f[1] != null && f[1] !== "");
  const jsonLd = carJsonLd({
    url: absolute(vehicleSitePath(garage.slug, v)),
    images: data.images.map(absolute),
    garage,
    v,
    state: data.state,
    description: data.description ?? undefined,
  });

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="mx-auto max-w-6xl px-4 pt-3">
        <Link href={`${sitePath(garage.slug)}#stock`} className="inline-flex min-h-12 items-center font-semibold underline">
          ← Tout le stock
        </Link>
      </div>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="Photos" className="flex flex-col gap-3">
          {data.spins.length > 0 && (
            <div aria-label="Vue 360°" className="flex flex-col gap-2">
              <h2 className="sr-only">Vue 360°</h2>
              <SpinGallery spins={data.spins} alt={name} className="rounded-2xl" />
            </div>
          )}
          <div className="relative">
            <div className="site-gallery flex overflow-x-auto rounded-2xl bg-black/5" tabIndex={0} aria-label="Galerie photos, faites glisser">
              {data.images.length === 0 && <div className="flex aspect-[4/5] w-full items-center justify-center">Photos bientôt disponibles</div>}
              {data.images.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt={`${name}, photo ${i + 1} sur ${data.images.length}`} loading={i === 0 ? "eager" : "lazy"} className="aspect-[4/5] w-full shrink-0 object-cover sm:aspect-[4/3]" />
              ))}
            </div>
            {badge && <span className="absolute left-3 top-3 rounded-lg bg-[var(--site-dark)] px-3 py-1 font-extrabold uppercase text-white">{badge}</span>}
            {data.images.length > 1 && <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-sm font-semibold text-white">{data.images.length} photos · glissez</span>}
          </div>
          {data.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {data.images.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <div>
            <h1 className="site-display text-3xl font-extrabold leading-tight md:text-4xl">{name}</h1>
            {(v.engine || v.trim) && <p className="text-lg opacity-80">{[v.engine, v.trim].filter(Boolean).join(" · ")}</p>}
          </div>
          <div className="flex items-baseline gap-3">
            {price ? <span className="site-display text-4xl font-extrabold">{price}</span> : <span className="text-xl font-bold">Prix sur demande</span>}
            {v.strikePriceCents != null && v.priceCents != null && v.strikePriceCents > v.priceCents && (
              <span className="text-lg line-through opacity-60">{formatPriceEur(v.strikePriceCents)} €</span>
            )}
          </div>
          {mentions.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {mentions.map((m) => (
                <li key={m} className="rounded-full bg-[var(--site-primary)]/15 px-3 py-1 text-sm font-semibold ring-1 ring-[var(--site-primary)]/40">
                  {m}
                </li>
              ))}
            </ul>
          )}
          <div className="hidden flex-col gap-2 md:flex">
            <a href="#contact" className="flex min-h-14 items-center justify-center rounded-xl bg-[var(--site-primary)] text-lg font-extrabold text-[var(--site-on-primary)]">
              Je suis intéressé(e)
            </a>
            <div className="grid grid-cols-3 gap-2">
              {tel && (
                <TrackedLink garage={garage.slug} vehicle={v.id} kind="CALL" href={tel} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white font-semibold ring-1 ring-black/10">
                  <PhoneIcon /> Appeler
                </TrackedLink>
              )}
              {wa && (
                <TrackedLink garage={garage.slug} vehicle={v.id} kind="WHATSAPP" href={wa} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white font-semibold ring-1 ring-black/10">
                  <WhatsAppIcon /> WhatsApp
                </TrackedLink>
              )}
              <TrackedLink garage={garage.slug} vehicle={v.id} kind="DIRECTIONS" href={directionsHref(garage)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white font-semibold ring-1 ring-black/10">
                <MapIcon /> Itinéraire
              </TrackedLink>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-2">
            {facts.map(([k, val]) => (
              <div key={k} className="rounded-xl bg-white p-3 ring-1 ring-black/5">
                <dt className="text-xs font-semibold uppercase tracking-wide opacity-60">{k}</dt>
                <dd className="font-bold">{val}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <div className="mx-auto mt-8 grid max-w-6xl gap-6 px-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-6">
          {data.videoUrl && (
            <section aria-label="Vidéo" className="flex flex-col gap-3">
              <h2 className="site-display text-2xl font-extrabold">En vidéo</h2>
              <video src={data.videoUrl} controls playsInline preload="metadata" poster={data.images[0]} className="mx-auto max-h-[80dvh] w-full max-w-sm rounded-2xl bg-black" />
            </section>
          )}
          {(v.options.length > 0 || v.optionsFreeText) && (
            <section className="rounded-2xl bg-white p-5 ring-1 ring-black/5">
              <h2 className="site-display mb-3 text-2xl font-extrabold">Équipements</h2>
              <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                {v.options.map((o) => (
                  <li key={o}>✓ {o}</li>
                ))}
              </ul>
              {v.optionsFreeText && <p className="mt-2">{v.optionsFreeText}</p>}
            </section>
          )}
          {data.description && (
            <section className="rounded-2xl bg-white p-5 ring-1 ring-black/5">
              <h2 className="site-display mb-3 text-2xl font-extrabold">Description</h2>
              <p className="whitespace-pre-line">{data.description}</p>
            </section>
          )}
        </div>

        <section id="contact" className="flex scroll-mt-20 flex-col gap-4 rounded-2xl bg-white p-5 ring-1 ring-black/5 lg:self-start">
          <h2 className="site-display text-2xl font-extrabold">{data.state === "sold" ? "Cette voiture est vendue" : "Intéressé(e) ? Le garage vous rappelle"}</h2>
          {data.state === "sold" ? (
            <p>Laissez vos coordonnées : le garage vous prévient dès qu’un véhicule similaire arrive.</p>
          ) : (
            <p className="opacity-80">Essai, reprise, financement : posez votre question, réponse rapide.</p>
          )}
          <LeadForm
            garage={garage.slug}
            vehicle={v.id}
            defaultMessage={data.state === "sold" ? `Je cherche un véhicule proche de la ${name}.` : `Bonjour, la ${name}${price ? ` à ${price}` : ""} est-elle toujours disponible ? J’aimerais l’essayer.`}
          />
          <div className="border-t border-black/10 pt-4 text-sm">
            <p className="font-bold">{garage.name}</p>
            {garage.postalAddress && <p>{garage.postalAddress}</p>}
            {garage.openingHoursShort && <p className="opacity-80">{garage.openingHoursShort}</p>}
          </div>
        </section>
      </div>

      {others.length > 0 && (
        <section className="mx-auto mt-10 flex max-w-6xl flex-col gap-4 px-4">
          <h2 className="site-display text-2xl font-extrabold">Ces véhicules peuvent aussi vous plaire</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((o) => (
              <VehicleCard key={o.id} v={o} href={vehicleSitePath(garage.slug, o)} />
            ))}
          </div>
        </section>
      )}

      <BottomBar
        garage={garage.slug}
        vehicle={v.id}
        tel={tel}
        whatsapp={wa}
        directions={directionsHref(garage)}
        main={{ href: "#contact", label: "Intéressé", icon: "mail" }}
      />
    </main>
  );
}
