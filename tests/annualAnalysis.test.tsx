import { fireEvent, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnnualBeneficiaryAnalysis } from "../components/features/Analytics/charts/AnnualBeneficiaryAnalysis";
import { useBeneficiaryData } from "../hooks/dashboard/useBeneficiaryData";
import { useDashboardData } from "../hooks/dashboard/useDashboardData";
import {
  AccountType,
  type Account,
  type AppSettings,
  type CategoryDef,
  type IncomeConfig,
  type PaidItemDetails,
  type Person,
  type VariableTransaction,
} from "../types";

const accounts: Account[] = [
  { id: "courant", name: "Courant", type: AccountType.CHECKING, ownerId: "p1", currentBalance: 0 },
  { id: "livret", name: "Livret", type: AccountType.SAVINGS, ownerId: "p1", currentBalance: 0 },
];
const people: Person[] = [
  { id: "p2", name: "Zoé", displayOrder: 1 },
  { id: "p3", name: "Bob" },
  { id: "p1", name: "Alice" },
];
const settings: AppSettings = { period_type: "FIXED_DAYS", period_value: 10, operations_sorting: [], accounts_sorting: [] };
const categories = [
  { id: "c1", name: "Courses", type: "EXPENSE", subCategories: [] },
  { id: "c2", name: "Santé", type: "EXPENSE", subCategories: [] },
  { id: "c3", name: "Salaire", type: "INCOME", subCategories: [] },
] as unknown as CategoryDef[];

const operation = (id: string, type: "EXPENSE" | "INCOME", amount: number, extra: Partial<VariableTransaction> = {}): VariableTransaction => ({
  id,
  date: "2026-03-05",
  label: id,
  amount,
  category: type === "EXPENSE" ? "Courses" : "Autre Revenu",
  accountId: "courant",
  beneficiaryId: "p1",
  type,
  isWaiting: false,
  isExtra: false,
  ...extra,
});

const mutuelle: IncomeConfig = {
  id: "cfg-mutuelle",
  label: "Mutuelle",
  amount: 30,
  category: "Santé",
  beneficiaryId: "p1",
  accountId: "courant",
  dayOfMonth: 5,
};
const paidItems: Record<string, PaidItemDetails> = {
  "cfg-mutuelle-2026-03": {
    instanceId: "cfg-mutuelle-2026-03",
    paymentDate: "2026-03-05",
    amount: 30,
    type: "INCOME",
    accountId: "courant",
    label: "Mutuelle",
    category: "Santé",
    beneficiaryAmounts: [{ beneficiaryId: "p1", amount: 30 }],
    isVariable: false,
    isWaiting: false,
    isExtra: false,
  },
};

const compute = (variableTransactions: VariableTransaction[], paid: Record<string, PaidItemDetails> = {}) => {
  const shared = { accounts, configs: [], incomeConfigs: [mutuelle], paidItems: paid, variableTransactions, categories, selectedYear: 2026 };
  const dashboard = renderHook(() => useDashboardData({ ...shared, settings })).result.current;
  const byPerson = renderHook(() => useBeneficiaryData({ ...shared, people })).result.current;
  const global = dashboard.globalMonthlyData.find((m) => m.monthIndex === 2);
  const detailed = dashboard.annualData.find((m) => m.monthIndex === 2);
  const persons = byPerson.find((m) => m.monthIndex === 2);
  if (!global || !detailed || !persons) throw new Error("mars absent");
  const person = (id: string) => {
    const found = persons.beneficiaries.find((b) => b.beneficiaryId === id);
    if (!found) throw new Error(`${id} absent`);
    return found;
  };
  return { global, detailed, persons, person };
};

