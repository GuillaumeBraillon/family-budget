/**
 * @file Tests du budget personnel mois par mois (services/personalBudget.ts)
 * @description Disponible / Dépenses / Reste par bénéficiaire et par mois, report cumulatif
 * depuis janvier, bornes de l'historique et cohérence avec useAllowanceContext.
 */
import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import {
  computePersonalBudgetMonths,
  getAllowancePerBeneficiary,
  getPersonalBeneficiaryIds,
  getPersonalBudgetHistoryEndMonthKey,
  toMonthKey,
} from "../services/personalBudget";
import { useAllowanceContext } from "../hooks/balances/useAllowanceContext";
import type { Account, AppSettings, ExpenseConfig, IncomeConfig, PaidItemDetails, Person } from "../types";

const makePaidItem = (
  instanceId: string,
  paymentDate: string,
  amount: number,
  beneficiaryId: string,
  overrides: Partial<PaidItemDetails> = {}
): PaidItemDetails => ({
  instanceId,
  amount,
  paymentDate,
  accountId: "acc-1",
  label: "Test",
  category: "Alimentation",
  type: "EXPENSE",
  isVariable: true,
  isWaiting: false,
  isExtra: false,
  isSalary: false,
  beneficiaryAmounts: [{ beneficiaryId, amount }],
  ...overrides,
});

const makeConfig = (id: string, amount: number, beneficiaryId: string, overrides: Partial<ExpenseConfig> = {}): ExpenseConfig => ({
  id,
  label: "Récurrent",
  amount,
  category: "Logement",
  beneficiaryId,
  accountId: "acc-1",
  dayOfMonth: 5,
  isExtra: false,
  ...overrides,
});

const baseParams = {
  year: 2026,
  paidItems: {} as Record<string, PaidItemDetails>,
  configs: [] as ExpenseConfig[],
  incomeConfigs: [] as IncomeConfig[],
  personalBeneficiaryIds: ["nelly"],
  allowancePerBeneficiary: 300,
};

describe("computePersonalBudgetMonths", () => {
  it("retourne un mois par mois de janvier jusqu'au mois de fin exclu", () => {
    const months = computePersonalBudgetMonths({ ...baseParams, endMonthKey: "2026-04" });
    expect(months.map((m) => m.monthKey)).toEqual(["2026-01", "2026-02", "2026-03"]);
  });

  it("enchaîne disponible, dépenses et reste d'un mois sur l'autre", () => {
    const paidItems = {
      a: makePaidItem("a", "2026-01-10", 100, "nelly"),
      b: makePaidItem("b", "2026-02-10", 500, "nelly"),
      c: makePaidItem("c", "2026-03-10", 50, "nelly"),
    };
    const months = computePersonalBudgetMonths({ ...baseParams, paidItems, endMonthKey: "2026-04" });
    expect(months.map((m) => m.byBeneficiary.nelly)).toEqual([
      { available: 300, spent: 100, remaining: 200 },
      { available: 500, spent: 500, remaining: 0 },
      { available: 300, spent: 50, remaining: 250 },
    ]);
  });

  it("fait commencer un mois en négatif après un dépassement", () => {
    const paidItems = { a: makePaidItem("a", "2026-01-10", 700, "nelly") };
    const months = computePersonalBudgetMonths({ ...baseParams, paidItems, endMonthKey: "2026-03" });
    expect(months[1]?.byBeneficiary.nelly).toEqual({ available: -100, spent: 0, remaining: -100 });
  });

  it("remet le report à zéro en janvier (les opérations de l'année précédente sont ignorées)", () => {
    const paidItems = { a: makePaidItem("a", "2025-12-10", 900, "nelly") };
    const months = computePersonalBudgetMonths({ ...baseParams, paidItems, endMonthKey: "2026-02" });
    expect(months[0]?.byBeneficiary.nelly).toEqual({ available: 300, spent: 0, remaining: 300 });
  });

  it("déduit les revenus non salariaux et ignore salaires, extras et virements internes", () => {
    const paidItems = {
      a: makePaidItem("a", "2026-01-10", 100, "nelly"),
      refund: makePaidItem("refund", "2026-01-12", 30, "nelly", { type: "INCOME", isRefund: true }),
      salary: makePaidItem("salary", "2026-01-25", 2000, "nelly", { type: "INCOME", isSalary: true }),
      extra: makePaidItem("extra", "2026-01-15", 400, "nelly", { isExtra: true }),
      transfer: makePaidItem("transfer", "2026-01-16", 250, "nelly", { category: "Virement Interne" }),
    };
    const months = computePersonalBudgetMonths({ ...baseParams, paidItems, endMonthKey: "2026-02" });
    expect(months[0]?.byBeneficiary.nelly?.spent).toBe(70);
  });

  it("compte les récurrents actifs non pointés et pas ceux déjà pointés", () => {
    const configs = [makeConfig("rec", 40, "nelly", { startMonth: "2026-02" })];
    const paidItems = { "rec-2026-03": makePaidItem("rec-2026-03", "2026-03-05", 45, "nelly", { isVariable: false }) };
    const months = computePersonalBudgetMonths({ ...baseParams, configs, paidItems, endMonthKey: "2026-04" });
    expect(months.map((m) => m.byBeneficiary.nelly?.spent)).toEqual([0, 40, 45]);
  });

  it("calcule chaque bénéficiaire indépendamment", () => {
    const paidItems = {
      a: makePaidItem("a", "2026-01-10", 100, "nelly"),
      b: makePaidItem("b", "2026-01-11", 350, "paul"),
    };
    const months = computePersonalBudgetMonths({ ...baseParams, personalBeneficiaryIds: ["nelly", "paul"], paidItems, endMonthKey: "2026-02" });
    expect(months[0]?.byBeneficiary).toEqual({
      nelly: { available: 300, spent: 100, remaining: 200 },
      paul: { available: 300, spent: 350, remaining: -50 },
    });
  });

  it("ne retourne rien sans bénéficiaire ou si la fin précède janvier", () => {
    expect(computePersonalBudgetMonths({ ...baseParams, personalBeneficiaryIds: [], endMonthKey: "2026-04" })).toEqual([]);
    expect(computePersonalBudgetMonths({ ...baseParams, endMonthKey: "2026-01" })).toEqual([]);
  });

  it("donne au mois N le même disponible que useAllowanceContext (tableau de bord)", () => {
    const paidItems = {
      a: makePaidItem("a", "2026-01-10", 420, "nelly"),
      b: makePaidItem("b", "2026-02-10", 120, "nelly"),
      c: makePaidItem("c", "2026-03-10", 610, "nelly"),
    };
    const configs = [makeConfig("rec", 25, "nelly")];
    const settings = { personal_budget_amount: 300 } as AppSettings;
    const months = computePersonalBudgetMonths({ ...baseParams, paidItems, configs, endMonthKey: "2026-05" });
    const { result } = renderHook(() =>
      useAllowanceContext({ currentDate: new Date(2026, 3, 1), paidItems, personalBeneficiaryIds: ["nelly"], settings, configs, incomeConfigs: [] })
    );
    const april = months.find((m) => m.monthKey === "2026-04")?.byBeneficiary.nelly;
    expect(april?.available).toBeCloseTo(300 + (result.current.carryoverByBeneficiary.nelly ?? 0), 6);
  });
});

