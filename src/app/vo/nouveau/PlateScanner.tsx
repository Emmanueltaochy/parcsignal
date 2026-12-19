"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preparePlateImage, readPlate } from "@/lib/client/ocr";
import { scanPlateAction } from "./actions";

/** Repère visuel seulement : la photo envoyée couvre presque toute l'image. */
const GUIDE_W = 0.86;
const GUIDE_RATIO = 520 / 110;
/** Image envoyée à l'IA : assez grande pour une plaque lointaine, assez légère pour partir vite. */
const SEND_WIDTH = 1280;
/** Lecture automatique : une image dès que la précédente a répondu, au plus toutes les 700 ms. */
const AUTO_GAP_MS = 700;
const AUTO_MAX_TRIES = 12;

type Status = "idle" | "starting" | "scanning" | "capturing" | "reading" | "unsupported" | "denied";
type Found = (plate: string, alternatives: string[]) => void;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const canvasToJpeg = (c: HTMLCanvasElement, quality = 0.85) =>
  new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/jpeg", quality));

/** Presque toute l'image (pleine largeur, 80 % de la hauteur), réduite à 1280 px de large. */
function grabFrame(v: HTMLVideoElement): HTMLCanvasElement {
  const sw = v.videoWidth;
  const sh = Math.round(v.videoHeight * 0.8);
  const scale = Math.min(1, SEND_WIDTH / sw);
  const c = document.createElement("canvas");
  c.width = Math.round(sw * scale);
  c.height = Math.round(sh * scale);
  c.getContext("2d")!.drawImage(v, 0, (v.videoHeight - sh) / 2, sw, sh, 0, 0, c.width, c.height);
  return c;
}

/** Mise au point continue quand le téléphone la propose (sinon la plaque proche reste floue). */
async function continuousFocus(stream: MediaStream) {
  const track = stream.getVideoTracks()[0];
  const caps = track?.getCapabilities?.() as { focusMode?: string[] } | undefined;
  if (track && caps?.focusMode?.includes("continuous")) {
    await track.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => {});
  }
}

type AiRead = { kind: "found"; plate: string; rest: string[] } | { kind: "none" } | { kind: "local" } | { kind: "error" };

async function askAi(canvas: HTMLCanvasElement, mode: "auto" | "thorough"): Promise<AiRead> {
  const jpeg = await canvasToJpeg(canvas);
  if (!jpeg) return { kind: "error" };
  const fd = new FormData();
  fd.set("photo", jpeg, "plaque.jpg");
  fd.set("mode", mode);
  const res = await scanPlateAction(fd).catch(() => ({ mode: "error" as const }));
  if (res.mode === "local") return { kind: "local" };
  if (res.mode === "error") return { kind: "error" };
  const [plate, ...rest] = res.plates;
  return plate ? { kind: "found", plate, rest } : { kind: "none" };
}

/**
 * Scan de plaque : la caméra s'ouvre et lit toute seule, environ chaque seconde,
 * jusqu'à trouver une plaque — proche, lointaine ou de travers. L'IA rapide lit
 * côté serveur ; « Lire la plaque » relance une lecture plus poussée. Sans IA
 * configurée, le téléphone lit lui-même la zone du repère.
 */
