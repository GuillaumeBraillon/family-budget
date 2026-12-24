import { eachWeekOfInterval, endOfMonth, getDate, getDaysInMonth, startOfMonth } from "date-fns";
import type { AppSettings } from "../types";

/** Période d'un mois : premier et dernier jour inclus */
export interface MonthPeriod {
  start: number;
  end: number;
}

export type PeriodSettings = Pick<AppSettings, "period_type" | "period_value">;

/**
 * Découpe le mois de `date` en périodes selon les réglages :
 * - FIXED_DAYS : périodes de N jours, la dernière étant plus courte si besoin (29 au 31) ;
 * - CALENDAR_WEEKS : semaines du lundi au dimanche ;
 * - CUSTOM_SPLIT : N parts, la dernière prenant les jours restants.
 */
export const getMonthPeriods = (date: Date, settings: PeriodSettings): MonthPeriod[] => {
  const daysInMonth = getDaysInMonth(date);
  const type = settings.period_type || "FIXED_DAYS";
  // Au moins 1 jour : une valeur négative (saisie en cours) ferait boucler le découpage sans fin
  const value = Math.max(1, Math.floor(settings.period_value || 7));

  if (type === "CALENDAR_WEEKS") {
    const monthStart = startOfMonth(date);
    const monthEnd = endOfMonth(date);
    return eachWeekOfInterval({ start: monthStart, end: monthEnd }, { weekStartsOn: 1 }).map((weekStart) => {
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      return { start: getDate(weekStart < monthStart ? monthStart : weekStart), end: getDate(weekEnd > monthEnd ? monthEnd : weekEnd) };
    });
  }

  const periods: MonthPeriod[] = [];
  if (type === "CUSTOM_SPLIT") {
    const parts = Math.max(1, Math.min(daysInMonth, value));
    const daysPerPart = Math.floor(daysInMonth / parts);
    for (let i = 0; i < parts; i++) {
      periods.push({ start: i * daysPerPart + 1, end: i === parts - 1 ? daysInMonth : (i + 1) * daysPerPart });
    }
    return periods;
  }

  for (let start = 1; start <= daysInMonth; start += value) {
    periods.push({ start, end: Math.min(start + value - 1, daysInMonth) });
  }
  return periods;
};

/** Numéro (à partir de 1) de la période qui contient le jour de `date`. */
export const getPeriodNumber = (date: Date, settings: PeriodSettings): number => {
  const day = date.getDate();
  const index = getMonthPeriods(date, settings).findIndex((period) => day >= period.start && day <= period.end);
  return Math.max(0, index) + 1;
};
