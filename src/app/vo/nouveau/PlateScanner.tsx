"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preparePlateImage, readPlate } from "@/lib/client/ocr";
import { scanPlateAction } from "./actions";

/** Cadre de visée : proportions d'une plaque (520 × 110 mm), 80 % de la largeur de l'image. */
const FRAME_W = 0.8;
const FRAME_RATIO = 520 / 110;

type Status = "idle" | "starting" | "scanning" | "capturing" | "reading" | "unsupported" | "denied";

const canvasToJpeg = (c: HTMLCanvasElement) =>
  new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/jpeg", 0.9));

/**
 * Scan de plaque : le vendeur cadre la plaque et appuie sur « Lire la plaque ».
 * La photo est lue par l'IA côté serveur (fiable au soleil et à l'ombre) ;
 * sans IA configurée, le téléphone la lit lui-même (moins fiable).
 */
export function PlateScanner({ onPlate }: { onPlate: (plate: string, alternatives: string[]) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStatus("idle");
  }, []);

  useEffect(() => stop, [stop]);

  async function start() {
    setMessage(null);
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

  /** Lit une image : IA d'abord, téléphone si l'IA n'est pas configurée. */
  async function read(canvas: HTMLCanvasElement): Promise<boolean> {
    const jpeg = await canvasToJpeg(canvas);
    if (jpeg) {
      const fd = new FormData();
      fd.set("photo", jpeg, "plaque.jpg");
      const res = await scanPlateAction(fd).catch(() => ({ mode: "error" as const }));
      if (res.mode === "ai") {
        if (res.plates[0]) {
          onPlate(res.plates[0], res.plates.slice(1));
          return true;
        }
        setMessage("Plaque illisible. Approchez-vous, plaque bien dans le cadre, puis réessayez.");
        return false;
      }
      if (res.mode === "error") {
        setMessage("La lecture n’a pas abouti. Réessayez, ou tapez la plaque.");
        return false;
      }
    }
    const found = await readPlate(canvas);
    if (found[0]) {
      onPlate(found[0].plate, found.slice(1).map((f) => f.plate));
      return true;
    }
    setMessage("Plaque illisible. Approchez-vous, plaque bien dans le cadre, puis réessayez.");
    return false;
  }

  async function capture() {
    const v = videoRef.current;
    if (!v || v.videoWidth === 0) return;
    setStatus("capturing");
    setMessage(null);
    // Zone du cadre avec une marge : la plaque peut déborder un peu du rectangle.
    const sw = Math.min(v.videoWidth, v.videoWidth * FRAME_W * 1.15);
    const sh = Math.min(v.videoHeight, (v.videoWidth * FRAME_W) / FRAME_RATIO * 1.6);
    const canvas = preparePlateImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh);
    if (await read(canvas)) stop();
    else setStatus("scanning");
  }

  async function fromPhoto(file: File) {
    setStatus("reading");
    setMessage(null);
    const img = await createImageBitmap(file);
    const ok = await read(preparePlateImage(img, 0, 0, img.width, img.height));
    setStatus(ok ? "idle" : "unsupported");
  }

  if (status === "scanning" || status === "starting" || status === "capturing") {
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
            {status === "starting" ? "Ouverture de la caméra…" : status === "capturing" ? "Lecture de la plaque…" : "Cadrez la plaque dans le rectangle"}
          </p>
          {message && (
            <p role="alert" className="absolute inset-x-4 bottom-6 rounded-xl bg-white/90 p-3 text-center font-semibold">
              {message}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-3 bg-black p-4">
          <button type="button" onClick={capture} disabled={status !== "scanning"} className="btn-accent text-xl">
            {status === "capturing" ? "Lecture…" : "📷 Lire la plaque"}
          </button>
          <button type="button" onClick={stop} className="btn-ghost">
            Taper la plaque à la main
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={start} disabled={status === "reading"} className="btn-accent text-xl">
        {status === "reading" ? "Lecture de la plaque…" : "📷 Scanner la plaque"}
      </button>
      {message && status !== "unsupported" && (
        <p role="alert" className="font-semibold text-alert">
          {message}
        </p>
      )}
      {(status === "unsupported" || status === "denied") && (
        <div className="flex flex-col gap-2 rounded-2xl bg-mist p-4">
          <p className="font-semibold">
            {status === "denied" ? "Caméra refusée. Autorisez-la dans les réglages du navigateur, ou :" : message ?? "Plaque non lue. Prenez une photo nette, ou tapez-la :"}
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
