import React, { createContext, useContext } from "react";
import type { BudgetActions } from "../hooks/useBudget";

/**
 * Actions de `useBudget`, fournies une seule fois par App.tsx (P3-4) au lieu de passer de props en
 * props. Elles sont stables (`useCallback` / `useMemo` depuis 2.19.0) : la valeur du contexte ne
 * change pas quand les données sont rechargées, donc il ne provoque aucun rendu des composants qui
 * le lisent. Les données, elles, restent passées par props.
 */
const BudgetActionsContext = createContext<BudgetActions | undefined>(undefined);

export const BudgetActionsProvider: React.FC<{ actions: BudgetActions; children: React.ReactNode }> = ({ actions, children }) => (
  <BudgetActionsContext.Provider value={actions}>{children}</BudgetActionsContext.Provider>
);

/** Actions de `useBudget` (contrat `ActionResult`, voir hooks/budget/actionResult.ts). */
export const useBudgetActionsContext = (): BudgetActions => {
  const actions = useContext(BudgetActionsContext);
  if (!actions) throw new Error("useBudgetActionsContext must be used within BudgetActionsProvider");
  return actions;
};
