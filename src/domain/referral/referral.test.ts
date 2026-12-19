import { describe, expect, it } from "vitest";
import { cleanReferralCode, commissionCents, earnsCommission, formatCents, makeReferralCode, periodOf, REFERRAL } from "./referral";

describe("parrainage", () => {
  it("20 % du montant HT payé, arrondi au centime inférieur", () => {
    // Pro à 149 € HT avec −10 % filleul : 134,10 € payés → 26,82 € au parrain.
    expect(commissionCents(13410)).toBe(2682);
    expect(commissionCents(5999)).toBe(1199);
    expect(commissionCents(0)).toBe(0);
    expect(commissionCents(-500)).toBe(0);
  });

  it("12 factures payées au plus par filleul", () => {
    expect(earnsCommission(0, 13410)).toBe(true);
    expect(earnsCommission(REFERRAL.commissionMonths - 1, 13410)).toBe(true);
    expect(earnsCommission(REFERRAL.commissionMonths, 13410)).toBe(false);
    expect(earnsCommission(0, 0)).toBe(false); // facture d'essai à 0 €
  });

  it("mois de la facture dans le fuseau du garage", () => {
    // 31 décembre 22 h à Paris = 1er janvier à La Réunion.
    expect(periodOf(new Date("2026-12-31T21:30:00Z"), "Indian/Reunion")).toBe("2027-01");
    expect(periodOf(new Date("2026-12-31T21:30:00Z"), "Europe/Paris")).toBe("2026-12");
  });

  it("code lisible tiré du nom, et nettoyage", () => {
    const code = makeReferralCode("Nad Autos Réunion", () => 0);
    expect(code).toBe("NADAUT-AAAA");
    expect(makeReferralCode("Garage é", () => 0.99)).toMatch(/^GARAGE-[A-Z2-9]{4}$/);
    expect(makeReferralCode("!!!", () => 0)).toBe("GARAGE-AAAA");
    expect(cleanReferralCode(" nadaut-7k3p ")).toBe("NADAUT-7K3P");
    expect(cleanReferralCode("pas un code")).toBeNull();
    expect(cleanReferralCode(undefined)).toBeNull();
  });

  it("affiche les montants en euros", () => {
    expect(formatCents(2682).replace(/\s/g, " ")).toBe("26,82 €");
  });
});
