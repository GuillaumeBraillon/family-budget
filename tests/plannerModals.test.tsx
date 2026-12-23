import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlannerModals } from "../components/features/Operations/components/PlannerModals";
import { usePlannerUI } from "../hooks/usePlannerUI";
import { AccountType, type Account, type PaidItemDetails, type PlannedItem } from "../types";

const accounts: Account[] = [{ id: "joint", name: "Joint", type: AccountType.CHECKING, ownerId: "p1", currentBalance: 100, isJoint: true }];
const people = [{ id: "p1", name: "Alex" }] as React.ComponentProps<typeof PlannerModals>["people"];
const loyer = {
  instanceId: "loyer-2026-12",
  label: "Loyer",
  amount: 850,
  type: "EXPENSE",
  source: "RECURRING",
  accountId: "joint",
  beneficiaryId: "p1",
  category: "Logement",
} as PlannedItem;

const Harness = ({ onTogglePaid }: { onTogglePaid: React.ComponentProps<typeof PlannerModals>["onTogglePaid"] }) => {
  const ui = usePlannerUI();
  return (
    <>
      <button onClick={() => ui.openConfirmModal(loyer, "joint")}>ouvrir</button>
      <PlannerModals
        confirmModal={ui.confirmModal}
        uncheckModal={ui.uncheckModal}
        accounts={accounts}
        people={people}
        onTogglePaid={onTogglePaid}
        onCloseConfirm={ui.closeConfirmModal}
        onCloseUncheck={ui.closeUncheckModal}
        setConfirmModal={ui.setConfirmModal}
      />
    </>
  );
};

const open = () => {
  const onTogglePaid = vi.fn(async (_details: PaidItemDetails | null, _id: string) => ({ ok: true as const, data: undefined }));
  render(<Harness onTogglePaid={onTogglePaid} />);
  fireEvent.click(screen.getByText("ouvrir"));
  // Le premier champ à 850 est le montant de l'échéance, le second la part du bénéficiaire
  const amount = screen.getAllByDisplayValue("850")[0] as HTMLInputElement;
  return { onTogglePaid, amount };
};

describe("pointage d'une échéance (M2)", () => {
  it("laisse vider le montant, sans pouvoir valider ni proposer « non payée » à la place", () => {
    const { amount } = open();
    fireEvent.change(amount, { target: { value: "" } });
    expect(amount.value).toBe("");
    expect(screen.getByText("Le montant est obligatoire")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Valider l'opération" })).toBeDisabled();
  });

  it("refuse un montant négatif", () => {
    const { amount, onTogglePaid } = open();
    fireEvent.change(amount, { target: { value: "-850" } });
    expect(screen.getByText("Le montant ne peut pas être négatif")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Valider l'opération" }));
    expect(onTogglePaid).not.toHaveBeenCalled();
  });

  it("enregistre le montant saisi, arrondi au centime", async () => {
    const { amount, onTogglePaid } = open();
    fireEvent.change(amount, { target: { value: "860.456" } });
    fireEvent.click(screen.getByRole("button", { name: "Valider l'opération" }));
    await waitFor(() => expect(onTogglePaid).toHaveBeenCalledWith(expect.objectContaining({ amount: 860.46, type: "EXPENSE" }), "loyer-2026-12"));
  });

  it("garde « Non payée ce mois-ci » disponible quand le montant est vide", async () => {
    const { amount, onTogglePaid } = open();
    fireEvent.change(amount, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Non payée ce mois-ci" }));
    await waitFor(() => expect(onTogglePaid).toHaveBeenCalledWith(expect.objectContaining({ amount: 0, beneficiaryAmounts: [] }), "loyer-2026-12"));
  });
});
