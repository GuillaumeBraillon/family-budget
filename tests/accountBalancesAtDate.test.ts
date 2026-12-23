import { describe, it, expect } from "vitest";
import { getAccountBalancesAtDate } from "../hooks/accounts/useAccountBalancesAtDate";
import { Account, AccountType, PaidItemDetails, Transfer } from "../types";

const accounts: Account[] = [
  { id: "joint", name: "Joint", type: AccountType.CHECKING, ownerId: "p1", currentBalance: 1000, isJoint: true },
  { id: "livret", name: "Livret", type: AccountType.SAVINGS, ownerId: "p1", currentBalance: 500, isJoint: false },
  { id: "perso", name: "Perso", type: AccountType.CHECKING, ownerId: "p2", currentBalance: 200, isJoint: false },
];

const paid = (
  instanceId: string,
  paymentDate: string,
  type: "EXPENSE" | "INCOME",
  amount: number,
  overrides: Partial<PaidItemDetails> = {}
): PaidItemDetails => ({
  instanceId,
  amount,
  paymentDate,
  accountId: "joint",
  label: instanceId,
  category: "Courses",
  type,
  isVariable: false,
  isWaiting: false,
  isExtra: false,
  ...overrides,
});

const balances = (result: Account[]) => Object.fromEntries(result.map((a) => [a.id, a.currentBalance]));

describe("getAccountBalancesAtDate", () => {
  it("annule les opérations postérieures à la coupure, la coupure étant incluse", () => {
    const paidItems = {
      a: paid("a", "2026-11-30", "EXPENSE", 40), // avant : déjà dans le solde à la coupure
      b: paid("b", "2026-12-01", "EXPENSE", 25), // jour de coupure : inclus
      c: paid("c", "2026-12-02", "EXPENSE", 10), // après : annulé (+10)
      d: paid("d", "2026-12-03", "INCOME", 100), // après : annulé (-100)
    };
    expect(balances(getAccountBalancesAtDate(accounts, paidItems, [], "2026-12-01")).joint).toBe(910);
  });

  it("ignore les opérations en attente, comme les triggers de la base", () => {
    const paidItems = { w: paid("w", "2026-12-10", "EXPENSE", 30, { isWaiting: true }) };
    expect(balances(getAccountBalancesAtDate(accounts, paidItems, [], "2026-12-01")).joint).toBe(1000);
  });

  it("ne compte qu'une fois une opération variable (présente dans paidItems)", () => {
    const paidItems = { v: paid("v", "2026-12-10", "EXPENSE", 15, { isVariable: true }) };
    expect(balances(getAccountBalancesAtDate(accounts, paidItems, [], "2026-12-01")).joint).toBe(1015);
  });

  it("annule les virements postérieurs sur la source et la destination", () => {
    const transfers: Transfer[] = [
      { id: "t1", date: "2026-12-05", label: "Épargne", amount: 100, sourceAccountId: "joint", destinationAccountId: "livret" },
      { id: "t0", date: "2026-11-05", label: "Ancien", amount: 50, sourceAccountId: "joint", destinationAccountId: "livret" },
    ];
    expect(balances(getAccountBalancesAtDate(accounts, {}, transfers, "2026-12-01"))).toEqual({ joint: 1100, livret: 400, perso: 200 });
  });

  it("n'annule des intérêts que sur le compte d'épargne", () => {
    const interest: Transfer = {
      id: "i1",
      date: "2026-12-31",
      label: "Intérêts",
      amount: 12,
      sourceAccountId: "joint",
      destinationAccountId: "livret",
      isInterest: true,
    };
    expect(balances(getAccountBalancesAtDate(accounts, {}, [interest], "2026-12-01"))).toEqual({ joint: 1000, livret: 488, perso: 200 });
  });

  it("arrondit au centime et laisse les comptes sans mouvement inchangés (même objet)", () => {
    const paidItems = { x: paid("x", "2026-12-10", "EXPENSE", 0.1), y: paid("y", "2026-12-11", "EXPENSE", 0.2) };
    const result = getAccountBalancesAtDate(accounts, paidItems, [], "2026-12-01");
    expect(balances(result).joint).toBe(1000.3);
    expect(result[2]).toBe(accounts[2]);
  });
});
