import { describe, expect, it } from "vitest";
import { getAccountRunningBalances } from "../hooks/accounts/getAccountRunningBalances";
import { AccountType, type Account, type PaidItemDetails, type Transfer } from "../types";

const livret: Account = { id: "livret", name: "Livret", type: AccountType.SAVINGS, ownerId: "p1", currentBalance: 9000 };
const transfer = (id: string, date: string, amount: number, toLivret = true): Transfer => ({
  id,
  date,
  label: id,
  amount,
  sourceAccountId: toLivret ? "joint" : "livret",
  destinationAccountId: toLivret ? "livret" : "joint",
});
const interets: PaidItemDetails = {
  instanceId: "interets",
  amount: 12.3,
  paymentDate: "2026-12-15",
  accountId: "livret",
  label: "Intérêts",
  category: "Épargne",
  type: "INCOME",
  isVariable: true,
  isWaiting: false,
  isExtra: false,
};

describe("getAccountRunningBalances", () => {
  it("part du solde enregistré et remonte le temps, opérations directes comprises", () => {
    const balances = getAccountRunningBalances(livret, { interets }, [
      transfer("t1", "2026-12-01", 500),
      transfer("t3", "2026-12-20", 50),
      transfer("t2", "2026-12-10", 200, false),
    ]);
    expect(Object.fromEntries(balances)).toEqual({ t3: 9000, interets: 8950, t2: 8937.7, t1: 9137.7 });
  });

  it("ignore les mouvements des autres comptes", () => {
    const other = { ...transfer("t1", "2026-12-01", 500), destinationAccountId: "autre" };
    expect(getAccountRunningBalances(livret, { x: { ...interets, accountId: "joint" } }, [other]).size).toBe(0);
  });

  it("une opération en attente ne change pas le solde, des intérêts ne concernent que l'épargne", () => {
    const attente = { ...interets, instanceId: "attente", paymentDate: "2026-12-22", isWaiting: true };
    const bancaires = { ...transfer("t1", "2026-12-20", 50), isInterest: true };
    expect(Object.fromEntries(getAccountRunningBalances(livret, { attente, interets }, [bancaires]))).toEqual({ attente: 9000, t1: 9000, interets: 8950 });
    expect(getAccountRunningBalances({ ...livret, id: "joint" }, {}, [bancaires]).size).toBe(0);
  });
});
