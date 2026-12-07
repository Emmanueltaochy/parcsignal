import { describe, expect, it } from "vitest";
import { parseReunionLocal, planPublications, retryDelayMs } from "./plan";

describe("planification des publications", () => {
  const at = new Date("2026-12-08T14:30:00Z");
  it("Instagram + Facebook : carrousels à l'heure, stories 3 min après", () => {
    const p = planPublications({ channels: { instagram: true, facebook: true }, storyDelayMinutes: 3 }, at);
    expect(p.map((x) => x.channel)).toEqual(["INSTAGRAM_FEED", "INSTAGRAM_STORY", "FACEBOOK_FEED", "FACEBOOK_STORY"]);
    expect(p[1]!.scheduledAt.toISOString()).toBe("2026-12-08T14:33:00.000Z");
  });
  it("Pop Car : Facebook seulement", () => {
    const p = planPublications({ channels: { instagram: false, facebook: true }, storyDelayMinutes: 3 }, at);
    expect(p.map((x) => x.channel)).toEqual(["FACEBOOK_FEED", "FACEBOOK_STORY"]);
  });
  it("heure saisie à La Réunion (UTC+4)", () => {
    expect(parseReunionLocal("2026-12-08T18:30")!.toISOString()).toBe("2026-12-08T14:30:00.000Z");
    expect(parseReunionLocal("demain")).toBeNull();
  });
  it("trois essais espacés puis abandon", () => {
    expect([1, 2, 3, 4].map(retryDelayMs)).toEqual([60_000, 300_000, 900_000, null]);
  });
});
