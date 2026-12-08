import { describe, it, expect } from "vitest";
import { filterPlannedItems } from "../hooks/operations/operationFilters";
import type { OperationFilters, PlannedItem } from "../types";

const noFilters: OperationFilters = {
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

const item = (id: string, overrides: Partial<PlannedItem> = {}): PlannedItem => ({
  type: "EXPENSE",
  source: "VARIABLE",
  configId: id,
  instanceId: id,
  day: 1,
  label: `Op ${id}`,
  amount: 10,
  originalAmount: 10,
  isPaid: true,
  isWaiting: false,
  category: "Courses",
  categoryId: "cat-courses",
  beneficiaryId: "p1",
  isExtra: false,
  isExtraGlobal: false,
  accountId: "acc-1",
  ...overrides,
});

const standard = item("standard");
const extra = item("extra", { isExtra: true, isExtraGlobal: true });
const salary = item("salaire", { type: "INCOME", isSalary: true, category: "Salaire", categoryId: "cat-salaire", accountId: "acc-2" });
const refund = item("rembt", { type: "INCOME", isRefund: true });
const all = [standard, extra, salary, refund];
const ids = (items: PlannedItem[]) => items.map((i) => i.instanceId);

describe("filterPlannedItems", () => {
  it("sans filtre ni recherche, garde tout", () => {
    expect(ids(filterPlannedItems(all, noFilters, ""))).toEqual(["standard", "extra", "salaire", "rembt"]);
    expect(ids(filterPlannedItems(all, undefined, ""))).toHaveLength(4);
  });

  it("nature : ONLY garde les Extra, EXCLUDE retire les Extra globaux", () => {
    expect(ids(filterPlannedItems(all, { ...noFilters, nature: "ONLY" }, ""))).toEqual(["extra"]);
    expect(ids(filterPlannedItems(all, { ...noFilters, nature: "EXCLUDE" }, ""))).toEqual(["standard", "salaire", "rembt"]);
  });

  it("salaire : ONLY, EXCLUDE et NONE (aucun résultat)", () => {
    expect(ids(filterPlannedItems(all, { ...noFilters, salary: "ONLY" }, ""))).toEqual(["salaire"]);
    expect(ids(filterPlannedItems(all, { ...noFilters, salary: "EXCLUDE" }, ""))).toEqual(["standard", "extra", "rembt"]);
    expect(filterPlannedItems(all, { ...noFilters, salary: "NONE" }, "")).toEqual([]);
  });

  it("flux : les remboursements comptent comme dépenses, pas comme revenus", () => {
    expect(ids(filterPlannedItems(all, { ...noFilters, flux: "EXPENSE" }, ""))).toEqual(["standard", "extra", "rembt"]);
    expect(ids(filterPlannedItems(all, { ...noFilters, flux: "INCOME" }, ""))).toEqual(["salaire"]);
    expect(ids(filterPlannedItems(all, { ...noFilters, flux: "REFUND" }, ""))).toEqual(["rembt"]);
  });

  describe("filtre actif mais vide : exclut tout", () => {
    it.each([
      ["catégories", { isCategoryFilterActive: true, includedCategoryIds: [] }],
      ["sous-catégories", { isSubCategoryFilterActive: true, includedSubCategoryIds: [] }],
      ["comptes", { isAccountFilterActive: true, accountIds: [] }],
      ["bénéficiaires", { isBeneficiaryFilterActive: true, beneficiaryIds: [] }],
      ["projets", { isProjectFilterActive: true, includedProjectIds: [], projectFilterMode: "SELECTED" as const }],
    ])("%s", (_label, overrides) => {
      expect(filterPlannedItems(all, { ...noFilters, ...overrides }, "")).toEqual([]);
    });
  });

  it("filtre inactif et vide : n'exclut rien", () => {
    expect(filterPlannedItems(all, { ...noFilters, isCategoryFilterActive: false, includedCategoryIds: [] }, "")).toHaveLength(4);
  });

  it("filtre actif avec sélection : garde seulement la sélection", () => {
    expect(ids(filterPlannedItems(all, { ...noFilters, isAccountFilterActive: true, accountIds: ["acc-2"] }, ""))).toEqual(["salaire"]);
    expect(ids(filterPlannedItems(all, { ...noFilters, isCategoryFilterActive: true, includedCategoryIds: ["cat-salaire"] }, ""))).toEqual(["salaire"]);
  });

  it("bénéficiaires : se base sur la ventilation", () => {
    const shared = item("partage", { beneficiaryAmounts: [{ beneficiaryId: "p2", amount: 10 }] });
    expect(ids(filterPlannedItems([standard, shared], { ...noFilters, isBeneficiaryFilterActive: true, beneficiaryIds: ["p2"] }, ""))).toEqual(["partage"]);
  });

  it("recherche : libellé, catégorie, montant (virgule acceptée) et commentaire", () => {
    const commented = item("com", { comments: "Facture pharmacie", amount: 12.5 });
    expect(ids(filterPlannedItems([standard, commented], noFilters, "pharma"))).toEqual(["com"]);
    expect(ids(filterPlannedItems([standard, commented], noFilters, "12,5"))).toEqual(["com"]);
    expect(ids(filterPlannedItems([standard, commented], noFilters, "   "))).toEqual(["standard", "com"]);
  });
});
