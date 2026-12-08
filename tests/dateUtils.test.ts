import { describe, it, expect, afterEach, vi } from "vitest";
import { parseLocalDate, toLocalISODate } from "../services/dateUtils";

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

describe("parseLocalDate", () => {
  afterEach(() => {
    process.env.TZ = originalTz;
  });

  it("lit une date calendaire en heure locale, même dans un fuseau négatif", () => {
    process.env.TZ = "America/New_York";
    const d = parseLocalDate("2026-03-01");
    expect(new Date("2026-03-01").getDate()).toBe(28); // l'ancien parsing (UTC minuit)
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 1, 0]);
  });

  it("accepte un horodatage en ne gardant que la date", () => {
    const d = parseLocalDate("2026-12-31T23:59:00Z");
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 31]);
  });

  it("renvoie une date invalide pour une chaîne non conforme", () => {
    expect(Number.isNaN(parseLocalDate("31/12/2026").getTime())).toBe(true);
    expect(Number.isNaN(parseLocalDate("").getTime())).toBe(true);
  });

  it("fait l'aller-retour avec toLocalISODate", () => {
    expect(toLocalISODate(parseLocalDate("2026-02-28"))).toBe("2026-02-28");
  });
});
