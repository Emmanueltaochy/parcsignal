"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ChangeEvent } from "react";
import type { ViewDef } from "@/domain/garage/settings";
import { nextView } from "@/domain/photo/review";
import { deletePhotoAction } from "./actions";
import { Silhouette } from "./Silhouette";

interface Props {
  vehicleId: string;
  views: ViewDef[];
  photos: { id: string; view: string | null; thumbUrl: string }[];
  alerts: { kind: string; text: string; retake: string | null }[];
  /** Côté le plus long envoyé ; null = photo d'origine (garage qui exporte en 4K). */
  resizeTo: number | null;
  initialView: string | null;
}

type Mode = { kind: "shoot"; view: string } | { kind: "recap" };

/**
 * Réduit la photo dans le téléphone avant l'envoi (réseau mobile) ; l'orientation EXIF
 * est appliquée par createImageBitmap. En cas d'échec (navigateur qui ne décode pas le format),
 * on envoie l'original et le serveur répond par un message clair.
 */
async function prepare(file: File, maxSide: number | null): Promise<Blob> {
  // HEIC/HEIF (iPhone) : le serveur ne le lit pas, on le convertit toujours en JPEG ici.
  const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
  if (!maxSide && !heic) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = maxSide ? Math.min(1, maxSide / Math.max(bmp.width, bmp.height)) : 1;
    if (scale === 1 && !heic) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", maxSide ? 0.92 : 1));
    return blob ?? file;
  } catch {
    return file;
  }
}

