import { describe, expect, it } from "vitest";
import { isFullyLive, parseEnv, resolveServices } from "./env";

describe("resolveServices", () => {
  it("passe tout en démo quand aucune clé n'est fournie", () => {
    const s = resolveServices(parseEnv({}));
    expect(s.plate).toBe("demo");
    expect(s.ai).toBe("demo");
    expect(s.storage).toBe("demo");
    expect(s.queue).toBe("memory");
    expect(isFullyLive(s)).toBe(false);
  });

  it("active un service dès que sa clé est présente", () => {
    const s = resolveServices(parseEnv({ IMMATAPI_USERNAME: "x", PHOTOROOM_API_KEY: "y" }));
    expect(s.plate).toBe("live");
    expect(s.backgroundRemoval).toBe("live");
    expect(s.ai).toBe("demo");
  });

  it("ignore les valeurs vides", () => {
    const s = resolveServices(parseEnv({ ANTHROPIC_API_KEY: "  " }));
    expect(s.ai).toBe("demo");
  });

  it("DEMO_MODE=true force la démo même avec des clés", () => {
    const s = resolveServices(parseEnv({ DEMO_MODE: "true", APIPLAQUE_TOKEN: "x", REDIS_URL: "redis://r" }));
    expect(s.plate).toBe("demo");
    expect(s.queue).toBe("redis");
  });
});
