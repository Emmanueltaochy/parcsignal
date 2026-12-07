import Link from "next/link";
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
import { PLANS, TRIAL_PLAN, monthRange, quotaState, type PlanId } from "@/domain/billing/plans";

export default async function HomePage() {
  const { current: membership, memberships } = await currentMembership();

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/connexion" });
  }

  if (!membership) {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 px-5 py-12">
        <h1 className="text-3xl font-extrabold">Bienvenue</h1>
        <p>Votre compte n’est rattaché à aucun garage. Demandez une invitation au propriétaire du garage.</p>
        <form action={logout}>
          <button className="btn-ghost">Se déconnecter</button>
        </form>
      </main>
    );
  }

  const garage = await db.garage.findUniqueOrThrow({
    where: { id: membership.garageId },
    include: { subscription: true },
  });
  const plan: PlanId = (garage.subscription?.plan as PlanId | undefined) ?? TRIAL_PLAN;
  const { start, end } = monthRange(new Date(), garage.timezone);
  const used = await db.vehicle.count({
    where: { garageId: garage.id, generatedAt: { gte: start, lt: end } },
  });
  const quota = quotaState(used, plan);
  const vehicles = await db.vehicle.findMany({
    where: { garageId: garage.id, status: { not: "ARCHIVED" } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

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
          VO ce mois · {garage.subscription ? `formule ${PLANS[plan].label}` : `essai ${PLANS[plan].label}`}
        </p>
      </section>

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
        <Link href="/reglages" className="btn-ghost">
          ⚙️ Réglages du garage
        </Link>
      )}
    </main>
  );
}
