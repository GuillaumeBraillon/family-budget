import { describe, it, expect, afterEach, vi } from "vitest";
import { toLocalISODate } from "../services/dateUtils";

const originalTz = process.env.TZ;

describe("toLocalISODate", () => {
  afterEach(() => {
    vi.useRealTimers();
    process.env.TZ = originalTz;
  });

  it("formate une date locale avec zéros", () => {
    expect(toLocalISODate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("donne le jour local, pas le jour UTC, juste après minuit à Paris", () => {
    process.env.TZ = "Europe/Paris";
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-31T23:30:00Z")); // 1er février, 00h30 à Paris

    expect(new Date().toISOString().slice(0, 10)).toBe("2026-01-31"); // l'ancien calcul (UTC)
    expect(toLocalISODate()).toBe("2026-02-01");
  });
});
