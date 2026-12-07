import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { db } from "@/lib/db";
import { PLANS, TRIAL_PLAN, monthRange, quotaState, type PlanId } from "@/domain/billing/plans";

export default async function HomePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion");

  const membership = await db.membership.findFirst({
    where: { userId: session.user.id },
    include: { garage: { include: { subscription: true } } },
    orderBy: { createdAt: "asc" },
  });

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

  const { garage } = membership;
  const plan: PlanId = (garage.subscription?.plan as PlanId | undefined) ?? TRIAL_PLAN;
  const { start, end } = monthRange(new Date(), garage.timezone);
  const used = await db.vehicle.count({
    where: { garageId: garage.id, generatedAt: { gte: start, lt: end } },
  });
  const quota = quotaState(used, plan);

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

      <section aria-label="Quota du mois" className="rounded-2xl border-2 border-line bg-white p-4">
        <p className="text-lg">
          <strong className="text-2xl">
            {quota.used} / {quota.limit}
          </strong>{" "}
          VO ce mois · {garage.subscription ? `formule ${PLANS[plan].label}` : `essai ${PLANS[plan].label}`}
        </p>
      </section>

      <button className="btn-accent text-xl" disabled aria-describedby="bientot">
        ➕ Nouveau VO
      </button>
      <p id="bientot" className="-mt-4 text-center text-base text-ink/70">
        Le scan de plaque arrive dans la prochaine version.
      </p>

      <section aria-label="Mon parc">
        <h2 className="text-xl font-bold">Mon parc</h2>
        <p className="mt-2 text-ink/70">Aucun VO pour l’instant.</p>
      </section>
    </main>
  );
}
