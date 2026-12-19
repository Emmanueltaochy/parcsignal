"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preparePlateImage, readPlate } from "@/lib/client/ocr";

/** Cadre de visée : proportions d'une plaque (520 × 110 mm), 80 % de la largeur de l'image. */
const FRAME_W = 0.8;
const FRAME_RATIO = 520 / 110;

type Status = "idle" | "starting" | "scanning" | "unsupported" | "denied";

export function PlateScanner({ onPlate }: { onPlate: (plate: string, alternatives: string[]) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busy = useRef(false);
  /** Dernière lecture : une plaque n'est retenue que lue deux fois de suite à l'identique. */
  const lastRead = useRef<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [tries, setTries] = useState(0);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStatus("idle");
  }, []);

  useEffect(() => stop, [stop]);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("unsupported");
      return;
    }
    setStatus("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      setStatus("scanning");
      setTries(0);
      lastRead.current = null;
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setStatus("denied");
    }
  }

  // Lecture automatique toutes les 1,2 s tant que la caméra tourne.
  useEffect(() => {
    if (status !== "scanning") return;
    const id = setInterval(async () => {
      const v = videoRef.current;
      if (!v || busy.current || v.videoWidth === 0) return;
      busy.current = true;
      try {
        const sw = v.videoWidth * FRAME_W;
        const sh = sw / FRAME_RATIO;
        const canvas = preparePlateImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh);
        const found = await readPlate(canvas);
        setTries((t) => t + 1);
        const best = found[0];
        // Un caractère mal lu donne une autre plaque valide (donc une autre voiture) : on ne
        // retient une plaque que lue deux fois à l'identique, sur la même image ou d'une image à l'autre.
        if (best && (best.votes >= 2 || best.plate === lastRead.current)) {
          onPlate(best.plate, found.slice(1).map((f) => f.plate));
          stop();
        } else {
          lastRead.current = best?.plate ?? null;
        }
      } finally {
        busy.current = false;
      }
    }, 1200);
    return () => clearInterval(id);
  }, [status, onPlate, stop]);

  async function fromPhoto(file: File) {
    const img = await createImageBitmap(file);
    const found = await readPlate(preparePlateImage(img, 0, 0, img.width, img.height));
    if (found[0]) onPlate(found[0].plate, found.slice(1).map((f) => f.plate));
    else setStatus("unsupported");
  }

  if (status === "scanning" || status === "starting") {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-black">
        <div className="relative flex-1 overflow-hidden">
          <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className="rounded-xl border-4 border-lime shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
              style={{ width: `${FRAME_W * 100}%`, aspectRatio: FRAME_RATIO }}
            />
          </div>
          <p className="absolute inset-x-0 top-6 text-center text-xl font-bold text-white" aria-live="polite">
            {status === "starting" ? "Ouverture de la caméra…" : "Cadrez la plaque dans le rectangle"}
          </p>
          {tries >= 6 && (
            <p className="absolute inset-x-4 bottom-6 rounded-xl bg-white/90 p-3 text-center font-semibold">
              Lecture difficile : approchez-vous, évitez les reflets, ou tapez la plaque.
            </p>
          )}
        </div>
        <div className="bg-black p-4">
          <button type="button" onClick={stop} className="btn-ghost">
            Taper la plaque à la main
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={start} className="btn-accent text-xl">
        📷 Scanner la plaque
      </button>
      {(status === "unsupported" || status === "denied") && (
        <div className="flex flex-col gap-2 rounded-2xl bg-mist p-4">
          <p className="font-semibold">
            {status === "denied" ? "Caméra refusée. Autorisez-la dans les réglages du navigateur, ou :" : "Plaque non lue. Prenez une photo nette, ou tapez-la :"}
          </p>
          <label className="btn-ghost">
            Prendre une photo de la plaque
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => e.target.files?.[0] && fromPhoto(e.target.files[0])}
            />
          </label>
        </div>
      )}
    </div>
  );
}
