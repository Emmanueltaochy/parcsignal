import { describe, expect, it } from "vitest";
import { BANNER_STYLES, bannerVariants, isBannerStyle, resolveBannerStyle } from "./bannerStyles";

describe("styles de bannière", () => {
  it("cinq styles au choix, Signature en premier", () => {
    expect(BANNER_STYLES.map((s) => s.id)).toEqual(["signature", "epure", "impact", "premium", "promo"]);
    expect(isBannerStyle("impact")).toBe(true);
    expect(isBannerStyle("autre")).toBe(false);
  });
  it("choix du VO, sinon du garage, sinon Signature", () => {
    expect(resolveBannerStyle("premium", "epure")).toBe("premium");
    expect(resolveBannerStyle(null, "epure")).toBe("epure");
    expect(resolveBannerStyle("inconnu", undefined)).toBe("signature");
  });
  it("formats selon le gabarit", () => {
    expect(bannerVariants("pop-car")).toEqual(["landscape"]);
    expect(bannerVariants("nad-autos")).toEqual(["4x5", "1x1"]);
  });
});
