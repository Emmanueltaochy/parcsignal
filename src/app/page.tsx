import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { currentMembership } from "@/lib/session";
import { db } from "@/lib/db";
import { publicUrl } from "@/lib/publicUrl";
import { switchGarage } from "./actions";
import { formatPriceEur, formatThousands } from "@/domain/vehicle/facts";
import { PLANS, monthRange } from "@/domain/billing/plans";
import { staleVehicles } from "@/domain/vehicle/status";
import { dashboardStats, todoList } from "@/domain/dashboard/stats";
import { formatCents } from "@/domain/referral/referral";
import { garageAccess, monthUsage } from "@/server/billing";
import { storage } from "@/server/storage";

const STATUS_LABELS = {
  DRAFT: "Brouillon",
  READY: "Prêt",
  PUBLISHED: "En ligne",
  RESERVED: "Réservé",
  SOLD: "Vendu",
  ARCHIVED: "Archivé",
} as const;

const STATUS_TONE = {
  DRAFT: "bg-mist",
  READY: "bg-amber-100",
  PUBLISHED: "bg-lime/60",
  RESERVED: "bg-amber-200",
  SOLD: "bg-ink text-white",
  ARCHIVED: "bg-mist",
} as const;

const CHANNEL_LABELS = {
  INSTAGRAM_FEED: "Instagram",
  INSTAGRAM_STORY: "Story Instagram",
  FACEBOOK_FEED: "Facebook",
  FACEBOOK_STORY: "Story Facebook",
} as const;

const LEAD_LABELS = { FORM: "Demande de rappel", CALL: "Appel", WHATSAPP: "WhatsApp", DIRECTIONS: "Itinéraire" } as const;

const FILTERS = [
  { id: "tous", label: "Tous" },
  { id: "enligne", label: "En ligne" },
  { id: "brouillon", label: "Brouillons" },
  { id: "valider", label: "À valider" },
  { id: "reserve", label: "Réservés" },
  { id: "vendu", label: "Vendus" },
  { id: "relancer", label: "À relancer" },
] as const;
type FilterId = (typeof FILTERS)[number]["id"];

const dateFr = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

type Props = { searchParams: Promise<{ filtre?: string; bienvenue?: string }> };

