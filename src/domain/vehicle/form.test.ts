import { describe, expect, it } from "vitest";
import { vehicleFormSchema } from "./form";

describe("fiche VO", () => {
  it("accepte les nombres saisis avec espaces", () => {
    const v = vehicleFormSchema.parse({ make: "RENAULT", model: "CLIO", mileage: "95 128", priceEur: "10 900" });
    expect(v.mileage).toBe(95128);
    expect(v.priceEur).toBe(10900);
  });

  it("les champs vides restent vides", () => {
    const v = vehicleFormSchema.parse({ make: "", model: "", year: "", energy: "", engine: " " });
    expect(v.year).toBeUndefined();
    expect(v.energy).toBeUndefined();
    expect(v.engine).toBeUndefined();
  });

  it("refuse un prix barré inférieur au prix", () => {
    const r = vehicleFormSchema.safeParse({ priceEur: "10900", strikePriceEur: "9900" });
    expect(r.success).toBe(false);
  });

  it("refuse un kilométrage non numérique", () => {
    expect(vehicleFormSchema.safeParse({ mileage: "beaucoup" }).success).toBe(false);
  });
});
