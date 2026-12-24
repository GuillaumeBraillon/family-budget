import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SavingsByCategoryCard } from "../components/features/Analytics/components/SavingsByCategoryCard";
import { AdminStatusProvider, AdminViewProvider } from "../contexts/AdminViewContext";
import { AccountType, type CategoryDef, type PaidItemDetails, type Person, type VariableTransaction } from "../types";

const shared = [
  { beneficiaryId: "p1", amount: 70 },
  { beneficiaryId: "p2", amount: 30 },
];
const variable = { isWaiting: false, isExtra: false, accountId: "joint", date: "2025-03-10", beneficiaryAmounts: shared };
const transactions = [
  { ...variable, id: "v1", label: "Courses", amount: 100, category: "Alimentation", type: "EXPENSE" },
  { ...variable, id: "v2", label: "Remboursement", amount: 100, category: "Santé", type: "INCOME", isRefund: true },
] as VariableTransaction[];
const paidItems = {
  "loyer-2025-03": {
    instanceId: "loyer-2025-03",
    label: "Loyer",
    amount: 100,
    paymentDate: "2025-03-05",
    accountId: "joint",
    category: "Logement",
    type: "EXPENSE",
    isVariable: false,
    beneficiaryAmounts: shared,
  },
} as unknown as Record<string, PaidItemDetails>;

const setup = () =>
  render(
    <AdminViewProvider>
      <AdminStatusProvider isActualAdmin>
        <SavingsByCategoryCard
          accounts={[{ id: "joint", name: "Joint", type: AccountType.CHECKING, ownerId: "p1", currentBalance: 0, isJoint: true }]}
          configs={[]}
          incomeConfigs={[]}
          paidItems={paidItems}
          variableTransactions={transactions}
          categories={["Alimentation", "Santé", "Logement"].map((name) => ({ id: name, name, type: "EXPENSE", subCategories: [] })) as CategoryDef[]}
          people={[{ id: "p1", name: "Alex" } as Person, { id: "p2", name: "Sam" } as Person]}
          year={2025}
          onNavigateToPlanner={vi.fn()}
        />
      </AdminStatusProvider>
    </AdminViewProvider>
  );

/** Total annuel affiché pour une catégorie */
const total = (category: string) => {
  const cells = within(screen.getByText(category).closest("tr") as HTMLElement).getAllByRole("cell");
  return cells.at(-1)?.textContent?.replace(/\s/g, "");
};
const choose = (name: string) => fireEvent.click(screen.getByRole("checkbox", { name }));

describe("analyse par catégorie : opérations partagées", () => {
  it("compte le montant entier sans filtre, et la part de chaque bénéficiaire avec un filtre", () => {
    setup();
    expect(["Alimentation", "Santé", "Logement"].map(total)).toEqual(["100,00€", "-100,00€", "100,00€"]);

    // Le second bénéficiaire est proposé, et seule sa part est comptée
    fireEvent.click(screen.getByRole("button", { name: "Bénéficiaires" }));
    choose("Sam");
    expect(["Alimentation", "Santé", "Logement"].map(total)).toEqual(["30,00€", "-30,00€", "30,00€"]);

    choose("Alex");
    expect(["Alimentation", "Santé", "Logement"].map(total)).toEqual(["100,00€", "-100,00€", "100,00€"]);

    choose("Sam");
    expect(["Alimentation", "Santé", "Logement"].map(total)).toEqual(["70,00€", "-70,00€", "70,00€"]);
  });
});
