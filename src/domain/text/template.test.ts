import { describe, expect, it } from "vitest";
import { buildVariables, renderTemplate, unknownVariables, usedVariables } from "./template";
import { formatDateFr, formatPriceEur, formatThousands } from "@/domain/vehicle/facts";

const garage = { name: "G", openingHours: ["Lun : 8h–12h", "Sam : 9h–12h"], fixedMentions: [] };

describe("formats", () => {
  it("milliers, prix, dates", () => {
    expect(formatThousands(95128)).toBe("95 128");
    expect(formatThousands(999)).toBe("999");
    expect(formatThousands(1234567)).toBe("1 234 567");
    expect(formatPriceEur(1_090_000)).toBe("10 900");
    expect(formatDateFr("2022-10-05")).toBe("05/10/2022");
  });
});

describe("renderTemplate", () => {
  it("signale les champs requis manquants, sans afficher d'accolades", () => {
    const vars = buildVariables({ make: "Renault", model: "CLIO" }, garage);
    const r = renderTemplate("🚗 {MARQUE} {MODELE}\n📍 {km} km", vars);
    expect(r.text).toBe("🚗 RENAULT CLIO\n📍  km");
    expect(r.missing).toEqual(["km"]);
  });

  it("{rapports} est facultatif", () => {
    const vars = buildVariables({ make: "a", model: "b", gearbox: "AUTOMATIC" }, garage);
    expect(renderTemplate("Boîte {boite}{rapports}", vars)).toEqual({ text: "Boîte automatique", missing: [] });
    const vars6 = buildVariables({ make: "a", model: "b", gearbox: "MANUAL", gears: 6 }, garage);
    expect(renderTemplate("Boîte {boite}{rapports}", vars6).text).toBe("Boîte manuelle (6 rapports)");
  });

  it("horaires sur plusieurs lignes, le préfixe reste sur la première", () => {
    const vars = buildVariables({ make: "a", model: "b" }, garage);
    expect(renderTemplate("🕘 {horaires}", vars).text).toBe("🕘 Lun : 8h–12h\nSam : 9h–12h");
  });

  it("détecte les variables inconnues (fautes de frappe)", () => {
    expect(unknownVariables("{MARQUE} {modèle} {prixx}")).toEqual(["modèle", "prixx"]);
    expect(unknownVariables("{MARQUE} {modele}")).toEqual(["modele"]);
    expect(usedVariables("{MARQUE} {km} {km}")).toEqual(["MARQUE", "km"]);
  });

  it("le prix barré ne s'applique que s'il est renseigné", () => {
    const fmt = "💰 {prix} € au lieu de {ancien_prix} €";
    const sans = buildVariables({ make: "a", model: "b", priceCents: 900_000 }, garage);
    expect(renderTemplate("💰 {prix} €", sans, { strikePriceFormat: fmt }).text).toBe("💰 9 000 €");
  });
});
