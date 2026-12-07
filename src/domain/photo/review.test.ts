import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/domain/garage/settings";
import { alertText, nextView, reviewPhotos, type PhotoForReview } from "./review";

const views = DEFAULT_SETTINGS.views;
const H = (n: number) => n.toString(16).padStart(32, "0"); // empreintes très différentes si n diffère beaucoup
const A = "f".repeat(32);
const B = "0".repeat(32);

function photo(id: string, view: string | null, dhash: string, ai: Partial<PhotoForReview> = {}): PhotoForReview {
  return { id, view, dhash, aiView: null, aiConfidence: null, aiWarning: null, ...ai };
}

describe("reviewPhotos", () => {
  it("liste les vues obligatoires manquantes, pas les libres", () => {
    const alerts = reviewPhotos(views, [photo("p1", "front-left", A)]);
    const missing = alerts.filter((a) => a.kind === "missing").map((a) => (a.kind === "missing" ? a.view : ""));
    expect(missing).toContain("front-right");
    expect(missing).not.toContain("front-left");
    expect(missing).not.toContain("free-1");
    expect(missing).toHaveLength(7);
  });

  it("signale un doublon par empreinte", () => {
    const alerts = reviewPhotos(views, [photo("p1", "rear-left", A), photo("p2", "rear-right", A), photo("p3", "dash-1", B)]);
    expect(alerts).toContainEqual({ kind: "duplicate", photoIds: ["p1", "p2"], views: ["rear-left", "rear-right"] });
    expect(alerts.filter((a) => a.kind === "duplicate")).toHaveLength(1);
  });

  it("signale une vue douteuse seulement si l'IA est sûre d'elle", () => {
    const sure = reviewPhotos(views, [photo("p1", "front-left", A, { aiView: "rear-left", aiConfidence: 0.9 })]);
    expect(sure).toContainEqual({ kind: "wrong-view", photoId: "p1", view: "front-left", detected: "rear-left" });
    const unsure = reviewPhotos(views, [photo("p1", "front-left", A, { aiView: "rear-left", aiConfidence: 0.5 })]);
    expect(unsure.some((a) => a.kind === "wrong-view")).toBe(false);
  });

  it("ne confond pas deux vues de la même famille", () => {
    const alerts = reviewPhotos(views, [photo("p1", "dash-1", A, { aiView: "dash-2", aiConfidence: 0.95 })]);
    expect(alerts.some((a) => a.kind === "wrong-view")).toBe(false);
  });

  it("remonte l'avertissement de qualité", () => {
    const alerts = reviewPhotos(views, [photo("p1", "seats-front", H(1), { aiWarning: "photo floue" })]);
    expect(alerts).toContainEqual({ kind: "quality", photoId: "p1", view: "seats-front", message: "photo floue" });
  });
});

describe("nextView", () => {
  it("suit l'ordre du garage en sautant les vues faites ou passées", () => {
    expect(nextView(views, [])?.id).toBe("front-left");
    expect(nextView(views, ["front-left", "front-right"])?.id).toBe("rear-left");
    expect(nextView(views, views.slice(0, 8).map((v) => v.id), ["free-1"])?.id).toBe("free-2");
    expect(nextView(views, views.map((v) => v.id))).toBeNull();
  });
});

describe("alertText", () => {
  it("parle au vendeur avec les libellés du garage", () => {
    const label = (id: string | null) => views.find((v) => v.id === id)?.label ?? "Photo";
    expect(alertText({ kind: "missing", view: "rear-right" }, label)).toBe("Il manque la vue « Arrière droit ».");
    expect(alertText({ kind: "duplicate", photoIds: ["a", "b"], views: ["rear-left", "free-1"] }, label)).toBe(
      "« Arrière gauche » et « Photo libre » semblent être la même photo.",
    );
  });
});