export default async function DashboardPage({ searchParams }: Props) {
  const { filtre, bienvenue } = await searchParams;
  const { current: membership, memberships } = await currentMembership();

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/connexion" });
  }

  // Pas encore de garage : inscription (avec le parrain s'il y en a un). Un employé invité a déjà son garage.
  if (!membership) redirect("/bienvenue");
  const owner = membership.role === "OWNER";

  const garage = await db.garage.findUniqueOrThrow({ where: { id: membership.garageId }, include: { subscription: true } });
  const access = await garageAccess(garage.id);
  const plan = access.plan;
  const quota = await monthUsage(garage, plan);
  const month = monthRange(new Date(), garage.timezone);

  const vehicles = await db.vehicle.findMany({
    where: { garageId: garage.id, status: { not: "ARCHIVED" } },
    orderBy: { createdAt: "desc" },
    take: 300,
    include: {
      photos: { orderBy: { position: "asc" }, take: 1, select: { storageKey: true } },
      spins: { where: { frameCount: { gt: 0 } }, select: { kind: true } },
      publications: { where: { status: "PUBLISHED" }, orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
    },
  });
  const [leads, leadsToCall, failedPublications, recentLeads, recentPublications, referees, paidCommissions] = await Promise.all([
    db.lead.findMany({ where: { garageId: garage.id, createdAt: { gte: month.start } }, select: { kind: true, createdAt: true, handledAt: true } }),
    db.lead.count({ where: { garageId: garage.id, kind: "FORM", handledAt: null } }),
    db.publication.count({ where: { vehicle: { garageId: garage.id }, status: "FAILED", updatedAt: { gte: new Date(month.start.getTime() - 14 * 86_400_000) } } }),
    db.lead.findMany({
      where: { garageId: garage.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { vehicle: { select: { make: true, model: true } } },
    }),
    db.publication.findMany({
      where: { vehicle: { garageId: garage.id }, status: { in: ["PUBLISHED", "SCHEDULED", "FAILED"] } },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { vehicle: { select: { make: true, model: true } } },
    }),
    owner ? db.garage.count({ where: { referredById: garage.id } }) : Promise.resolve(0),
    owner ? db.referralCommission.aggregate({ where: { referrerId: garage.id, status: "PAID" }, _sum: { amountCents: true } }) : Promise.resolve(null),
  ]);

  const stats = dashboardStats(vehicles, leads, month);
  const stale = staleVehicles(vehicles.map((v) => ({ ...v, lastPublishedAt: v.publications[0]?.updatedAt ?? null })));
  const staleIds = new Set(stale.map((v) => v.id));
  const todos = todoList({ vehicles, leadsToCall, staleCount: stale.length, failedPublications });
  const topViewed = vehicles
    .filter((v) => v.status === "PUBLISHED" && v.siteViews > 0)
    .sort((a, b) => b.siteViews - a.siteViews)
    .slice(0, 3);

  const current: FilterId = FILTERS.some((f) => f.id === filtre) ? (filtre as FilterId) : "tous";
  const shown = vehicles.filter((v) => {
    switch (current) {
      case "enligne":
        return v.status === "PUBLISHED";
      case "brouillon":
        return v.status === "DRAFT" && !v.generatedAt;
      case "valider":
        return Boolean(v.generatedAt && !v.validatedAt) && v.status !== "SOLD";
      case "reserve":
        return v.status === "RESERVED";
      case "vendu":
        return v.status === "SOLD";
      case "relancer":
        return staleIds.has(v.id);
      default:
        return v.status !== "SOLD";
    }
  });
  const s = storage();
  const thumbs = new Map(
    await Promise.all(
      shown.slice(0, 60).map(async (v) => [v.id, v.photos[0] ? await s.displayUrl(v.photos[0].storageKey.replace(/\.jpg$/, "-thumb.jpg")) : null] as const),
    ),
  );
  const quotaPct = Math.min(100, Math.round((quota.used / Math.max(1, quota.limit)) * 100));

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold tracking-widest text-moss">{"/// PARCSIGNAL"}</p>
          <h1 className="mt-1 text-3xl font-extrabold">{garage.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          {memberships.length > 1 && (
            <form action={switchGarage} className="flex gap-2">
              <label htmlFor="garage" className="sr-only">
                Garage
              </label>
              <select id="garage" name="garage" defaultValue={garage.slug} className="min-h-12 rounded-2xl border-2 border-ink bg-white px-3">
                {memberships.map((m) => (
                  <option key={m.garageId} value={m.garage.slug}>
                    {m.garage.name}
                  </option>
                ))}
              </select>
              <button className="min-h-12 rounded-2xl border-2 border-ink bg-white px-4 font-bold">Changer</button>
            </form>
          )}
          <form action={logout}>
            <button className="min-h-12 px-2 font-semibold underline">Quitter</button>
          </form>
        </div>
      </header>

      {bienvenue && (
        <p role="status" className="rounded-2xl bg-lime/50 p-4 font-semibold">
          Bienvenue ! Votre garage est créé et votre essai gratuit a commencé. Ajoutez votre logo dans les réglages, puis créez votre premier VO.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Action principale, toujours en haut */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/vo/nouveau" className="btn-accent flex-1 text-xl">
              ➕ Nouveau VO
            </Link>
            <section aria-label="Quota du mois" className="flex-1 rounded-2xl border-2 border-line bg-white p-4">
              <p>
                <strong className="text-2xl">
                  {quota.used} / {quota.limit}
                </strong>{" "}
                VO ce mois · {access.ok && access.trial ? `essai ${PLANS[plan].label} (${access.trialDaysLeft} j)` : `formule ${PLANS[plan].label}`}
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-mist" aria-hidden>
                <div className={`h-full rounded-full ${quota.exceeded ? "bg-alert" : "bg-moss"}`} style={{ width: `${quotaPct}%` }} />
              </div>
              {!access.ok && (
                <p role="alert" className="mt-2 font-semibold text-alert">
                  Essai ou abonnement terminé.{" "}
                  <Link href="/abonnement" className="underline">
                    Choisir une formule
                  </Link>
                </p>
              )}
            </section>
          </div>
          {quota.exceeded && (
            <p role="note" className="-mt-3 rounded-2xl bg-amber-200 p-3 text-center font-semibold">
              Quota du mois atteint : vous pouvez préparer des fiches, la génération des supports reprendra le mois prochain ou avec une formule
              supérieure.
            </p>
          )}

          {/* Chiffres du mois */}
          <section aria-label="Chiffres du mois" className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <Tile label="En stock" value={String(stats.stockCount)} hint={stats.stockValueCents ? `${formatPriceEur(stats.stockValueCents)} € de stock` : `${stats.onlineCount} en ligne`} />
            <Tile label="Vendus ce mois" value={String(stats.soldCount)} hint={stats.avgDaysToSell !== null ? `vendus en ${stats.avgDaysToSell} j en moyenne` : "aucune vente ce mois"} />
            <Tile label="Contacts ce mois" value={String(stats.contactsCount)} hint={`${stats.formsCount} demandes · ${stats.callsCount} appels`} />
            <Tile label="Vues des fiches" value={formatThousands(stats.stockViews)} hint="sur votre site, VO en stock" />
            <Tile label="VO préparés ce mois" value={String(stats.generatedCount)} hint={`${stats.onlineCount} en ligne actuellement`} />
            <Tile label="Temps gagné" value={`${String(stats.hoursSaved).replace(".", ",")} h`} hint="ce mois, estimation" />
          </section>

          {/* À faire */}
          <section aria-label="À faire" className="rounded-3xl border-2 border-ink bg-white p-5">
            <h2 className="text-xl font-extrabold">À faire</h2>
            {todos.length === 0 ? (
              <p className="mt-2">Tout est à jour. 👌</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {todos.map((t) => (
                  <li key={t.id}>
                    <Link href={t.href} className="flex min-h-12 items-center gap-3 rounded-2xl bg-mist px-4 py-2 font-semibold">
                      <span
                        className={`min-w-9 rounded-full px-2 py-0.5 text-center text-white ${t.tone === "alert" ? "bg-alert" : t.tone === "warn" ? "bg-amber-600" : "bg-moss"}`}
                      >
                        {t.count}
                      </span>
                      <span>{t.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Stock */}
          <section aria-label="Mon parc" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="text-xl font-extrabold">Mon parc</h2>
              <nav aria-label="Filtrer le parc" className="flex flex-wrap gap-2">
                {FILTERS.map((f) => (
                  <Link
                    key={f.id}
                    href={f.id === "tous" ? "/" : `/?filtre=${f.id}`}
                    aria-current={current === f.id ? "page" : undefined}
                    className={`rounded-full border-2 px-3 py-1 text-sm font-semibold ${current === f.id ? "border-ink bg-ink text-white" : "border-line bg-white"}`}
                  >
                    {f.label}
                  </Link>
                ))}
              </nav>
            </div>
            {shown.length === 0 ? (
              <p className="text-ink/70">{vehicles.length === 0 ? "Aucun VO pour l’instant : scannez une plaque pour commencer." : "Aucun VO dans cette catégorie."}</p>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {shown.map((v) => {
                  const thumb = thumbs.get(v.id);
                  return (
                    <li key={v.id}>
                      <Link href={`/vo/${v.id}`} className="flex min-h-20 items-center gap-3 rounded-2xl border-2 border-line bg-white p-2 pr-4">
                        <span className="relative shrink-0">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={thumb} alt="" className="h-16 w-20 rounded-xl object-cover" loading="lazy" />
                          ) : (
                            <span className="flex h-16 w-20 items-center justify-center rounded-xl bg-mist text-2xl" aria-hidden>
                              🚗
                            </span>
                          )}
                          {v.spins.length > 0 && (
                            <span className="absolute bottom-1 left-1 rounded-md bg-black/70 px-1.5 text-[11px] font-extrabold text-white" title="Vue 360° disponible">
                              360°
                            </span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-lg font-bold">{[v.make, v.model].filter(Boolean).join(" ") || "Fiche sans nom"}</span>
                          <span className="block truncate text-sm text-ink/70">
                            {[v.plate, v.mileage != null ? `${formatThousands(v.mileage)} km` : null].filter(Boolean).join(" · ")}
                          </span>
                          {v.siteViews > 0 && <span className="block text-xs text-ink/60">{formatThousands(v.siteViews)} vues</span>}
                        </span>
                        <span className="text-right">
                          {v.priceCents != null && <span className="block text-lg font-extrabold">{formatPriceEur(v.priceCents)} €</span>}
                          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_TONE[v.status]}`}>{STATUS_LABELS[v.status]}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Colonne latérale */}
        <aside className="flex flex-col gap-4">
          <section aria-label="Derniers contacts" className="rounded-3xl border-2 border-line bg-white p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-extrabold">Derniers contacts</h2>
              <Link href="/prospects" className="text-right text-sm font-semibold underline">
                Prospects du site{leadsToCall > 0 ? ` (${leadsToCall} à rappeler)` : ""}
              </Link>
            </div>
            {recentLeads.length === 0 ? (
              <p className="mt-2 text-sm text-ink/70">Les demandes et les appels venus de votre site apparaîtront ici.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {recentLeads.map((l) => (
                  <li key={l.id} className="flex justify-between gap-2">
                    <span>
                      <strong>{l.name ?? LEAD_LABELS[l.kind]}</strong>
                      {l.vehicle && <span className="block text-ink/70">{[l.vehicle.make, l.vehicle.model].join(" ")}</span>}
                    </span>
                    <span className="shrink-0 text-ink/60">{dateFr(l.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section id="publications" aria-label="Publications" className="rounded-3xl border-2 border-line bg-white p-5">
            <h2 className="text-lg font-extrabold">Publications</h2>
            {recentPublications.length === 0 ? (
              <p className="mt-2 text-sm text-ink/70">Reliez Facebook et Instagram dans les réglages pour publier en un geste.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {recentPublications.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2">
                    <span>
                      <strong>{[p.vehicle.make, p.vehicle.model].join(" ")}</strong>
                      <span className="block text-ink/70">{CHANNEL_LABELS[p.channel]}</span>
                    </span>
                    <span className={`shrink-0 font-semibold ${p.status === "FAILED" ? "text-alert" : ""}`}>
                      {p.status === "PUBLISHED" ? (
                        p.permalink ? (
                          <a href={p.permalink} className="underline">
                            En ligne
                          </a>
                        ) : (
                          "En ligne"
                        )
                      ) : p.status === "FAILED" ? (
                        "Échec"
                      ) : (
                        `Le ${dateFr(p.scheduledAt)}`
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {topViewed.length > 0 && (
            <section aria-label="Les plus vus" className="rounded-3xl border-2 border-line bg-white p-5">
              <h2 className="text-lg font-extrabold">Les plus vus sur votre site</h2>
              <ol className="mt-3 flex flex-col gap-2 text-sm">
                {topViewed.map((v) => (
                  <li key={v.id} className="flex justify-between gap-2">
                    <Link href={`/vo/${v.id}`} className="font-semibold underline">
                      {[v.make, v.model].join(" ")}
                    </Link>
                    <span>{formatThousands(v.siteViews)} vues</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section aria-label="Mon site" className="rounded-3xl bg-mist p-5">
            <h2 className="text-lg font-extrabold">Mon site</h2>
            <p className="mt-1 text-sm">{garage.siteEnabled ? `${stats.onlineCount} VO visibles par vos clients.` : "Votre site est hors ligne."}</p>
            <a href={publicUrl(`/site/${garage.slug}`)} className="mt-2 block break-all text-sm font-semibold underline" target="_blank" rel="noreferrer">
              {publicUrl(`/site/${garage.slug}`).replace(/^https?:\/\//, "")}
            </a>
          </section>

          {owner && (
            <Link href="/parrainage" className="flex flex-col gap-1 rounded-3xl bg-ink p-5 text-white">
              <span className="text-lg font-extrabold">🤝 Parrainage</span>
              <span className="text-sm text-white/80">
                {referees > 0
                  ? `${referees} filleul${referees > 1 ? "s" : ""} · ${formatCents(paidCommissions?._sum.amountCents ?? 0)} déjà versés`
                  : "Parrainez un confrère : il a −10 %, vous touchez 20 % de son abonnement chaque mois."}
              </span>
            </Link>
          )}

          {owner && (
            <nav aria-label="Gestion" className="flex flex-col gap-2">
              <Link href="/reglages" className="btn-ghost">
                ⚙️ Réglages du garage
              </Link>
              <Link href="/abonnement" className="btn-ghost">
                Abonnement · {PLANS[plan].label}
              </Link>
            </nav>
          )}
        </aside>
      </div>
    </main>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border-2 border-line bg-white p-4">
      <p className="text-sm text-ink/70">{label}</p>
      <p className="text-3xl font-extrabold">{value}</p>
      <p className="mt-1 text-xs text-ink/60">{hint}</p>
    </div>
  );
}
