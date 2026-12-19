import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireOwner } from "@/lib/session";
import { formatCents, REFERRAL } from "@/domain/referral/referral";

export const metadata = { title: "Relevé de commissions · ParcSignal" };

type Props = { params: Promise<{ period: string }> };

/** Relevé mensuel des commissions versées, établi par ParcSignal au nom du parrain (autofacturation). Imprimable. */
export default async function RelevePage({ params }: Props) {
  const { period } = await params;
  if (!/^\d{4}-\d{2}$/.test(period)) notFound();
  const { garage } = await requireOwner();
  const rows = await db.referralCommission.findMany({
    where: { referrerId: garage.id, period, status: "PAID" },
    orderBy: { paidAt: "asc" },
    include: { referee: { select: { name: true, city: true } } },
  });
  if (rows.length === 0) notFound();
  const total = rows.reduce((t, r) => t + r.amountCents, 0);
  const missing = "à compléter";

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 bg-white px-6 py-8 print:px-0">
      <Link href="/parrainage" className="text-sm font-semibold underline print:hidden">
        ← Parrainage
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-extrabold">Relevé de commissions de parrainage — {period}</h1>
        <p>
          N° AF-{period}-{garage.referralCode} · établi par {env.PLATFORM_LEGAL_NAME ?? "ParcSignal"} au nom et pour le compte du parrain
          (autofacturation acceptée le {garage.selfBillingAcceptedAt?.toLocaleDateString("fr-FR") ?? missing}).
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border p-4">
          <p className="text-sm font-bold uppercase text-ink/60">Parrain (émetteur)</p>
          <p className="font-semibold">{garage.legalName ?? garage.name}</p>
          <p>{garage.postalAddress ?? missing}</p>
          <p>SIRET : {garage.siret ?? missing}</p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-sm font-bold uppercase text-ink/60">Client (payeur)</p>
          <p className="font-semibold">{env.PLATFORM_LEGAL_NAME ?? missing}</p>
          <p>{env.PLATFORM_ADDRESS ?? missing}</p>
          <p>SIRET : {env.PLATFORM_SIRET ?? missing}</p>
        </div>
      </section>

      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b-2 border-ink">
            <th className="py-2">Filleul</th>
            <th className="text-right">Abonnement HT payé</th>
            <th className="text-right">Commission ({Math.round(REFERRAL.commissionRate * 100)} %)</th>
            <th className="text-right">Versée le</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b">
              <td className="py-2">
                {r.referee.name} ({r.referee.city})
              </td>
              <td className="text-right">{formatCents(r.baseCents)}</td>
              <td className="text-right font-semibold">{formatCents(r.amountCents)}</td>
              <td className="text-right">{r.paidAt?.toLocaleDateString("fr-FR")}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2} className="py-3 text-right font-bold">
              Total des commissions
            </td>
            <td className="text-right text-lg font-extrabold">{formatCents(total)}</td>
            <td />
          </tr>
        </tfoot>
      </table>

      <p className="text-sm text-ink/70">
        Montants hors taxes, versés par virement Stripe. Le traitement de la TVA dépend du régime du parrain : à vérifier avec votre comptable.
      </p>
      <p className="text-sm text-ink/70 print:hidden">Pour l’enregistrer : Partager → Imprimer → PDF.</p>
    </main>
  );
}
