import { describe, expect, it, vi } from "vitest";
import { retryableMemo } from "@/lib/store";

describe("retryableMemo", () => {
  it("shares one run across concurrent callers and caches success", async () => {
    const job = vi.fn(async () => 42);
    const run = retryableMemo(job);
    await expect(Promise.all([run(), run()])).resolves.toEqual([42, 42]);
    await expect(run()).resolves.toBe(42);
    expect(job).toHaveBeenCalledTimes(1);
  });

  it("clears the memo after a rejection so the next call retries", async () => {
    // Regression: a memoized rejected seed check failed every later
    // portal request on the instance; Retry never recovered.
    let attempts = 0;
    const run = retryableMemo(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("cold connection");
      return "ok";
    });
    await expect(run()).rejects.toThrow("cold connection");
    await expect(run()).resolves.toBe("ok");
    expect(attempts).toBe(2);
  });
});
