import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { usePlanner } from "../hooks/usePlanner";
import { AppSettings, CategoryDef, ExpenseConfig, IncomeConfig, OperationFilters, PaidItemDetails, VariableTransaction } from "../types";

const settings: AppSettings = {
  period_type: "FIXED_DAYS",
  period_value: 31,
  operations_sorting: [],
  accounts_sorting: [],
};

const categories: CategoryDef[] = [
  {
    id: "cat-logement",
    name: "Logement",
    type: "EXPENSE",
    subCategories: [],
  },
];

const defaultFilters: OperationFilters = {
  flux: "ALL",
  source: "ALL",
  status: "ALL",
  nature: "ALL",
  salary: "ALL",
  accountIds: [],
  isAccountFilterActive: false,
  beneficiaryIds: [],
  isBeneficiaryFilterActive: false,
  includedCategoryIds: [],
  isCategoryFilterActive: false,
  includedSubCategoryIds: [],
  isSubCategoryFilterActive: false,
  projectFilterMode: "ALL",
  includedProjectIds: [],
  isProjectFilterActive: false,
};

const createVariableTransaction = (id: string, projectId?: string): VariableTransaction => ({
  id,
  date: "2026-06-10",
  label: id,
  amount: 25,
  category: "Logement",
  accountId: "acc-1",
  beneficiaryId: "pers-1",
  type: "EXPENSE",
  isWaiting: false,
  isExtra: false,
  projectId,
});

const getFilteredLabels = (filters: OperationFilters) => {
  const transactions = [
    createVariableTransaction("sans-projet"),
    createVariableTransaction("projet-a", "project-a"),
    createVariableTransaction("projet-b", "project-b"),
  ];

  const { result } = renderHook(() =>
    usePlanner(
      [] as ExpenseConfig[],
      [] as IncomeConfig[],
      {} as Record<string, PaidItemDetails>,
      transactions,
      new Date("2026-06-01"),
      "",
      settings,
      categories,
      filters
    )
  );

  return result.current.filteredPeriodBudgets.flatMap((period) => period.items).map((item) => item.label);
};

describe("usePlanner - paid_items orphelins", () => {
  it("garde visible un paid_item récurrent si la config a été supprimée", () => {
    const paidItems: Record<string, PaidItemDetails> = {
      "cfg-loyer-2026-06": {
        instanceId: "cfg-loyer-2026-06",
        amount: 850,
        paymentDate: "2026-06-05",
        accountId: "acc-1",
        label: "Loyer",
        category: "Logement",
        type: "EXPENSE",
        isVariable: false,
        isWaiting: false,
        isExtra: false,
      },
    };

    const { result } = renderHook(() =>
      usePlanner([] as ExpenseConfig[], [] as IncomeConfig[], paidItems, [] as VariableTransaction[], new Date("2026-06-01"), "", settings, categories)
    );

    const allItems = result.current.filteredPeriodBudgets.flatMap((period) => period.items);
    const item = allItems.find((planned) => planned.instanceId === "cfg-loyer-2026-06");

    expect(item).toBeDefined();
    expect(item?.source).toBe("RECURRING");
    expect(item?.isPaid).toBe(true);
    expect(item?.amount).toBe(850);
  });

  it("n'ajoute pas de doublon quand la config récurrente existe", () => {
    const configs: ExpenseConfig[] = [
      {
        id: "cfg-loyer",
        label: "Loyer",
        amount: 850,
        category: "Logement",
        beneficiaryId: "pers-1",
        accountId: "acc-1",
        dayOfMonth: 5,
      },
    ];

    const paidItems: Record<string, PaidItemDetails> = {
      "cfg-loyer-2026-06": {
        instanceId: "cfg-loyer-2026-06",
        amount: 850,
        paymentDate: "2026-06-05",
        accountId: "acc-1",
        label: "Loyer",
        category: "Logement",
        type: "EXPENSE",
        isVariable: false,
        isWaiting: false,
        isExtra: false,
      },
    };

    const { result } = renderHook(() =>
      usePlanner(configs, [] as IncomeConfig[], paidItems, [] as VariableTransaction[], new Date("2026-06-01"), "", settings, categories)
    );

    const items = result.current.filteredPeriodBudgets.flatMap((period) => period.items).filter((planned) => planned.instanceId === "cfg-loyer-2026-06");

    expect(items).toHaveLength(1);
  });
});

