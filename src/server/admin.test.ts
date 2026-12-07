import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/session", () => ({ requireUserId: vi.fn() }));
const { isSuperAdminEmail } = await import("./admin");

describe("administrateurs", () => {
  it("liste d'e-mails, casse et espaces ignorés", () => {
    expect(isSuperAdminEmail("Ops@Taochy.re", " ops@taochy.re , autre@x.fr")).toBe(true);
    expect(isSuperAdminEmail("vendeur@garage.re", "ops@taochy.re")).toBe(false);
    expect(isSuperAdminEmail("ops@taochy.re", undefined)).toBe(false);
  });
});
