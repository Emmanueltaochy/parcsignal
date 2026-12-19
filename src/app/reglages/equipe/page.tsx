import Link from "next/link";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireOwner } from "@/lib/session";
import { can } from "@/domain/billing/access";
import { garageAccess } from "@/server/billing";
import { inviteAction, removeAction, setPermissionsAction } from "./actions";
import {
  DEFAULT_SELLER_PERMISSIONS,
  PERMISSIONS,
} from "@/domain/team/permissions";

export const metadata = { title: "Équipe · ParcSignal" };

const ERRORS: Record<string, string> = {
  email: "Adresse e-mail invalide.",
  places:
    "Toutes les places de votre formule sont prises. La formule Parc permet 3 utilisateurs.",
  deja: "Cette personne fait déjà partie de l’équipe.",
};

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; erreur?: string; maj?: string }>;
}) {
  const { userId, garage } = await requireOwner();
  const { ok, erreur, maj } = await searchParams;
  const seats = can.seats(await garageAccess(garage.id));
  const members = await db.membership.findMany({
    where: { garageId: garage.id },
    include: { user: true },
    orderBy: { createdAt: "asc" },
  });
  const full = members.length >= seats;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-8">
      <Link
        href="/reglages"
        className="inline-flex min-h-12 items-center font-semibold underline"
      >
        ← Réglages
      </Link>
      <h1 className="text-3xl font-extrabold">Équipe</h1>
      {erreur && ERRORS[erreur] && (
        <p
          role="alert"
          className="rounded-2xl bg-alert p-4 font-semibold text-white"
        >
          {ERRORS[erreur]}
        </p>
      )}
      {ok && (
        <p role="status" className="rounded-2xl bg-lime p-4 font-semibold">
          ✓ Ajouté. Il se connecte sur {env.APP_URL.replace(/^https?:\/\//, "")}{" "}
          avec son e-mail.
        </p>
      )}
      {maj && (
        <p role="status" className="rounded-2xl bg-lime p-4 font-semibold">
          ✓ Autorisations enregistrées.
        </p>
      )}
      <p>
        {members.length} / {seats} utilisateur{seats > 1 ? "s" : ""}
      </p>
      <ul className="flex flex-col gap-2">
        {members.map((m) => (
          <li
            key={m.id}
            className="flex flex-col gap-3 rounded-2xl border-2 border-line bg-white px-4 py-3"
          >
            <div className="flex min-h-12 items-center justify-between gap-3">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-all">
                  {m.user.email}
                </span>
                <span className="text-sm text-moss">
                  {m.role === "OWNER" ? "Gérant : accès à tout" : "Employé"}
                </span>
              </span>
              {m.role !== "OWNER" && m.userId !== userId && (
                <form action={removeAction.bind(null, m.id)}>
                  <button
                    className="btn btn-ghost shrink-0"
                    aria-label={`Retirer ${m.user.email}`}
                  >
                    Retirer
                  </button>
                </form>
              )}
            </div>
            {m.role !== "OWNER" && (
              <form
                action={setPermissionsAction.bind(null, m.id)}
                aria-label={`Autorisations de ${m.user.email}`}
                className="flex flex-col gap-2 border-t border-line pt-3"
              >
                <PermissionBoxes idPrefix={m.id} checked={m.permissions} />
                <button className="btn btn-ghost">
                  Enregistrer les autorisations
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
            Ajouter un employé
          </label>
          <input
            id="invite-email"
            name="email"
            type="email"
            required
            autoComplete="off"
            className="min-h-14 rounded-2xl border-2 border-ink px-4 text-lg"
          />
          <fieldset className="flex flex-col gap-2 rounded-2xl bg-mist p-3">
            <legend className="px-1 font-semibold">
              Ce qu’il peut voir et faire
            </legend>
            <PermissionBoxes
              idPrefix="invite"
              checked={DEFAULT_SELLER_PERMISSIONS}
            />
          </fieldset>
          <button className="btn btn-primary">Ajouter</button>
          <p className="text-sm text-moss">
            Les réglages, l’abonnement, l’équipe et le parrainage restent
            réservés au gérant. Vous pourrez changer ces choix à tout moment.
          </p>
        </form>
      )}
    </main>
  );
}

function PermissionBoxes({
  idPrefix,
  checked,
}: {
  idPrefix: string;
  checked: readonly string[];
}) {
  return (
    <ul className="flex flex-col gap-1">
      {PERMISSIONS.map((p) => (
        <li key={p.id}>
          <label
            htmlFor={`${idPrefix}-${p.id}`}
            className="flex min-h-11 cursor-pointer items-start gap-3 py-1"
          >
            <input
              id={`${idPrefix}-${p.id}`}
              type="checkbox"
              name="permissions"
              value={p.id}
              defaultChecked={checked.includes(p.id)}
              className="mt-1 h-5 w-5 shrink-0 accent-ink"
            />
            <span>
              <span className="block font-semibold">{p.label}</span>
              <span className="block text-sm text-moss">{p.detail}</span>
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
