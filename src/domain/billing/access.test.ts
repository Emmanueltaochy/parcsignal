import { describe, expect, it } from "vitest";
import { accessFor, can, formatEur as fmt, priceWithVatCents, vatRate } from "./access";

const now = new Date("2026-12-07T10:00:00Z");
const days = (n: number) => new Date(now.getTime() + n * 86_400_000);

describe("accès selon l'abonnement", () => {
  it("essai en cours : fonctions Pro, jours restants", () => {
    const a = accessFor({ plan: "DECOUVERTE", status: "trialing", trialEndsAt: days(3.5) }, now);
    expect(a).toMatchObject({ ok: true, plan: "PRO", trial: true, trialDaysLeft: 4 });
    expect(can.publish(a)).toBe(true);
  });
  it("essai terminé sans carte : plus de création de supports", () => {
    expect(accessFor({ plan: "PRO", status: "trialing", trialEndsAt: days(-1) }, now)).toMatchObject({ ok: false, reason: "trial-ended" });
  });
  it("Découverte payée : pas de publication automatique ni de vidéo", () => {
    const a = accessFor({ plan: "DECOUVERTE", status: "active", trialEndsAt: null }, now);
    expect(a.ok).toBe(true);
    expect(can.publish(a)).toBe(false);
    expect(can.video(a)).toBe(false);
  });
  it("paiement en retard : on continue avec un avertissement ; impayé ou résilié : bloqué", () => {
    expect(accessFor({ plan: "PRO", status: "past_due", trialEndsAt: null }, now)).toMatchObject({ ok: true, warning: "past_due" });
    expect(accessFor({ plan: "PRO", status: "unpaid", trialEndsAt: null }, now)).toMatchObject({ ok: false, reason: "unpaid" });
    expect(accessFor({ plan: "PRO", status: "canceled", trialEndsAt: null }, now)).toMatchObject({ ok: false, reason: "canceled" });
  });
  it("Parc : 3 utilisateurs", () => {
    expect(can.seats(accessFor({ plan: "PARC", status: "active", trialEndsAt: null }, now))).toBe(3);
  });
});

describe("TVA", () => {
  it("La Réunion 8,5 %, métropole 20 %, Mayotte 0 %", () => {
    expect([vatRate("RE"), vatRate("FR"), vatRate("YT")]).toEqual([8.5, 20, 0]);
  });
  it("prix TTC des formules à La Réunion", () => {
    const formatEur = (c: number) => fmt(c).replace(/\s/g, " ");
    expect(formatEur(priceWithVatCents("DECOUVERTE", "RE"))).toBe("64,02 €");
    expect(formatEur(priceWithVatCents("PRO", "RE"))).toBe("161,67 €");
    expect(formatEur(priceWithVatCents("PARC", "RE"))).toBe("270,17 €");
    expect(formatEur(priceWithVatCents("PRO", "FR"))).toBe("178,80 €");
  });
});
