"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ChangeEvent } from "react";
import { SPIN, type SpinKind } from "@/domain/spin/spin";
import { SpinViewer, type SpinData } from "@/components/SpinViewer";
import { FrameError, extractFrames } from "@/lib/client/frames";
import { deleteSpinAction } from "./actions";

const STEPS: Record<SpinKind, { title: string; tips: string[]; button: string }> = {
  EXTERIOR: {
    title: "1. Le tour de la voiture",
    tips: [
      "Téléphone à l’horizontale, à hauteur de poitrine.",
      "Partez de l’avant et faites un tour complet, à 2 ou 3 pas de la voiture.",
      "Marchez doucement et gardez la voiture au centre : 30 à 40 secondes.",
    ],
    button: "Filmer le tour",
  },
  INTERIOR: {
    title: "2. L’intérieur (facultatif)",
    tips: [
      "Asseyez-vous à la place du passager, portes fermées.",
      "Tournez lentement le téléphone : tableau de bord, volant, sièges arrière, et retour.",
      "15 secondes environ.",
    ],
    button: "Filmer l’intérieur",
  },
};

type Busy = { kind: SpinKind; label: string; pct: number } | null;

export function SpinCapture({ vehicleId, title, spins }: { vehicleId: string; title: string; spins: SpinData[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<{ kind: SpinKind; text: string } | null>(null);
  const [, startTransition] = useTransition();

  async function onVideo(e: ChangeEvent<HTMLInputElement>, kind: SpinKind) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setBusy({ kind, label: "Préparation des images…", pct: 0 });
    try {
      const frames = await extractFrames(file, kind, (done, total) => setBusy({ kind, label: "Préparation des images…", pct: Math.round((done / total) * 80) }));
      setBusy({ kind, label: "Envoi…", pct: 85 });
      const body = new FormData();
      body.set("kind", kind);
      frames.forEach((f, i) => body.append("frame", f, `${String(i).padStart(2, "0")}.jpg`));
      const res = await fetch(`/api/vo/${vehicleId}/360`, { method: "POST", body });
      if (!res.ok) {
        const msg = (await res.json().catch(() => null))?.error;
        throw new FrameError(msg ?? "Envoi impossible. Vérifiez le réseau et réessayez.");
      }
      setBusy({ kind, label: "Terminé", pct: 100 });
      startTransition(() => router.refresh());
    } catch (err) {
      setError({ kind, text: err instanceof FrameError ? err.message : "Envoi impossible. Vérifiez le réseau et réessayez." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {(["EXTERIOR", "INTERIOR"] as const).map((kind) => {
        const spin = spins.find((s) => s.kind === kind);
        const step = STEPS[kind];
        const mine = busy?.kind === kind ? busy : null;
        return (
          <section key={kind} aria-label={SPIN[kind].label} className="flex flex-col gap-3 rounded-2xl border-2 border-line bg-white p-4">
            <h2 className="text-xl font-bold">
              {step.title} {spin && <span className="text-moss">✓</span>}
            </h2>
            {spin ? (
              <SpinViewer spin={spin} alt={title} className="rounded-xl" />
            ) : (
              <ul className="list-disc pl-5">
                {step.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
            {mine && (
              <div role="progressbar" aria-label={mine.label} aria-valuenow={mine.pct} aria-valuemin={0} aria-valuemax={100} className="flex flex-col gap-1">
                <p className="font-semibold">{mine.label}</p>
                <div className="h-3 overflow-hidden rounded-full bg-mist">
                  <div className="h-full bg-lime transition-all" style={{ width: `${mine.pct}%` }} />
                </div>
              </div>
            )}
            {error?.kind === kind && <p className="rounded-xl bg-amber-200 p-3 font-semibold">{error.text}</p>}
            <label className={`btn ${spin ? "btn-ghost" : "btn-primary"} w-full ${busy ? "pointer-events-none opacity-50" : ""}`}>
              {spin ? "Refilmer" : step.button}
              <input type="file" accept="video/*" capture="environment" className="sr-only" disabled={Boolean(busy)} onChange={(e) => onVideo(e, kind)} />
            </label>
            {!spin && (
              <label className={`text-center font-semibold underline ${busy ? "pointer-events-none opacity-50" : ""}`}>
                ou choisir une vidéo déjà filmée
                <input type="file" accept="video/*" className="sr-only" disabled={Boolean(busy)} onChange={(e) => onVideo(e, kind)} />
              </label>
            )}
            {spin && (
              <form action={deleteSpinAction.bind(null, vehicleId, kind)}>
                <button className="min-h-11 w-full font-semibold text-red-700 underline">Supprimer cette vue 360°</button>
              </form>
            )}
          </section>
        );
      })}
    </div>
  );
}
