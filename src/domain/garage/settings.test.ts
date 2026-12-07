import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, POPCAR_SETTINGS, parseGarageSettings } from "./settings";

describe("réglages garage", () => {
  it("les préréglages sont valides", () => {
    expect(() => parseGarageSettings(DEFAULT_SETTINGS)).not.toThrow();
    expect(() => parseGarageSettings(POPCAR_SETTINGS)).not.toThrow();
  });

  it("Nad Autos : 10 vues dont 2 facultatives", () => {
    expect(DEFAULT_SETTINGS.views).toHaveLength(10);
    expect(DEFAULT_SETTINGS.views.filter((v) => !v.required)).toHaveLength(2);
  });

  it("Pop Car : Facebook seulement, 5 vues, carrousel ≤ 9", () => {
    expect(POPCAR_SETTINGS.channels).toEqual({ instagram: false, facebook: true });
    expect(POPCAR_SETTINGS.views.map((v) => v.id)).toEqual([
      "front-left", "front-right", "rear-left", "rear-right", "dash-1",
    ]);
    expect(POPCAR_SETTINGS.carouselMax).toBe(9);
  });

  it("refuse une vue bannière inconnue", () => {
    expect(() => parseGarageSettings({ ...DEFAULT_SETTINGS, bannerViews: ["toit"] })).toThrow(/Vue bannière inconnue/);
  });

  it("le masquage des plaques est désactivé par défaut", () => {
    expect(DEFAULT_SETTINGS.maskPlates).toBe(false);
    expect(POPCAR_SETTINGS.maskPlates).toBe(false);
  });
});
