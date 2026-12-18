/* eslint-disable @next/next/no-img-element */
import type { Garage } from "@/generated/prisma/client";
import { fillTokens, filledItems, type Block } from "@/domain/site/blocks";
import { directionsHref, telHref, vehicleSitePath, whatsappHref } from "@/domain/site/site";
import { LeadForm } from "@/app/site/[garage]/[vo]/LeadForm";
import { TrackedLink } from "./Track";
import { VehicleCard, type CardVehicle } from "./VehicleCard";
import { MapIcon, PhoneIcon, WhatsAppIcon } from "./Icons";

type StockItem = CardVehicle & { id: string };

interface Ctx {
  garage: Garage;
  images: Record<string, string>;
  stock: StockItem[];
  /** Image de secours pour les grands blocs sans photo : le plus beau VO du moment. */
  fallbackImage: string | null;
}

const reveal = "site-reveal";

function Cta({ kind, ctx, light = false }: { kind: string; ctx: Ctx; light?: boolean }) {
  const g = ctx.garage;
  const base = "inline-flex min-h-14 items-center gap-2 rounded-2xl px-7 text-lg font-extrabold shadow-lg transition hover:-translate-y-0.5";
  const primary = `${base} bg-[var(--site-primary)] text-[var(--site-on-primary)]`;
  const ghost = `${base} ${light ? "border-2 border-black/15 text-[#1c1f22]" : "border-2 border-white/40 text-white backdrop-blur"}`;
  const tel = telHref(g.phone, g.country);
  const wa = whatsappHref(g.whatsapp ?? g.phone, `Bonjour ${g.name}, je vous contacte depuis votre site.`, g.country);
  const main =
    kind === "appel" && tel ? (
      <TrackedLink garage={g.slug} kind="CALL" href={tel} className={primary}>
        <PhoneIcon /> Appeler
      </TrackedLink>
    ) : kind === "whatsapp" && wa ? (
      <TrackedLink garage={g.slug} kind="WHATSAPP" href={wa} className={primary}>
        <WhatsAppIcon /> WhatsApp
      </TrackedLink>
    ) : kind === "contact" ? (
      <a href="#rappel" className={primary}>
        Être rappelé
      </a>
    ) : (
      <a href={`/site/${g.slug}#stock`} className={primary}>
        Voir le stock
      </a>
    );
  const second =
    kind !== "whatsapp" && wa ? (
      <TrackedLink garage={g.slug} kind="WHATSAPP" href={wa} className={ghost}>
        <WhatsAppIcon /> WhatsApp
      </TrackedLink>
    ) : tel ? (
      <TrackedLink garage={g.slug} kind="CALL" href={tel} className={ghost}>
        <PhoneIcon /> Appeler
      </TrackedLink>
    ) : null;
  return (
    <div className="flex flex-wrap gap-3">
      {main}
      {second}
    </div>
  );
}

function Hero({ b, ctx, tx, first }: { b: Block; ctx: Ctx; tx: (s: string) => string; first: boolean }) {
  const src = (b.data.image && ctx.images[b.data.image]) || ctx.fallbackImage;
  return (
    <section className="relative isolate flex min-h-[78svh] items-end overflow-hidden bg-[var(--site-dark)] text-white">
      {src && <img src={src} alt="" className="site-kenburns absolute inset-0 -z-10 h-full w-full object-cover" fetchPriority={first ? "high" : "auto"} />}
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,.15)_0%,rgba(0,0,0,.05)_35%,rgba(0,0,0,.78)_100%)]" />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 pb-14 pt-32 md:pb-20">
        <span className="h-1.5 w-20 rounded-full bg-[var(--site-primary)]" />
        <h1 className="site-display site-rise max-w-4xl text-[clamp(2.6rem,7vw,5.6rem)] font-extrabold leading-[0.98] tracking-tight">{tx(b.data.title || ctx.garage.name)}</h1>
        {b.data.text && <p className="site-rise max-w-2xl text-lg opacity-90 [animation-delay:.12s] md:text-2xl">{tx(b.data.text)}</p>}
        <div className="site-rise [animation-delay:.24s]">
          <Cta kind={b.data.cta ?? "stock"} ctx={ctx} />
        </div>
      </div>
    </section>
  );
}

