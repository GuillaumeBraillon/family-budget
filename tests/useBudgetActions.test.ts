import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createDefaultAppSettings } from "../constants/settings";
import type { Transfer } from "../types";

const { fetchInitialDataMock, apiUpsertTransferMock, apiDeletePersonMock } = vi.hoisted(() => ({
  fetchInitialDataMock: vi.fn(),
  apiUpsertTransferMock: vi.fn(),
  apiDeletePersonMock: vi.fn(),
}));

vi.mock("../services/supabase", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase")>()),
  isSupabaseConfigured: () => true,
}));

vi.mock("../services/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/api")>()),
  fetchInitialData: fetchInitialDataMock,
  apiUpsertTransfer: apiUpsertTransferMock,
  apiDeletePerson: apiDeletePersonMock,
}));

import { useBudget } from "../hooks/useBudget";

const emptySnapshot = () => ({
  people: [],
  accounts: [],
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

const transfer: Transfer = { id: "t1", date: "2026-12-08", label: "Épargne", amount: 50, sourceAccountId: "a1", destinationAccountId: "a2" };

const setup = async () => {
  const report = vi.fn();
  const hook = renderHook(() => useBudget(report));
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return { report, ...hook };
};

describe("useBudget - contrat des actions (P2-3, P2-4, P2-5)", () => {
  beforeEach(() => {
    fetchInitialDataMock.mockReset().mockResolvedValue(emptySnapshot());
    apiUpsertTransferMock.mockReset();
    apiDeletePersonMock.mockReset();
  });

  it("une action en échec ne lève pas : erreur signalée en modale, pas d'écran global", async () => {
    apiUpsertTransferMock.mockResolvedValue({ data: null, error: { message: 'new row violates check constraint "transfers_amount_max"' } });
    const { result, report } = await setup();

    let outcome: Awaited<ReturnType<typeof result.current.actions.upsertTransfer>> | undefined;
    await act(async () => {
      outcome = await result.current.actions.upsertTransfer(transfer);
    });

    expect(outcome?.ok).toBe(false);
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(expect.any(Error), "Enregistrement d'un virement");
    expect(result.current.error).toBeNull();
    expect(fetchInitialDataMock).toHaveBeenCalledTimes(1); // pas de rechargement après un échec
  });

  it("une action CRUD réussie recharge les données et renvoie la réponse", async () => {
    apiDeletePersonMock.mockResolvedValue({ data: null, error: null });
    const { result, report } = await setup();

    let outcome: Awaited<ReturnType<typeof result.current.actions.deletePerson>> | undefined;
    await act(async () => {
      outcome = await result.current.actions.deletePerson("p1");
    });

    expect(outcome).toEqual({ ok: true, data: { data: null, error: null } });
    expect(report).not.toHaveBeenCalled();
    expect(fetchInitialDataMock).toHaveBeenCalledTimes(2);
  });

  it("une suppression refusée (clé étrangère) est expliquée à l'utilisateur", async () => {
    apiDeletePersonMock.mockResolvedValue({
      data: null,
      error: { message: 'update or delete on table "people" violates foreign key constraint "paid_item_beneficiaries_beneficiary_id_fkey"' },
    });
    const { result, report } = await setup();

    await act(async () => {
      await result.current.actions.deletePerson("p1");
    });

    const [error] = report.mock.calls[0] ?? [];
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(/personne ne peut pas être supprimée/i);
  });

  it("un rechargement silencieux en échec est signalé sans remplacer l'interface", async () => {
    const { result, report } = await setup();
    fetchInitialDataMock.mockRejectedValueOnce(new Error("réseau coupé"));

    await act(async () => {
      await result.current.actions.loadData(true);
    });

    expect(result.current.error).toBeNull();
    expect(report).toHaveBeenCalledWith(expect.any(Error), "Rechargement des données");
  });

  it("l'échec du chargement initial affiche l'écran d'erreur global", async () => {
    fetchInitialDataMock.mockReset().mockRejectedValue(new Error("réseau coupé"));
    const report = vi.fn();
    const { result } = renderHook(() => useBudget(report));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe("réseau coupé");
    expect(report).not.toHaveBeenCalled();
  });

  it("les actions et les paramètres sont stables d'un rendu à l'autre", async () => {
    const { result, rerender } = await setup();
    const { actions, settings } = result.current;

    rerender();

    expect(result.current.actions).toBe(actions);
    expect(result.current.actions.setPaidStatus).toBe(actions.setPaidStatus);
    expect(result.current.settings).toBe(settings);
  });
});
