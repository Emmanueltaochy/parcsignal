import { describe, expect, it } from "vitest";
import { normalizePlate, plateCandidates } from "./plate";

describe("normalizePlate", () => {
  it.each([
    ["GJ-320-WM", "GJ-320-WM"],
    ["gj 320 wm", "GJ-320-WM"],
    ["GJ320WM", "GJ-320-WM"],
    [" gk–040–fh ", "GK-040-FH"],
  ])("%s → %s", (input, out) => expect(normalizePlate(input)).toBe(out));

  it.each(["GI-320-WM", "GJ-320-WO", "SS-123-AB", "AB-000-CD", "123 ABC 974", "GJ-32-WM", ""])("refuse %s", (p) =>
    expect(normalizePlate(p)).toBeNull(),
  );
});

describe("plateCandidates (lecture OCR)", () => {
  it("trouve la plaque dans du bruit", () => {
    expect(plateCandidates("F  GJ-320-WM  974")[0]).toBe("GJ-320-WM");
  });

  it("corrige O/0 et S/5 selon la position", () => {
    expect(plateCandidates("GK-O4O-FH")).toContain("GK-040-FH");
    expect(plateCandidates("GJ-92A-TJ")).toContain("GJ-924-TJ");
    expect(plateCandidates("6J-320-WM")).toContain("GJ-320-WM");
  });

  it("la lecture exacte passe avant les corrections", () => {
    const c = plateCandidates("GJ-320-WM");
    expect(c[0]).toBe("GJ-320-WM");
  });

  it("rien de plausible → liste vide", () => {
    expect(plateCandidates("NAD AUTOS")).toEqual([]);
  });
});
