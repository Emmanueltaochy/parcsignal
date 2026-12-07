import { describe, expect, it } from "vitest";
import { pickView, visualLabels } from "./labels";

const clio = {
  make: "RENAULT",
  model: "CLIO",
  engine: "TCe 90",
  trim: "Équilibre",
  year: 2022,
  firstRegistration: "2022-09-30",
  energy: "ESSENCE" as const,
  fiscalPower: 5,
  powerHp: 91,
  gearbox: "MANUAL" as const,
  gears: 6,
  seats: 5,
  mileage: 95128,
  priceCents: 1090000,
};

describe("visualLabels", () => {
  it("reprend les libellés de la bannière Clio de Nad Autos", () => {
    const l = visualLabels(clio);
    expect(l.title).toBe("RENAULT CLIO");
    expect(l.engine).toBe("TCe 90");
    expect(l.trim).toBe("Équilibre");
    expect(l.price).toBe("10 900 €");
    expect(l.km).toBe("95 128 km");
    expect(l.fiscalPower).toBe("5 CV");
    expect(l.gearboxPicto).toEqual({ value: "MANUELLE", caption: "BOÎTE (6 RAPPORTS)" });
    expect(l.storyFeatures).toBe("95 128 km  |  Essence  |  Manuelle  |  5 places");
    expect(l.storySubtitle).toBe("TCe 90 Équilibre • 2022");
  });

  it("i10 : modèle en minuscules, boîte sans nombre de rapports, pastilles Pop Car", () => {
    const l = visualLabels({ ...clio, make: "Hyundai", model: "i10", engine: "1.0 67", trim: "ECO Initia", gears: null, powerHp: 67, mileage: 95380, priceCents: 790000, firstRegistration: "2022-10-05" });
    expect(l.title).toBe("HYUNDAI i10");
    expect(l.gearboxPicto).toEqual({ value: "MANUELLE", caption: "BOÎTE" });
    expect(l.kmUpper).toBe("95 380 KM");
    expect(l.powerHp).toBe("67 CH");
    expect(l.firstRegistration).toBe("05/10/2022");
    expect(l.price).toBe("7 900 €");
  });

  it("finition absente (T-Roc) : pas de pastille", () => {
    expect(visualLabels({ ...clio, trim: null }).trim).toBeNull();
  });
});

describe("pickView", () => {
  it("applique les replis : avant droit manquant → avant gauche", () => {
    const photos = [{ view: "front-left" }, { view: "rear-left" }];
    expect(pickView(photos, ["front-right"])?.view).toBe("front-left");
    expect(pickView(photos, ["rear-right"])?.view).toBe("rear-left");
    expect(pickView(photos, ["dash-1"])).toBeNull();
  });
});
