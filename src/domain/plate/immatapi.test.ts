import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { cleanModel } from "./clean";
import { IMMATAPI_COST_MICROS, ImmatApiProvider, normalizeImmatApi, parseImmatApiXml } from "./immatapi";
import { PlateNotFoundError, PlateProviderError } from "./provider";

const xml = (plate: string) => readFileSync(join(__dirname, "fixtures", `immatapi-${plate}.xml`), "utf8");
const clio = xml("GJ-924-TJ");
const i10Nad = xml("GJ-320-WM");
const i10Pop = xml("GJ-614-WM");

describe("réponses réelles ImmatriculationAPI (plaques réunionnaises, décembre 2026)", () => {
  it("Clio GJ-924-TJ : boîte 6 rapports et 5 places", () => {
    expect(normalizeImmatApi(clio)).toEqual({
      make: "RENAULT",
      model: "CLIO",
      engine: "1.0 TCe 90",
      trim: undefined,
      commercialName: "1.0i - 12V TURBO TCE 90",
      firstRegistration: "2022-09-30",
      year: 2022,
      energy: "ESSENCE",
      fiscalPower: 5,
      powerHp: 91,
      gearbox: "MANUAL",
      gears: 6,
      seats: 5,
      vin: "VF1RJA00769589545",
      bodyType: "BERLINE",
    });
  });

  it("i10 Nad Autos GJ-320-WM : génération en tête du libellé, ni boîte ni places", () => {
    expect(normalizeImmatApi(i10Nad)).toMatchObject({
      make: "HYUNDAI",
      model: "i10",
      engine: "1.0 MPi",
      trim: undefined,
      energy: "ESSENCE",
      fiscalPower: 4,
      powerHp: 67,
      gearbox: undefined,
      seats: undefined,
      bodyType: undefined,
      firstRegistration: "2022-10-05",
    });
  });

  it("i10 Pop Car GJ-614-WM : modèle « I 10 - 3 », 5 places annoncées (la voiture en a 4)", () => {
    expect(normalizeImmatApi(i10Pop)).toMatchObject({
      model: "i10",
      engine: "1.0 67",
      trim: "Edition 1",
      gearbox: "MANUAL",
      gears: 5,
      seats: 5,
      powerHp: 67,
    });
  });

  it("le cache conserve le JSON extrait, re-normalisable à l'identique", () => {
    expect(normalizeImmatApi(parseImmatApiXml(clio))).toEqual(normalizeImmatApi(clio));
  });

  it("couleur jamais renvoyée", () => {
    for (const r of [clio, i10Nad, i10Pop]) expect(normalizeImmatApi(r).color).toBeUndefined();
  });
});

describe("mise en forme des modèles RegCheck", () => {
  it.each([
    ["I 10 - 3", "i10"],
    ["I10", "i10"],
    ["CLIO 5", "CLIO"],
    ["DS 3", "DS 3"],
  ])("%s → %s", (raw, out) => expect(cleanModel(raw)).toBe(out));
});

describe("ImmatApiProvider", () => {
  const reply = (body: string, status = 200) => vi.fn().mockResolvedValue(new Response(body, { status }));

  it("appelle CheckFrance sans tirets et facture 0,20 €", async () => {
    const f = reply(clio);
    const r = await new ImmatApiProvider("compte", f).lookup("GJ-924-TJ");
    const url = String(f.mock.calls[0]![0]);
    expect(url).toContain("/CheckFrance?RegistrationNumber=GJ924TJ&username=compte");
    expect(r.costMicros).toBe(IMMATAPI_COST_MICROS);
    expect(r.provider).toBe("immatriculationapi");
    expect(r.data.model).toBe("CLIO");
    expect(r.raw).toMatchObject({ Description: "RENAULT CLIO 5" });
  });

  it("plaque inconnue", async () => {
    await expect(new ImmatApiProvider("u", reply("No vehicle found", 500)).lookup("AB-123-CD")).rejects.toBeInstanceOf(
      PlateNotFoundError,
    );
    await expect(new ImmatApiProvider("u", reply("<Vehicle><vehicleJson></vehicleJson></Vehicle>")).lookup("AB-123-CD")).rejects.toBeInstanceOf(
      PlateNotFoundError,
    );
  });

  it("erreur du fournisseur sans fuite du username", async () => {
    const p = new ImmatApiProvider("secret-user", reply("Out of credit", 500));
    await expect(p.lookup("AB-123-CD")).rejects.toBeInstanceOf(PlateProviderError);
    await expect(p.lookup("AB-123-CD")).rejects.not.toThrow(/secret-user/);
  });
});
