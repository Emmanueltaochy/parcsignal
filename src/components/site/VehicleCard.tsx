import Link from "next/link";
import { ENERGY_LABELS, GEARBOX_LABELS, formatPriceEur, formatThousands } from "@/domain/vehicle/facts";
import type { SiteState } from "@/domain/site/site";
import type { Energy, Gearbox } from "@/generated/prisma/client";

export interface CardVehicle {
  make: string;
  model: string;
  engine: string | null;
  trim: string | null;
  year: number | null;
  mileage: number | null;
  priceCents: number | null;
  strikePriceCents: number | null;
  energy: Energy | null;
  gearbox: Gearbox | null;
  state: SiteState;
  cover: string | null;
}

export const STATE_BADGE: Record<SiteState, string | null> = { available: null, reserved: "Réservé", sold: "Vendu" };

export function VehicleCard({ v, href }: { v: CardVehicle; href: string }) {
  const facts = [v.year, v.mileage != null ? `${formatThousands(v.mileage)} km` : null, v.energy ? ENERGY_LABELS[v.energy] : null, v.gearbox ? `Boîte ${GEARBOX_LABELS[v.gearbox]}` : null].filter(Boolean);
  const badge = STATE_BADGE[v.state];
  return (
    <Link href={href} className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 transition hover:shadow-lg">
      <div className="relative aspect-[4/3] overflow-hidden bg-black/5">
        {v.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={v.cover} alt={`${v.make} ${v.model}`} loading="lazy" className={`h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] ${v.state === "sold" ? "grayscale" : ""}`} />
        ) : (
          <div className="flex h-full items-center justify-center text-sm opacity-60">Photos bientôt disponibles</div>
        )}
        {badge && <span className="absolute left-3 top-3 rounded-lg bg-[var(--site-dark)] px-3 py-1 text-sm font-extrabold uppercase tracking-wide text-white">{badge}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="site-display text-xl font-extrabold leading-tight">
          {v.make} {v.model}
        </h3>
        {(v.engine || v.trim) && <p className="text-sm opacity-80">{[v.engine, v.trim].filter(Boolean).join(" · ")}</p>}
        <p className="text-sm opacity-70">{facts.join(" · ")}</p>
        <div className="mt-auto flex items-baseline gap-2 pt-2">
          {v.priceCents != null ? (
            <span className="site-display text-2xl font-extrabold text-[var(--site-primary)] [filter:brightness(.85)]">{formatPriceEur(v.priceCents)} €</span>
          ) : (
            <span className="font-semibold">Prix sur demande</span>
          )}
          {v.strikePriceCents != null && v.priceCents != null && v.strikePriceCents > v.priceCents && (
            <span className="text-sm line-through opacity-60">{formatPriceEur(v.strikePriceCents)} €</span>
          )}
        </div>
      </div>
    </Link>
  );
}
