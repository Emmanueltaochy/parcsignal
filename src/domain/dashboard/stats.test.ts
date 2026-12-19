import { describe, expect, it } from "vitest";
import { dashboardStats, todoList, type DashVehicle } from "./stats";

const month = { start: new Date("2026-12-01T00:00:00Z"), end: new Date("2027-01-01T00:00:00Z") };
const v = (o: Partial<DashVehicle>): DashVehicle => ({
  id: Math.random().toString(36),
  status: "PUBLISHED",
  createdAt: new Date("2026-11-20T00:00:00Z"),
  generatedAt: null,
  validatedAt: null,
  soldAt: null,
  priceCents: 1_000_000,
  siteViews: 0,
  ...o,
});

describe("tableau de bord", () => {
  it("stock, ventes du mois, délai de vente et temps gagné", () => {
    const s = dashboardStats(
      [
        v({ siteViews: 40, generatedAt: new Date("2026-12-02") }),
        v({ status: "DRAFT", priceCents: null }),
        v({ status: "SOLD", soldAt: new Date("2026-12-10T00:00:00Z"), generatedAt: new Date("2026-12-01T05:00:00Z") }), // 20 jours
        v({ status: "SOLD", soldAt: new Date("2026-11-25T00:00:00Z") }), // vendu le mois dernier
        v({ status: "ARCHIVED" }),
      ],
      [
        { kind: "FORM", createdAt: new Date("2026-12-03"), handledAt: null },
        { kind: "CALL", createdAt: new Date("2026-12-04"), handledAt: null },
        { kind: "WHATSAPP", createdAt: new Date("2026-11-04"), handledAt: null },
      ],
      month,
    );
    expect(s.stockCount).toBe(2);
    expect(s.stockValueCents).toBe(1_000_000);
    expect(s.onlineCount).toBe(1);
    expect(s.soldCount).toBe(1);
    expect(s.avgDaysToSell).toBe(20);
    expect(s.generatedCount).toBe(2);
    expect(s.hoursSaved).toBe(2.7); // 2 × 80 min
    expect(s.contactsCount).toBe(2);
    expect(s.formsCount).toBe(1);
    expect(s.callsCount).toBe(1);
    expect(s.stockViews).toBe(40);
  });

  it("aucune vente : pas de délai moyen", () => {
    expect(dashboardStats([], [], month).avgDaysToSell).toBeNull();
  });

  it("liste « À faire » triée par urgence, sans les lignes à zéro", () => {
    const todos = todoList({
      vehicles: [v({ status: "DRAFT" }), v({ status: "READY", generatedAt: new Date() })],
      leadsToCall: 2,
      staleCount: 0,
      failedPublications: 0,
    });
    expect(todos.map((t) => t.id)).toEqual(["leads", "validate", "complete"]);
    expect(todoList({ vehicles: [], leadsToCall: 0, staleCount: 0, failedPublications: 0 })).toEqual([]);
  });
});
