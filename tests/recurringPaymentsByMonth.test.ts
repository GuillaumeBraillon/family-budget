import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useBeneficiaryData } from "../hooks/dashboard/useBeneficiaryData";
import { useDashboardData } from "../hooks/dashboard/useDashboardData";
import { getPaidItemMonthKey, groupRecurringPaymentsByMonth, isConfigActiveInMonth, parseInstanceId } from "../services/recurringInstances";
import { AccountType, type Account, type AppSettings, type ExpenseConfig, type IncomeConfig, type PaidItemDetails } from "../types";

const accounts: Account[] = [{ id: "acc-1", name: "Compte", type: AccountType.CHECKING, ownerId: "p1", currentBalance: 0 }];
const settings: AppSettings = { period_type: "FIXED_DAYS", period_value: 7, operations_sorting: [], accounts_sorting: [] };
const loyer: ExpenseConfig = { id: "cfg-loyer", label: "Loyer", amount: 850, category: "Logement", beneficiaryId: "p1", accountId: "acc-1", dayOfMonth: 5 };
const salaire: IncomeConfig = { ...loyer, id: "cfg-salaire", label: "Salaire", category: "Salaire", amount: 2000, isSalary: true };

const makePaid = (instanceId: string, paymentDate: string, amount: number, type: "EXPENSE" | "INCOME" = "EXPENSE"): PaidItemDetails => ({
  instanceId,
  paymentDate,
  amount,
  type,
  accountId: "acc-1",
  label: instanceId,
  category: type === "EXPENSE" ? "Logement" : "Salaire",
  beneficiaryAmounts: amount > 0 ? [{ beneficiaryId: "p1", amount }] : [],
  isVariable: false,
  isWaiting: false,
  isExtra: false,
});

const paidItems: Record<string, PaidItemDetails> = {
  "cfg-loyer-2025-12": makePaid("cfg-loyer-2025-12", "2026-01-03", 850),
  "cfg-loyer-2026-01": makePaid("cfg-loyer-2026-01", "2026-02-02", 800),
  "cfg-loyer-2026-02": makePaid("cfg-loyer-2026-02", "2026-02-05", 850),
  "cfg-salaire-2026-02": makePaid("cfg-salaire-2026-02", "2026-01-30", 2000, "INCOME"),
};

describe("recurringInstances", () => {
  it("découpe un identifiant d'instance, même si celui de la règle contient des tirets", () => {
    expect(parseInstanceId("cfg-loyer-2026-01")).toEqual({ configId: "cfg-loyer", monthKey: "2026-01" });
    expect(parseInstanceId("var_123")).toBeNull();
  });

  it("rattache au mois du paiement, sauf une échéance non payée (0 €)", () => {
    expect(getPaidItemMonthKey(makePaid("cfg-loyer-2026-01", "2026-02-02", 800))).toBe("2026-02");
    expect(getPaidItemMonthKey(makePaid("cfg-loyer-2026-01", "2026-02-02", 0))).toBe("2026-01");
  });

  it("ignore les opérations variables, en attente, non payées et les virements internes", () => {
    const byMonth = groupRecurringPaymentsByMonth([loyer], [], {
      ...paidItems,
      variable: { ...makePaid("cfg-loyer-2026-03", "2026-02-01", 5), isVariable: true },
      attente: { ...makePaid("cfg-loyer-2026-04", "2026-02-01", 5), isWaiting: true },
      zero: makePaid("cfg-loyer-2026-05", "2026-05-01", 0),
      interne: { ...makePaid("cfg-virement-2026-02", "2026-02-01", 5), category: "Virement Interne" },
    });
    expect(byMonth.get("2026-02")?.map((p) => p.paid.instanceId)).toEqual(["cfg-loyer-2026-01", "cfg-loyer-2026-02"]);
    expect(byMonth.has("2026-05")).toBe(false);
  });

  it("garde le compte et la catégorie du paiement, complétés par la règle s'ils manquent", () => {
    const [payment] =
      groupRecurringPaymentsByMonth([loyer], [], {
        a: { ...makePaid("cfg-loyer-2026-02", "2026-02-05", 850), accountId: "acc-2", category: "", beneficiaryAmounts: [] },
      }).get("2026-02") ?? [];
    expect(payment).toMatchObject({ accountId: "acc-2", category: "Logement", beneficiaryId: "p1" });
  });

  it("applique les dates de début et de fin d'une règle, chacune facultative", () => {
    expect(isConfigActiveInMonth({}, "2026-05")).toBe(true);
    expect(isConfigActiveInMonth({ startMonth: "2026-03", endMonth: "2026-04" }, "2026-02")).toBe(false);
    expect(isConfigActiveInMonth({ startMonth: "2026-03", endMonth: "2026-04" }, "2026-04")).toBe(true);
    expect(isConfigActiveInMonth({ endMonth: "2026-04" }, "2026-05")).toBe(false);
  });
});

