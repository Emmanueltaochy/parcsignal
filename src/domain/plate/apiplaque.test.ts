import { describe, expect, it, vi } from "vitest";
import { ApiPlaqueProvider, normalizeApiPlaque } from "./apiplaque";
import { cleanModel, splitCommercialName } from "./clean";
import { PlateNotFoundError, PlateProviderError } from "./provider";
import clio from "./fixtures/apiplaque-GJ-924-TJ.json";
import i10Nad from "./fixtures/apiplaque-GJ-320-WM.json";
import i10Pop from "./fixtures/apiplaque-GJ-614-WM.json";

describe("réponses réelles (plaques réunionnaises, décembre 2026)", () => {
  it("Clio GJ-924-TJ", () => {
    expect(normalizeApiPlaque(clio)).toMatchObject({
      make: "RENAULT",
      model: "CLIO",
      engine: "1.0 TCe 90",
      trim: "Équilibre",
      firstRegistration: "2022-09-30",
      year: 2022,
      energy: "ESSENCE",
      fiscalPower: 5,
      powerHp: 91,
      gearbox: "MANUAL",
    });
  });

  it("i10 Nad Autos GJ-320-WM : pas de finition dans la base", () => {
    expect(normalizeApiPlaque(i10Nad)).toMatchObject({
      make: "HYUNDAI",
      model: "i10",
      engine: "1.0 MPi",
      trim: undefined,
      fiscalPower: 4,
      powerHp: 67,
      firstRegistration: "2022-10-05",
    });
  });

  it("i10 Pop Car GJ-614-WM : finition de la base différente de la fiche papier (ECO Initia)", () => {
    const d = normalizeApiPlaque(i10Pop);
    expect(d.engine).toBe("1.0 67");
    expect(d.trim).toBe("Edition 1");
  });

  it("places et couleur ne sont jamais renvoyées : à saisir", () => {
    for (const r of [clio, i10Nad, i10Pop]) {
      const d = normalizeApiPlaque(r);
      expect(d.seats).toBeUndefined();
      expect(d.color).toBeUndefined();
      expect(d.gears).toBeUndefined();
    }
  });
});

describe("mise en forme", () => {
  it.each([
    ["CLIO 5", "CLIO"],
    ["I10 III", "i10"],
    ["208 II", "208"],
    ["3008", "3008"],
    ["T-ROC", "T-ROC"],
    ["YARIS", "YARIS"],
  ])("modèle %s → %s", (raw, out) => expect(cleanModel(raw)).toBe(out));

  it.each([
    ["1.0 TSI 110 START/STOP BVM6", { engine: "1.0 TSI 110 Start/Stop BVM6", trim: undefined }],
    ["1.5 BLUEDCI 115 BUSINESS", { engine: "1.5 Blue dCi 115", trim: "Business" }],
    ["1.2 PURETECH 100 ALLURE", { engine: "1.2 PureTech 100", trim: "Allure" }],
  ])("libellé %s", (raw, out) => expect(splitCommercialName(raw)).toEqual(out));
});

describe("ApiPlaqueProvider", () => {
  const ok = (body: unknown, status = 200) => vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

  it("appelle l'API et facture la requête", async () => {
    const f = ok(clio);
    const r = await new ApiPlaqueProvider("t", f).lookup("GJ-924-TJ");
    expect(f.mock.calls[0]![0]).toContain("immatriculation=GJ-924-TJ");
    expect(r.costMicros).toBe(73_750);
    expect(r.data.make).toBe("RENAULT");
  });

  it("plaque inconnue", async () => {
    await expect(new ApiPlaqueProvider("t", ok({ data: { erreur: "", marque: "" } })).lookup("AB-123-CD")).rejects.toBeInstanceOf(
      PlateNotFoundError,
    );
  });

  it("erreur du fournisseur", async () => {
    await expect(new ApiPlaqueProvider("t", ok({}, 500)).lookup("AB-123-CD")).rejects.toBeInstanceOf(PlateProviderError);
    await expect(new ApiPlaqueProvider("t", ok({ data: { erreur: "Token invalide" } })).lookup("AB-123-CD")).rejects.toThrow(
      /Token invalide/,
    );
  });
});
