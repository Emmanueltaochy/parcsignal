import { describe, expect, it } from "vitest";
import { carJsonLd, filterStock, idFromParam, internationalNumber, parseFilters, readableOn, siteState, validateLead, vehicleParam, whatsappHref } from "./site";

const now = new Date("2026-12-18T10:00:00Z");
const day = 86_400_000;

describe("siteState", () => {
  const base = { onSite: true, validatedAt: now, status: "PUBLISHED" as const, soldAt: null };
  it("n'affiche rien sans validation ni choix du vendeur", () => {
    expect(siteState({ ...base, onSite: false }, now)).toBeNull();
    expect(siteState({ ...base, validatedAt: null }, now)).toBeNull();
    expect(siteState({ ...base, status: "DRAFT" }, now)).toBeNull();
  });
  it("disponible, réservé, vendu quelques jours puis retiré", () => {
    expect(siteState(base, now)).toBe("available");
    expect(siteState({ ...base, status: "RESERVED" }, now)).toBe("reserved");
    expect(siteState({ ...base, status: "SOLD", soldAt: new Date(now.getTime() - 2 * day) }, now)).toBe("sold");
    expect(siteState({ ...base, status: "SOLD", soldAt: new Date(now.getTime() - 8 * day) }, now)).toBeNull();
  });
});

describe("adresse d'une fiche", () => {
  it("lisible et réversible", () => {
    const p = vehicleParam({ id: "cmx1abc", make: "Peugeot", model: "208", engine: "1.2 PureTech 100", year: 2021 });
    expect(p).toBe("peugeot-208-1-2-puretech-100-2021-cmx1abc");
    expect(idFromParam(p)).toBe("cmx1abc");
    expect(idFromParam("cmx1abc")).toBe("cmx1abc");
  });
});

describe("numéros", () => {
  it("format international pour La Réunion", () => {
    expect(internationalNumber("0692 12 34 56")).toBe("262692123456");
    expect(internationalNumber("+262 692 12 34 56")).toBe("262692123456");
    expect(internationalNumber("")).toBeNull();
    expect(whatsappHref("0692123456", "Bonjour")).toContain("wa.me/262692123456");
  });
});

describe("filtres du stock", () => {
  const item = (over: Partial<Parameters<typeof filterStock>[0][number]> & { id: string }) => ({
    energy: "ESSENCE", gearbox: "MANUAL", priceCents: 1_000_000, mileage: 50_000, onSiteSince: now, state: "available" as const, ...over,
  });
  const items = [
    item({ id: "a", priceCents: 1_500_000 }),
    item({ id: "b", priceCents: 800_000, state: "sold" as never }),
    item({ id: "c", priceCents: 900_000, energy: "DIESEL" }),
  ];
  it("lit les paramètres d'adresse", () => {
    expect(parseFilters({ energie: "DIESEL", prix: "12000", tri: "prix-croissant" })).toEqual({ energy: "DIESEL", gearbox: undefined, maxPrice: 12000, sort: "price-asc" });
    expect(parseFilters({ prix: "abc" }).maxPrice).toBeUndefined();
  });
  it("filtre, trie et met les vendus en dernier", () => {
    expect(filterStock(items, { sort: "price-asc" }).map((v) => v.id)).toEqual(["c", "a", "b"]);
    expect(filterStock(items, { sort: "recent", energy: "DIESEL" }).map((v) => v.id)).toEqual(["c"]);
    expect(filterStock(items, { sort: "recent", maxPrice: 10_000 }).map((v) => v.id)).toEqual(["c", "b"]);
  });
});

describe("formulaire de contact", () => {
  const ok = { nom: "Jean", telephone: "0692 12 34 56", consentement: "oui" };
  it("accepte une demande complète", () => {
    expect(validateLead(ok)).toEqual({ ok: true, lead: { name: "Jean", phone: "0692 12 34 56", email: null, message: "" } });
  });
  it("refuse les robots et les demandes incomplètes", () => {
    expect(validateLead({ ...ok, site: "http://spam" })).toEqual({ ok: false, error: "spam" });
    expect(validateLead({ ...ok, nom: "" }).ok).toBe(false);
    expect(validateLead({ nom: "Jean", consentement: "oui" }).ok).toBe(false);
    expect(validateLead({ ...ok, telephone: "0692" }).ok).toBe(false);
    expect(validateLead({ ...ok, consentement: undefined }).ok).toBe(false);
    expect(validateLead({ nom: "Jean", email: "pas-un-mail", consentement: "oui" }).ok).toBe(false);
  });
});

describe("contraste et données structurées", () => {
  it("texte lisible sur la couleur du garage", () => {
    expect(readableOn("#ffffff")).toBe("#20252a");
    expect(readableOn("#c4f172")).toBe("#20252a");
    expect(readableOn("#1d2a5b")).toBe("#ffffff");
  });
  it("schema.org Car avec offre", () => {
    const ld = carJsonLd({
      url: "https://x/site/g/v",
      images: ["a.jpg"],
      garage: { name: "Nad Autos", city: "Saint-Pierre" },
      v: { make: "Renault", model: "Clio", year: 2022, mileage: 30000, priceCents: 1_299_000, energy: "ESSENCE", gearbox: "MANUAL" },
      state: "reserved",
    });
    expect(ld["@type"]).toBe("Car");
    expect(ld.fuelType).toBe("Gasoline");
    expect(ld.offers?.price).toBe("12990");
    expect(ld.offers?.availability).toBe("https://schema.org/LimitedAvailability");
  });
});
