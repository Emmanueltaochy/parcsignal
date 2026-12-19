import { describe, expect, it } from "vitest";
import { cleanLoginCode, generateLoginCode } from "./code";

describe("code de connexion", () => {
  it("fait toujours 6 chiffres", () => {
    for (let i = 0; i < 500; i++) expect(generateLoginCode()).toMatch(/^\d{6}$/);
  });

  it("varie d'un tirage à l'autre", () => {
    expect(new Set(Array.from({ length: 200 }, generateLoginCode)).size).toBeGreaterThan(190);
  });

  it("accepte les espaces et tirets, refuse le reste", () => {
    expect(cleanLoginCode(" 123 456 ")).toBe("123456");
    expect(cleanLoginCode("123-456")).toBe("123456");
    expect(cleanLoginCode("12345")).toBeNull();
    expect(cleanLoginCode("1234567")).toBeNull();
    expect(cleanLoginCode("")).toBeNull();
  });
});
