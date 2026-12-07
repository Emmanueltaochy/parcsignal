import Link from "next/link";
import { services } from "@/lib/env";
import { requireOwner } from "@/lib/session";
import { parseGarageSettings } from "@/domain/garage/settings";
import { metaConnection } from "@/server/publish";
import { choosePageAction, disconnectAction, pendingPages } from "./actions";

export const metadata = { title: "Facebook et Instagram · ParcSignal" };

const ERRORS: Record<string, string> = {
  refus: "Connexion annulée sur Facebook.",
  etat: "La connexion a expiré : recommencez.",
  "aucune-page": "Ce compte Facebook ne gère aucune page. Connectez-vous avec le compte administrateur de la page du garage.",
  echange: "Facebook n’a pas validé la connexion. Recommencez dans un instant.",
};

export default async function MetaSettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; choisir?: string }> }) {
  const { garage } = await requireOwner();
  const { ok, erreur, choisir } = await searchParams;
  const settings = parseGarageSettings(garage.settings);
  const conn = await metaConnection(garage.id);
  const pages = choisir ? await pendingPages(garage.id) : [];

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-8">
      <Link href="/reglages" className="inline-flex min-h-12 items-center font-semibold underline">
        ← Réglages
      </Link>
      <h1 className="text-3xl font-extrabold">Facebook et Instagram</h1>
      {services.meta !== "live" && <p className="rounded-2xl bg-mist p-4">Mode démo : la connexion est simulée, rien n’est publié.</p>}
      {erreur && ERRORS[erreur] && (
        <p role="alert" className="rounded-2xl bg-alert p-4 font-semibold text-white">
          {ERRORS[erreur]}
        </p>
      )}
      {ok && <p role="status" className="rounded-2xl bg-lime p-4 font-semibold">✓ Facebook est connecté.</p>}

      {pages.length > 0 ? (
        <form action={choosePageAction} className="flex flex-col gap-3">
          <h2 className="text-xl font-bold">Quelle page publie les VO de {garage.name} ?</h2>
          {pages.map((p) => (
            <label key={p.id} className="flex min-h-14 items-center gap-3 rounded-2xl border-2 border-line bg-white px-4">
              <input type="radio" name="pageId" value={p.id} required className="h-6 w-6" />
              <span className="font-semibold">{p.name}</span>
              <span className="text-moss">{p.igUsername ? `Instagram @${p.igUsername}` : "sans Instagram"}</span>
            </label>
          ))}
          <button className="btn btn-primary">Utiliser cette page</button>
        </form>
      ) : conn ? (
        <section className="flex flex-col gap-3 rounded-2xl border-2 border-line bg-white p-4">
          <p className="font-semibold">{conn.status === "active" ? "✓ Connecté" : "⚠ Connexion expirée : reconnectez Facebook."}</p>
          <p>Page Facebook : {conn.fbPageId}</p>
          {settings.channels.instagram && <p>Instagram : {conn.igUserId ?? "aucun compte professionnel relié à la page"}</p>}
          <a href="/api/meta/connexion" className="btn btn-primary">
            Reconnecter
          </a>
          <form action={disconnectAction}>
            <button className="btn btn-ghost w-full">Déconnecter</button>
          </form>
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          <p>
            Connectez la page Facebook du garage{settings.channels.instagram ? " et le compte Instagram professionnel qui lui est relié" : ""}. ParcSignal
            publie uniquement les VO que vous avez validés.
          </p>
          <a href="/api/meta/connexion" className="btn btn-primary text-lg">
            Connecter Facebook
          </a>
        </section>
      )}
    </main>
  );
}
