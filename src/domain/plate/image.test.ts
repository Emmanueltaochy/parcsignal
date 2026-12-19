import { describe, expect, it } from "vitest";
import { adaptiveThreshold, autoLevels, flattenBackground, rankReads, toGray } from "./image";

/** Plaque synthétique : fond clair, une barre sombre (un « caractère »), moitié droite à l'ombre. */
function halfShadowPlate(width = 120, height = 30) {
  const gray = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const shadow = x >= width / 2;
      const ink = (x >= 20 && x < 26) || (x >= 90 && x < 96);
      // Au soleil : fond 240, encre 150 (délavée). À l'ombre : fond 90, encre 30.
      gray[y * width + x] = shadow ? (ink ? 30 : 90) : ink ? 150 : 240;
    }
  }
  return { gray, width, height };
}

describe("préparation d'image de plaque", () => {
  it("convertit en niveaux de gris", () => {
    expect([...toGray(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]))]).toEqual([255, 0]);
  });

  it("le seuil adaptatif lit l'encre au soleil comme à l'ombre", () => {
    const { gray, width, height } = halfShadowPlate();
    const bw = adaptiveThreshold(gray, width, height, 15);
    const at = (x: number) => bw[15 * width + x];
    expect(at(22)).toBe(0); // encre au soleil
    expect(at(92)).toBe(0); // encre à l'ombre
    expect(at(40)).toBe(255); // fond au soleil
    expect(at(110)).toBe(255); // fond à l'ombre
  });

  it("l'effacement d'ombre ramène les deux moitiés au même blanc", () => {
    const { gray, width, height } = halfShadowPlate();
    const flat = flattenBackground(gray, width, height, 8);
    const at = (x: number) => flat[15 * width + x]!;
    expect(Math.abs(at(40) - at(110))).toBeLessThan(10); // fond soleil ≈ fond ombre
    expect(at(22)).toBeLessThan(at(40) - 60); // encre bien plus sombre que le fond
    expect(at(92)).toBeLessThan(at(110) - 60);
  });

  it("un seuil global, lui, perd une moitié de la plaque", () => {
    const { gray, width } = halfShadowPlate();
    const global = (x: number) => (gray[15 * width + x]! < 128 ? 0 : 255);
    expect(global(110)).toBe(0); // le fond à l'ombre passe en noir : illisible
  });

  it("l'étirement des niveaux redonne du contraste", () => {
    const flat = new Uint8ClampedArray(100).map((_, i) => 100 + (i % 20));
    const out = autoLevels(flat);
    expect(Math.min(...out)).toBe(0);
    expect(Math.max(...out)).toBe(255);
  });

  it("classe les plaques par nombre de lectures concordantes", () => {
    expect(rankReads([["AB-123-CD"], ["AB-123-CB", "AB-123-CD"], ["AB-123-CD"]])[0]).toEqual({ plate: "AB-123-CD", votes: 2.5 });
    expect(rankReads([[], []])).toEqual([]);
  });
});
