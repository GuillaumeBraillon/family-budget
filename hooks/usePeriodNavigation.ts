import { useState } from "react";
import { getMonthPeriods, getPeriodNumber, type PeriodSettings } from "../services/monthPeriods";

export interface PeriodNavigationState {
  currentDate: Date;
  scope: "MONTH" | "PERIOD";
  activeWeek: number;
  setCurrentDate: (date: Date) => void;
  setScope: (scope: "MONTH" | "PERIOD") => void;
  setActiveWeek: (week: number) => void;
  handlePrevMonth: () => void;
  handleNextMonth: () => void;
}

/**
 * Hook de gestion de la navigation de période (mois + scope + semaine active).
 *
 * @description
 * Centralise l'état de navigation partagé entre les vues Dashboard, Balances et Operations.
 * Doit être instancié une seule fois (via PeriodNavigationContext) pour que l'état persiste
 * lors des changements de vue.
 *
 * La période ouverte au départ est celle qui contient aujourd'hui, selon le découpage des réglages.
 *
 * @param settings - Réglages déjà chargés (`period_type`, `period_value`)
 * @returns {PeriodNavigationState} État et handlers de navigation
 */
export const usePeriodNavigation = (settings: PeriodSettings): PeriodNavigationState => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [scope, setScope] = useState<"MONTH" | "PERIOD">("MONTH");
  const [selectedWeek, setActiveWeek] = useState(() => getPeriodNumber(new Date(), settings));
  // Un réglage modifié entre-temps peut donner moins de périodes que le numéro choisi
  const activeWeek = Math.min(selectedWeek, getMonthPeriods(currentDate, settings).length);

  const handlePrevMonth = () => {
    setCurrentDate((d) => {
      const next = new Date(d);
      next.setDate(1);
      next.setMonth(next.getMonth() - 1);
      return next;
    });
    setActiveWeek(1);
  };

  const handleNextMonth = () => {
    setCurrentDate((d) => {
      const next = new Date(d);
      next.setDate(1);
      next.setMonth(next.getMonth() + 1);
      return next;
    });
    setActiveWeek(1);
  };

  return { currentDate, setCurrentDate, scope, setScope, activeWeek, setActiveWeek, handlePrevMonth, handleNextMonth };
};
