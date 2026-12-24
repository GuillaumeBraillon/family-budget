import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useTransfersData } from "../hooks/transfers/useTransfersData";
import { AccountType, type Account, type Transfer, type VariableTransaction, type WeeklyBudget } from "../types";

const accounts: Account[] = [
  { id: "joint", name: "Joint", type: AccountType.CHECKING, ownerId: "p1", currentBalance: 1000, isJoint: true },
  { id: "perso", name: "Perso", type: AccountType.CHECKING, ownerId: "p1", currentBalance: 200 },
  { id: "livret", name: "Livret", type: AccountType.SAVINGS, ownerId: "p1", currentBalance: 5000 },
  { id: "pel", name: "PEL", type: AccountType.SAVINGS, ownerId: "p1", currentBalance: 3000 },
];

const transfer = (
  id: string,
  date: string,
  amount: number,
  sourceAccountId: string,
  destinationAccountId: string,
  extra: Partial<Transfer> = {}
): Transfer => ({
  id,
  date,
  label: id,
  amount,
  sourceAccountId,
  destinationAccountId,
  ...extra,
});

const transfers: Transfer[] = [
  transfer("versement", "2026-03-02", 300, "joint", "livret", { label: "Épargne" }),
  transfer("retrait", "2026-03-10", 120, "livret", "joint", { label: "Vacances" }),
  transfer("interne", "2026-03-20", 50, "joint", "perso", { label: "Argent de poche" }),
  transfer("interets", "2026-03-31", 12.5, "joint", "livret", { label: "Intérêts", isInterest: true }),
  transfer("avril", "2026-04-01", 999, "joint", "livret", { label: "Épargne" }),
];

const operation = (id: string, accountId: string, type: "EXPENSE" | "INCOME", amount: number): VariableTransaction => ({
  id,
  date: "2026-03-15",
  label: id,
  amount,
  category: "Banque",
  accountId,
  type,
  isWaiting: false,
  isExtra: false,
});
const variableTransactions = [
  operation("Frais", "livret", "EXPENSE", 8),
  operation("Prime", "pel", "INCOME", 40),
  operation("Courses", "joint", "EXPENSE", 60),
];

const periodBudgets = [
  { weekNumber: 1, startDate: 1, endDate: 9 },
  { weekNumber: 2, startDate: 10, endDate: 31 },
] as WeeklyBudget[];

type Params = Parameters<typeof useTransfersData>[0];
const compute = (overrides: Partial<Params> = {}) =>
  renderHook(() =>
    useTransfersData({
      transfers,
      variableTransactions,
      paidItems: {},
      accounts,
      currentDate: new Date(2026, 2, 1),
      scope: "MONTH",
      activeWeek: 1,
      periodBudgets,
      searchQuery: "",
      selectedMotif: null,
      accountTypeFilter: "ALL",
      specificAccountId: null,
      interestFilter: "EXCLUDE",
      ...overrides,
    })
  ).result.current;
const ids = (overrides: Partial<Params> = {}) => compute(overrides).unsortedItems.map((item) => item.id);

describe("useTransfersData : filtres", () => {
  it("se limite au mois affiché, ou à la période choisie", () => {
    expect(ids()).toEqual(["versement", "retrait", "interne", "interets"]);
    expect(ids({ scope: "PERIOD", activeWeek: 1 })).toEqual(["versement"]);
    expect(ids({ scope: "PERIOD", activeWeek: 2 })).toEqual(["retrait", "interne", "interets"]);
    expect(ids({ scope: "PERIOD", activeWeek: 9 })).toEqual([]);
  });

  it("n'ajoute que les opérations des comptes d'épargne, avec leur signe", () => {
    const direct = compute({ interestFilter: "ONLY" }).unsortedItems;
    expect(direct.map(({ id, amount }) => [id, amount])).toEqual([
      ["Frais", -8],
      ["Prime", 40],
    ]);
    expect(ids({ interestFilter: "ALL" })).toHaveLength(6);
  });

  it("filtre par type de compte : des intérêts ne concernent que le compte crédité", () => {
    expect(ids({ accountTypeFilter: "CHECKING" })).toEqual(["versement", "retrait", "interne"]);
    expect(ids({ accountTypeFilter: "SAVINGS", interestFilter: "ALL" })).toEqual(["versement", "retrait", "interets", "Frais", "Prime"]);
  });

  it("filtre par compte précis", () => {
    expect(ids({ specificAccountId: "joint" })).toEqual(["versement", "retrait", "interne"]);
    expect(ids({ specificAccountId: "livret", interestFilter: "ALL" })).toEqual(["versement", "retrait", "interets", "Frais"]);
  });

  it("cherche dans le libellé, sans tenir compte de la casse, et dans le montant", () => {
    expect(ids({ searchQuery: "VACANCES" })).toEqual(["retrait"]);
    expect(ids({ searchQuery: "12.5" })).toEqual(["interets"]);
  });
});

describe("useTransfersData : motifs", () => {
  it("garde tous les motifs dans la liste quand l'un d'eux est choisi", () => {
    const { unsortedItems, motifs } = compute({ selectedMotif: "Vacances" });
    expect(unsortedItems.map((item) => item.id)).toEqual(["retrait"]);
    expect(motifs).toEqual(["Argent de poche", "Intérêts", "Vacances", "Épargne"]);
  });

  it("garde le motif choisi dans la liste, même absent du mois affiché", () => {
    const { unsortedItems, motifs } = compute({ selectedMotif: "Vacances", currentDate: new Date(2026, 7, 1) });
    expect(unsortedItems).toEqual([]);
    expect(motifs).toEqual(["Vacances"]);
  });

  it("ne propose pas les motifs des virements masqués", () => {
    expect(compute({ interestFilter: "ONLY" }).motifs).toEqual(["Frais", "Prime"]);
  });
});

describe("useTransfersData : statistiques et soldes", () => {
  it("additionne les virements par sens, sans les intérêts ni les opérations directes", () => {
    expect(compute({ interestFilter: "ALL" }).stats).toEqual({ toSavings: 300, fromSavings: 120, internalChecking: 50 });
  });

  it("ne compte pas un virement entre deux comptes d'épargne", () => {
    const { stats } = compute({ transfers: [transfer("ancien", "2026-03-05", 70, "livret", "pel")] });
    expect(stats).toEqual({ toSavings: 0, fromSavings: 0, internalChecking: 0 });
  });

  it("donne le solde après chaque mouvement seulement si un compte est choisi", () => {
    expect(compute().balanceAfterById.size).toBe(0);
    const { balanceAfterById } = compute({ specificAccountId: "livret" });
    // Solde enregistré : 5000, après le virement d'avril
    expect(balanceAfterById.get("avril")).toBe(5000);
    expect(balanceAfterById.get("interets")).toBe(4001);
    expect(balanceAfterById.get("retrait")).toBe(3988.5);
    expect(balanceAfterById.get("versement")).toBe(4108.5);
  });
});
