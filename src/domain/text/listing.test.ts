import { describe, expect, it } from "vitest";
import { normalizeTemplate, pilotGarageFacts, pilotRules } from "@/domain/garage/pilots";
import { publishedText, readGarage, readVehicle } from "../../../tests/unit/samples";
import { buildListing, checkEditedListing } from "./listing";
import { unknownVariables } from "./template";

const nad = readGarage("nadautos");
const pop = readGarage("popcar");
const nadInput = { template: normalizeTemplate("nad-autos", nad.gabarit_texte), rules: pilotRules(nad), garage: pilotGarageFacts(nad) };
const popInput = { template: normalizeTemplate("pop-car", pop.gabarit_texte), rules: pilotRules(pop), garage: pilotGarageFacts(pop) };

describe("textes publiés reproduits caractère pour caractère", () => {
  it.each(["clio", "troc", "i10"])("Nad Autos — %s", (car) => {
    const r = buildListing({ ...nadInput, vehicle: readVehicle(`nadautos/${car}`) });
    expect(r.missing).toEqual([]);
    expect(r.violations).toEqual([]);
    expect(r.text).toBe(publishedText(`nadautos/${car}/post-publie.txt`));
    expect(r.ok).toBe(true);
  });

  it("Pop Car — i10, avec l'accroche fournie par l'IA", () => {
    const r = buildListing({
      ...popInput,
      vehicle: readVehicle("popcar/i10"),
      ai: { accroche: "Petite citadine idéale pour la ville, économique et facile à garer !" },
    });
    expect(r.violations).toEqual([]);
    expect(r.text).toBe(publishedText("popcar/i10/post-publie.txt"));
  });

  it("Pop Car — sans accroche, le texte n'est pas publiable", () => {
    const r = buildListing({ ...popInput, vehicle: readVehicle("popcar/i10") });
    expect(r.missing).toEqual(["accroche"]);
    expect(r.ok).toBe(false);
  });

  it("les gabarits pilotes n'utilisent que des variables connues", () => {
    expect(unknownVariables(nadInput.template)).toEqual([]);
    expect(unknownVariables(popInput.template)).toEqual([]);
  });
});

describe("règles Nad Autos", () => {
  const vehicle = readVehicle("nadautos/clio");

  it.each([
    "Reprise possible",
    "REPRISE POSSIBLE",
    "reprise de votre véhicule",
    "Reprises acceptées",
    "Rèprise",
  ])("refuse « %s »", (phrase) => {
    const base = buildListing({ ...nadInput, vehicle }).text;
    const { violations, ok } = checkEditedListing(`${base}\n${phrase}`, { ...nadInput, vehicle });
    expect(ok).toBe(false);
    expect(violations[0]?.match?.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")).toMatch(/^reprises?$/);
  });

  it("ne confond pas « reprise » avec un mot qui la contient", () => {
    const { ok } = checkEditedListing(
      buildListing({ ...nadInput, vehicle }).text + "\nEntreprise familiale",
      { ...nadInput, vehicle },
    );
    expect(ok).toBe(true);
  });

  it("refuse toute mention de garantie", () => {
    const { violations } = checkEditedListing("Garantie 3 mois", { ...nadInput, vehicle });
    expect(violations.map((v) => v.message)).toContain("Expression interdite : « garantie »");
  });

  it("prix barré : « 💰 33 900 € au lieu de 37 900 € »", () => {
    const r = buildListing({
      ...nadInput,
      vehicle: { ...vehicle, priceCents: 3_390_000, strikePriceCents: 3_790_000 },
    });
    expect(r.text).toContain("\n💰 33 900 € au lieu de 37 900 €\n");
    expect(r.text).not.toContain("💰 33 900 €\n");
    expect(r.ok).toBe(true);
  });

  it("prix barré : une ligne prix modifiée à la main est signalée", () => {
    const v = { ...vehicle, priceCents: 3_390_000, strikePriceCents: 3_790_000 };
    const text = buildListing({ ...nadInput, vehicle: v }).text.replace("au lieu de", "au lieu des");
    expect(checkEditedListing(text, { ...nadInput, vehicle: v }).ok).toBe(false);
  });
});

describe("règles Pop Car", () => {
  const vehicle = readVehicle("popcar/i10");
  const ctx = { ...popInput, vehicle };
  const text = buildListing({ ...popInput, vehicle, ai: { accroche: "Idéale en ville !" } }).text;

  it("« kilométrage garanti » est autorisé, « garantie » ne l'est pas", () => {
    expect(text).toContain("kilométrage garanti");
    expect(checkEditedListing(text, ctx).ok).toBe(true);
    expect(checkEditedListing(`${text}\nGarantie 6 mois`, ctx).ok).toBe(false);
    expect(checkEditedListing(`${text}\nExtension de garantie possible`, ctx).ok).toBe(false);
  });

  it("jamais « Waze »", () => {
    expect(checkEditedListing(`${text}\n📍 Waze : POP CAR`, ctx).ok).toBe(false);
  });

  it("une mention obligatoire supprimée est signalée", () => {
    const edited = text.replace("✅ Révision et contrôle technique OK\n", "");
    const { violations } = checkEditedListing(edited, ctx);
    expect(violations).toHaveLength(1);
    expect(violations[0]!.kind).toBe("REQUIRED_PHRASE");
  });

  it("une accroche IA qui parle de reprise est refusée", () => {
    const r = buildListing({ ...popInput, vehicle, ai: { accroche: "Reprise de votre ancien véhicule !" } });
    expect(r.ok).toBe(false);
  });
});
