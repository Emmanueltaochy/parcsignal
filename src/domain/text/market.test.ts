import { describe, expect, it } from "vitest";
import { visualLabels } from "@/domain/render/labels";
import { marketBody, marketTitle, stripEmojis } from "./market";

const l = visualLabels({ make: "RENAULT", model: "CLIO", engine: "TCe 90", trim: "Équilibre", year: 2022, mileage: 95128, priceCents: 1090000 });

describe("kits Leboncoin / Marketplace", () => {
  it("titre sans émoji, informatif", () => {
    expect(marketTitle(l)).toBe("RENAULT CLIO TCe 90 Équilibre 2022 95 128 km");
  });
  it("titre trop long : raccourci sous la limite", () => {
    const long = visualLabels({ make: "MERCEDES-BENZ", model: "CLASSE C BREAK", engine: "220 d 9G-Tronic", trim: "AMG Line Business Executive Edition Plus Pack Premium", year: 2021, mileage: 50000 });
    expect(marketTitle(long).length).toBeLessThanOrEqual(100);
  });
  it("texte : émojis et ligne Waze retirés, le reste intact", () => {
    const body = marketBody("🚗 RENAULT CLIO\n⚙️ TCe 90\n\n💰 10 900 €\n\n📍 Tapez sur Waze : NAD AUTOS\nLe parc se trouve…");
    expect(body).toBe("RENAULT CLIO\nTCe 90\n\n10 900 €\n\nLe parc se trouve…");
    expect(stripEmojis("✅ Véhicule révisé / CT")).toBe("Véhicule révisé / CT");
  });
});
