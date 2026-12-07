import { describe, expect, it } from "vitest";
import { formFromRules, rulesFromForm, settingsFormSchema } from "./settingsForm";
import { pilotRules } from "./pilots";
import { readGarage } from "../../../tests/unit/samples";

const base = {
  name: "NAD AUTOS",
  city: "Sainte-Clotilde",
  template: "🚗 {MARQUE} {MODELE}\n💰 {prix} €",
  forbidden: "reprise\n\n garantie ",
  sameText: true,
  instagram: true,
  facebook: true,
  maskPlates: false,
};

describe("formulaire des réglages", () => {
  it("découpe les listes ligne par ligne et ignore les lignes vides", () => {
    const v = settingsFormSchema.parse(base);
    expect(v.forbidden).toEqual(["reprise", "garantie"]);
  });

  it("refuse une variable inconnue dans le gabarit", () => {
    const r = settingsFormSchema.safeParse({ ...base, template: "{MARQUE} {prixx}" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("Variable inconnue : {prixx}");
  });

  it("refuse un format de prix barré incomplet", () => {
    const r = settingsFormSchema.safeParse({ ...base, strikeFormat: "💰 {prix} €" });
    expect(r.success).toBe(false);
  });

  it("aller-retour règles → formulaire → règles sans perte (Nad Autos)", () => {
    const rules = pilotRules(readGarage("nadautos"));
    const back = rulesFromForm(settingsFormSchema.parse({ ...base, ...formFromRules(rules) }));
    expect(back).toEqual(rules);
  });

  it("aller-retour règles → formulaire → règles sans perte (Pop Car)", () => {
    const rules = pilotRules(readGarage("popcar"));
    const back = rulesFromForm(settingsFormSchema.parse({ ...base, ...formFromRules(rules) }));
    expect(back).toEqual(rules);
  });
});
