import { bannerUseAction } from "./actions";

/** Interrupteur à deux positions : « Avec bannière » / « Photos seules ». */
export function BannerToggle({ vehicleId, target, on, label }: { vehicleId: string; target: "social" | "site"; on: boolean; label: string }) {
  const opt = (value: boolean, text: string) => (
    <form action={bannerUseAction.bind(null, vehicleId, target, value)} className="flex-1">
      <button
        aria-pressed={on === value}
        className={`min-h-11 w-full rounded-xl px-3 text-sm font-bold ${on === value ? "bg-ink text-white" : "text-ink"}`}
      >
        {on === value ? "✓ " : ""}
        {text}
      </button>
    </form>
  );
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-2xl bg-mist p-1">
      {opt(true, "Avec bannière")}
      {opt(false, "Photos seules")}
    </div>
  );
}
