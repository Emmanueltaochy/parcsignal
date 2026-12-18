import Link from "next/link";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { HOME_SLUG, PAGE_TEMPLATES } from "@/domain/site/blocks";
import { sitePath } from "@/domain/site/site";
import { publicUrl } from "@/lib/publicUrl";
import { createPageAction, movePageAction } from "./actions";

export const metadata = { title: "Pages du site · ParcSignal" };

export default async function SitePagesPage() {
  const { garage } = await requireOwner();
  const pages = await db.sitePage.findMany({ where: { garageId: garage.id }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] });
  const hasHome = pages.some((p) => p.slug === HOME_SLUG);
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-8">
      <Link href="/reglages/site" className="inline-flex min-h-12 items-center font-semibold underline">
        ← Site du garage
      </Link>
      <h1 className="text-3xl font-extrabold">Pages du site</h1>
      <p>
        Ajoutez des pages à votre site : présentation du garage, financement, contact… Chaque page est faite de blocs déjà mis en forme à vos couleurs : vous écrivez,
        le site reste beau.
      </p>

      {pages.length > 0 && (
        <section aria-label="Vos pages" className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">Vos pages</h2>
          <ul className="flex flex-col gap-2">
            {pages.map((p, i) => (
              <li key={p.id} className="flex items-center gap-2 rounded-2xl border-2 border-line bg-white p-3">
                <Link href={`/reglages/site/pages/${p.id}`} className="flex min-h-12 flex-1 flex-col justify-center">
                  <span className="font-bold">{p.slug === HOME_SLUG ? "Blocs de la page d’accueil" : p.title}</span>
                  <span className="text-sm text-moss">
                    {p.published ? "✓ En ligne" : "Hors ligne"} · {p.slug === HOME_SLUG ? "sous le stock" : publicUrl(`${sitePath(garage.slug)}/${p.slug}`).replace(/^https?:\/\//, "")}
                  </span>
                </Link>
                <form action={movePageAction.bind(null, p.id, -1)}>
                  <button className="btn btn-ghost min-h-12 px-4" disabled={i === 0} aria-label={`Monter ${p.title}`}>
                    ↑
                  </button>
                </form>
                <form action={movePageAction.bind(null, p.id, 1)}>
                  <button className="btn btn-ghost min-h-12 px-4" disabled={i === pages.length - 1} aria-label={`Descendre ${p.title}`}>
                    ↓
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Nouvelle page" className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Nouvelle page</h2>
        <div className="grid grid-cols-2 gap-3">
          {PAGE_TEMPLATES.filter((t) => !(t.slug === HOME_SLUG && hasHome)).map((t) => (
            <form key={t.id} action={createPageAction.bind(null, t.id)}>
              <button className="flex h-full min-h-24 w-full flex-col items-start gap-1 rounded-2xl border-2 border-line bg-white p-4 text-left hover:border-ink">
                <span className="font-bold">{t.name}</span>
                <span className="text-sm text-moss">{t.hint}</span>
              </button>
            </form>
          ))}
        </div>
        <p className="text-sm text-moss">La page est créée hors ligne avec des textes de départ : relisez-les et adaptez-les, puis mettez-la en ligne.</p>
      </section>
    </main>
  );
}
