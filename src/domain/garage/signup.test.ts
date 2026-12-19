import { describe, expect, it } from "vitest";
import { signupSchema, STARTER_TEXT_TEMPLATE } from "./signup";
import { unknownVariables } from "@/domain/text/template";

const ok = { name: "Garage du Port", city: "Le Port", phone: "0692 12 34 56", postalAddress: "1 rue du Port, 97420 Le Port" };

describe("inscription d'un garage", () => {
  it("accepte un garage complet, SIRET facultatif", () => {
    expect(signupSchema.parse(ok).siret).toBeUndefined();
    expect(signupSchema.parse({ ...ok, siret: "123 456 789 00012" }).siret).toBe("12345678900012");
  });

  it("refuse un téléphone ou un SIRET incomplet", () => {
    expect(signupSchema.safeParse({ ...ok, phone: "0692" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...ok, siret: "1234" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...ok, name: "" }).success).toBe(false);
  });

  it("le gabarit de départ n'utilise que des variables connues", () => {
    expect(unknownVariables(STARTER_TEXT_TEMPLATE)).toEqual([]);
  });
});
