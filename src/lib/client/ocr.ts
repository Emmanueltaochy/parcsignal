"use client";

import type { Worker } from "tesseract.js";
import { plateCandidates } from "@/domain/plate/plate";

/**
 * Lecture de plaque dans le navigateur (tesseract.js) : l'image ne quitte pas le téléphone.
 * Le moteur (~10 Mo) est chargé une fois, à la première lecture.
 */
let workerPromise: Promise<Worker> | undefined;

async function getWorker(): Promise<Worker> {
  workerPromise ??= (async () => {
    const { createWorker, PSM } = await import("tesseract.js");
    const w = await createWorker("eng");
    await w.setParameters({
      tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-",
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
    });
    return w;
  })();
  return workerPromise;
}

/** Recadre, passe en niveaux de gris contrastés : nettement plus lisible pour l'OCR. */
export function preparePlateImage(source: CanvasImageSource, sx: number, sy: number, sw: number, sh: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const scale = Math.min(3, 900 / sw);
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.filter = "grayscale(1) contrast(1.8)";
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function readPlate(image: HTMLCanvasElement): Promise<string[]> {
  const worker = await getWorker();
  const { data } = await worker.recognize(image);
  return plateCandidates(data.text);
}
