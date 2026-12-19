import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { currentMembership } from "@/lib/session";
import { db } from "@/lib/db";
import { publicUrl } from "@/lib/publicUrl";
import { switchGarage } from "./actions";
import { formatPriceEur, formatThousands } from "@/domain/vehicle/facts";
import { PLANS, monthRange } from "@/domain/billing/plans";
import { dashboardStats, todoList } from "@/domain/dashboard/stats";
import { formatCents } from "@/domain/referral/referral";
import { garageAccess, monthUsage } from "@/server/billing";
import { loadParc, parcThumbs } from "@/server/parc";
import { VehicleRow } from "@/components/app/VehicleRow";
import {
  hasPermission,
  permissionLabel,
  isPermission,
  type Permission,
} from "@/domain/team/permissions";

const CHANNEL_LABELS = {
  INSTAGRAM_FEED: "Instagram",
  INSTAGRAM_STORY: "Story Instagram",
  FACEBOOK_FEED: "Facebook",
  FACEBOOK_STORY: "Story Facebook",
} as const;

const LEAD_LABELS = {
  FORM: "Demande de rappel",
  CALL: "Appel",
  WHATSAPP: "WhatsApp",
  DIRECTIONS: "Itinéraire",
} as const;

const dateFr = (d: Date) =>
  d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

type Props = {
  searchParams: Promise<{ bienvenue?: string; interdit?: string }>;
};

