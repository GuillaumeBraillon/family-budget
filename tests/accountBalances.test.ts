import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { AccountType } from "../types";
import type { Account } from "../types";

const { rpcMock, fromMock, fetchAccountsMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  fetchAccountsMock: vi.fn(),
}));

vi.mock("../services/supabase", () => ({
  supabase: { rpc: rpcMock, from: fromMock },
}));

vi.mock("../services/api", () => ({
  fetchAccounts: fetchAccountsMock,
}));

import { apiSetAccountBalance, apiUpsertAccount } from "../services/apiCrud";
import { applyBalanceDeltas, getPaidItemBalanceDeltas, getTransferBalanceDeltas, useBudgetBalances } from "../hooks/budget/useBudgetBalances";

const account = (id: string, currentBalance: number): Account => ({ id, name: `Compte ${id}`, type: AccountType.CHECKING, ownerId: "p1", currentBalance });

describe("getPaidItemBalanceDeltas (mêmes règles que le trigger SQL)", () => {
  it("création d'une dépense : débite le compte", () => {
    expect(getPaidItemBalanceDeltas(undefined, { accountId: "a1", amount: 50, type: "EXPENSE" })).toEqual({ a1: -50 });
  });

  it("création d'un revenu : crédite le compte", () => {
    expect(getPaidItemBalanceDeltas(undefined, { accountId: "a1", amount: 1200, type: "INCOME" })).toEqual({ a1: 1200 });
  });

  it("opération en attente : aucun impact avant de passer à « réel » (V3, comme le trigger)", () => {
    const waiting = { accountId: "a1", amount: 50, type: "EXPENSE" as const, isWaiting: true };
    const checked = { ...waiting, isWaiting: false };
    expect(getPaidItemBalanceDeltas(undefined, waiting)).toEqual({});
    expect(getPaidItemBalanceDeltas(waiting, null)).toEqual({});
    expect(getPaidItemBalanceDeltas(waiting, checked)).toEqual({ a1: -50 });
    expect(getPaidItemBalanceDeltas(checked, waiting)).toEqual({ a1: 50 });
  });

  it("dépointage / suppression : annule l'impact", () => {
    expect(getPaidItemBalanceDeltas({ accountId: "a1", amount: 50, type: "EXPENSE" }, null)).toEqual({ a1: 50 });
    expect(getPaidItemBalanceDeltas({ accountId: "a1", amount: 80, type: "INCOME" }, null)).toEqual({ a1: -80 });
  });

  it("modification du montant sur le même compte : applique la différence", () => {
    expect(getPaidItemBalanceDeltas({ accountId: "a1", amount: 50, type: "EXPENSE" }, { accountId: "a1", amount: 70, type: "EXPENSE" })).toEqual({ a1: -20 });
  });

  it("changement de compte : rembourse l'ancien et débite le nouveau", () => {
    expect(getPaidItemBalanceDeltas({ accountId: "a1", amount: 50, type: "EXPENSE" }, { accountId: "a2", amount: 50, type: "EXPENSE" })).toEqual({
      a1: 50,
      a2: -50,
    });
  });

  it("dépense → revenu : double l'impact dans l'autre sens", () => {
    expect(getPaidItemBalanceDeltas({ accountId: "a1", amount: 30, type: "EXPENSE" }, { accountId: "a1", amount: 30, type: "INCOME" })).toEqual({ a1: 60 });
  });

  it("aucun changement de montant, type ou compte : aucune variation", () => {
    expect(getPaidItemBalanceDeltas({ accountId: "a1", amount: 30, type: "EXPENSE" }, { accountId: "a1", amount: 30, type: "EXPENSE" })).toEqual({});
  });
});

describe("getTransferBalanceDeltas", () => {
  it("création : débite la source, crédite la destination", () => {
    expect(getTransferBalanceDeltas(undefined, { sourceAccountId: "a1", destinationAccountId: "a2", amount: 300 })).toEqual({ a1: -300, a2: 300 });
  });

  it("suppression : annule le virement", () => {
    expect(getTransferBalanceDeltas({ sourceAccountId: "a1", destinationAccountId: "a2", amount: 300 }, null)).toEqual({ a1: 300, a2: -300 });
  });

  it("intérêts : crédite l'épargne sans débiter la source (V2)", () => {
    const interest = { sourceAccountId: "a1", destinationAccountId: "a2", amount: 12, isInterest: true };
    expect(getTransferBalanceDeltas(undefined, interest)).toEqual({ a2: 12 });
    expect(getTransferBalanceDeltas(interest, null)).toEqual({ a2: -12 });
    expect(getTransferBalanceDeltas(interest, { ...interest, isInterest: false })).toEqual({ a1: -12 });
  });

  it("modification du montant et de la destination", () => {
    expect(
      getTransferBalanceDeltas(
        { sourceAccountId: "a1", destinationAccountId: "a2", amount: 300 },
        { sourceAccountId: "a1", destinationAccountId: "a3", amount: 250 }
      )
    ).toEqual({ a1: 50, a2: -300, a3: 250 });
  });
});

