import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { currentMembership } from "@/lib/session";
import { switchGarage } from "./actions";
import { formatPriceEur, formatThousands } from "@/domain/vehicle/facts";

const STATUS_LABELS = {
  DRAFT: "Brouillon",
  READY: "Prêt",
  PUBLISHED: "En ligne",
  RESERVED: "Réservé",
  SOLD: "Vendu",
  ARCHIVED: "Archivé",
} as const;
import { db } from "@/lib/db";
import { PLANS } from "@/domain/billing/plans";
import { garageAccess, monthUsage } from "@/server/billing";
import { staleVehicles } from "@/domain/vehicle/status";

export default async function HomePage() {
  const { current: membership, memberships } = await currentMembership();

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/connexion" });
  }

  // Pas encore de garage : inscription (avec le parrain s'il y en a un). Un employé invité a déjà son garage.
  if (!membership) redirect("/bienvenue");

  const garage = await db.garage.findUniqueOrThrow({
    where: { id: membership.garageId },
    include: { subscription: true },
  });
  const access = await garageAccess(garage.id);
  const plan = access.plan;
  const quota = await monthUsage(garage, plan);
  const vehicles = await db.vehicle.findMany({
    where: { garageId: garage.id, status: { not: "ARCHIVED" } },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { publications: { where: { status: "PUBLISHED" }, orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } } },
  });
  const newLeads = await db.lead.count({ where: { garageId: garage.id, kind: "FORM", handledAt: null } });
  const stale = staleVehicles(vehicles.map((v) => ({ ...v, lastPublishedAt: v.publications[0]?.updatedAt ?? null })));

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold tracking-widest text-moss">{"/// PARCSIGNAL"}</p>
          <h1 className="mt-1 text-3xl font-extrabold">{garage.name}</h1>
        </div>
        <form action={logout}>
          <button className="min-h-14 px-2 text-base font-semibold underline">Quitter</button>
        </form>
      </header>

      {memberships.length > 1 && (
        <form action={switchGarage} className="flex gap-2">
          <label htmlFor="garage" className="sr-only">
            Garage
          </label>
          <select
            id="garage"
            name="garage"
            defaultValue={garage.slug}
            className="min-h-14 flex-1 rounded-2xl border-2 border-ink bg-white px-3 text-lg"
          >
            {memberships.map((m) => (
              <option key={m.garageId} value={m.garage.slug}>
                {m.garage.name}
              </option>
            ))}
          </select>
          <button className="min-h-14 rounded-2xl border-2 border-ink bg-white px-4 font-bold">Changer</button>
        </form>
      )}

      <section aria-label="Quota du mois" className="rounded-2xl border-2 border-line bg-white p-4">
        <p className="text-lg">
          <strong className="text-2xl">
            {quota.used} / {quota.limit}
          </strong>{" "}
          VO ce mois · {access.ok && access.trial ? `essai ${PLANS[plan].label} (${access.trialDaysLeft} j)` : `formule ${PLANS[plan].label}`}
        </p>
        {!access.ok && (
          <p role="alert" className="mt-2 font-semibold text-alert">
            Essai ou abonnement terminé.{" "}
            <Link href="/abonnement" className="underline">
              Choisir une formule
            </Link>
          </p>
        )}
      </section>

      {stale.length > 0 && (
        <section aria-label="À relancer" className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
          <h2 className="text-lg font-bold">À relancer</h2>
          <p className="text-sm">En ligne depuis 3 semaines ou plus : republiez avec une autre photo en tête ou un prix ajusté.</p>
          <ul className="mt-2 flex flex-col gap-2">
            {stale.slice(0, 5).map((v) => (
              <li key={v.id}>
                <Link href={`/vo/${v.id}/studio`} className="flex min-h-12 items-center justify-between font-semibold underline">
                  <span>{[v.make, v.model].join(" ")}</span>
                  <span>{v.daysOnline} jours</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link href="/prospects" className="btn-ghost justify-between">
        <span>Prospects du site</span>
        {newLeads > 0 && <span className="rounded-full bg-alert px-3 py-0.5 text-base text-white">{newLeads} à rappeler</span>}
      </Link>

      <Link href="/vo/nouveau" className="btn-accent text-xl">
        ➕ Nouveau VO
      </Link>
      {quota.exceeded && (
        <p role="note" className="-mt-3 rounded-2xl bg-amber-200 p-3 text-center font-semibold">
          Quota du mois atteint : vous pouvez préparer des fiches, la génération des supports reprendra le mois prochain ou
          avec une formule supérieure.
        </p>
      )}

      <section aria-label="Mon parc">
        <h2 className="text-xl font-bold">Mon parc</h2>
        {vehicles.length === 0 ? (
          <p className="mt-2 text-ink/70">Aucun VO pour l’instant.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {vehicles.map((v) => (
              <li key={v.id}>
                <Link
                  href={`/vo/${v.id}`}
                  className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border-2 border-line bg-white px-4 py-3"
                >
                  <span>
                    <span className="block text-lg font-bold">
                      {[v.make, v.model].filter(Boolean).join(" ") || "Fiche sans nom"}
                    </span>
                    <span className="block text-sm text-ink/70">
                      {[v.plate, v.mileage != null ? `${formatThousands(v.mileage)} km` : null].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="text-right">
                    {v.priceCents != null && <span className="block text-lg font-extrabold">{formatPriceEur(v.priceCents)} €</span>}
                    <span className="block text-sm">{STATUS_LABELS[v.status]}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {membership.role === "OWNER" && (
        <>
          <Link href="/parrainage" className="btn-ghost justify-between">
            <span>🤝 Parrainage</span>
            <span className="text-base font-normal">20 % reversés chaque mois</span>
          </Link>
          <Link href="/reglages" className="btn-ghost">
            ⚙️ Réglages du garage
          </Link>
        </>
      )}
    </main>
  );
}
