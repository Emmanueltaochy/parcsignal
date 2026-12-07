import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { metaErrorFromResponse } = await import("./graph");

describe("erreurs Meta", () => {
  it("jeton expiré : reconnexion demandée, pas de nouvel essai", () => {
    const e = metaErrorFromResponse(400, { error: { code: 190, message: "Error validating access token" } });
    expect(e.authProblem).toBe(true);
    expect(e.transient).toBe(false);
    expect(e.message).toMatch(/reconnectez Facebook/);
  });
  it("limite de débit ou panne : nouvel essai", () => {
    expect(metaErrorFromResponse(400, { error: { code: 4 } }).transient).toBe(true);
    expect(metaErrorFromResponse(503, {}).transient).toBe(true);
  });
  it("refus définitif : message de Meta repris", () => {
    const e = metaErrorFromResponse(400, { error: { code: 100, error_user_msg: "Image trop petite" } });
    expect(e.transient).toBe(false);
    expect(e.message).toBe("Facebook a refusé la publication : Image trop petite.");
  });
});
