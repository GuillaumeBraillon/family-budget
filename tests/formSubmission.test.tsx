import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TransferForm } from "../components/features/Transfers/components/TransferForm";
import { PeopleManager } from "../components/features/Configuration/components/organisms/PeopleManager";
import { UsersManager } from "../components/features/Configuration/components/organisms/UsersManager";
import { AuthorizationErrorView } from "../components/features/Auth/AuthorizationErrorView";
import { AdminStatusProvider, AdminViewProvider } from "../contexts/AdminViewContext";
import type { ActionResult } from "../hooks/budget/actionResult";
import { useTransferForm } from "../hooks/transfers/useTransferForm";
import { AccountType, type Account, type AuthorizedUser, type Transfer } from "../types";

const OK: ActionResult = { ok: true, data: undefined };
const FAILED: ActionResult = { ok: false, error: new Error("réseau") };
const accounts: Account[] = [
  { id: "joint", name: "Joint", type: AccountType.CHECKING, ownerId: "p1", currentBalance: 100, isJoint: true },
  { id: "livret", name: "Livret", type: AccountType.SAVINGS, ownerId: "p1", currentBalance: 9000 },
];
const virement: Transfer = { id: "tr_1", date: "2026-12-23", label: "Épargne", amount: 50, sourceAccountId: "joint", destinationAccountId: "livret" };
// L'initialisation des formulaires passe par un setTimeout(0)
const flushTimers = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))));

afterEach(() => vi.restoreAllMocks());

describe("virement en double", () => {
  it("garde le même identifiant entre deux essais, et en change à la réouverture", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1000);
    const { result, rerender } = renderHook(({ isOpen }) => useTransferForm({ accounts, defaultDate: "2026-12-23", isOpen }), {
      initialProps: { isOpen: true },
    });
    const fill = () =>
      act(() => {
        result.current.setLabel("Épargne");
        result.current.setAmount("50");
        result.current.setDestinationAccountId("livret");
      });
    const submit = () => {
      let id: string | undefined;
      act(() => {
        id = result.current.handleSubmit(() => undefined)?.id;
      });
      return id;
    };
    await flushTimers();
    fill();
    now.mockReturnValue(2000);
    expect([submit(), submit()]).toEqual(["tr_1000", "tr_1000"]);

    rerender({ isOpen: false });
    rerender({ isOpen: true });
    await flushTimers();
    fill();
    expect(submit()).toBe("tr_2000");
  });

  it("intérêts : crédite le compte d'épargne affiché, même sans le choisir", async () => {
    const { result } = renderHook(() => useTransferForm({ accounts, defaultDate: "2026-12-31", isOpen: true }));
    await flushTimers();
    act(() => {
      result.current.setLabel("Intérêts 2026");
      result.current.setAmount("12.34");
      result.current.setIsInterest(true);
    });
    let transfer: Transfer | null = null;
    act(() => {
      transfer = result.current.handleSubmit(() => undefined);
    });
    expect(transfer).toMatchObject({ isInterest: true, sourceAccountId: "joint", destinationAccountId: "livret", amount: 12.34 });
  });

  it("ne transforme pas un virement en intérêts à cause de son libellé", async () => {
    const editingTransfer = { ...virement, label: "Ajustement épargne" };
    const { result } = renderHook(() => useTransferForm({ accounts, defaultDate: "2026-12-23", isOpen: true, editingTransfer }));
    await flushTimers();
    expect(result.current.isInterest).toBe(false);
  });

  it("n'envoie qu'un virement sur un double clic et ne ferme qu'après le succès", async () => {
    let finish!: (result: ActionResult) => void;
    const onUpsert = vi.fn(() => new Promise<ActionResult>((resolve) => (finish = resolve)));
    const onClose = vi.fn();
    render(<TransferForm isOpen onClose={onClose} accounts={accounts} defaultDate="2026-12-23" editingTransfer={virement} onUpsertTransfer={onUpsert} />);
    await flushTimers();

    const button = screen.getByRole("button", { name: "Mettre à jour" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onUpsert).toHaveBeenCalledTimes(1);
    expect(button).toHaveProperty("disabled", true);
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => finish(FAILED));
    expect(onClose).not.toHaveBeenCalled();
    expect(button).toHaveProperty("disabled", false);

    fireEvent.click(button);
    await act(async () => finish(OK));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("formulaires de réglages", () => {
  it("garde la saisie si l'enregistrement échoue, ferme s'il réussit", async () => {
    const onUpsert = vi.fn().mockResolvedValueOnce(FAILED).mockResolvedValueOnce(OK);
    render(
      <AdminViewProvider>
        <AdminStatusProvider isActualAdmin>
          <PeopleManager people={[{ id: "p1", name: "Alex" }]} onUpsertPerson={onUpsert} onDeletePerson={vi.fn()} />
        </AdminStatusProvider>
      </AdminViewProvider>
    );
    fireEvent.click(screen.getByText("Alex"));
    const input = screen.getByDisplayValue("Alex");
    fireEvent.change(input, { target: { value: "Alexis" } });

    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Enregistrer" })));
    expect(screen.queryByDisplayValue("Alexis")).not.toBeNull();

    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Enregistrer" })));
    await waitFor(() => expect(screen.queryByDisplayValue("Alexis")).toBeNull());
    expect(onUpsert).toHaveBeenCalledTimes(2);
  });
});

describe("gestion des utilisateurs", () => {
  const users: AuthorizedUser[] = [
    { email: "Admin@test.fr", isAllowed: true, isAdmin: true, addedAt: "2026-01-01" },
    { email: "membre@test.fr", isAllowed: true, isAdmin: false, addedAt: "2026-01-01" },
  ];
  const setup = () => {
    const onDelete = vi.fn().mockResolvedValue(OK);
    const onToggle = vi.fn().mockResolvedValue(OK);
    render(<UsersManager users={users} currentUserEmail="admin@test.fr" onDeleteUser={onDelete} onToggleAuthorization={onToggle} onUpdateNotes={vi.fn()} />);
    return { onDelete, onToggle };
  };

  it("ne propose ni révocation ni suppression de son propre compte", () => {
    setup();
    expect(screen.queryByRole("button", { name: /Révoquer l'accès de Admin@test.fr/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Supprimer définitivement Admin@test.fr/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Supprimer définitivement membre@test.fr/ })).not.toBeNull();
  });

  it("demande confirmation avant de supprimer ou de révoquer", async () => {
    const { onDelete, onToggle } = setup();
    fireEvent.click(screen.getByRole("button", { name: /Supprimer définitivement membre/ }));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Supprimer définitivement membre/ }));
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Supprimer" })));
    expect(onDelete).toHaveBeenCalledExactlyOnceWith("membre@test.fr");

    fireEvent.click(screen.getByRole("button", { name: /Révoquer l'accès de membre/ }));
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Révoquer" })));
    expect(onToggle).toHaveBeenCalledExactlyOnceWith("membre@test.fr", false);
  });
});

describe("AuthorizationErrorView", () => {
  it("propose de réessayer sans parler de refus", () => {
    const onRetry = vi.fn();
    render(<AuthorizationErrorView onRetry={onRetry} onLogout={vi.fn()} />);
    expect(screen.queryByText(/refusé/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
