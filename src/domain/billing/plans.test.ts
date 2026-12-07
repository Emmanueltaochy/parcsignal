import { describe, expect, it } from "vitest";
import { PLANS, monthRange, quotaState } from "./plans";

describe("formules", () => {
  it("correspondent à la landing", () => {
    expect([PLANS.DECOUVERTE.priceEur, PLANS.PRO.priceEur, PLANS.PARC.priceEur]).toEqual([59, 149, 249]);
    expect([PLANS.DECOUVERTE.monthlyVehicles, PLANS.PRO.monthlyVehicles, PLANS.PARC.monthlyVehicles]).toEqual([5, 20, 50]);
    expect(PLANS.PARC.seats).toBe(3);
  });
});

describe("monthRange", () => {
  it("La Réunion (UTC+4) : le 30 nov. à 22 h UTC est déjà en décembre", () => {
    const { start, end } = monthRange(new Date("2026-11-30T22:00:00Z"), "Indian/Reunion");
    expect(start.toISOString()).toBe("2026-11-30T20:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-31T20:00:00.000Z");
  });

  it("Paris, avec changement d'heure en mars", () => {
    const { start, end } = monthRange(new Date("2026-03-15T12:00:00Z"), "Europe/Paris");
    expect(start.toISOString()).toBe("2026-02-28T23:00:00.000Z");
    expect(end.toISOString()).toBe("2026-03-31T22:00:00.000Z");
  });
});

describe("quotaState", () => {
  it("bloque à la limite", () => {
    expect(quotaState(4, "DECOUVERTE")).toMatchObject({ remaining: 1, exceeded: false });
    expect(quotaState(5, "DECOUVERTE")).toMatchObject({ remaining: 0, exceeded: true });
  });
});
