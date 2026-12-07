import { describe, expect, it } from "vitest";
import { boostSchema, boostTotalEur } from "./boost";

describe("boost local", () => {
  it("valeurs du formulaire (texte) acceptées et bornées", () => {
    expect(boostSchema.parse({ dailyBudgetEur: "5", days: "3", radiusKm: "20" })).toEqual({ dailyBudgetEur: 5, days: 3, radiusKm: 20 });
    expect(boostSchema.safeParse({ dailyBudgetEur: 1, days: 3, radiusKm: 20 }).success).toBe(false);
    expect(boostSchema.safeParse({ dailyBudgetEur: 5, days: 30, radiusKm: 20 }).success).toBe(false);
    expect(boostSchema.safeParse({ dailyBudgetEur: 5, days: 3, radiusKm: 200 }).success).toBe(false);
  });
  it("budget total", () => {
    expect(boostTotalEur({ dailyBudgetEur: 5, days: 3, radiusKm: 20 })).toBe(15);
  });
});
