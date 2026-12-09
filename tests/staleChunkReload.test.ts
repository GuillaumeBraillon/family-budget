import { describe, it, expect, vi } from "vitest";
import { reloadOnceForStaleChunk, RELOAD_GUARD_KEY, RELOAD_GUARD_MS } from "../services/staleChunkReload";

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), data };
};

describe("reloadOnceForStaleChunk", () => {
  it("recharge la page et mémorise l'heure du rechargement", () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    expect(reloadOnceForStaleChunk({ storage, reload, now: () => 50_000 })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(storage.data.get(RELOAD_GUARD_KEY)).toBe("50000");
  });

  it("ne recharge pas en boucle si l'échec se répète juste après", () => {
    const storage = memoryStorage({ [RELOAD_GUARD_KEY]: "50000" });
    const reload = vi.fn();
    expect(reloadOnceForStaleChunk({ storage, reload, now: () => 50_000 + RELOAD_GUARD_MS - 1 })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(reloadOnceForStaleChunk({ storage, reload, now: () => 50_000 + RELOAD_GUARD_MS })).toBe(true);
  });

  it("ne recharge pas si le stockage de session est indisponible", () => {
    const reload = vi.fn();
    const storage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: vi.fn(),
    };
    expect(reloadOnceForStaleChunk({ storage, reload, now: () => 1 })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
