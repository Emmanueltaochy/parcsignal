"use client";

import type { Worker } from "tesseract.js";
import { plateCandidates } from "@/domain/plate/plate";
import { adaptiveThreshold, autoLevels, flattenBackground, rankReads, toGray } from "@/domain/plate/image";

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

/** Recadre et agrandit la zone de la plaque (couleurs d'origine : le traitement vient ensuite). */
export function preparePlateImage(source: CanvasImageSource, sx: number, sy: number, sw: number, sh: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const scale = Math.min(3, 900 / sw);
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function grayCanvas(gray: Uint8ClampedArray, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(width, height);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) {
    img.data[i] = img.data[i + 1] = img.data[i + 2] = gray[j]!;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export type PlateRead = { plate: string; votes: number }[];

/**
 * Lit la plaque sur trois versions de l'image : niveaux étirés (plaque délavée ou terne),
 * seuil adaptatif et ombre effacée (plaque mi-ombre mi-soleil, reflets). Les plaques lues
 * sur plusieurs versions passent en tête : `votes` ≥ 2 veut dire « lue deux fois à l'identique ».
 */
export async function readPlate(image: HTMLCanvasElement): Promise<PlateRead> {
  const worker = await getWorker();
  const { width, height } = image;
  const rgba = image.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, width, height).data;
  const gray = toGray(rgba);
  const levelled = autoLevels(gray);
  const variants = [levelled, adaptiveThreshold(levelled, width, height), flattenBackground(gray, width, height)].map((g) =>
    grayCanvas(g, width, height),
  );
  const reads: string[][] = [];
  for (const v of variants) {
    const { data } = await worker.recognize(v);
    reads.push(plateCandidates(data.text));
  }
  return rankReads(reads);
}
