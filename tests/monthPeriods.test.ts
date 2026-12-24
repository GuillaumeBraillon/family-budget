import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePeriodNavigation } from "../hooks/usePeriodNavigation";
import { getMonthPeriods, getPeriodNumber, type PeriodSettings } from "../services/monthPeriods";

const weeks: PeriodSettings = { period_type: "FIXED_DAYS", period_value: 7 };
const calendar: PeriodSettings = { period_type: "CALENDAR_WEEKS", period_value: 7 };
const halves: PeriodSettings = { period_type: "CUSTOM_SPLIT", period_value: 2 };
const december = (day: number) => new Date(2026, 11, day);
const ranges = (date: Date, settings: PeriodSettings) => getMonthPeriods(date, settings).map((p) => `${p.start}-${p.end}`);

describe("getMonthPeriods", () => {
  it("découpe selon les réglages", () => {
    expect(ranges(december(1), weeks)).toEqual(["1-7", "8-14", "15-21", "22-28", "29-31"]);
    expect(ranges(new Date(2026, 1, 1), weeks)).toEqual(["1-7", "8-14", "15-21", "22-28"]);
    expect(ranges(december(1), calendar)).toEqual(["1-6", "7-13", "14-20", "21-27", "28-31"]);
    expect(ranges(december(1), halves)).toEqual(["1-15", "16-31"]);
  });

  it("se termine même avec une valeur négative", () => {
    expect(getMonthPeriods(december(1), { period_type: "FIXED_DAYS", period_value: -5 })).toHaveLength(31);
    expect(ranges(december(1), { period_type: "CUSTOM_SPLIT", period_value: -5 })).toEqual(["1-31"]);
  });

  it("couvre chaque jour du mois une seule fois", () => {
    [weeks, calendar, halves, { period_type: "CUSTOM_SPLIT", period_value: 4 } as const, { period_type: "FIXED_DAYS", period_value: 10 } as const].forEach(
      (settings) => {
        const days = getMonthPeriods(december(1), settings).flatMap((p) => Array.from({ length: p.end - p.start + 1 }, (_, i) => p.start + i));
        expect(days).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
      }
    );
  });
});

describe("période ouverte au départ (M4)", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("est la 5e du 29 au 31 avec des périodes de 7 jours", () => {
    expect([28, 29, 31].map((day) => getPeriodNumber(december(day), weeks))).toEqual([4, 5, 5]);
    vi.setSystemTime(december(30));
    expect(renderHook(() => usePeriodNavigation(weeks)).result.current.activeWeek).toBe(5);
  });

  it("suit le découpage des réglages", () => {
    vi.setSystemTime(december(20));
    expect(renderHook(() => usePeriodNavigation(halves)).result.current.activeWeek).toBe(2);
    expect(renderHook(() => usePeriodNavigation(calendar)).result.current.activeWeek).toBe(3);
  });

  it("reste une période existante si le découpage change ou si le mois est plus court", () => {
    vi.setSystemTime(december(30));
    const { result, rerender } = renderHook(({ settings }) => usePeriodNavigation(settings), { initialProps: { settings: weeks } });
    rerender({ settings: halves });
    expect(result.current.activeWeek).toBe(2);
    rerender({ settings: weeks });
    act(() => result.current.setCurrentDate(new Date(2026, 1, 1)));
    expect(result.current.activeWeek).toBe(4);
  });
});
