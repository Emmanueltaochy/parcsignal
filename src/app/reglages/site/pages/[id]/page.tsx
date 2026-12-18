/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/session";
import { BLOCKS, HOME_SLUG, blockSpec, filledItems, parseBlocks, type Block, type Field } from "@/domain/site/blocks";
import { sitePath } from "@/domain/site/site";
import { blockImages } from "@/server/sitePages";
import { addBlockAction, deleteBlockAction, deletePageAction, moveBlockAction, saveBlockAction, savePageAction } from "../actions";

export const metadata = { title: "Modifier la page · ParcSignal" };

const ERRORS: Record<string, string> = {
  titre: "Donnez un titre à la page.",
  adresse: "Adresse invalide : lettres, chiffres et tirets.",
  "adresse-prise": "Une autre page utilise déjà cette adresse.",
};

const input = "min-h-12 w-full rounded-xl border-2 border-ink/30 bg-white px-3 text-base focus:border-ink";

function FieldInput({ f, name, value, images }: { f: Field; name: string; value: string; images: Record<string, string> }) {
  if (f.kind === "textarea")
    return (
      <label className="flex flex-col gap-1 font-semibold">
        {f.label}
        <textarea name={name} defaultValue={value} maxLength={f.max} rows={4} className={`${input} py-2`} />
      </label>
    );
  if (f.kind === "select")
    return (
      <label className="flex flex-col gap-1 font-semibold">
        {f.label}
        <select name={name} defaultValue={value} className={input}>
          {f.options!.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    );
  if (f.kind === "image")
    return (
      <div className="flex flex-col gap-2 font-semibold">
        {f.label}
        <input type="hidden" name={name} value={value} />
        {value && images[value] && (
          <div className="flex items-center gap-3">
            <img src={images[value]} alt="" className="h-20 w-28 rounded-lg object-cover" />
            <label className="flex min-h-12 items-center gap-2 text-sm font-normal">
              <input type="checkbox" name={`${name}__remove`} className="h-5 w-5" /> Retirer
            </label>
          </div>
        )}
        <input type="file" name={`${name}__file`} accept="image/*" aria-label={`${f.label} : choisir une image`} className="text-sm font-normal" />
      </div>
    );
  return (
    <label className="flex flex-col gap-1 font-semibold">
      {f.label}
      <input name={name} defaultValue={value} maxLength={f.max} className={input} />
    </label>
  );
}

function BlockEditor({ pageId, b, images, open, first, last }: { pageId: string; b: Block; images: Record<string, string>; open: boolean; first: boolean; last: boolean }) {
  const spec = blockSpec(b.type)!;
  const items = filledItems(b);
  const rows = spec.list ? Math.min(spec.list.max, items.length + 2) : 0;
  const summary = b.data.title || items[0]?.title || items[0]?.q || "";
  return (
    <li id={b.id} className="scroll-mt-4 rounded-2xl border-2 border-line bg-white">
      <details open={open}>
        <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-3 px-4">
          <span className="flex flex-col">
            <span className="font-bold">{spec.name}</span>
            {summary && <span className="line-clamp-1 text-sm text-moss">{summary}</span>}
          </span>
          <span aria-hidden>✎</span>
        </summary>
        <div className="flex flex-col gap-4 border-t-2 border-line p-4">
          <p className="text-sm text-moss">{spec.hint}</p>
          <form action={saveBlockAction.bind(null, pageId, b.id)} className="flex flex-col gap-4">
            {spec.fields.map((f) => (
              <FieldInput key={f.name} f={f} name={f.name} value={b.data[f.name] ?? ""} images={images} />
            ))}
            {spec.list &&
              Array.from({ length: rows }, (_, i) => (
                <fieldset key={i} className="flex flex-col gap-3 rounded-xl bg-mist p-3">
                  <legend className="px-1 font-bold">
                    {spec.list!.label} {i + 1}
                  </legend>
                  {spec.list!.fields.map((f) => (
                    <FieldInput key={f.name} f={f} name={`item.${i}.${f.name}`} value={items[i]?.[f.name] ?? ""} images={images} />
                  ))}
                </fieldset>
              ))}
            {spec.list && rows < spec.list.max && <p className="text-sm text-moss">Enregistrez pour ajouter d’autres lignes (jusqu’à {spec.list.max}).</p>}
            <button className="btn btn-primary">Enregistrer ce bloc</button>
          </form>
          <div className="flex gap-2">
            <form action={moveBlockAction.bind(null, pageId, b.id, -1)}>
              <button className="btn btn-ghost min-h-12 px-4" disabled={first}>
                ↑ Monter
              </button>
            </form>
            <form action={moveBlockAction.bind(null, pageId, b.id, 1)}>
              <button className="btn btn-ghost min-h-12 px-4" disabled={last}>
                ↓ Descendre
              </button>
            </form>
            <form action={deleteBlockAction.bind(null, pageId, b.id)} className="ml-auto">
              <button className="btn btn-ghost min-h-12 px-4 text-alert">Supprimer</button>
            </form>
          </div>
        </div>
      </details>
    </li>
  );
}

export default async function EditSitePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string; bloc?: string }> }) {
  const { id } = await params;
  const { ok, erreur, bloc } = await searchParams;
  const { garage } = await requireOwner();
  const page = await db.sitePage.findFirst({ where: { id, garageId: garage.id } });
  if (!page) notFound();
  const blocks = parseBlocks(page.blocks);
  const images = await blockImages(blocks);
  const isHome = page.slug === HOME_SLUG;
  const preview = isHome ? sitePath(garage.slug) : `${sitePath(garage.slug)}/${page.slug}?apercu=1`;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-8">
      <Link href="/reglages/site/pages" className="inline-flex min-h-12 items-center font-semibold underline">
        ← Pages du site
      </Link>
      <h1 className="text-3xl font-extrabold">{isHome ? "Blocs de la page d’accueil" : page.title}</h1>
      <a href={preview} target="_blank" rel="noopener" className="btn btn-accent">
        Voir la page{page.published ? "" : " (aperçu)"}
      </a>
      {ok && <p role="status" className="rounded-2xl bg-lime p-4 font-semibold">✓ Enregistré.</p>}
      {erreur && ERRORS[erreur] && (
        <p role="alert" className="rounded-2xl bg-alert p-4 font-semibold text-white">
          {ERRORS[erreur]}
        </p>
      )}

      <form action={savePageAction.bind(null, page.id)} className="flex flex-col gap-4 rounded-2xl border-2 border-line bg-white p-4">
        <label className="flex flex-col gap-1 font-semibold">
          Titre (menu du site)
          <input name="title" defaultValue={page.title} maxLength={60} required className={input} />
        </label>
        {!isHome && (
          <label className="flex flex-col gap-1 font-semibold">
            Adresse
            <span className="flex items-center gap-1 text-sm font-normal text-moss">
              {sitePath(garage.slug)}/
              <input name="slug" defaultValue={page.slug} maxLength={40} required className={`${input} flex-1`} />
            </span>
          </label>
        )}
        <label className="flex flex-col gap-1 font-semibold">
          Description pour Google (facultative)
          <input name="description" defaultValue={page.description ?? ""} maxLength={160} className={input} />
        </label>
        <label className="flex min-h-12 items-center gap-3 text-lg font-semibold">
          <input type="checkbox" name="published" defaultChecked={page.published} className="h-6 w-6" /> En ligne
        </label>
        <button className="btn btn-primary">Enregistrer la page</button>
      </form>

      <section aria-label="Blocs" className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Blocs</h2>
        <p className="text-sm text-moss">Astuce : {"{stock}"} affiche le nombre de VO disponibles, {"{garage}"} le nom du garage, {"{ville}"} la ville.</p>
        <ol className="flex flex-col gap-2">
          {blocks.map((b, i) => (
            <BlockEditor key={b.id} pageId={page.id} b={b} images={images} open={bloc === b.id} first={i === 0} last={i === blocks.length - 1} />
          ))}
        </ol>
        <form action={addBlockAction.bind(null, page.id)} className="flex gap-2">
          <label htmlFor="new-block" className="sr-only">
            Type de bloc
          </label>
          <select id="new-block" name="type" className={`${input} flex-1`}>
            {BLOCKS.map((b) => (
              <option key={b.type} value={b.type}>
                {b.name}
              </option>
            ))}
          </select>
          <button className="btn btn-ghost">+ Ajouter</button>
        </form>
      </section>

      <details className="rounded-2xl border-2 border-line bg-white p-4">
        <summary className="min-h-10 cursor-pointer font-semibold">Supprimer la page</summary>
        <form action={deletePageAction.bind(null, page.id)} className="mt-3">
          <button className="btn w-full bg-alert text-white">Supprimer définitivement</button>
        </form>
      </details>
    </main>
  );
}
