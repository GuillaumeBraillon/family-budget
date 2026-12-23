import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountType, type Account, type CategoryDef, type Person } from "../types";

const { suggestMock } = vi.hoisted(() => ({ suggestMock: vi.fn() }));
vi.mock("../hooks/useCategoryAutoSuggest", () => ({
  useCategoryAutoSuggest: () => ({ suggestFromLabel: suggestMock, isLoading: false }),
}));

import { useTransactionForm } from "../hooks/transactions/useTransactionForm";

const accounts: Account[] = [{ id: "a1", name: "Joint", type: AccountType.CHECKING, ownerId: "p1", currentBalance: 0, isJoint: true }];
const people: Person[] = [{ id: "p1", name: "Famille" }];
const categories: CategoryDef[] = [
  { id: "c1", name: "Loisirs", type: "EXPENSE", subCategories: [{ id: "s1", name: "Streaming", categoryId: "c1" }] },
  { id: "c2", name: "Courses", type: "EXPENSE", subCategories: [] },
];
const loisirs = { category_id: "c1", sub_category_id: "s1" };

describe("suggestion de catégorie pendant la saisie (M6)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    suggestMock.mockReset().mockResolvedValue(loisirs);
  });
  afterEach(() => void vi.useRealTimers());

  const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
  const openForm = async () => {
    const hook = renderHook(({ isOpen }) => useTransactionForm({ accounts, people, categories, defaultDate: "2026-12-24", isOpen, editingTransaction: null }), {
      initialProps: { isOpen: true },
    });
    await wait(0);
    return hook;
  };

  it("envoie une seule requête après la pause, pour le dernier libellé", async () => {
    const { result } = await openForm();
    for (const text of ["Net", "Netf", "Netfl", "Netflix"]) {
      act(() => result.current.handleLabelChange(text));
      await wait(100);
    }
    expect(suggestMock).not.toHaveBeenCalled();
    await wait(300);
    expect(suggestMock.mock.calls).toEqual([["Netflix"]]);
    expect([result.current.category, result.current.subCategory]).toEqual(["Loisirs", "Streaming"]);
  });

  it("une réponse tardive ne remplace pas la catégorie choisie ni ne suit un autre libellé", async () => {
    let answer!: (value: typeof loisirs) => void;
    suggestMock.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const { result } = await openForm();

    act(() => result.current.handleLabelChange("Netflix"));
    await wait(300);
    act(() => result.current.setCategory("Courses"));
    await act(async () => answer(loisirs));
    expect(result.current.category).toBe("Courses");

    act(() => result.current.handleLabelChange("Netflix 2"));
    await wait(300);
    act(() => result.current.handleLabelChange("Ne"));
    await act(async () => answer(loisirs));
    expect(result.current.category).toBe("Courses");
  });

  it("n'interroge pas la base après la fermeture du formulaire", async () => {
    const { result, rerender } = await openForm();
    act(() => result.current.handleLabelChange("Netflix"));
    rerender({ isOpen: false });
    await wait(1000);
    expect(suggestMock).not.toHaveBeenCalled();
  });
});
