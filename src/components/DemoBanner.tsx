import { services } from "@/lib/env";

const LABELS: Record<string, string> = {
  plate: "plaque",
  backgroundRemoval: "détourage",
  ai: "IA",
  storage: "stockage",
  email: "e-mail",
  meta: "Meta",
  stripe: "paiement",
};

/** Bandeau visible tant qu'un service tourne en simulation. */
export function DemoBanner() {
  const demo = Object.entries(services)
    .filter(([k, v]) => k !== "queue" && v === "demo")
    .map(([k]) => LABELS[k] ?? k);
  if (demo.length === 0) return null;
  return (
    <div role="status" className="bg-lime px-4 py-2 text-center text-sm font-semibold text-ink">
      Mode démo — simulé : {demo.join(", ")}
    </div>
  );
}
