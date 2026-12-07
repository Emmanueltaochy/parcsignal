import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import sharp from "sharp";
import { dhashOf } from "@/server/image";
import { DUPLICATE_THRESHOLD, dhashFromGray, findDuplicates, hammingDistance } from "./dhash";

const read = (p: string) => readFileSync(`samples/${p}`);

describe("dHash", () => {
  it("format : 128 bits en hexadécimal", () => {
    expect(dhashFromGray(Array.from({ length: 81 }, (_, i) => i))).toHaveLength(32);
  });

  it("le vrai doublon de la Clio est détecté", async () => {
    const a = await dhashOf(read("nadautos/clio/03-arriere-gauche.jpg"));
    const b = await dhashOf(read("nadautos/clio/doublon-de-03.jpg"));
    expect(hammingDistance(a, b)).toBeLessThanOrEqual(DUPLICATE_THRESHOLD);
  });

  it("résiste au ré-encodage, à la réduction et à la luminosité", async () => {
    const src = read("nadautos/clio/01-avant-gauche.jpg");
    const ref = await dhashOf(src);
    const variants = [
      await sharp(src).jpeg({ quality: 40 }).toBuffer(),
      await sharp(src).resize(600).toBuffer(),
      await sharp(src).modulate({ brightness: 1.12 }).toBuffer(),
    ];
    for (const v of variants) expect(hammingDistance(ref, await dhashOf(v))).toBeLessThanOrEqual(DUPLICATE_THRESHOLD);
  });

  it("aucun faux doublon parmi toutes les photos des pilotes", async () => {
    const files: string[] = [];
    for (const g of ["nadautos/clio", "nadautos/troc", "nadautos/i10", "popcar/i10"]) {
      for (const f of readdirSync(`samples/${g}`)) if (f.endsWith(".jpg") && !f.startsWith("fiche") && !f.startsWith("doublon")) files.push(`${g}/${f}`);
    }
    const hashes = await Promise.all(files.map((f) => dhashOf(read(f))));
    expect(findDuplicates(hashes)).toEqual([]);
  });
});
