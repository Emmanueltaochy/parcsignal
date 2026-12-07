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
});
