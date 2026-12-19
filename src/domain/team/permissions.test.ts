import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, DEFAULT_SELLER_PERMISSIONS, canOpenVehicle, cleanPermissions, hasPermission } from "./permissions";

describe("permissions", () => {
  it("le gérant a tout", () => {
    for (const p of ALL_PERMISSIONS) expect(hasPermission({ role: "OWNER", permissions: [] }, p)).toBe(true);
  });
  it("un employé n'a que ce qui est coché", () => {
    const m = { role: "SELLER" as const, permissions: ["scan", "stock"] };
    expect(hasPermission(m, "scan")).toBe(true);
    expect(hasPermission(m, "stats")).toBe(false);
    expect(hasPermission(m, "leads")).toBe(false);
  });
  it("ouvrir une fiche demande le stock ou l'ajout", () => {
    expect(canOpenVehicle({ role: "SELLER", permissions: ["scan"] })).toBe(true);
    expect(canOpenVehicle({ role: "SELLER", permissions: ["stock"] })).toBe(true);
    expect(canOpenVehicle({ role: "SELLER", permissions: ["leads"] })).toBe(false);
  });
  it("nettoie les valeurs reçues", () => {
    expect(cleanPermissions(["stats", "x", "scan", "scan", 3])).toEqual(["scan", "stats"]);
  });
  it("par défaut : parc sans chiffres ni prospects", () => {
    expect(DEFAULT_SELLER_PERMISSIONS).toEqual(["scan", "stock", "status"]);
  });
});
