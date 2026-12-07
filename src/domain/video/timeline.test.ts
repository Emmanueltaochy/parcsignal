import { describe, expect, it } from "vitest";
import { filterGraph, videoDuration } from "./timeline";

describe("montage vidéo", () => {
  it("durée : images moins les fondus", () => {
    expect(videoDuration(6)).toBeCloseTo(6 * 2.6 - 5 * 0.5);
    expect(videoDuration(1)).toBe(2.6);
  });
  it("fondus enchaînés aux bons instants", () => {
    const g = filterGraph(3);
    expect(g).toContain("[v0][v1]xfade=transition=fade:duration=0.5:offset=2.100[x1]");
    expect(g).toContain("[x1][v2]xfade=transition=fade:duration=0.5:offset=4.200[out]");
    expect(g.match(/zoompan/g)).toHaveLength(3);
  });
  it("une seule image : pas de fondu", () => {
    expect(filterGraph(1)).toMatch(/\[out\]$/);
    expect(filterGraph(1)).not.toContain("xfade");
  });
});
