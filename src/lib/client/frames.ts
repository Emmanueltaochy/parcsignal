"use client";

import { checkDuration, frameSize, frameTimes, SPIN, type SpinKind } from "@/domain/spin/spin";

export class FrameError extends Error {}

function once(el: HTMLVideoElement, event: string, timeoutMs = 15_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new FrameError("La vidéo met trop de temps à se lire. Réessayez."));
    }, timeoutMs);
    const ok = () => {
      cleanup();
      resolve();
    };
    const ko = () => {
      cleanup();
      reject(new FrameError("Vidéo illisible sur ce téléphone. Refilmez avec l’appareil photo."));
    };
    const cleanup = () => {
      clearTimeout(timer);
      el.removeEventListener(event, ok);
      el.removeEventListener("error", ko);
    };
    el.addEventListener(event, ok, { once: true });
    el.addEventListener("error", ko, { once: true });
  });
}

/**
 * Découpe la vidéo dans le téléphone : seules les images partent sur le réseau
 * (quelques Mo au lieu d'une vidéo de 50 Mo), et rien n'est calculé sur le serveur.
 */
export async function extractFrames(file: File, kind: SpinKind, onProgress?: (done: number, total: number) => void): Promise<Blob[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.preload = "auto";
  video.src = url;
  try {
    await once(video, "loadeddata");
    const check = checkDuration(kind, video.duration);
    if (!check.ok) throw new FrameError(check.message);
    // Safari (iPhone) ne dessine parfois rien tant que la vidéo n'a pas été lancée une fois.
    await video.play().catch(() => undefined);
    video.pause();

    const { width, height } = frameSize(video.videoWidth, video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    const times = frameTimes(video.duration, SPIN[kind].frames);
    const blobs: Blob[] = [];
    for (const [i, t] of times.entries()) {
      const seeked = once(video, "seeked");
      video.currentTime = t;
      await seeked;
      ctx.drawImage(video, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
      if (!blob) throw new FrameError("Impossible de préparer les images sur ce téléphone.");
      blobs.push(blob);
      onProgress?.(i + 1, times.length);
    }
    return blobs;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
