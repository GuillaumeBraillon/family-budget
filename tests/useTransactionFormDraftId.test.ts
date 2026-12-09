import { describe, it, expect, vi, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { AccountType, type Account, type Person } from "../types";

vi.mock("../hooks/useCategoryAutoSuggest", () => ({
  useCategoryAutoSuggest: () => ({ suggestFromLabel: vi.fn(), isLoading: false }),
}));

import { useTransactionForm } from "../hooks/transactions/useTransactionForm";

const accounts: Account[] = [{ id: "a1", name: "Joint", type: AccountType.CHECKING, ownerId: "p1", currentBalance: 0, isJoint: true }];
const people: Person[] = [{ id: "p1", name: "Famille" }];

const fill = (form: ReturnType<typeof useTransactionForm>) => {
  form.setLabel("Courses");
  form.setAmount("12.5");
  form.setSelectedBeneficiaryAmounts([{ beneficiaryId: "p1", amount: 12.5 }]);
};

describe("useTransactionForm - identifiant d'une nouvelle opération", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reste le même entre deux essais et change à la réouverture du formulaire", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1000);
    const { result, rerender } = renderHook(
      ({ isOpen }) => useTransactionForm({ accounts, people, defaultDate: "2026-12-09", isOpen, editingTransaction: null }),
      {
        initialProps: { isOpen: true },
      }
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    act(() => fill(result.current));
    now.mockReturnValue(2000);
    const first = result.current.handleSubmit(false);
    now.mockReturnValue(3000);
    const retry = result.current.handleSubmit(false);
    expect(first?.id).toBe("var_1000");
    expect(retry?.id).toBe("var_1000");

    // Fermeture puis réouverture : nouvelle opération, nouvel identifiant
    rerender({ isOpen: false });
    rerender({ isOpen: true });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => fill(result.current));
    expect(result.current.handleSubmit(false)?.id).toBe("var_3000");
  });
});
