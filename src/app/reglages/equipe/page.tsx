import Link from "next/link";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireOwner } from "@/lib/session";
import { can } from "@/domain/billing/access";
import { garageAccess } from "@/server/billing";
import { inviteAction, removeAction } from "./actions";

export const metadata = { title: "Équipe · ParcSignal" };

const ERRORS: Record<string, string> = {
  email: "Adresse e-mail invalide.",
  places: "Toutes les places de votre formule sont prises. La formule Parc permet 3 utilisateurs.",
  deja: "Cette personne fait déjà partie de l’équipe.",
};

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { userId, garage } = await requireOwner();
  const { ok, erreur } = await searchParams;
  const seats = can.seats(await garageAccess(garage.id));
  const members = await db.membership.findMany({ where: { garageId: garage.id }, include: { user: true }, orderBy: { createdAt: "asc" } });
  const full = members.length >= seats;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-8">
      <Link href="/reglages" className="inline-flex min-h-12 items-center font-semibold underline">
        ← Réglages
      </Link>
      <h1 className="text-3xl font-extrabold">Équipe</h1>
      {erreur && ERRORS[erreur] && (
        <p role="alert" className="rounded-2xl bg-alert p-4 font-semibold text-white">
          {ERRORS[erreur]}
        </p>
      )}
      {ok && (
        <p role="status" className="rounded-2xl bg-lime p-4 font-semibold">
          ✓ Ajouté. Il se connecte sur {env.APP_URL.replace(/^https?:\/\//, "")} avec son e-mail.
        </p>
      )}
      <p>
        {members.length} / {seats} utilisateur{seats > 1 ? "s" : ""}
      </p>
      <ul className="flex flex-col gap-2">
        {members.map((m) => (
          <li key={m.id} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border-2 border-line bg-white px-4 py-2">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold break-all">{m.user.email}</span>
              <span className="text-sm text-moss">{m.role === "OWNER" ? "Responsable" : "Vendeur"}</span>
            </span>
            {m.role !== "OWNER" && m.userId !== userId && (
              <form action={removeAction.bind(null, m.id)}>
                <button className="btn btn-ghost shrink-0" aria-label={`Retirer ${m.user.email}`}>
                  Retirer
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
      {full ? (
        <p className="rounded-2xl bg-mist p-4">
          Pour ajouter un vendeur, passez à la formule Parc (3 utilisateurs).{" "}
          <Link href="/abonnement" className="font-semibold underline">
            Voir les formules
          </Link>
        </p>
      ) : (
        <form action={inviteAction} className="flex flex-col gap-2">
          <label htmlFor="invite-email" className="font-semibold">
            Ajouter un vendeur
          </label>
          <input id="invite-email" name="email" type="email" required autoComplete="off" className="min-h-14 rounded-2xl border-2 border-ink px-4 text-lg" />
          <button className="btn btn-primary">Ajouter</button>
          <p className="text-sm text-moss">Un vendeur crée les fiches, les photos et publie. Il ne voit pas les réglages ni l’abonnement.</p>
        </form>
      )}
    </main>
  );
}
