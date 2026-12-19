import Link from "next/link";
import { REFERRAL } from "@/domain/referral/referral";
import { redirect } from "next/navigation";
import { services } from "@/lib/env";
import { currentMembership } from "@/lib/session";
import { PLANS, TRIAL_DAYS, type PlanId } from "@/domain/billing/plans";
import { formatEur, priceWithVatCents, vatRate } from "@/domain/billing/access";
import { ensureSubscription, garageAccess, monthUsage } from "@/server/billing";
import { choosePlanAction, portalAction } from "./actions";

export const metadata = { title: "Abonnement · ParcSignal" };

const REASONS = {
  "trial-ended": "Votre essai gratuit est terminé.",
  canceled: "Votre abonnement est résilié.",
  unpaid: "Le paiement de votre abonnement n’a pas abouti.",
} as const;

export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<{ ok?: string; demo?: string }> }) {
  const { ok, demo } = await searchParams;
  const { current } = await currentMembership();
  if (!current) redirect("/");
  const garage = current.garage;
  const sub = await ensureSubscription(garage.id);
  const access = await garageAccess(garage.id);
  const usage = await monthUsage(garage, access.plan);
  const owner = current.role === "OWNER";
  const vat = vatRate(garage.country);
  const paid = sub.status !== "trialing" && access.ok;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-8">
      <Link href="/reglages" className="inline-flex min-h-12 items-center font-semibold underline">
        ← Réglages
      </Link>
      <h1 className="text-3xl font-extrabold">Abonnement</h1>
      {services.stripe !== "live" && <p className="rounded-2xl bg-mist p-4">Mode démo : le paiement est simulé.</p>}
      {garage.referredById && (
        <p className="rounded-2xl bg-lime/40 p-4 font-semibold">
          Parrainage : −{REFERRAL.refereeDiscountPercent} % sur votre abonnement pendant {REFERRAL.refereeDiscountMonths} mois, appliqués au paiement.
        </p>
      )}
      {ok && <p role="status" className="rounded-2xl bg-lime p-4 font-semibold">✓ Merci ! Votre formule est active.</p>}
      {demo && <p role="status" className="rounded-2xl bg-mist p-4">Le portail de paiement n’existe pas en mode démo.</p>}

      <section className="flex flex-col gap-2 rounded-2xl border-2 border-line bg-white p-4">
        {access.ok ? (
          <p className="text-xl font-bold">
            {access.trial ? `Essai gratuit : encore ${access.trialDaysLeft} jour${access.trialDaysLeft === 1 ? "" : "s"} (fonctions ${PLANS[access.plan].label})` : `Formule ${PLANS[access.plan].label}`}
          </p>
        ) : (
          <p role="alert" className="text-xl font-bold text-alert">
            {REASONS[access.reason]} Choisissez une formule pour continuer à créer des supports.
          </p>
        )}
        {access.ok && access.warning === "past_due" && <p className="font-semibold text-alert">Le dernier paiement a échoué : mettez à jour votre carte.</p>}
        <p>
          Ce mois-ci : <strong>{usage.used}</strong> VO sur {usage.limit}
          {usage.exceeded ? " : quota atteint." : "."}
        </p>
        <div aria-hidden className="h-3 overflow-hidden rounded-full bg-mist">
          <div className="h-full bg-ink" style={{ width: `${Math.min(100, (usage.used / usage.limit) * 100)}%` }} />
        </div>
        <p className="text-sm text-moss">Un VO compte une seule fois, à la première création de ses supports. Le compteur repart à zéro le 1er du mois.</p>
        {owner && paid && (
          <form action={portalAction}>
            <button className="btn btn-ghost w-full">Carte bancaire, factures, résiliation</button>
          </form>
        )}
      </section>

      <section aria-label="Formules" className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Formules</h2>
        {(Object.keys(PLANS) as PlanId[]).map((id) => {
          const p = PLANS[id];
          const isCurrent = paid && sub.plan === id;
          return (
            <div key={id} className={`flex flex-col gap-2 rounded-2xl border-2 bg-white p-4 ${isCurrent ? "border-ink" : "border-line"}`}>
              <div className="flex items-baseline justify-between">
                <h3 className="text-2xl font-extrabold">{p.label}</h3>
                <p>
                  <strong className="text-2xl">{p.priceEur} €</strong> HT/mois
                </p>
              </div>
              <p className="text-sm text-moss">
                soit {formatEur(priceWithVatCents(id, garage.country))} TTC (TVA {String(vat).replace(".", ",")} %)
              </p>
              <ul className="list-inside list-disc">
                <li>{p.monthlyVehicles} VO par mois</li>
                <li>{p.autoPublish ? "Publication Instagram et Facebook" : "Téléchargements et kits (sans publication automatique)"}</li>
                {p.video && <li>Vidéo verticale</li>}
                <li>{p.seats > 1 ? `${p.seats} utilisateurs` : "1 utilisateur"}</li>
              </ul>
              {owner &&
                (isCurrent ? (
                  <p className="font-semibold">✓ Votre formule</p>
                ) : (
                  <form action={choosePlanAction}>
                    <input type="hidden" name="plan" value={id} />
                    <button className="btn btn-primary w-full">Choisir {p.label}</button>
                  </form>
                ))}
            </div>
          );
        })}
        {!owner && <p>Seul le responsable du garage peut changer de formule.</p>}
        <p className="text-sm text-moss">
          Essai de {TRIAL_DAYS} jours sans carte bancaire. Sans engagement : résiliable à tout moment depuis cette page.
        </p>
      </section>
    </main>
  );
}