describe("applyBalanceDeltas", () => {
  it("arrondit au centime et ne touche pas aux autres comptes", () => {
    const accounts = [account("a1", 0.1), account("a2", 10)];
    const result = applyBalanceDeltas(accounts, { a1: 0.2 });
    expect(result[0]?.currentBalance).toBe(0.3);
    expect(result[1]).toBe(accounts[1]);
  });

  it("ignore une variation inférieure au demi-centime", () => {
    const accounts = [account("a1", 10)];
    expect(applyBalanceDeltas(accounts, { a1: 0.001 })[0]).toBe(accounts[0]);
  });
});

describe("useBudgetBalances", () => {
  beforeEach(() => {
    fetchAccountsMock.mockReset();
  });

  const renderBalances = (initial: Account[]) =>
    renderHook(() => {
      const [data, setData] = useState({ accounts: initial });
      return { data, ...useBudgetBalances(setData) };
    });

  it("applyOptimisticDeltas met à jour l'affichage sans appel réseau", () => {
    const { result } = renderBalances([account("a1", 100)]);
    act(() => result.current.applyOptimisticDeltas({ a1: -25.5 }));
    expect(result.current.data.accounts[0]?.currentBalance).toBe(74.5);
    expect(fetchAccountsMock).not.toHaveBeenCalled();
  });

  it("refreshAccountBalances remplace les soldes par ceux de la base", async () => {
    fetchAccountsMock.mockResolvedValue([account("a1", 42)]);
    const { result } = renderBalances([account("a1", 100)]);
    await act(() => result.current.refreshAccountBalances());
    expect(result.current.data.accounts[0]?.currentBalance).toBe(42);
  });

  it("une relecture plus ancienne n'écrase pas une mise à jour optimiste plus récente", async () => {
    let resolveFetch: (accounts: Account[]) => void = () => {};
    fetchAccountsMock.mockReturnValue(new Promise<Account[]>((resolve) => (resolveFetch = resolve)));
    const { result } = renderBalances([account("a1", 100)]);

    let refresh: Promise<void> = Promise.resolve();
    act(() => {
      refresh = result.current.refreshAccountBalances();
    });
    act(() => result.current.applyOptimisticDeltas({ a1: -10 }));
    await act(async () => {
      resolveFetch([account("a1", 100)]);
      await refresh;
    });

    expect(result.current.data.accounts[0]?.currentBalance).toBe(90);
  });
});

describe("apiUpsertAccount", () => {
  beforeEach(() => {
    fromMock.mockReset();
  });

  const mockAccountsTable = (updatedRows: { id: string }[]) => {
    const updateSelect = vi.fn().mockResolvedValue({ data: updatedRows, error: null });
    const eq = vi.fn(() => ({ select: updateSelect }));
    const update = vi.fn(() => ({ eq }));
    const insertSelect = vi.fn().mockResolvedValue({ data: [{ id: "a1" }], error: null });
    const insert = vi.fn(() => ({ select: insertSelect }));
    fromMock.mockReturnValue({ update, insert });
    return { update, eq, insert };
  };

  it("compte existant : met à jour sans jamais envoyer current_balance", async () => {
    const { update, eq, insert } = mockAccountsTable([{ id: "a1" }]);

    const res = await apiUpsertAccount({ ...account("a1", 999), bankName: "Banque", isJoint: true });

    expect(res.error).toBeNull();
    expect(fromMock).toHaveBeenCalledWith("accounts");
    expect(update).toHaveBeenCalledWith({ name: "Compte a1", type: AccountType.CHECKING, owner_id: "p1", bank_name: "Banque", is_joint: true });
    expect(eq).toHaveBeenCalledWith("id", "a1");
    expect(insert).not.toHaveBeenCalled();
  });

  it("nouveau compte : insère avec le solde initial arrondi au centime", async () => {
    const { insert } = mockAccountsTable([]);

    await apiUpsertAccount(account("a9", 10.005));

    expect(insert).toHaveBeenCalledWith({
      id: "a9",
      name: "Compte a9",
      type: AccountType.CHECKING,
      owner_id: "p1",
      bank_name: null,
      is_joint: false,
      current_balance: 10.01,
    });
  });

  it("erreur à la mise à jour : la renvoie sans tenter d'insertion", async () => {
    const updateSelect = vi.fn().mockResolvedValue({ data: null, error: { message: "permission denied" } });
    const insert = vi.fn();
    fromMock.mockReturnValue({ update: () => ({ eq: () => ({ select: updateSelect }) }), insert });

    const res = await apiUpsertAccount(account("a1", 0));

    expect(res.error).toEqual({ message: "permission denied" });
    expect(insert).not.toHaveBeenCalled();
  });
});

describe("apiSetAccountBalance", () => {
  it("appelle la RPC set_account_balance avec un solde arrondi au centime", async () => {
    rpcMock.mockResolvedValue({ data: 12.35, error: null });
    await apiSetAccountBalance("a1", 12.345);
    expect(rpcMock).toHaveBeenCalledWith("set_account_balance", { p_account_id: "a1", p_balance: 12.35 });
  });
});
