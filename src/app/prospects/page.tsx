import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentMembership } from "@/lib/session";
import { formatReunion } from "@/domain/publish/plan";
import { internationalNumber, sitePath } from "@/domain/site/site";

export const metadata = { title: "Prospects · ParcSignal" };

/** Heure serveur (page rendue à chaque requête). */
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

const KIND: Record<string, string> = { FORM: "Demande", CALL: "Appel", WHATSAPP: "WhatsApp", DIRECTIONS: "Itinéraire" };

async function handled(id: string) {
  "use server";
  const { current } = await currentMembership();
  if (!current) redirect("/");
  await db.lead.updateMany({ where: { id, garageId: current.garageId }, data: { handledAt: new Date() } });
  revalidatePath("/prospects");
}

/** Demandes du site vitrine (à rappeler) et clics Appeler / WhatsApp / Itinéraire des 30 derniers jours. */
export default async function LeadsPage() {
  const { current } = await currentMembership();
  if (!current) redirect("/");
  const garage = current.garage;
  const since = daysAgo(30);
  const [forms, clicks] = await Promise.all([
    db.lead.findMany({ where: { garageId: garage.id, kind: "FORM" }, orderBy: { createdAt: "desc" }, take: 100, include: { vehicle: true } }),
    db.lead.groupBy({ by: ["kind"], where: { garageId: garage.id, kind: { not: "FORM" }, createdAt: { gte: since } }, _count: true }),
  ]);
  const count = (k: string) => clicks.find((c) => c.kind === k)?._count ?? 0;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-6">
      <Link href="/" className="inline-flex min-h-12 items-center font-semibold underline">
        ← Parc
      </Link>
      <h1 className="text-3xl font-extrabold">Prospects</h1>
      <a href={sitePath(garage.slug)} target="_blank" rel="noopener" className="font-semibold underline">
        Voir le site du garage
      </a>
      <section aria-label="30 derniers jours" className="grid grid-cols-3 gap-2 text-center">
        {(["CALL", "WHATSAPP", "DIRECTIONS"] as const).map((k) => (
          <div key={k} className="rounded-2xl bg-white p-3 ring-2 ring-line">
            <p className="text-3xl font-extrabold">{count(k)}</p>
            <p className="text-sm text-moss">{KIND[k]}s · 30 j</p>
          </div>
        ))}
      </section>
      <h2 className="text-xl font-bold">Demandes à rappeler</h2>
      {forms.length === 0 ? (
        <p>Aucune demande pour l’instant. Mettez vos VO en ligne sur le site depuis l’écran « Publier ».</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {forms.map((l) => {
            const wa = internationalNumber(l.phone, garage.country);
            return (
              <li key={l.id} className={`flex flex-col gap-2 rounded-2xl border-2 bg-white p-4 ${l.handledAt ? "border-line opacity-70" : "border-ink"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-bold">{l.name}</p>
                    <p className="text-sm text-moss">{formatReunion(l.createdAt)}</p>
                  </div>
                  {l.vehicle && (
                    <Link href={`/vo/${l.vehicle.id}`} className="text-right font-semibold underline">
                      {l.vehicle.make} {l.vehicle.model}
                    </Link>
                  )}
                </div>
                {l.message && <p className="whitespace-pre-line">{l.message}</p>}
                <div className="grid grid-cols-2 gap-2">
                  {l.phone && (
                    <a href={`tel:${wa ? `+${wa}` : l.phone}`} className="btn btn-primary">
                      Appeler
                    </a>
                  )}
                  {wa && (
                    <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener" className="btn btn-ghost">
                      WhatsApp
                    </a>
                  )}
                  {l.email && (
                    <a href={`mailto:${l.email}`} className="btn btn-ghost">
                      E-mail
                    </a>
                  )}
                  {!l.handledAt && (
                    <form action={handled.bind(null, l.id)}>
                      <button className="btn btn-ghost">✓ Traité</button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
