/**
 * Styles de bannière proposés au vendeur. « Signature » est le gabarit propre au garage
 * (reproduit d'après ses visuels) ; les quatre autres sont construits à partir de son logo
 * et de ses couleurs. Le vendeur choisit VO par VO, avec un style par défaut pour le garage.
 */
export const BANNER_STYLES = [
  { id: "signature", name: "Signature", hint: "La bannière habituelle du garage" },
  { id: "epure", name: "Épuré", hint: "Fond clair, la voiture en grand" },
  { id: "impact", name: "Impact", hint: "Prix géant, bandeau en biais" },
  { id: "premium", name: "Premium", hint: "Fond sombre, finitions fines" },
  { id: "promo", name: "Promo", hint: "Pastille prix, atouts mis en avant" },
] as const;

export type BannerStyle = (typeof BANNER_STYLES)[number]["id"];

export function isBannerStyle(s: unknown): s is BannerStyle {
  return BANNER_STYLES.some((b) => b.id === s);
}

/** Style retenu pour un VO : le sien, sinon celui du garage, sinon « Signature ». */
export function resolveBannerStyle(vehicleStyle: string | null | undefined, garageStyle: string | null | undefined): BannerStyle {
  if (isBannerStyle(vehicleStyle)) return vehicleStyle;
  if (isBannerStyle(garageStyle)) return garageStyle;
  return "signature";
}

/** Formats de bannière d'un gabarit (Pop Car : paysage ; les autres : 4:5 et carré). */
export function bannerVariants(templateSlug: string): ("4x5" | "1x1" | "landscape")[] {
  return templateSlug === "pop-car" ? ["landscape"] : ["4x5", "1x1"];
}

export const BANNER_SIZES = {
  "4x5": { w: 1080, h: 1350 },
  "1x1": { w: 1080, h: 1080 },
  landscape: { w: 1586, h: 992 },
} as const;
export type BannerVariant = keyof typeof BANNER_SIZES;