export default async function DashboardPage({ searchParams }: Props) {
  const { bienvenue, interdit } = await searchParams;
  const { current: membership, memberships } = await currentMembership();

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/connexion" });
  }

  // Pas encore de garage : inscription (avec le parrain s'il y en a un). Un employé invité a déjà son garage.
  if (!membership) redirect("/bienvenue");
  const owner = membership.role === "OWNER";
  const may = (p: Permission) => hasPermission(membership, p);

  const garage = await db.garage.findUniqueOrThrow({
    where: { id: membership.garageId },
    include: { subscription: true },
  });
  const access = await garageAccess(garage.id);
  const plan = access.plan;
  const quota = await monthUsage(garage, plan);
  const month = monthRange(new Date(), garage.timezone);

  const { vehicles, stale } = await loadParc(garage.id);
  const [
    leads,
    leadsToCall,
    failedPublications,
    recentLeads,
    recentPublications,
    referees,
    paidCommissions,
  ] = await Promise.all([
    db.lead.findMany({
      where: { garageId: garage.id, createdAt: { gte: month.start } },
      select: { kind: true, createdAt: true, handledAt: true },
    }),
    db.lead.count({
      where: { garageId: garage.id, kind: "FORM", handledAt: null },
    }),
    db.publication.count({
      where: {
        vehicle: { garageId: garage.id },
        status: "FAILED",
        updatedAt: { gte: new Date(month.start.getTime() - 14 * 86_400_000) },
      },
    }),
    db.lead.findMany({
      where: { garageId: garage.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { vehicle: { select: { make: true, model: true } } },
    }),
    db.publication.findMany({
      where: {
        vehicle: { garageId: garage.id },
        status: { in: ["PUBLISHED", "SCHEDULED", "FAILED"] },
      },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { vehicle: { select: { make: true, model: true } } },
    }),
    owner
      ? db.garage.count({ where: { referredById: garage.id } })
      : Promise.resolve(0),
    owner
      ? db.referralCommission.aggregate({
          where: { referrerId: garage.id, status: "PAID" },
          _sum: { amountCents: true },
        })
      : Promise.resolve(null),
  ]);

  const stats = dashboardStats(vehicles, leads, month);
  // Chacun ne voit que les tâches qu'il a le droit de faire.
  const TODO_NEEDS: Record<string, Permission> = {
    leads: "leads",
    failed: "publish",
    validate: "publish",
    complete: "stock",
    stale: "publish",
  };
  const todos = todoList({
    vehicles,
    leadsToCall,
    staleCount: stale.length,
    failedPublications,
  }).filter((t) => may(TODO_NEEDS[t.id] ?? "stock"));
  const topViewed = vehicles
    .filter((v) => v.status === "PUBLISHED" && v.siteViews > 0)
    .sort((a, b) => b.siteViews - a.siteViews)
    .slice(0, 3);

  const recent = vehicles.filter((v) => v.status !== "SOLD").slice(0, 4);
  const thumbs = await parcThumbs(recent);
  const quotaPct = Math.min(
    100,
    Math.round((quota.used / Math.max(1, quota.limit)) * 100),
  );

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold tracking-widest text-moss">
            {"/// PARCSIGNAL"}
          </p>
          <h1 className="mt-1 text-3xl font-extrabold">{garage.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          {memberships.length > 1 && (
            <form action={switchGarage} className="flex gap-2">
              <label htmlFor="garage" className="sr-only">
                Garage
              </label>
              <select
                id="garage"
                name="garage"
                defaultValue={garage.slug}
                className="min-h-12 rounded-2xl border-2 border-ink bg-white px-3"
              >
                {memberships.map((m) => (
                  <option key={m.garageId} value={m.garage.slug}>
                    {m.garage.name}
                  </option>
                ))}
              </select>
              <button className="min-h-12 rounded-2xl border-2 border-ink bg-white px-4 font-bold">
                Changer
              </button>
            </form>
          )}
          <form action={logout}>
            <button className="min-h-12 px-2 font-semibold underline">
              Quitter
            </button>
          </form>
        </div>
      </header>

      {bienvenue && (
        <p role="status" className="rounded-2xl bg-lime/50 p-4 font-semibold">
          Bienvenue ! Votre garage est créé et votre essai gratuit a commencé.
          Ajoutez votre logo dans les réglages, puis créez votre premier VO.
        </p>
      )}

      {isPermission(interdit) && (
        <p role="note" className="rounded-2xl bg-amber-200 p-4 font-semibold">
          Votre compte n’a pas accès à « {permissionLabel(interdit)} ». Demandez
          au gérant de l’ajouter dans Réglages → Équipe.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Action principale, toujours en haut */}
          {/* Sur téléphone et tablette seulement : sur ordinateur on ne scanne pas de plaque. */}
          {may("scan") && (
            <Link href="/vo/nouveau" className="btn-accent text-xl lg:hidden">
              ➕ Nouveau VO
            </Link>
          )}
          {may("stats") && (
            <section
              aria-label="Quota du mois"
              className="rounded-2xl border-2 border-line bg-white p-4"
            >
              <p>
                <strong className="text-2xl">
                  {quota.used} / {quota.limit}
                </strong>{" "}
                VO ce mois ·{" "}
                {access.ok && access.trial
                  ? `essai ${PLANS[plan].label} (${access.trialDaysLeft} j)`
                  : `formule ${PLANS[plan].label}`}
              </p>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-mist"
                aria-hidden
              >
                <div
                  className={`h-full rounded-full ${quota.exceeded ? "bg-alert" : "bg-moss"}`}
                  style={{ width: `${quotaPct}%` }}
                />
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
          )}
          {quota.exceeded && may("stats") && (
            <p
              role="note"
              className="-mt-3 rounded-2xl bg-amber-200 p-3 text-center font-semibold"
            >
              Quota du mois atteint : vous pouvez préparer des fiches, la
              génération des supports reprendra le mois prochain ou avec une
              formule supérieure.
            </p>
          )}

          {/* Chiffres du mois */}
          {may("stats") && (
            <section
              aria-label="Chiffres du mois"
              className="grid grid-cols-2 gap-3 md:grid-cols-3"
            >
              <Tile
                label="En stock"
                value={String(stats.stockCount)}
                hint={
                  stats.stockValueCents
                    ? `${formatPriceEur(stats.stockValueCents)} € de stock`
                    : `${stats.onlineCount} en ligne`
                }
              />
              <Tile
                label="Vendus ce mois"
                value={String(stats.soldCount)}
                hint={
                  stats.avgDaysToSell !== null
                    ? `vendus en ${stats.avgDaysToSell} j en moyenne`
                    : "aucune vente ce mois"
                }
              />
              <Tile
                label="Contacts ce mois"
                value={String(stats.contactsCount)}
                hint={`${stats.formsCount} demandes · ${stats.callsCount} appels`}
              />
              <Tile
                label="Vues des fiches"
                value={formatThousands(stats.stockViews)}
                hint="sur votre site, VO en stock"
              />
              <Tile
                label="VO préparés ce mois"
                value={String(stats.generatedCount)}
                hint={`${stats.onlineCount} en ligne actuellement`}
              />
              <Tile
                label="Temps gagné"
                value={`${String(stats.hoursSaved).replace(".", ",")} h`}
                hint="ce mois, estimation"
              />
            </section>
          )}

          {/* À faire */}
          <section
            aria-label="À faire"
            className="rounded-3xl border-2 border-ink bg-white p-5"
          >
            <h2 className="text-xl font-extrabold">À faire</h2>
            {todos.length === 0 ? (
              <p className="mt-2">Tout est à jour. 👌</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {todos.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={t.href}
                      className="flex min-h-12 items-center gap-3 rounded-2xl bg-mist px-4 py-2 font-semibold"
                    >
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

          {/* Derniers VO ; le parc complet est sur la page Stock */}
          {may("stock") && (
            <section aria-label="Mon parc" className="flex flex-col gap-3">
              <div className="flex items-end justify-between gap-2">
                <h2 className="text-xl font-extrabold">Mon parc</h2>
                <Link href="/stock" className="font-semibold underline">
                  Tout le stock ({stats.stockCount}) →
                </Link>
              </div>
              {recent.length === 0 ? (
                <p className="text-ink/70">
                  Aucun VO pour l’instant : scannez une plaque pour commencer.
                </p>
              ) : (
                <ul className="grid gap-3 md:grid-cols-2">
                  {recent.map((v) => (
                    <li key={v.id}>
                      <VehicleRow
                        v={v}
                        thumb={thumbs.get(v.id)}
                        showViews={may("stats")}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        {/* Colonne latérale */}
        <aside className="flex flex-col gap-4">
          {may("leads") && (
            <section
              aria-label="Derniers contacts"
              className="rounded-3xl border-2 border-line bg-white p-5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-extrabold">Derniers contacts</h2>
                <Link
                  href="/prospects"
                  className="text-right text-sm font-semibold underline"
                >
                  Prospects du site
                  {leadsToCall > 0 ? ` (${leadsToCall} à rappeler)` : ""}
                </Link>
              </div>
              {recentLeads.length === 0 ? (
                <p className="mt-2 text-sm text-ink/70">
                  Les demandes et les appels venus de votre site apparaîtront
                  ici.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2 text-sm">
                  {recentLeads.map((l) => (
                    <li key={l.id} className="flex justify-between gap-2">
                      <span>
                        <strong>{l.name ?? LEAD_LABELS[l.kind]}</strong>
                        {l.vehicle && (
                          <span className="block text-ink/70">
                            {[l.vehicle.make, l.vehicle.model].join(" ")}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-ink/60">
                        {dateFr(l.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {may("publish") && (
            <section
              id="publications"
              aria-label="Publications"
              className="rounded-3xl border-2 border-line bg-white p-5"
            >
              <h2 className="text-lg font-extrabold">Publications</h2>
              {recentPublications.length === 0 ? (
                <p className="mt-2 text-sm text-ink/70">
                  Reliez Facebook et Instagram dans les réglages pour publier en
                  un geste.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2 text-sm">
                  {recentPublications.map((p) => (
                    <li key={p.id} className="flex justify-between gap-2">
                      <span>
                        <strong>
                          {[p.vehicle.make, p.vehicle.model].join(" ")}
                        </strong>
                        <span className="block text-ink/70">
                          {CHANNEL_LABELS[p.channel]}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 font-semibold ${p.status === "FAILED" ? "text-alert" : ""}`}
                      >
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
          )}

          {topViewed.length > 0 && may("stats") && (
            <section
              aria-label="Les plus vus"
              className="rounded-3xl border-2 border-line bg-white p-5"
            >
              <h2 className="text-lg font-extrabold">
                Les plus vus sur votre site
              </h2>
              <ol className="mt-3 flex flex-col gap-2 text-sm">
                {topViewed.map((v) => (
                  <li key={v.id} className="flex justify-between gap-2">
                    <Link
                      href={`/vo/${v.id}`}
                      className="font-semibold underline"
                    >
                      {[v.make, v.model].join(" ")}
                    </Link>
                    <span>{formatThousands(v.siteViews)} vues</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {may("publish") && (
            <section aria-label="Mon site" className="rounded-3xl bg-mist p-5">
              <h2 className="text-lg font-extrabold">Mon site</h2>
              <p className="mt-1 text-sm">
                {garage.siteEnabled
                  ? `${stats.onlineCount} VO visibles par vos clients.`
                  : "Votre site est hors ligne."}
              </p>
              <a
                href={publicUrl(`/site/${garage.slug}`)}
                className="mt-2 block break-all text-sm font-semibold underline"
                target="_blank"
                rel="noreferrer"
              >
                {publicUrl(`/site/${garage.slug}`).replace(/^https?:\/\//, "")}
              </a>
            </section>
          )}

          {owner && (
            <Link
              href="/parrainage"
              className="flex flex-col gap-1 rounded-3xl bg-ink p-5 text-white"
            >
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

function Tile({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border-2 border-line bg-white p-4">
      <p className="text-sm text-ink/70">{label}</p>
      <p className="text-3xl font-extrabold">{value}</p>
      <p className="mt-1 text-xs text-ink/60">{hint}</p>
    </div>
  );
}