export function PhotoShoot({ vehicleId, views, photos, alerts, resizeTo, initialView }: Props) {
  const router = useRouter();
  const taken = new Map(photos.map((p) => [p.view, p]));
  const [skipped, setSkipped] = useState<string[]>([]);
  // Vues envoyées pendant cette visite : la vue suivante ne doit pas dépendre du moment
  // où le rafraîchissement de la page (router.refresh) arrive.
  const [sent, setSent] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>(() => {
    if (initialView && views.some((v) => v.id === initialView)) return { kind: "shoot", view: initialView };
    const next = nextView(views, taken.keys());
    return next ? { kind: "shoot", view: next.id } : { kind: "recap" };
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const label = (id: string | null) => views.find((v) => v.id === id)?.label ?? "Photo";

  function goNext(done: string[], skip: string[]) {
    const next = nextView(views, [...taken.keys(), ...sent, ...done], skip);
    setMode(next ? { kind: "shoot", view: next.id } : { kind: "recap" });
  }

  async function upload(e: ChangeEvent<HTMLInputElement>, view: string, source: "CAMERA" | "GALLERY") {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const body = new FormData();
      body.set("file", await prepare(file, resizeTo), "photo.jpg");
      body.set("view", view);
      body.set("source", source);
      const res = await fetch(`/api/vo/${vehicleId}/photos`, { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as { error?: string; duplicateOf?: string | null };
      if (!res.ok) {
        setError(json.error ?? "Envoi impossible. Vérifiez le réseau et réessayez.");
        return;
      }
      if (json.duplicateOf) setNotice(`La photo « ${label(view)} » ressemble beaucoup à « ${label(json.duplicateOf)} ». Vérifiez dans le récapitulatif.`);
      setSent((s) => [...s, view]);
      startTransition(() => router.refresh());
      goNext([view], skipped);
    } catch {
      setError("Envoi impossible. Vérifiez le réseau et réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const doneCount = views.filter((v) => taken.has(v.id) || sent.includes(v.id)).length;

  if (mode.kind === "shoot") {
    const index = views.findIndex((v) => v.id === mode.view);
    const view = views[index]!;
    const existing = taken.get(view.id);
    return (
      <section aria-label={`Vue ${view.label}`} className="flex flex-col gap-4">
        <p className="font-semibold text-moss">
          Vue {index + 1} sur {views.length} · {doneCount} photo{doneCount > 1 ? "s" : ""} prise{doneCount > 1 ? "s" : ""}
        </p>
        {notice && (
          <p role="status" className="rounded-2xl bg-amber-200 p-4 font-semibold">
            {notice}
          </p>
        )}
        <div className="rounded-3xl bg-ink p-6 text-lime">
          <Silhouette view={view.id} className="mx-auto w-full max-w-sm" />
        </div>
        <div>
          <h2 className="text-2xl font-extrabold">
            {view.label}
            {!view.required && <span className="ml-2 text-base font-semibold text-moss">(facultative)</span>}
          </h2>
          {view.hint && <p className="mt-1 text-lg">{view.hint}</p>}
          {existing && <p className="mt-1 text-moss">Déjà prise : une nouvelle photo remplacera l’ancienne.</p>}
        </div>
        {error && (
          <p role="alert" className="rounded-2xl bg-alert p-4 font-semibold text-white">
            {error}
          </p>
        )}
        <label className={`btn btn-primary text-lg ${busy ? "pointer-events-none opacity-60" : ""}`}>
          {busy ? "Envoi…" : "Prendre la photo"}
          <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={(e) => upload(e, view.id, "CAMERA")} />
        </label>
        <label className={`btn btn-ghost ${busy ? "pointer-events-none opacity-60" : ""}`}>
          Choisir dans la galerie
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => upload(e, view.id, "GALLERY")} />
        </label>
        <div className="flex gap-3">
          {!view.required && (
            <button
              type="button"
              className="btn btn-ghost flex-1"
              disabled={busy}
              onClick={() => {
                const s = [...skipped, view.id];
                setSkipped(s);
                goNext([], s);
              }}
            >
              Passer
            </button>
          )}
          <button type="button" className="btn btn-ghost flex-1" disabled={busy} onClick={() => setMode({ kind: "recap" })}>
            Voir le récapitulatif
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Récapitulatif" className="flex flex-col gap-4">
      <h2 className="text-2xl font-extrabold">Récapitulatif</h2>
      {alerts.length > 0 ? (
        <ul aria-label="À vérifier" className="flex flex-col gap-2">
          {alerts.map((a, i) => (
            <li key={i} className="flex items-center justify-between gap-3 rounded-2xl bg-amber-200 p-3 font-semibold">
              <span>{a.text}</span>
              {a.retake && (
                <button type="button" className="min-h-12 shrink-0 px-1 underline" onClick={() => setMode({ kind: "shoot", view: a.retake! })}>
                  {a.kind === "missing" ? "Prendre" : "Reprendre"}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl bg-lime p-4 font-semibold">✓ Toutes les vues sont prises, rien à signaler.</p>
      )}
      <ul className="grid grid-cols-2 gap-3">
        {views.map((v) => {
          const p = taken.get(v.id);
          return (
            <li key={v.id} className="flex flex-col gap-1 rounded-2xl border-2 border-line bg-white p-2">
              {p ? (
                // eslint-disable-next-line @next/next/no-img-element -- miniature signée, déjà à la bonne taille
                <img src={p.thumbUrl} alt={v.label} className="aspect-[4/3] w-full rounded-xl object-cover" />
              ) : (
                <div className="flex aspect-[4/3] items-center rounded-xl bg-mist text-line">
                  <Silhouette view={v.id} className="w-full" />
                </div>
              )}
              <span className="font-semibold">{v.label}</span>
              <div className="flex gap-2 text-sm">
                <button type="button" className="min-h-12 px-1 underline" onClick={() => setMode({ kind: "shoot", view: v.id })}>
                  {p ? "Reprendre" : "Prendre"}
                </button>
                {p && (
                  <button
                    type="button"
                    className="min-h-12 px-1 underline"
                    onClick={() => {
                      setSent((s) => s.filter((x) => x !== v.id));
                      startTransition(() => deletePhotoAction(vehicleId, p.id));
                    }}
                    aria-label={`Supprimer ${v.label}`}
                  >
                    Supprimer
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <a href={`/vo/${vehicleId}/studio`} className="btn btn-primary text-lg">
        Créer les supports →
      </a>
    </section>
  );
}
