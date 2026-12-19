import Link from "next/link";
import { formatPriceEur, formatThousands } from "@/domain/vehicle/facts";
import type { ParcVehicle } from "@/server/parc";

export const STATUS_LABELS = {
  DRAFT: "Brouillon",
  READY: "Prêt",
  PUBLISHED: "En ligne",
  RESERVED: "Réservé",
  SOLD: "Vendu",
  ARCHIVED: "Archivé",
} as const;

const STATUS_TONE = {
  DRAFT: "bg-mist",
  READY: "bg-amber-100",
  PUBLISHED: "bg-lime/60",
  RESERVED: "bg-amber-200",
  SOLD: "bg-ink text-white",
  ARCHIVED: "bg-mist",
} as const;

/** Une ligne du parc : vignette (pastille 360°), modèle, plaque, km, prix, statut. */
export function VehicleRow({ v, thumb, showViews = true }: { v: ParcVehicle; thumb: string | null | undefined; showViews?: boolean }) {
  return (
    <Link href={`/vo/${v.id}`} className="flex min-h-20 items-center gap-3 rounded-2xl border-2 border-line bg-white p-2 pr-4">
      <span className="relative shrink-0">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="h-16 w-20 rounded-xl object-cover" loading="lazy" />
        ) : (
          <span className="flex h-16 w-20 items-center justify-center rounded-xl bg-mist text-2xl" aria-hidden>
            🚗
          </span>
        )}
        {v.spins.length > 0 && (
          <span className="absolute bottom-1 left-1 rounded-md bg-black/70 px-1.5 text-[11px] font-extrabold text-white" title="Vue 360° disponible">
            360°
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-bold">{[v.make, v.model].filter(Boolean).join(" ") || "Fiche sans nom"}</span>
        <span className="block truncate text-sm text-ink/70">{[v.plate, v.mileage != null ? `${formatThousands(v.mileage)} km` : null].filter(Boolean).join(" · ")}</span>
        {showViews && v.siteViews > 0 && <span className="block text-xs text-ink/60">{formatThousands(v.siteViews)} vues</span>}
      </span>
      <span className="text-right">
        {v.priceCents != null && <span className="block text-lg font-extrabold">{formatPriceEur(v.priceCents)} €</span>}
        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_TONE[v.status]}`}>{STATUS_LABELS[v.status]}</span>
      </span>
    </Link>
  );
}
