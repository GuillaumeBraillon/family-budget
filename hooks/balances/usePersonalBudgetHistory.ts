import { useMemo, useState } from "react";
import { Account, AppSettings, ExpenseConfig, IncomeConfig, PaidItemDetails, Person } from "../../types";
import {
  computePersonalBudgetMonths,
  getAllowancePerBeneficiary,
  getPersonalBeneficiaryIds,
  getPersonalBudgetHistoryEndMonthKey,
  PersonalBudgetMonth,
  toMonthKey,
} from "../../services/personalBudget";

export interface PersonalBudgetBeneficiary {
  id: string;
  name: string;
}

export interface UsePersonalBudgetHistoryReturn {
  beneficiaries: PersonalBudgetBeneficiary[];
  months: PersonalBudgetMonth[];
  allowancePerBeneficiary: number;
  /** Mois en cours (YYYY-MM), pour le signaler dans le tableau. */
  currentMonthKey: string;
}

interface Params {
  accounts: Account[];
  people: Person[];
  paidItems: Record<string, PaidItemDetails>;
  configs: ExpenseConfig[];
  incomeConfigs: IncomeConfig[];
  settings: AppSettings;
  year: number;
}

/**
 * Budget personnel mois par mois (Disponible / Dépenses / Reste) de chaque bénéficiaire pour une année :
 * version mensuelle de la carte « Budget personnel (Mensuel) », avec le même calcul du report.
 */
export const usePersonalBudgetHistory = ({ accounts, people, paidItems, configs, incomeConfigs, settings, year }: Params): UsePersonalBudgetHistoryReturn => {
  const [today] = useState(() => new Date());

  const beneficiaries = useMemo(
    () =>
      getPersonalBeneficiaryIds(accounts, people).flatMap((id) => {
        const person = people.find((candidate) => candidate.id === id);
        return person ? [{ id, name: person.name }] : [];
      }),
    [accounts, people]
  );

  const allowancePerBeneficiary = getAllowancePerBeneficiary(settings);

  const months = useMemo(() => {
    const endMonthKey = getPersonalBudgetHistoryEndMonthKey(year, today);
    if (!endMonthKey) return [];
    return computePersonalBudgetMonths({
      year,
      endMonthKey,
      paidItems,
      configs,
      incomeConfigs,
      personalBeneficiaryIds: beneficiaries.map((b) => b.id),
      allowancePerBeneficiary,
    });
  }, [year, today, paidItems, configs, incomeConfigs, beneficiaries, allowancePerBeneficiary]);

  return { beneficiaries, months, allowancePerBeneficiary, currentMonthKey: toMonthKey(today) };
};

export default usePersonalBudgetHistory;
