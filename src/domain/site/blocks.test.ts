import { describe, expect, it } from "vitest";
import { PAGE_TEMPLATES, blockFromForm, cleanPageSlug, fillTokens, filledItems, parseBlocks, templateBlocks } from "./blocks";

describe("blocs des pages du site", () => {
  it("écarte ce qui sort du catalogue et borne les textes", () => {
    const blocks = parseBlocks([
      { id: "a", type: "hero", data: { title: "x".repeat(500), cta: "pirate", image: "../../etc/passwd" } },
      { id: "b", type: "script", data: {} },
      "n'importe quoi",
    ]);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]!.data.title).toHaveLength(90);
    expect(blocks[0]!.data.cta).toBe("stock");
    expect(blocks[0]!.data.image).toBe("");
  });

  it("lit le formulaire de l'éditeur, photos comprises, sans lignes vides", () => {
    const b = blockFromForm(
      "gallery",
      "g1",
      { title: "Le parc", "item.0.image": "garages/g/site/a.jpg", "item.0.caption": "Entrée", "item.1.caption": "" },
      { "item.1.image": "garages/g/site/b.jpg" },
    )!;
    expect(b.items).toEqual([
      { image: "garages/g/site/a.jpg", caption: "Entrée" },
      { image: "garages/g/site/b.jpg", caption: "" },
    ]);
    const removed = blockFromForm("hero", "h", { title: "T", image: "garages/g/site/a.jpg" }, { image: "" })!;
    expect(removed.data.image).toBe("");
  });

  it("modèles de départ valides", () => {
    for (const t of PAGE_TEMPLATES) expect(templateBlocks(t.id).length).toBe(t.blocks.length);
    const stats = templateBlocks("garage").find((b) => b.type === "stats")!;
    expect(filledItems(stats)).toHaveLength(3);
  });

  it("jetons et adresses", () => {
    expect(fillTokens("{stock} VO chez {garage} à {ville}", { stock: 12, garage: "Pop Car", city: "Le Port" })).toBe("12 VO chez Pop Car à Le Port");
    expect(cleanPageSlug("Financement & Crédit")).toBe("financement-credit");
    expect(cleanPageSlug("api")).toBeNull();
    expect(cleanPageSlug("cmx1abcdefghijklmnopqrstu")).toBeNull();
  });
});
