"use client";
import { useState } from "react";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-primary"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
    >
      {done ? "Copié ✓" : label}
    </button>
  );
}

/** Partage des photos vers l'appli (Leboncoin, Facebook) via la feuille de partage du téléphone. */
export function SharePhotos({ urls, names }: { urls: string[]; names: string[] }) {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className="btn btn-ghost"
        onClick={async () => {
          try {
            const files = await Promise.all(
              urls.map(async (u, i) => {
                const b = await (await fetch(u)).blob();
                return new File([b], names[i]!, { type: b.type || "image/jpeg" });
              }),
            );
            if (navigator.canShare?.({ files })) await navigator.share({ files });
            else setMsg("Partage impossible sur cet appareil : utilisez « Tout télécharger ».");
          } catch {
            /* annulé */
          }
        }}
      >
        Partager les photos
      </button>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
