import Link from "next/link";
import { requirePermission } from "@/lib/session";
import { hasPermission } from "@/domain/team/permissions";
import { PARC_FILTERS, filterParc, isParcFilter, loadParc, parcThumbs } from "@/server/parc";
import { VehicleRow } from "@/components/app/VehicleRow";

export const metadata = { title: "Stock · ParcSignal" };

type Props = { searchParams: Promise<{ filtre?: string; q?: string }> };

export default async function StockPage({ searchParams }: Props) {
  const { membership } = await requirePermission("stock");
  const { filtre, q = "" } = await searchParams;
  const current = isParcFilter(filtre) ? filtre : "tous";
  const { vehicles, staleIds } = await loadParc(membership.garageId);
  const shown = filterParc(vehicles, current, staleIds, q);
  const thumbs = await parcThumbs(shown);
  const href = (f: string) => {
    const p = new URLSearchParams();
    if (f !== "tous") p.set("filtre", f);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/stock?${s}` : "/stock";
  };

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-4 px-5 py-6">
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Stock</h1>
        <p className="text-moss">
          {shown.length} VO
        </p>
      </div>
      <form role="search" className="flex gap-2">
        {current !== "tous" && <input type="hidden" name="filtre" value={current} />}
        <label htmlFor="stock-q" className="sr-only">
          Rechercher dans le stock
        </label>
        <input
          id="stock-q"
          name="q"
          defaultValue={q}
          placeholder="Plaque, marque, modèle…"
          className="min-h-12 min-w-0 flex-1 rounded-2xl border-2 border-ink bg-white px-4"
          autoComplete="off"
        />
        <button className="min-h-12 rounded-2xl bg-ink px-4 font-bold text-white">Chercher</button>
      </form>
      <nav aria-label="Filtrer le parc" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        {PARC_FILTERS.map((f) => (
          <Link
            key={f.id}
            href={href(f.id)}
            aria-current={current === f.id ? "page" : undefined}
            className={`shrink-0 rounded-full border-2 px-3 py-1 text-sm font-semibold ${current === f.id ? "border-ink bg-ink text-white" : "border-line bg-white"}`}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      {shown.length === 0 ? (
        <p className="text-ink/70">{vehicles.length === 0 ? "Aucun VO pour l’instant : scannez une plaque pour commencer." : "Aucun VO ne correspond."}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {shown.map((v) => (
            <li key={v.id}>
              <VehicleRow v={v} thumb={thumbs.get(v.id)} showViews={hasPermission(membership, "stats")} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