function TextImage({ b, ctx, tx }: { b: Block; ctx: Ctx; tx: (s: string) => string }) {
  const src = b.data.image ? ctx.images[b.data.image] : null;
  const left = b.data.side === "gauche";
  if (!src)
    return (
      <section className="mx-auto max-w-4xl px-5 py-16 md:py-24">
        <div className={`${reveal} flex flex-col gap-5 border-l-[6px] border-[var(--site-primary)] pl-6 md:pl-10`}>
          {b.data.kicker && <p className="text-sm font-extrabold uppercase tracking-[.25em] text-[var(--site-primary)]">{tx(b.data.kicker)}</p>}
          {b.data.title && <h2 className="site-display text-4xl font-extrabold leading-tight md:text-6xl">{tx(b.data.title)}</h2>}
          {b.data.text && <div className="whitespace-pre-line text-xl leading-relaxed opacity-80">{tx(b.data.text)}</div>}
        </div>
      </section>
    );
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:grid-cols-2 md:gap-16 md:py-24">
      <div className={`${reveal} flex flex-col gap-5 ${left ? "md:order-2" : ""}`}>
        {b.data.kicker && <p className="text-sm font-extrabold uppercase tracking-[.25em] text-[var(--site-primary)] [filter:saturate(1.2)]">{tx(b.data.kicker)}</p>}
        {b.data.title && <h2 className="site-display text-4xl font-extrabold leading-tight md:text-5xl">{tx(b.data.title)}</h2>}
        {b.data.text && <div className="whitespace-pre-line text-lg leading-relaxed opacity-80">{tx(b.data.text)}</div>}
      </div>
      {src && (
        <div className={`${reveal} relative`}>
          <div className={`absolute inset-0 rounded-[2rem] bg-[var(--site-primary)] ${left ? "-translate-x-4" : "translate-x-4"} translate-y-4`} />
          <img src={src} alt="" loading="lazy" className="relative aspect-[4/3] w-full rounded-[2rem] object-cover shadow-2xl" />
        </div>
      )}
    </section>
  );
}

