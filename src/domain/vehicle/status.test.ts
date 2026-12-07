import { describe, expect, it } from "vitest";
import { applyStatusAction, stampFor, staleVehicles, statusActions } from "./status";

describe("statut du VO", () => {
  it("actions proposées", () => {
    expect(statusActions("PUBLISHED")).toEqual(["reserve", "sell", "archive"]);
    expect(statusActions("SOLD")).toEqual(["relist", "archive"]);
  });
  it("remettre en vente : En ligne s'il a déjà été publié", () => {
    expect(applyStatusAction("relist", true)).toBe("PUBLISHED");
    expect(applyStatusAction("relist", false)).toBe("READY");
    expect(applyStatusAction("sell", true)).toBe("SOLD");
  });
  it("tampon sur les visuels", () => {
    expect([stampFor("SOLD"), stampFor("RESERVED"), stampFor("PUBLISHED")]).toEqual(["VENDU", "RÉSERVÉ", null]);
  });
});

describe("relances", () => {
  const now = new Date("2026-12-07T10:00:00Z");
  const ago = (d: number) => new Date(now.getTime() - d * 86_400_000);
  it("en ligne depuis 3 semaines et plus, les plus anciens d'abord", () => {
    const list = [
      { id: "a", status: "PUBLISHED" as const, lastPublishedAt: ago(10) },
      { id: "b", status: "PUBLISHED" as const, lastPublishedAt: ago(30) },
      { id: "c", status: "SOLD" as const, lastPublishedAt: ago(40) },
      { id: "d", status: "PUBLISHED" as const, lastPublishedAt: ago(21) },
    ];
    expect(staleVehicles(list, now).map((v) => [v.id, v.daysOnline])).toEqual([["b", 30], ["d", 21]]);
  });
});