describe("getPersonalBudgetHistoryEndMonthKey", () => {
  const today = new Date(2026, 11, 9); // 9 décembre 2026

  it("couvre toute une année passée", () => {
    expect(getPersonalBudgetHistoryEndMonthKey(2025, today)).toBe("2026-01");
  });

  it("s'arrête au mois en cours (inclus) pour l'année en cours", () => {
    expect(getPersonalBudgetHistoryEndMonthKey(2026, today)).toBe("2027-01");
    expect(getPersonalBudgetHistoryEndMonthKey(2026, new Date(2026, 6, 15))).toBe("2026-08");
  });

  it("ne couvre rien pour une année future", () => {
    expect(getPersonalBudgetHistoryEndMonthKey(2027, today)).toBeNull();
  });
});

describe("helpers du budget personnel", () => {
  it("toMonthKey formate en YYYY-MM local", () => {
    expect(toMonthKey(new Date(2026, 0, 31))).toBe("2026-01");
  });

  it("getAllowancePerBeneficiary utilise 350 par défaut", () => {
    expect(getAllowancePerBeneficiary({})).toBe(350);
    expect(getAllowancePerBeneficiary({ personal_budget_amount: 280 })).toBe(280);
  });

  it("getPersonalBeneficiaryIds garde les propriétaires adultes d'un compte courant non joint", () => {
    const people = [
      { id: "nelly", name: "Nelly" },
      { id: "paul", name: "Paul" },
      { id: "kid", name: "Enfant", isChild: true },
    ] as Person[];
    const accounts = [
      { id: "a1", ownerId: "nelly", type: "COURANT", isJoint: false },
      { id: "a2", ownerId: "nelly", type: "COURANT", isJoint: false },
      { id: "a3", ownerId: "paul", type: "COURANT", isJoint: true },
      { id: "a4", ownerId: "paul", type: "EPARGNE", isJoint: false },
      { id: "a5", ownerId: "kid", type: "COURANT", isJoint: false },
    ] as Account[];
    expect(getPersonalBeneficiaryIds(accounts, people)).toEqual(["nelly"]);
  });
});
