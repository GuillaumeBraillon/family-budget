import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createDefaultAppSettings } from "../constants/settings";
import type { PaidItemDetails, VariableTransaction } from "../types";

const { fetchInitialDataMock, upsertVariableMock, setPaidStatusMock, updateSettingsMock } = vi.hoisted(() => ({
  fetchInitialDataMock: vi.fn(),
  upsertVariableMock: vi.fn(),
  setPaidStatusMock: vi.fn(),
  updateSettingsMock: vi.fn(),
}));

vi.mock("../services/supabase", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase")>()),
  isSupabaseConfigured: () => true,
}));

vi.mock("../services/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/api")>()),
  fetchInitialData: fetchInitialDataMock,
  apiUpsertVariableTransaction: upsertVariableMock,
  apiSetPaidStatus: setPaidStatusMock,
  apiUpdateSettings: updateSettingsMock,
}));

import { useBudget } from "../hooks/useBudget";

const snapshot = () => ({
  people: [],
  accounts: [],
  categories: [],
  configs: [{ id: "cfg", label: "Cantine", amount: 50, category: "", beneficiaryId: "p1", accountId: "a1", dayOfMonth: 5 }],
  incomeConfigs: [],
  paidItems: {},
  settings: { ...createDefaultAppSettings(), operations_sorting: ["old"] },
  transfers: [],
  variableTransactions: [],
  savedLabels: [],
  authorizedUsers: [],
  projects: [],
});

const tx = (id: string, label: string): VariableTransaction => ({
  id,
  date: "2026-12-07",
  label,
  amount: 10,
  category: "",
  accountId: "a1",
  type: "EXPENSE",
  isWaiting: false,
  isExtra: false,
});

const recurring: PaidItemDetails = {
  instanceId: "cfg-2026-12",
  amount: 50,
  paymentDate: "2026-12-05",
  accountId: "a1",
  label: "Cantine",
  category: "",
  type: "EXPENSE",
  isVariable: false,
  isWaiting: false,
  isExtra: false,
};

describe("useBudget - import d'un relevé bancaire", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchInitialDataMock.mockResolvedValue(snapshot());
    updateSettingsMock.mockResolvedValue({ error: null });
    setPaidStatusMock.mockResolvedValue({ error: null });
  });

  it("enregistre chaque opération, met le tri à jour une fois et signale les échecs partiels", async () => {
    upsertVariableMock.mockImplementation(async (t: VariableTransaction) => (t.id === "imp_b" ? { error: { message: "refusé" } } : { error: null }));
    const reportError = vi.fn();
    const { result } = renderHook(() => useBudget(reportError));
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome!: Awaited<ReturnType<typeof result.current.actions.importBankOperations>>;
    await act(async () => {
      outcome = await result.current.actions.importBankOperations({ variables: [tx("imp_a", "A"), tx("imp_b", "B")], recurring: [recurring] });
    });

    expect(outcome).toEqual({ ok: true, data: { imported: 2, failed: 1 } });
    expect(setPaidStatusMock).toHaveBeenCalledWith(recurring, "cfg-2026-12");
    expect(updateSettingsMock).toHaveBeenCalledTimes(1);
    expect(updateSettingsMock).toHaveBeenCalledWith({ operations_sorting: ["cfg-2026-12", "imp_a", "old"] });
    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError.mock.calls[0]?.[0].message).toContain("B : refusé");
    // Chargement initial + un seul rechargement
    expect(fetchInitialDataMock).toHaveBeenCalledTimes(2);
  });

  it("renvoie un échec si aucune opération n'a pu être importée", async () => {
    upsertVariableMock.mockResolvedValue({ error: { message: "refusé" } });
    const reportError = vi.fn();
    const { result } = renderHook(() => useBudget(reportError));
    await waitFor(() => expect(result.current.loading).toBe(false));

    let outcome!: Awaited<ReturnType<typeof result.current.actions.importBankOperations>>;
    await act(async () => {
      outcome = await result.current.actions.importBankOperations({ variables: [tx("imp_a", "A")], recurring: [] });
    });

    expect(outcome.ok).toBe(false);
    expect(updateSettingsMock).not.toHaveBeenCalled();
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining("Aucune opération importée") }),
      "Import d'un relevé bancaire"
    );
  });
});

describe("useBudget - échec d'une écriture secondaire (M3)", () => {
  const refused = { error: { message: "tri refusé" } };
  beforeEach(() => {
    vi.clearAllMocks();
    fetchInitialDataMock.mockResolvedValue(snapshot());
    upsertVariableMock.mockResolvedValue({ error: null });
    setPaidStatusMock.mockResolvedValue({ error: null });
    updateSettingsMock.mockResolvedValue(refused);
  });
  const setup = async () => {
    const reportError = vi.fn();
    const { result } = renderHook(() => useBudget(reportError));
    await waitFor(() => expect(result.current.loading).toBe(false));
    return { reportError, result };
  };

  it("opération : enregistrée et rechargée, l'échec du tri est signalé à part", async () => {
    const { reportError, result } = await setup();
    const outcome = await act(() => result.current.actions.upsertVariableTransaction(tx("v1", "Pain")));
    expect(outcome).toEqual({ ok: true, data: undefined });
    expect(fetchInitialDataMock).toHaveBeenCalledTimes(2);
    expect(reportError.mock.calls).toEqual([[expect.objectContaining({ message: "tri refusé" }), "Opération enregistrée. Mise à jour du tri"]]);
  });

  it("pointage : acquis et rechargé, l'échec du tri est signalé à part", async () => {
    const { reportError, result } = await setup();
    const outcome = await act(() => result.current.actions.setPaidStatus(recurring, recurring.instanceId));
    expect(outcome.ok).toBe(true);
    expect(fetchInitialDataMock).toHaveBeenCalledTimes(2);
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it("l'échec de l'opération elle-même reste un échec", async () => {
    upsertVariableMock.mockResolvedValue({ error: { message: "refusé" } });
    const { reportError, result } = await setup();
    const outcome = await act(() => result.current.actions.upsertVariableTransaction(tx("v1", "Pain")));
    expect(outcome.ok).toBe(false);
    expect(updateSettingsMock).not.toHaveBeenCalled();
    expect(reportError).toHaveBeenCalledWith(expect.objectContaining({ message: "refusé" }), "Enregistrement d'une transaction");
  });
});
