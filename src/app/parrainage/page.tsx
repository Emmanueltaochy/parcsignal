import Link from "next/link";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireOwner } from "@/lib/session";
import { formatCents, REFERRAL } from "@/domain/referral/referral";
import { ensureReferralCode, refreshConnect } from "@/server/referral";
import { connectAction, connectDashboardAction } from "./actions";
import { CopyLink } from "./CopyLink";

export const metadata = { title: "Parrainage · ParcSignal" };

const SUB_STATUS: Record<string, string> = {
  trialing: "En essai",
  active: "Abonné",
  past_due: "Paiement en retard",
  canceled: "Résilié",
  paused: "En pause",
};

const COMMISSION_STATUS = {
  PENDING: { label: "En attente", tone: "bg-mist" },
  PAID: { label: "Versée", tone: "bg-lime/50" },
  FAILED: { label: "Nouvel essai prévu", tone: "bg-mist" },
  CANCELED: { label: "Annulée", tone: "bg-mist line-through" },
} as const;

type Props = { searchParams: Promise<{ connect?: string; erreur?: string; demo?: string }> };

export default async function ParrainagePage({ searchParams }: Props) {
  const { connect, erreur, demo } = await searchParams;
  const { garage } = await requireOwner();
  const code = await ensureReferralCode(garage);

  const pendingCount = await db.referralCommission.count({ where: { referrerId: garage.id, status: { in: ["PENDING", "FAILED"] } } });
  // Retour de Stripe, compte pas encore prêt, ou commissions qui attendent : on relit l'état et on verse.
  if (garage.connectAccountId && (connect || !garage.connectReady || pendingCount > 0)) {
    await refreshConnect(garage).catch((e) => console.warn(`[parrainage] compte ${garage.id} : ${(e as Error).message}`));
  }
  const fresh = await db.garage.findUniqueOrThrow({ where: { id: garage.id }, select: { connectReady: true, selfBillingAcceptedAt: true, connectAccountId: true } });

  const link = `${env.APP_URL.replace(/\/+$/, "")}/parrain/${code}`;
  const qr = await QRCode.toString(link, { type: "svg", margin: 1, color: { dark: "#0f1a14", light: "#ffffff" } });
  const referees = await db.garage.findMany({
    where: { referredById: garage.id },
    orderBy: { referredAt: "desc" },
    select: { id: true, name: true, city: true, referredAt: true, subscription: { select: { status: true } } },
  });
  const commissions = await db.referralCommission.findMany({
    where: { referrerId: garage.id },
    orderBy: { createdAt: "desc" },
    take: 60,
    include: { referee: { select: { name: true } } },
  });
  const sum = (s: string[]) => commissions.filter((c) => s.includes(c.status)).reduce((t, c) => t + c.amountCents, 0);
  const active = referees.filter((r) => r.subscription?.status === "active").length;
  const periods = [...new Set(commissions.filter((c) => c.status === "PAID").map((c) => c.period))];

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-8">
      <header>
        <Link href="/" className="text-sm font-semibold underline">
          ← Accueil
        </Link>
        <h1 className="mt-3 text-3xl font-extrabold">Parrainage</h1>
        <p className="mt-2">
          Vos confrères paient <strong>−{REFERRAL.refereeDiscountPercent} %</strong> pendant {REFERRAL.refereeDiscountMonths} mois. Vous touchez{" "}
          <strong>{Math.round(REFERRAL.commissionRate * 100)} %</strong> de ce qu’ils paient, chaque mois, pendant {REFERRAL.commissionMonths} mois, versés sur
          votre compte bancaire.
        </p>
      </header>

      <section className="flex flex-col gap-4 rounded-3xl border-2 border-ink bg-white p-5">
        <h2 className="text-xl font-extrabold">Votre lien</h2>
        <p className="break-all rounded-xl bg-mist p-3 font-mono text-sm">{link}</p>
        <p className="text-sm">
          Code à dicter : <strong className="font-mono text-base">{code}</strong>
        </p>
        <CopyLink url={link} shareText="J’utilise ParcSignal pour publier mes VO partout en 10 minutes. Avec mon lien, tu as −10 % :" />
        <div className="mx-auto w-48" aria-label="QR code de votre lien de parrainage" role="img" dangerouslySetInnerHTML={{ __html: qr }} />
      </section>

      <section className="grid grid-cols-2 gap-3" aria-label="Chiffres du parrainage">
        <Stat label="Filleuls" value={String(referees.length)} />
        <Stat label="Abonnés" value={String(active)} />
        <Stat label="Déjà versé" value={formatCents(sum(["PAID"]))} />
        <Stat label="En attente" value={formatCents(sum(["PENDING", "FAILED"]))} />
      </section>

      <section className="flex flex-col gap-3 rounded-3xl bg-mist p-5">
        <h2 className="text-xl font-extrabold">Recevoir les commissions</h2>
        {fresh.connectReady && fresh.selfBillingAcceptedAt ? (
          <>
            <p className="font-semibold">✓ Compte bancaire relié : les commissions sont virées automatiquement.</p>
            <form action={connectDashboardAction}>
              <button className="btn-ghost">Voir mes virements</button>
            </form>
            {demo && <p className="text-sm">Mode démo : virements simulés.</p>}
          </>
        ) : (
          <form action={connectAction} className="flex flex-col gap-3">
            <p>
              Stripe, notre prestataire de paiement, vérifie votre entreprise et votre RIB une fois. Ensuite, chaque commission part toute seule dès que
              votre filleul a payé.
            </p>
            {!fresh.selfBillingAcceptedAt && (
              <label className="flex items-start gap-3">
                <input type="checkbox" name="autofacturation" className="mt-1 h-6 w-6" />
                <span>
                  J’accepte l’autofacturation : ParcSignal établit en mon nom et pour mon compte les factures de mes commissions, que je peux consulter
                  ici chaque mois.
                </span>
              </label>
            )}
            {erreur === "autofacturation" && (
              <p role="alert" className="font-semibold text-alert">
                Cochez l’accord d’autofacturation pour recevoir vos commissions.
              </p>
            )}
            <button className="btn-primary">{fresh.connectAccountId ? "Terminer la vérification Stripe" : "Relier mon compte bancaire"}</button>
          </form>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold">Vos filleuls</h2>
        {referees.length === 0 ? (
          <p>Pas encore de filleul. Partagez votre lien à un confrère : il a −10 %, vous touchez 20 %.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {referees.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl border-2 border-ink/10 bg-white p-3">
                <span>
                  <strong>{r.name}</strong>
                  <span className="block text-sm text-ink/70">
                    {r.city} · depuis le {r.referredAt?.toLocaleDateString("fr-FR")}
                  </span>
                </span>
                <span className="rounded-full bg-mist px-3 py-1 text-sm font-semibold">{SUB_STATUS[r.subscription?.status ?? ""] ?? "Inscrit"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold">Commissions</h2>
        {commissions.length === 0 ? (
          <p>Les commissions apparaissent ici dès qu’un filleul paie son abonnement.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b-2 border-ink">
                <th className="py-2">Mois</th>
                <th>Filleul</th>
                <th className="text-right">Montant</th>
                <th className="text-right">État</th>
              </tr>
            </thead>
            <tbody>
              {commissions.map((c) => (
                <tr key={c.id} className="border-b border-ink/10">
                  <td className="py-2">{c.period}</td>
                  <td>{c.referee.name}</td>
                  <td className="text-right font-semibold">{formatCents(c.amountCents)}</td>
                  <td className="text-right">
                    <span className={`rounded-full px-2 py-0.5 ${COMMISSION_STATUS[c.status].tone}`}>{COMMISSION_STATUS[c.status].label}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {periods.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {periods.map((p) => (
              <Link key={p} href={`/parrainage/releve/${p}`} className="rounded-xl border-2 border-ink px-3 py-2 font-semibold">
                Relevé {p}
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border-2 border-ink/10 bg-white p-4">
      <p className="text-sm text-ink/70">{label}</p>
      <p className="text-2xl font-extrabold">{value}</p>
    </div>
  );
}