describe("usePlanner - filtre projets", () => {
  it("affiche toutes les opérations quand projectFilterMode vaut ALL", () => {
    expect(getFilteredLabels({ ...defaultFilters, projectFilterMode: "ALL" }).sort()).toEqual(["projet-a", "projet-b", "sans-projet"]);
  });

  it("affiche uniquement les opérations liées à un projet", () => {
    expect(getFilteredLabels({ ...defaultFilters, projectFilterMode: "WITH_PROJECT", isProjectFilterActive: true }).sort()).toEqual(["projet-a", "projet-b"]);
  });

  it("affiche uniquement les opérations sans projet", () => {
    expect(getFilteredLabels({ ...defaultFilters, projectFilterMode: "WITHOUT_PROJECT", isProjectFilterActive: true })).toEqual(["sans-projet"]);
  });

  it("affiche uniquement les projets sélectionnés", () => {
    expect(
      getFilteredLabels({
        ...defaultFilters,
        projectFilterMode: "SELECTED",
        includedProjectIds: ["project-b"],
        isProjectFilterActive: true,
      })
    ).toEqual(["projet-b"]);
  });
});

describe("usePlanner - échéance récurrente non payée (0 €)", () => {
  it("affiche l'échéance comme pointée à 0 €, sans bénéficiaire ni montant restant", () => {
    const configs: ExpenseConfig[] = [
      { id: "cfg-cantine", label: "CB Rest Scol", amount: 149.6, category: "Logement", beneficiaryId: "pers-1", accountId: "acc-1", dayOfMonth: 5 },
    ];
    const paidItems: Record<string, PaidItemDetails> = {
      "cfg-cantine-2026-11": {
        instanceId: "cfg-cantine-2026-11",
        amount: 0,
        paymentDate: "2026-11-05",
        accountId: "acc-1",
        label: "CB Rest Scol",
        category: "Logement",
        type: "EXPENSE",
        isVariable: false,
        isWaiting: false,
        isExtra: false,
        beneficiaryAmounts: [],
      },
    };

    const { result } = renderHook(() =>
      usePlanner(configs, [] as IncomeConfig[], paidItems, [] as VariableTransaction[], new Date(2026, 10, 1), "", settings, categories)
    );
    const item = result.current.filteredPeriodBudgets.flatMap((period) => period.items).find((planned) => planned.instanceId === "cfg-cantine-2026-11");

    expect(item).toMatchObject({ isPaid: true, isWaiting: false, amount: 0, originalAmount: 149.6, beneficiaryAmounts: [] });
  });
});

