"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { frameAfterDrag } from "@/domain/spin/spin";

export interface SpinData {
  kind: "EXTERIOR" | "INTERIOR";
  frames: string[];
  width: number;
  height: number;
}

const LABELS = { EXTERIOR: "Extérieur", INTERIOR: "Intérieur" } as const;

/** Une vue 360° : glisser le doigt (ou la souris, ou les flèches) fait tourner la voiture. */
export function SpinViewer({ spin, alt, className = "" }: { spin: SpinData; alt: string; className?: string }) {
  const count = spin.frames.length;
  const [frame, setFrame] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [touched, setTouched] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; frame: number; id: number } | null>(null);

  // Précharge les images quand la vue arrive à l'écran (pas avant : la fiche reste légère).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let cancelled = false;
    const images: HTMLImageElement[] = [];
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        for (const src of spin.frames) {
          const img = new Image();
          img.onload = img.onerror = () => !cancelled && setLoaded((n) => n + 1);
          img.src = src;
          images.push(img);
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      for (const img of images) img.onload = img.onerror = null;
    };
  }, [spin.frames]);

  function down(e: PointerEvent<HTMLDivElement>) {
    drag.current = { x: e.clientX, frame, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    setTouched(true);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    // Un tour complet pour une largeur et demie : plus précis au doigt.
    const width = e.currentTarget.clientWidth * 1.5;
    setFrame(frameAfterDrag(d.frame, e.clientX - d.x, width, count));
  }
  function up() {
    drag.current = null;
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setTouched(true);
    setFrame((f) => (f + (e.key === "ArrowRight" ? 1 : -1) + count) % count);
  }

  const ready = loaded >= count;
  return (
    <div
      ref={box}
      role="slider"
      tabIndex={0}
      aria-label={`Vue 360° ${LABELS[spin.kind].toLowerCase()} : faites glisser pour tourner`}
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={frame + 1}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      className={`relative cursor-grab touch-pan-y select-none overflow-hidden bg-black active:cursor-grabbing ${className}`}
      style={{ aspectRatio: `${spin.width} / ${spin.height}` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={spin.frames[frame]} alt={`${alt}, vue 360° ${LABELS[spin.kind].toLowerCase()}`} draggable={false} className="pointer-events-none h-full w-full object-cover" />
      <span className="absolute left-3 top-3 rounded-full bg-black/65 px-3 py-1 text-sm font-extrabold text-white">360°</span>
      {!touched && (
        <span className="pointer-events-none absolute inset-x-0 bottom-4 mx-auto w-fit rounded-full bg-black/65 px-4 py-2 font-semibold text-white">
          ⟷ Glissez pour tourner
        </span>
      )}
      {!ready && loaded > 0 && (
        <span className="absolute bottom-0 left-0 h-1 bg-white/80 transition-all" style={{ width: `${Math.round((loaded / count) * 100)}%` }} />
      )}
    </div>
  );
}

/** Extérieur et intérieur, avec un choix quand les deux existent. */
export function SpinGallery({ spins, alt, className }: { spins: SpinData[]; alt: string; className?: string }) {
  const [kind, setKind] = useState(spins[0]?.kind);
  const spin = spins.find((s) => s.kind === kind) ?? spins[0];
  if (!spin) return null;
  return (
    <div className="flex flex-col gap-2">
      {spins.length > 1 && (
        <div className="flex gap-2" role="group" aria-label="Choisir la vue 360°">
          {spins.map((s) => (
            <button
              key={s.kind}
              type="button"
              aria-pressed={s.kind === spin.kind}
              onClick={() => setKind(s.kind)}
              className={`min-h-11 rounded-full px-4 font-semibold ring-1 ring-black/15 ${s.kind === spin.kind ? "bg-black text-white" : "bg-white"}`}
            >
              {LABELS[s.kind]}
            </button>
          ))}
        </div>
      )}
      <SpinViewer key={spin.kind} spin={spin} alt={alt} className={className} />
    </div>
  );
}