function Features({ b, tx }: { b: Block; tx: (s: string) => string }) {
  const items = filledItems(b);
  if (!items.length) return null;
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">
      {b.data.title && <h2 className={`${reveal} site-display mb-10 max-w-3xl text-4xl font-extrabold leading-tight md:text-5xl`}>{tx(b.data.title)}</h2>}
      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it, i) => (
          <li key={i} className={`${reveal} group relative overflow-hidden rounded-3xl bg-white p-7 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-xl`}>
            <span className="site-display absolute -right-2 -top-6 text-[7rem] font-extrabold leading-none text-[var(--site-primary)] opacity-15 transition group-hover:opacity-30">{i + 1}</span>
            <span className="mb-4 block h-1.5 w-12 rounded-full bg-[var(--site-primary)]" />
            <h3 className="site-display relative text-2xl font-extrabold">{tx(it.title ?? "")}</h3>
            {it.text && <p className="relative mt-2 text-lg leading-relaxed opacity-75">{tx(it.text)}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

const STAT_COLS: Record<number, string> = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-1 sm:grid-cols-3", 4: "grid-cols-2 md:grid-cols-4" };

function Stats({ b, tx }: { b: Block; tx: (s: string) => string }) {
  // Un chiffre à zéro (stock vide) ne s'affiche pas : il ferait mauvaise impression.
  const items = filledItems(b).filter((it) => it.value && !/^0+$/.test(tx(it.value).trim()));
  if (!items.length) return null;
  return (
    <section className="bg-[var(--site-primary)] text-[var(--site-on-primary)]">
      <dl className={`mx-auto grid max-w-6xl gap-8 px-5 py-14 text-center ${STAT_COLS[items.length] ?? STAT_COLS[4]}`}>
        {items.map((it, i) => (
          <div key={i} className={`${reveal} flex flex-col items-center gap-1`}>
            <dt className="site-display order-2 text-base font-bold uppercase tracking-wider opacity-80">{tx(it.label ?? "")}</dt>
            <dd className="site-display order-1 text-6xl font-extrabold tracking-tight md:text-7xl">{tx(it.value ?? "")}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Reviews({ b, tx }: { b: Block; tx: (s: string) => string }) {
  const items = filledItems(b).filter((it) => it.text);
  if (!items.length) return null;
  return (
    <section className="overflow-hidden bg-[var(--site-dark)] py-16 text-white md:py-24">
      <div className="mx-auto max-w-6xl px-5">
        {b.data.title && <h2 className={`${reveal} site-display mb-10 text-4xl font-extrabold md:text-5xl`}>{tx(b.data.title)}</h2>}
      </div>
      <ul className="site-gallery mx-auto flex max-w-6xl gap-5 px-5 md:grid md:grid-cols-3">
        {items.map((it, i) => (
          <li key={i} className={`${reveal} flex w-[85%] shrink-0 flex-col gap-4 rounded-3xl bg-white/[.07] p-7 ring-1 ring-white/10 md:w-auto`}>
            <span className="text-2xl tracking-widest text-[var(--site-primary)] [filter:brightness(1.3)]" aria-label={`${it.stars ?? 5} étoiles sur 5`}>
              {"★".repeat(Number(it.stars) || 5)}
            </span>
            <blockquote className="flex-1 text-lg leading-relaxed">“{tx(it.text ?? "")}”</blockquote>
            {it.name && <p className="font-bold opacity-80">{it.name}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Faq({ b, tx }: { b: Block; tx: (s: string) => string }) {
  const items = filledItems(b).filter((it) => it.q);
  if (!items.length) return null;
  return (
    <section className="mx-auto max-w-3xl px-5 py-16 md:py-24">
      {b.data.title && <h2 className={`${reveal} site-display mb-8 text-4xl font-extrabold md:text-5xl`}>{tx(b.data.title)}</h2>}
      <div className="flex flex-col gap-3">
        {items.map((it, i) => (
          <details key={i} className={`${reveal} group rounded-2xl bg-white p-1 ring-1 ring-black/5 open:shadow-lg`}>
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-5 text-lg font-bold">
              {tx(it.q ?? "")}
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--site-primary)] text-xl text-[var(--site-on-primary)] transition group-open:rotate-45">+</span>
            </summary>
            <p className="whitespace-pre-line px-5 pb-5 text-lg leading-relaxed opacity-80">{tx(it.a ?? "")}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Gallery({ b, ctx, tx }: { b: Block; ctx: Ctx; tx: (s: string) => string }) {
  const items = filledItems(b).filter((it) => it.image && ctx.images[it.image]);
  if (!items.length) return null;
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">
      {b.data.title && <h2 className={`${reveal} site-display mb-8 text-4xl font-extrabold md:text-5xl`}>{tx(b.data.title)}</h2>}
      <div className="columns-2 gap-4 md:columns-3">
        {items.map((it, i) => (
          <figure key={i} className={`${reveal} group relative mb-4 break-inside-avoid overflow-hidden rounded-3xl`}>
            <img src={ctx.images[it.image!]} alt={it.caption ?? ""} loading="lazy" className="w-full transition duration-700 group-hover:scale-105" />
            {it.caption && (
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 pt-10 font-semibold text-white">{tx(it.caption)}</figcaption>
            )}
          </figure>
        ))}
      </div>
    </section>
  );
}

function Stock({ b, ctx, tx }: { b: Block; ctx: Ctx; tx: (s: string) => string }) {
  const items = ctx.stock.filter((v) => v.state !== "sold").slice(0, Number(b.data.count) || 3);
  if (!items.length) return null;
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h2 className={`${reveal} site-display text-4xl font-extrabold md:text-5xl`}>{tx(b.data.title || "Derniers arrivages")}</h2>
        <a href={`/site/${ctx.garage.slug}#stock`} className="min-h-12 rounded-xl px-2 py-3 font-bold underline decoration-[var(--site-primary)] decoration-4 underline-offset-4">
          Tout le stock →
        </a>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((v) => (
          <div key={v.id} className={reveal}>
            <VehicleCard v={v} href={vehicleSitePath(ctx.garage.slug, v)} />
          </div>
        ))}
      </div>
    </section>
  );
}

function CtaBand({ b, ctx, tx }: { b: Block; ctx: Ctx; tx: (s: string) => string }) {
  const src = b.data.image ? ctx.images[b.data.image] : null;
  return (
    <section className="px-5 py-10">
      <div className="relative isolate mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-[var(--site-dark)] px-7 py-14 text-white md:px-14 md:py-20">
        {src && <img src={src} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-35" />}
        <div className="absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full bg-[var(--site-primary)] opacity-40 blur-3xl" />
        <div className={`${reveal} flex max-w-2xl flex-col gap-5`}>
          <h2 className="site-display text-4xl font-extrabold leading-tight md:text-6xl">{tx(b.data.title || "Venez nous voir")}</h2>
          {b.data.text && <p className="text-lg opacity-85 md:text-xl">{tx(b.data.text)}</p>}
          <Cta kind="appel" ctx={ctx} />
        </div>
      </div>
    </section>
  );
}

function Form({ b, ctx, tx }: { b: Block; ctx: Ctx; tx: (s: string) => string }) {
  return (
    <section id="rappel" className="mx-auto grid max-w-6xl scroll-mt-24 gap-10 px-5 py-16 md:grid-cols-[1fr_1.1fr] md:py-24">
      <div className={`${reveal} flex flex-col gap-4`}>
        <span className="h-1.5 w-16 rounded-full bg-[var(--site-primary)]" />
        <h2 className="site-display text-4xl font-extrabold leading-tight md:text-5xl">{tx(b.data.title || "Être rappelé")}</h2>
        {b.data.text && <p className="text-lg opacity-80">{tx(b.data.text)}</p>}
      </div>
      <div className={`${reveal} relative rounded-3xl bg-white p-6 shadow-xl ring-1 ring-black/5 md:p-8`}>
        <LeadForm garage={ctx.garage.slug} vehicle={null} defaultMessage={tx(b.data.message ?? "")} />
      </div>
    </section>
  );
}

function Contact({ b, ctx, tx }: { b: Block; ctx: Ctx; tx: (s: string) => string }) {
  const g = ctx.garage;
  return (
    <section className="mx-auto grid max-w-6xl gap-5 px-5 py-16 md:grid-cols-2 md:py-24">
      <h2 className={`${reveal} site-display text-4xl font-extrabold md:col-span-2 md:text-5xl`}>{tx(b.data.title || "Horaires et accès")}</h2>
      <div className={`${reveal} rounded-3xl bg-white p-7 ring-1 ring-black/5`}>
        <h3 className="site-display mb-4 text-2xl font-extrabold">Horaires</h3>
        <ul className="flex flex-col gap-2 text-lg">
          {g.openingHours.map((h) => (
            <li key={h} className="border-b border-black/5 pb-2 last:border-0">
              {h}
            </li>
          ))}
        </ul>
      </div>
      <div className={`${reveal} flex flex-col gap-3 rounded-3xl bg-[var(--site-dark)] p-7 text-white`}>
        <h3 className="site-display text-2xl font-extrabold">Venir au garage</h3>
        {g.postalAddress && <p className="text-lg">{g.postalAddress}</p>}
        {g.accessDirections && <p className="opacity-80">{g.accessDirections}</p>}
        <TrackedLink garage={g.slug} kind="DIRECTIONS" href={directionsHref(g)} className="mt-auto flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[var(--site-primary)] text-lg font-extrabold text-[var(--site-on-primary)]">
          <MapIcon /> Itinéraire avec Waze
        </TrackedLink>
      </div>
    </section>
  );
}

/** Rend les blocs d'une page avec la charte du garage (variables CSS du site). */
export function Blocks({ blocks, ctx }: { blocks: Block[]; ctx: Ctx }) {
  const available = ctx.stock.filter((v) => v.state !== "sold").length;
  const tx = (s: string) => fillTokens(s, { stock: available, garage: ctx.garage.name, city: ctx.garage.city });
  return (
    <>
      {blocks.map((b, i) => {
        const p = { b, ctx, tx };
        switch (b.type) {
          case "hero":
            return <Hero key={b.id} {...p} first={i === 0} />;
          case "textImage":
            return <TextImage key={b.id} {...p} />;
          case "features":
            return <Features key={b.id} {...p} />;
          case "stats":
            return <Stats key={b.id} {...p} />;
          case "reviews":
            return <Reviews key={b.id} {...p} />;
          case "faq":
            return <Faq key={b.id} {...p} />;
          case "gallery":
            return <Gallery key={b.id} {...p} />;
          case "stock":
            return <Stock key={b.id} {...p} />;
          case "cta":
            return <CtaBand key={b.id} {...p} />;
          case "form":
            return <Form key={b.id} {...p} />;
          case "contact":
            return <Contact key={b.id} {...p} />;
          default:
            return null;
        }
      })}
    </>
  );
}
