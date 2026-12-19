/**
 * Parrainage entre garages.
 * - Le filleul paie 10 % de moins pendant ses 12 premiers mois (coupon Stripe).
 * - Le parrain touche 20 % de ce que paie le filleul (HT, après remise), sur ses 12 premières
 *   factures payées, versés sur son compte bancaire par Stripe Connect.
 */
export const REFERRAL = {
  /** Part du montant HT payé par le filleul reversée au parrain. */
  commissionRate: 0.2,
  /** Nombre de factures payées du filleul qui donnent droit à commission. */
  commissionMonths: 12,
  /** Remise du filleul, en pourcentage, et sa durée en mois. */
  refereeDiscountPercent: 10,
  refereeDiscountMonths: 12,
  /** Durée de validité du lien cliqué (cookie), en jours. */
  cookieDays: 60,
} as const;

/** Commission en centimes, arrondie au centime inférieur : jamais plus que la part promise. */
export function commissionCents(baseCents: number): number {
  if (!Number.isFinite(baseCents) || baseCents <= 0) return 0;
  return Math.floor(baseCents * REFERRAL.commissionRate);
}

/** La facture ouvre-t-elle droit à commission ? `alreadyCounted` : commissions déjà créées pour ce filleul. */
export function earnsCommission(alreadyCounted: number, baseCents: number): boolean {
  return alreadyCounted < REFERRAL.commissionMonths && commissionCents(baseCents) > 0;
}

/** « 2026-12 » : mois de la facture, dans le fuseau du garage. */
export function periodOf(date: Date, timeZone = "Indian/Reunion"): string {
  const parts = new Intl.DateTimeFormat("fr-FR", { timeZone, year: "numeric", month: "2-digit" }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  return `${y}-${m}`;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I : se dicte au téléphone

/** Code de parrainage lisible : début du nom du garage + 4 caractères tirés au sort (« NADAUT-7K3P »). */
export function makeReferralCode(garageName: string, random: () => number = Math.random): string {
  const base =
    garageName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 6) || "GARAGE";
  const suffix = Array.from({ length: 4 }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join("");
  return `${base}-${suffix}`;
}

/** Nettoie un code saisi ou venu d'un lien ; null s'il n'a pas la bonne forme. */
export function cleanReferralCode(input: string | null | undefined): string | null {
  const code = (input ?? "").trim().toUpperCase();
  return /^[A-Z0-9]{1,6}-[A-Z0-9]{4}$/.test(code) ? code : null;
}

/** 1234 → « 12,34 € ». */
export function formatCents(cents: number): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
}
