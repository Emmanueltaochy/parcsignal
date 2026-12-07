import { describe, expect, it } from "vitest";
import { missingForGeneration } from "./readiness";
import { normalizeTemplate, pilotGarageFacts } from "@/domain/garage/pilots";
import { readGarage, readVehicle } from "../../../tests/unit/samples";

const pop = readGarage("popcar");
const nad = readGarage("nadautos");

describe("prêt à générer", () => {
  it("une fiche complète ne manque de rien", () => {
    expect(missingForGeneration(readVehicle("nadautos/clio"), nad.gabarit_texte, pilotGarageFacts(nad))).toEqual([]);
  });

  it("après la plaque seule : km, prix et places manquent (ce que l'API ne donne pas)", () => {
    const fromPlate = { make: "HYUNDAI", model: "i10", engine: "1.0 67", year: 2022, firstRegistration: "2022-10-05", energy: "ESSENCE" as const, fiscalPower: 4, powerHp: 67, gearbox: "MANUAL" as const };
    expect(missingForGeneration(fromPlate, nad.gabarit_texte, pilotGarageFacts(nad))).toEqual(["seats", "mileage", "priceCents"]);
  });

  it("Pop Car exige la mise en circulation et les ch (son gabarit les affiche)", () => {
    const v = { ...readVehicle("popcar/i10"), firstRegistration: null, powerHp: null };
    const tpl = normalizeTemplate("pop-car", pop.gabarit_texte);
    expect(missingForGeneration(v, tpl, pilotGarageFacts(pop))).toEqual(["firstRegistration", "powerHp"]);
  });
});