describe("analyses annuelles : mois de la date de paiement", () => {
  it("gardent l'historique d'une règle supprimée", () => {
    const base = { accounts, configs: [], incomeConfigs: [], variableTransactions: [], categories: [], selectedYear: 2026 };
    const items = { ...paidItems, "cfg-salaire-2026-02": { ...makePaid("cfg-salaire-2026-02", "2026-01-30", 2000, "INCOME"), isSalary: true } };
    const dashboard = renderHook(() => useDashboardData({ ...base, paidItems: items, settings })).result.current;
    expect(dashboard.globalMonthlyData.find((m) => m.monthIndex === 0)).toMatchObject({ salaries: 2000, expenses: 850 });
    expect(dashboard.annualData.find((m) => m.monthIndex === 1)?.totals.expenses).toBe(1650);

    const people = [{ id: "p1", name: "Alex" }];
    const beneficiaries = renderHook(() => useBeneficiaryData({ ...base, people, paidItems: items })).result.current;
    expect(beneficiaries.find((m) => m.monthIndex === 0)?.totals).toMatchObject({ income: 2000, expenses: 850 });
  });

  it("tableau de bord : totaux mensuels et détail par période", () => {
    const { result } = renderHook(() =>
      useDashboardData({
        accounts,
        configs: [loyer],
        incomeConfigs: [salaire],
        paidItems,
        variableTransactions: [],
        settings,
        categories: [],
        selectedYear: 2026,
      })
    );
    const month = (index: number) => result.current.globalMonthlyData.find((m) => m.monthIndex === index);
    expect(month(0)).toMatchObject({ salaries: 2000, expenses: 850 });
    expect(month(1)).toMatchObject({ salaries: 0, expenses: 1650 });
    expect(month(2)).toMatchObject({ expenses: 0 });
  });

  it("découpe les semaines calendaires comme la vue Opérations", () => {
    const calendar: AppSettings = { ...settings, period_type: "CALENDAR_WEEKS" };
    const { result } = renderHook(() =>
      useDashboardData({
        accounts,
        configs: [],
        incomeConfigs: [],
        paidItems: { a: makePaid("cfg-loyer-2026-12", "2026-12-07", 850) },
        variableTransactions: [],
        settings: calendar,
        categories: [],
        selectedYear: 2026,
      })
    );
    const december = result.current.annualData.find((m) => m.monthIndex === 11)?.periods ?? [];
    expect(december.map(({ period }) => `${period.id}:${period.start}-${period.end}`)).toEqual(["1:1-6", "2:7-13", "3:14-20", "4:21-27", "5:28-31"]);
    // Lundi 7 décembre : deuxième semaine, et non la première (blocs de 7 jours)
    expect(december.map(({ expenses }) => expenses.total)).toEqual([0, 850, 0, 0, 0]);
  });

  it("par bénéficiaire", () => {
    const { result } = renderHook(() =>
      useBeneficiaryData({
        people: [{ id: "p1", name: "Alex" }],
        accounts,
        configs: [loyer],
        incomeConfigs: [salaire],
        paidItems,
        variableTransactions: [],
        categories: [],
        selectedYear: 2026,
      })
    );
    const totals = (index: number) => result.current.find((m) => m.monthIndex === index)?.totals;
    expect(totals(0)).toMatchObject({ income: 2000, expenses: 850 });
    expect(totals(1)).toMatchObject({ income: 0, expenses: 1650 });
  });
});
