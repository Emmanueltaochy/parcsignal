import { COST_LABELS, costReport, requireSuperAdmin } from "@/server/admin";

export const metadata = { title: "Admin · ParcSignal" };

const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(n);

export default async function AdminPage() {
  await requireSuperAdmin();
  const r = await costReport();
  const month = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "Indian/Reunion" }).format(r.start);
  const kinds = Object.keys(COST_LABELS) as (keyof typeof COST_LABELS)[];
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8">
      <h1 className="text-3xl font-extrabold">Coûts · {month}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["VO créés", String(r.totals.vehicles)],
          ["Coûts", eur(r.totals.cost)],
          ["Coût par VO", eur(r.costPerVehicle)],
          ["Abonnements HT", eur(r.totals.revenue)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl border-2 border-line bg-white p-4">
            <p className="text-sm text-moss">{k}</p>
            <p className="text-2xl font-extrabold tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl border-2 border-line bg-white">
        <table className="w-full text-left text-sm tabular-nums">
          <thead className="border-b-2 border-line">
            <tr>
              <th className="p-3">Garage</th>
              <th className="p-3">Formule</th>
              <th className="p-3 text-right">VO</th>
              {kinds.map((k) => (
                <th key={k} className="p-3 text-right">
                  {COST_LABELS[k]}
                </th>
              ))}
              <th className="p-3 text-right">Total</th>
              <th className="p-3 text-right">HT</th>
              <th className="p-3 text-right">Marge</th>
            </tr>
          </thead>
          <tbody>
            {r.rows.map((g) => (
              <tr key={g.id} className="border-b border-line last:border-0">
                <td className="p-3 font-semibold">{g.name}</td>
                <td className="p-3">
                  {g.plan} <span className="text-moss">· {g.status}</span>
                </td>
                <td className="p-3 text-right">{g.vehicles}</td>
                {kinds.map((k) => (
                  <td key={k} className="p-3 text-right">
                    {g.costs[k] ? eur(g.costs[k]) : "—"}
                  </td>
                ))}
                <td className="p-3 text-right font-semibold">{eur(g.totalCost)}</td>
                <td className="p-3 text-right">{eur(g.revenueHt)}</td>
                <td className={`p-3 text-right font-semibold ${g.margin < 0 ? "text-alert" : ""}`}>{eur(g.margin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-moss">Coûts estimés à partir des appels enregistrés (plaques, IA, détourage, vidéo). Hors hébergement.</p>
    </main>
  );
}
