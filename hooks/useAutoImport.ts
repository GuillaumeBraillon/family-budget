import { useState, useEffect } from "react";
import { ViewState } from "../constants/navigation";
import type { ActionResult } from "./budget/actionResult";

type ImportResult = ActionResult<{ count?: number }>;

interface AutoImportActions {
  importLabels: () => Promise<ImportResult>;
  importVirLabels: () => Promise<ImportResult>;
}

const NOTHING_TO_IMPORT: ImportResult = { ok: true, data: { count: 0 } };

/**
 * Hook gérant l'import automatique des libellés lors de la navigation.
 */
export const useAutoImport = (currentView: ViewState, actions: AutoImportActions) => {
  const [pendingLabelImports, setPendingLabelImports] = useState<{ expense: boolean; income: boolean }>({ expense: false, income: false });
  const [autoImportToast, setAutoImportToast] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  useEffect(() => {
    // Si on n'est plus dans le planner et qu'il y a des imports en attente
    if (currentView === "planner") return;
    if (!pendingLabelImports.expense && !pendingLabelImports.income) return;

    const importsToRun = pendingLabelImports;

    const runAutoImportOnLeavePlanner = async () => {
      setPendingLabelImports({ expense: false, income: false });

      const [expenseResult, incomeResult] = await Promise.all([
        importsToRun.expense ? actions.importLabels() : Promise.resolve(NOTHING_TO_IMPORT),
        importsToRun.income ? actions.importVirLabels() : Promise.resolve(NOTHING_TO_IMPORT),
      ]);

      // Une erreur a déjà été affichée par l'action (modale d'erreur)
      if (!expenseResult.ok || !incomeResult.ok) return;

      const totalCount = (expenseResult.data.count ?? 0) + (incomeResult.data.count ?? 0);

      if (totalCount > 0) {
        setAutoImportToast({
          type: "success",
          message: `${totalCount} libellé${totalCount > 1 ? "s" : ""} importé${totalCount > 1 ? "s" : ""} automatiquement.`,
        });
      } else {
        setAutoImportToast({ type: "info", message: "Import auto: aucun nouveau libellé." });
      }
    };

    void runAutoImportOnLeavePlanner();
  }, [currentView, pendingLabelImports, actions]);

  return {
    pendingLabelImports,
    setPendingLabelImports,
    autoImportToast,
    setAutoImportToast,
  };
};