export function PlateScanner({ onPlate }: { onPlate: Found }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busyRef = useRef(false);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string | null>(null);
  /** auto : lecture en boucle ; manual : le vendeur appuie (après 12 essais, ou sans IA). */
  const [auto, setAuto] = useState(true);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStatus("idle");
  }, []);

  useEffect(() => stop, [stop]);

  const found = useCallback(
    (plate: string, rest: string[]) => {
      onPlate(plate, rest);
      stop();
    },
    [onPlate, stop],
  );

  // Boucle de lecture automatique tant que la caméra est ouverte.
  useEffect(() => {
    if (status !== "scanning" || !auto) return;
    let cancelled = false;
    (async () => {
      for (let tries = 0; tries < AUTO_MAX_TRIES && !cancelled; tries++) {
        const v = videoRef.current;
        if (!v || v.videoWidth === 0 || busyRef.current) {
          await sleep(300);
          tries--;
          continue;
        }
        const started = Date.now();
        busyRef.current = true;
        const res = await askAi(grabFrame(v), "auto");
        busyRef.current = false;
        if (cancelled) return;
        if (res.kind === "found") return found(res.plate, res.rest);
        if (res.kind === "local") {
          setAuto(false);
          return;
        }
        await sleep(Math.max(0, AUTO_GAP_MS - (Date.now() - started)));
      }
      if (!cancelled) {
        setAuto(false);
        setMessage("Pas encore trouvée. Visez la plaque bien en face, puis appuyez sur « Lire la plaque ».");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, auto, found]);

  async function start() {
    setMessage(null);
    setAuto(true);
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
      void continuousFocus(stream);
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

  /** Lecture du téléphone (sans IA) : zone du repère, agrandie. */
  async function readLocally(source: CanvasImageSource, w: number, h: number, wholeImage: boolean): Promise<boolean> {
    const sw = wholeImage ? w : Math.min(w, w * GUIDE_W * 1.1);
    const sh = wholeImage ? h : Math.min(h, ((w * GUIDE_W) / GUIDE_RATIO) * 1.8);
    const plates = await readPlate(preparePlateImage(source, (w - sw) / 2, (h - sh) / 2, sw, sh));
    if (plates[0]) {
      onPlate(plates[0].plate, plates.slice(1).map((p) => p.plate));
      return true;
    }
    return false;
  }

  /** « Lire la plaque » : lecture poussée (IA rapide puis IA experte). */
  async function capture() {
    const v = videoRef.current;
    if (!v || v.videoWidth === 0 || busyRef.current) return;
    setStatus("capturing");
    setMessage(null);
    busyRef.current = true;
    const res = await askAi(grabFrame(v), "thorough");
    let ok = res.kind === "found";
    if (res.kind === "found") onPlate(res.plate, res.rest);
    else if (res.kind === "local") ok = await readLocally(v, v.videoWidth, v.videoHeight, false);
    busyRef.current = false;
    if (ok) return stop();
    setMessage(
      res.kind === "error"
        ? "La lecture n’a pas abouti (réseau ?). Réessayez, ou tapez la plaque."
        : "Plaque illisible. Visez-la bien en face, sans reflet, puis réessayez.",
    );
    setStatus("scanning");
  }

  async function fromPhoto(file: File) {
    setStatus("reading");
    setMessage(null);
    const img = await createImageBitmap(file);
    const scale = Math.min(1, SEND_WIDTH * 1.5 / img.width);
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const res = await askAi(c, "thorough");
    let ok = res.kind === "found";
    if (res.kind === "found") onPlate(res.plate, res.rest);
    else if (res.kind === "local") ok = await readLocally(img, img.width, img.height, true);
    if (!ok) setMessage("Plaque non lue. Reprenez une photo plus nette, ou tapez-la :");
    setStatus(ok ? "idle" : "unsupported");
  }

  if (status === "scanning" || status === "starting" || status === "capturing") {
    const reading = status === "capturing";
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-black">
        <div className="relative flex-1 overflow-hidden">
          <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className={`rounded-xl border-4 border-dashed ${auto || reading ? "animate-pulse border-lime" : "border-white/80"}`}
              style={{ width: `${GUIDE_W * 100}%`, aspectRatio: GUIDE_RATIO }}
            />
          </div>
          <p className="absolute inset-x-0 top-6 px-4 text-center text-xl font-bold text-white drop-shadow" aria-live="polite">
            {status === "starting"
              ? "Ouverture de la caméra…"
              : reading
                ? "Lecture de la plaque…"
                : auto
                  ? "Visez la plaque — lecture automatique…"
                  : "Visez la plaque"}
          </p>
          <p className="absolute inset-x-0 top-16 px-4 text-center text-sm text-white/80 drop-shadow">
            De près ou à quelques mètres, pas besoin d’être pile dans le cadre.
          </p>
          {message && (
            <p role="alert" className="absolute inset-x-4 bottom-6 rounded-xl bg-white/90 p-3 text-center font-semibold">
              {message}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-3 bg-black p-4">
          <button type="button" onClick={capture} disabled={status !== "scanning"} className="btn-accent text-xl">
            {reading ? "Lecture…" : "📷 Lire la plaque"}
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