describe("analyses annuelles : transactions variables", () => {
  it("compte un salaire variable dans les salaires, dans les trois tableaux", () => {
    const { global, detailed, person } = compute([
      operation("Paie", "INCOME", 2000, { category: "Salaire", isSalary: true }),
      operation("Vente", "INCOME", 100),
    ]);
    expect(global).toMatchObject({ salaries: 2000, otherIncome: 100, totalIncome: 2100, balance: 2100, savingsRate: 100 });
    expect(detailed.periods[0]?.income).toEqual({ salaries: 2000, recurring: 0, variable: 100, total: 2100 });
    expect(person("p1").income).toEqual({ salaries: 2000, recurring: 0, variable: 100, total: 2100 });
  });

  it("sépare les dépenses Standard et Extra, et les répartit par bénéficiaire", () => {
    const { global, detailed, person } = compute([
      operation("Courses", "EXPENSE", 90, {
        beneficiaryAmounts: [
          { beneficiaryId: "p1", amount: 60 },
          { beneficiaryId: "p2", amount: 30 },
        ],
      }),
      operation("Canapé", "EXPENSE", 400, { date: "2026-03-15", isExtra: true }),
    ]);
    expect(global.expenses).toBe(490);
    expect(detailed.periods[0]?.expenses).toMatchObject({ variableStandard: 90, variableExtra: 0, total: 90 });
    expect(detailed.periods[1]?.expenses).toMatchObject({ variableStandard: 0, variableExtra: 400, total: 400 });
    expect(person("p1").expenses).toMatchObject({ variableStandard: 60, variableExtra: 400, variable: 460, total: 460 });
    expect(person("p2")).toMatchObject({ expenses: { variableStandard: 30, total: 30 }, balance: -30 });
  });

  it("déduit un remboursement des dépenses, qu'il soit variable ou récurrent", () => {
    const { global, detailed, persons, person } = compute(
      [
        operation("Courses", "EXPENSE", 100),
        operation("Avoir", "INCOME", 20, { category: "Courses" }),
        operation("Divers", "INCOME", 5, { category: "Remboursement" }),
      ],
      paidItems
    );
    expect(global).toMatchObject({ totalIncome: 0, expenses: 45, balance: -45, savingsRate: 0 });
    expect(detailed.totals).toEqual({ income: 0, expenses: 45, balance: -45 });
    expect(persons.totals).toEqual({ income: 0, expenses: 45, balance: -45 });
    expect(person("p1").expenses).toMatchObject({ recurring: -30, variable: 75 });
  });

  it("déduit un remboursement Extra des dépenses Extra, pas du budget", () => {
    const { detailed, person } = compute([
      operation("Courses", "EXPENSE", 90),
      operation("Canapé", "EXPENSE", 400, { isExtra: true }),
      operation("Avoir canapé", "INCOME", 150, { category: "Remboursement", isExtra: true }),
    ]);
    const expected = { variableStandard: 90, variableExtra: 250, variable: 340, total: 340 };
    expect(detailed.periods[0]?.expenses).toMatchObject(expected);
    expect(person("p1").expenses).toMatchObject(expected);
  });

  it("ignore l'épargne, les opérations en attente, les virements internes, les intérêts et les autres mois", () => {
    const { global, detailed, persons } = compute([
      operation("Livret", "EXPENSE", 10, { accountId: "livret" }),
      operation("Attente", "EXPENSE", 10, { isWaiting: true }),
      operation("Interne", "INCOME", 10, { category: "Virement Interne" }),
      operation("Intérêts", "INCOME", 10, { subCategory: "Intérêts" }),
      operation("Avril", "EXPENSE", 10, { date: "2026-04-01" }),
      operation("2025", "EXPENSE", 10, { date: "2025-03-05" }),
    ]);
    expect(global).toMatchObject({ totalIncome: 0, expenses: 0 });
    expect(detailed.totals).toEqual({ income: 0, expenses: 0, balance: 0 });
    expect(persons.totals).toEqual({ income: 0, expenses: 0, balance: 0 });
  });

  it("classe les bénéficiaires par ordre d'affichage puis par nom", () => {
    expect(compute([]).persons.beneficiaries.map((b) => b.beneficiaryName)).toEqual(["Zoé", "Alice", "Bob"]);
  });
});

describe("AnnualBeneficiaryAnalysis", () => {
  const renderAnalysis = (variableTransactions: VariableTransaction[]) => {
    const onNavigateToPlanner = vi.fn();
    render(
      <AnnualBeneficiaryAnalysis
        accounts={accounts}
        people={[{ id: "p1", name: "Alice" }]}
        configs={[]}
        incomeConfigs={[]}
        paidItems={{}}
        variableTransactions={variableTransactions}
        categories={categories}
        year={2026}
        onNavigateToPlanner={onNavigateToPlanner}
      />
    );
    return onNavigateToPlanner;
  };
  const cell = (rowLabel: string) => {
    const row = screen.getByText(rowLabel).closest("tr");
    const button = row?.querySelector("button");
    if (!button) throw new Error(`Aucun montant cliquable sur la ligne ${rowLabel}`);
    return button;
  };

  it("ouvre les opérations qui composent le montant cliqué", () => {
    const onNavigate = renderAnalysis([operation("Paie", "INCOME", 2000, { category: "Salaire", isSalary: true }), operation("Vente", "INCOME", 100)]);
    const clickedFilters = (rowLabel: string) => {
      fireEvent.click(cell(rowLabel));
      return onNavigate.mock.lastCall?.[1];
    };
    expect(clickedFilters("Salaires")).toMatchObject({ flux: "INCOME", source: "ALL", salary: "ONLY", beneficiaryIds: ["p1"] });
    expect(clickedFilters("Rev. Variables")).toMatchObject({ flux: "INCOME", source: "VARIABLE", salary: "EXCLUDE" });
    expect(clickedFilters("Total Revenus")).toMatchObject({ flux: "INCOME", source: "ALL", salary: "ALL" });
  });

  it("affiche un montant négatif quand les remboursements dépassent les dépenses", () => {
    renderAnalysis([operation("Avoir", "INCOME", 20, { category: "Courses" })]);
    expect(cell("Dép. Var. Standard").textContent).toMatch(/-20,00/);
  });
});
