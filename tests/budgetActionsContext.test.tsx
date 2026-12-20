import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderHook } from "@testing-library/react";
import { BudgetActionsProvider, useBudgetActionsContext } from "../contexts/BudgetActionsContext";
import type { BudgetActions } from "../hooks/useBudget";

// Le contexte ne fait que transmettre l'objet : quelques actions suffisent pour le test.
const fakeActions = { upsertPerson: vi.fn(), deletePerson: vi.fn() } as unknown as BudgetActions;

describe("BudgetActionsContext (P3-4)", () => {
  it("refuse d'être lu hors de BudgetActionsProvider", () => {
    // React journalise l'erreur levée pendant le rendu : on la masque pour garder une sortie lisible.
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => renderHook(() => useBudgetActionsContext())).toThrow("useBudgetActionsContext must be used within BudgetActionsProvider");
    consoleError.mockRestore();
  });

  it("transmet les actions telles quelles, même objet d'un rendu à l'autre", () => {
    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => <BudgetActionsProvider actions={fakeActions}>{children}</BudgetActionsProvider>;
    const { result, rerender } = renderHook(() => useBudgetActionsContext(), { wrapper });
    expect(result.current).toBe(fakeActions);
    rerender();
    expect(result.current).toBe(fakeActions);
  });
});