describe("usePlanner - échéances de fin de mois et date de paiement", () => {
  const loyer = (dayOfMonth: number): ExpenseConfig => ({
    id: "cfg-loyer",
    label: "Loyer",
    amount: 850,
    category: "Logement",
    beneficiaryId: "pers-1",
    accountId: "acc-1",
    dayOfMonth,
  });
  const salaire = (dayOfMonth: number): IncomeConfig => ({ ...loyer(dayOfMonth), id: "cfg-salaire", label: "Salaire", category: "Salaire", isSalary: true });

  const paid = (instanceId: string, paymentDate: string, overrides: Partial<PaidItemDetails> = {}): Record<string, PaidItemDetails> => ({
    [instanceId]: {
      instanceId,
      amount: 850,
      paymentDate,
      accountId: "acc-1",
      label: "Loyer",
      category: "Logement",
      type: "EXPENSE",
      isVariable: false,
      isWaiting: false,
      isExtra: false,
      ...overrides,
    },
  });

  const getItems = (month: string, paidItems: Record<string, PaidItemDetails>, configs: ExpenseConfig[], incomes: IncomeConfig[] = []) => {
    const { result } = renderHook(() =>
      usePlanner(configs, incomes, paidItems, [] as VariableTransaction[], new Date(`${month}-01T12:00:00`), "", settings, categories)
    );
    return result.current.filteredPeriodBudgets.flatMap((period) => period.items);
  };

  it.each([
    ["2026-02", 31, 28],
    ["2028-02", 30, 29],
    ["2026-04", 31, 30],
    ["2026-05", 31, 31],
  ])("place en %s une échéance du %i au %i", (month, dayOfMonth, expectedDay) => {
    const items = getItems(month, {}, [loyer(dayOfMonth)], [salaire(dayOfMonth)]);
    expect(items.map((item) => [item.configId, item.day])).toEqual(
      expect.arrayContaining([
        ["cfg-loyer", expectedDay],
        ["cfg-salaire", expectedDay],
      ])
    );
    expect(items).toHaveLength(2);
  });

  it("compte une échéance payée le mois suivant dans le mois du paiement seulement", () => {
    const paidItems = paid("cfg-loyer-2026-01", "2026-02-02", { amount: 800 });
    expect(getItems("2026-01", paidItems, [loyer(5)])).toEqual([]);

    const february = getItems("2026-02", paidItems, [loyer(5)]);
    expect(february.map((item) => [item.instanceId, item.day, item.isPaid]).sort()).toEqual([
      ["cfg-loyer-2026-01", 2, true],
      ["cfg-loyer-2026-02", 5, false],
    ]);
    expect(february.find((item) => item.instanceId === "cfg-loyer-2026-01")).toMatchObject({ amount: 800, originalAmount: 850 });
  });

  it("applique la même règle à un salaire versé en avance", () => {
    const paidItems = paid("cfg-salaire-2026-02", "2026-01-30", { type: "INCOME", category: "Salaire" });
    const january = getItems("2026-01", paidItems, [], [salaire(1)]).filter((item) => item.isPaid);
    expect(january).toHaveLength(1);
    expect(january[0]).toMatchObject({ instanceId: "cfg-salaire-2026-02", isSalary: true });
    expect(getItems("2026-02", paidItems, [], [salaire(1)])).toEqual([]);
  });

  it("garde dans son mois une échéance marquée non payée (0 €)", () => {
    const paidItems = paid("cfg-loyer-2026-01", "2026-02-02", { amount: 0 });
    const january = getItems("2026-01", paidItems, [loyer(31)]);
    expect(january.map((item) => [item.instanceId, item.day, item.amount])).toEqual([["cfg-loyer-2026-01", 31, 0]]);
    expect(getItems("2026-02", paidItems, [loyer(31)]).map((item) => item.instanceId)).toEqual(["cfg-loyer-2026-02"]);
  });

  it("n'affiche un revenu qu'entre son mois de début et son mois de fin", () => {
    const prime = { ...salaire(10), startMonth: "2026-03", endMonth: "2026-04" };
    expect(["2026-02", "2026-03", "2026-04", "2026-09"].map((month) => getItems(month, {}, [], [prime]).length)).toEqual([0, 1, 1, 0]);
  });

  it("arrête une dépense qui a un mois de fin sans mois de début", () => {
    const rule = { ...loyer(5), endMonth: "2026-04" };
    expect(["2026-04", "2026-05"].map((month) => getItems(month, {}, [rule]).length)).toEqual([1, 0]);
  });

  it("montre le compte et la catégorie enregistrés au pointage, pas ceux de la règle", () => {
    const paidItems = paid("cfg-loyer-2026-01", "2026-01-05", { accountId: "acc-2", category: "Divers", subCategory: "Autre" });
    expect(getItems("2026-01", paidItems, [loyer(5)])).toMatchObject([{ accountId: "acc-2", category: "Divers", subCategory: "Autre" }]);
    expect(getItems("2026-02", paidItems, [loyer(5)])).toMatchObject([{ accountId: "acc-1", category: "Logement" }]);
  });
});
