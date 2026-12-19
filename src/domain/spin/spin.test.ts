import { describe, expect, it } from "vitest";
import { SPIN, checkDuration, frameAfterDrag, frameSize, frameTimes, isSpinKind, spinFrameKey } from "./spin";

describe("frameTimes", () => {
  it("répartit les images sans répéter le départ", () => {
    const t = frameTimes(36, 36);
    expect(t).toHaveLength(36);
    expect(t[0]).toBeCloseTo(0.6);
    expect(t[35]).toBeLessThan(36 - 0.6);
    for (let i = 1; i < t.length; i++) expect(t[i]).toBeGreaterThan(t[i - 1]!);
  });
  it("garde une petite marge sur une vidéo courte", () => {
    const t = frameTimes(5, 24);
    expect(t[0]).toBeCloseTo(0.15);
    expect(Math.max(...t)).toBeLessThan(5);
  });
});

describe("checkDuration", () => {
  it("refuse trop court, trop long ou illisible", () => {
    expect(checkDuration("EXTERIOR", 3).ok).toBe(false);
    expect(checkDuration("EXTERIOR", 200).ok).toBe(false);
    expect(checkDuration("EXTERIOR", Number.NaN).ok).toBe(false);
    expect(checkDuration("EXTERIOR", 35).ok).toBe(true);
    expect(checkDuration("INTERIOR", 6).ok).toBe(true);
  });
});

describe("frameAfterDrag", () => {
  it("une largeur fait un tour, dans les deux sens", () => {
    expect(frameAfterDrag(0, -300, 300, 36)).toBe(0);
    expect(frameAfterDrag(0, -150, 300, 36)).toBe(18);
    expect(frameAfterDrag(0, 25, 300, 36)).toBe(33);
    expect(frameAfterDrag(35, -10, 300, 36)).toBe(0);
  });
  it("ne casse pas sans image", () => {
    expect(frameAfterDrag(0, 10, 0, 0)).toBe(0);
  });
});

describe("frameSize", () => {
  it("réduit sans déformer, n'agrandit pas", () => {
    expect(frameSize(1920, 1080)).toEqual({ width: 1280, height: 720 });
    expect(frameSize(1080, 1920)).toEqual({ width: 720, height: 1280 });
    expect(frameSize(640, 480)).toEqual({ width: 640, height: 480 });
  });
});

it("types et clés", () => {
  expect(isSpinKind("EXTERIOR")).toBe(true);
  expect(isSpinKind("x")).toBe(false);
  expect(SPIN.EXTERIOR.frames).toBe(36);
  expect(spinFrameKey("g", "v", "s", 3)).toBe("garages/g/vehicles/v/spins/s/03.jpg");
});
