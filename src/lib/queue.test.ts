import { describe, expect, it, vi } from "vitest";
import { MemoryQueue, type HandlerMap } from "./queue";

describe("MemoryQueue", () => {
  it("exécute la tâche et réessaie en cas d'échec", async () => {
    const ping = vi.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValue({ ok: true });
    const q = new MemoryQueue(async () => ({ ping }) as unknown as HandlerMap);
    await q.add("ping", { at: "now" }, { attempts: 2 });
    await vi.waitFor(() => expect(ping).toHaveBeenCalledTimes(2));
    await q.close();
  });

  it("respecte le délai", async () => {
    vi.useFakeTimers();
    const ping = vi.fn().mockResolvedValue(undefined);
    const q = new MemoryQueue(async () => ({ ping }) as unknown as HandlerMap);
    await q.add("ping", { at: "now" }, { delayMs: 60_000 });
    await vi.advanceTimersByTimeAsync(59_000);
    expect(ping).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(ping).toHaveBeenCalledOnce();
    vi.useRealTimers();
    await q.close();
  });

  it("délai de plusieurs mois : ne part pas en avance (débordement de setTimeout)", async () => {
    vi.useFakeTimers();
    const ping = vi.fn().mockResolvedValue(undefined);
    const q = new MemoryQueue(async () => ({ ping }) as unknown as HandlerMap);
    const ninetyDays = 90 * 24 * 3600_000;
    await q.add("ping", { at: "now" }, { delayMs: ninetyDays });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(ping).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(ninetyDays - 2_000);
    expect(ping).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(ping).toHaveBeenCalledOnce();
    vi.useRealTimers();
    await q.close();
  });
});
