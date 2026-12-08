import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createDefaultAppSettings } from "../constants/settings";
import { AccountType, type Account } from "../types";

const { fetchInitialDataMock } = vi.hoisted(() => ({ fetchInitialDataMock: vi.fn() }));

vi.mock("../services/supabase", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase")>()),
  isSupabaseConfigured: () => true,
}));

vi.mock("../services/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/api")>()),
  fetchInitialData: fetchInitialDataMock,
}));

import { useBudget } from "../hooks/useBudget";

const snapshot = (accountName: string) => ({
  people: [],
  accounts: [{ id: "a1", name: accountName, type: AccountType.CHECKING, ownerId: "p1", currentBalance: 0, isJoint: false } satisfies Account],
  categories: [],
  configs: [],
  incomeConfigs: [],
  paidItems: {},
  settings: createDefaultAppSettings(),
  transfers: [],
  variableTransactions: [],
  savedLabels: [],
  authorizedUsers: [],
  projects: [],
});

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("useBudget - rechargements concurrents (P1-9)", () => {
  beforeEach(() => fetchInitialDataMock.mockReset());

  it("ignore la réponse d'un rechargement plus ancien arrivée en dernier", async () => {
    const initial = deferred<ReturnType<typeof snapshot>>();
    const reload = deferred<ReturnType<typeof snapshot>>();
    fetchInitialDataMock.mockReturnValueOnce(initial.promise).mockReturnValueOnce(reload.promise);

    const { result } = renderHook(() => useBudget(vi.fn()));
    await waitFor(() => expect(fetchInitialDataMock).toHaveBeenCalledTimes(1));

    // Une mutation relance un chargement silencieux pendant que le premier est en cours
    let reloadDone!: Promise<void>;
    act(() => {
      reloadDone = result.current.actions.loadData(true);
    });

    await act(async () => {
      reload.resolve(snapshot("récent"));
      await reloadDone;
    });
    expect(result.current.accounts[0]?.name).toBe("récent");

    // L'ancien instantané arrive après : il ne doit pas écraser le récent
    await act(async () => {
      initial.resolve(snapshot("ancien"));
      await initial.promise;
    });
    expect(result.current.accounts[0]?.name).toBe("récent");
    expect(result.current.loading).toBe(false);
  });

  it("une erreur d'un rechargement dépassé n'est pas affichée", async () => {
    const initial = deferred<ReturnType<typeof snapshot>>();
    fetchInitialDataMock.mockReturnValueOnce(initial.promise).mockResolvedValueOnce(snapshot("récent"));

    const { result } = renderHook(() => useBudget(vi.fn()));
    await waitFor(() => expect(fetchInitialDataMock).toHaveBeenCalledTimes(1));

    await act(async () => {
      await result.current.actions.loadData(true);
    });
    await act(async () => {
      initial.reject(new Error("réseau coupé"));
      await initial.promise.catch(() => undefined);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.accounts[0]?.name).toBe("récent");
  });
});
