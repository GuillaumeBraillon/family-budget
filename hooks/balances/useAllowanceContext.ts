import { useMemo } from "react";
import { PaidItemDetails, AppSettings, AllowanceContext, ExpenseConfig, IncomeConfig } from "../../types";
import { computePersonalBudgetMonths, getAllowancePerBeneficiary, toMonthKey } from "../../services/personalBudget";

export type UseAllowanceContextReturn = AllowanceContext;

interface UseAllowanceContextParams {
  currentDate: Date;
  paidItems: Record<string, PaidItemDetails>;
  personalBeneficiaryIds: string[];
  settings: AppSettings;
  configs: ExpenseConfig[];
  incomeConfigs: IncomeConfig[];
}

/**
 * Report du budget personnel au début du mois affiché : reste du mois précédent, cumulé
 * depuis janvier (voir `computePersonalBudgetMonths`, partagé avec la vue Analytics).
 */
export const useAllowanceContext = ({
  currentDate,
  paidItems,
  personalBeneficiaryIds,
  settings,
  configs,
  incomeConfigs,
}: UseAllowanceContextParams): UseAllowanceContextReturn => {
  return useMemo(() => {
    const allowancePerBeneficiary = getAllowancePerBeneficiary(settings);
    if (personalBeneficiaryIds.length === 0) {
      return {
        allowancePerBeneficiary,
        previousCarryoverTotal: 0,
        availableMonthlyAllowance: 0,
        carryoverByBeneficiary: {} as Record<string, number>,
      };
    }

    // Mois passés de l'année (janvier → mois précédent) : remise à zéro annuelle au 1er janvier.
    const pastMonths = computePersonalBudgetMonths({
      year: currentDate.getFullYear(),
      endMonthKey: toMonthKey(currentDate),
      paidItems,
      configs,
      incomeConfigs,
      personalBeneficiaryIds,
      allowancePerBeneficiary,
    });
    const lastMonth = pastMonths.at(-1);

    const carryoverByBeneficiary: Record<string, number> = {};
    personalBeneficiaryIds.forEach((id) => {
      carryoverByBeneficiary[id] = lastMonth?.byBeneficiary[id]?.remaining ?? 0;
    });

    const previousCarryoverTotal = personalBeneficiaryIds.reduce((sum, id) => sum + (carryoverByBeneficiary[id] || 0), 0);
    const availableMonthlyAllowance = personalBeneficiaryIds.length * allowancePerBeneficiary + previousCarryoverTotal;

    return {
      allowancePerBeneficiary,
      previousCarryoverTotal,
      availableMonthlyAllowance,
      carryoverByBeneficiary,
    };
  }, [currentDate, paidItems, personalBeneficiaryIds, settings, configs, incomeConfigs]);
};

export default useAllowanceContext;
