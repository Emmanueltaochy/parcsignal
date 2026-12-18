import { BANNER_STYLES, type BannerStyle } from "@/domain/render/bannerStyles";
import { bannerStyleAction } from "./actions";

/** Les 5 styles de bannière en aperçu, avec ce VO : on touche celui qu'on préfère. */
export function BannerPicker({
  vehicleId,
  selected,
  garageDefault,
  landscape,
  isOwner,
  generated,
}: {
  vehicleId: string;
  selected: BannerStyle;
  garageDefault: BannerStyle;
  landscape: boolean;
  isOwner: boolean;
  generated: boolean;
}) {
  const name = BANNER_STYLES.find((s) => s.id === selected)?.name;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-moss">
        Choisissez le style de la bannière.{generated ? " Elle est refaite aussitôt, puis vous revalidez." : ""}
      </p>
      <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2" aria-label="Styles de bannière">
        {BANNER_STYLES.map((s) => {
          const on = s.id === selected;
          return (
            <li key={s.id} className={`shrink-0 snap-start ${landscape ? "w-64" : "w-44"}`}>
              <form action={bannerStyleAction.bind(null, vehicleId, s.id, false)}>
                <button
                  aria-pressed={on}
                  aria-label={`Style ${s.name}`}
                  className={`flex w-full flex-col overflow-hidden rounded-2xl border-4 bg-white text-left transition ${on ? "border-ink shadow-lg" : "border-transparent opacity-90 hover:opacity-100"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/vo/${vehicleId}/banniere/${s.id}`}
                    alt=""
                    loading="lazy"
                    className={`w-full bg-mist object-cover ${landscape ? "aspect-[1586/992]" : "aspect-[4/5]"}`}
                  />
                  <span className="flex items-center justify-between gap-2 px-3 pt-2 font-bold">
                    {s.name}
                    {on && <span className="rounded-full bg-lime px-2 text-sm">✓ Choisi</span>}
                  </span>
                  <span className="px-3 pb-3 text-sm text-moss">{s.hint}</span>
                </button>
              </form>
            </li>
          );
        })}
      </ul>
      {isOwner && selected !== garageDefault && (
        <form action={bannerStyleAction.bind(null, vehicleId, selected, true)}>
          <button className="font-semibold underline">Utiliser « {name} » pour les prochains VO</button>
        </form>
      )}
    </div>
  );
}
