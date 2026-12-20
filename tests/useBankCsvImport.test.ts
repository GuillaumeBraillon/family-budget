import { describe, it, expect } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useBankCsvImport, type UseBankCsvImportParams } from "../hooks/operations/useBankCsvImport";
import { AccountType, type Account, type CategoryDef, type Person, type SavedLabel } from "../types";

const HEADER =
  "Date de comptabilisation;Libelle simplifie;Libelle operation;Reference;Informations complementaires;Type operation;Categorie;Sous categorie;Debit;Credit;Date operation;Date de valeur;Pointage operation";

const CSV = [
  HEADER,
  "08/12/2026;CB BOUL MARIE;CB BOUL MARIE FACT 071226;ref-1;;Carte bancaire;;;-12,40;;07/12/2026;08/12/2026;0",
  "09/12/2026;VIR EMPLOYEUR;VIR SEPA EMPLOYEUR SALAIRE;ref-2;;Virement;;;;2500,00;09/12/2026;09/12/2026;0",
].join("\r\n");

const accounts: Account[] = [{ id: "acc-joint", name: "Joint", type: AccountType.CHECKING, ownerId: "p-family", currentBalance: 0 }];
const people: Person[] = [
  { id: "p-family", name: "Famille" },
  { id: "p-child", name: "Enfant" },
];
const categories: CategoryDef[] = [
  { id: "cat-food", name: "Alimentation", type: "EXPENSE", subCategories: [{ id: "sub-bakery", name: "Boulangerie", categoryId: "cat-food" }] },
  { id: "cat-salary", name: "Salaires", type: "INCOME", subCategories: [] },
];
const savedLabels: SavedLabel[] = [
  {
    id: "l1",
    name: "Boulangerie",
    type: AccountType.CHECKING,
    isExpense: true,
    categoryId: "cat-food",
    subCategoryId: "sub-bakery",
    beneficiaryId: "p-child",
    accountId: "acc-other",
    isExtra: true,
  },
];

const params: UseBankCsvImportParams = { accounts, people, categories, configs: [], incomeConfigs: [], paidItems: {}, transfers: [], savedLabels };

const setup = async () => {
  const hook = renderHook(() => useBankCsvImport(params));
  await act(async () => {
    await hook.result.current.loadFile(new File([CSV], "releve.csv", { type: "text/csv" }));
  });
  return hook;
};

describe("useBankCsvImport : libellé et options par ligne", () => {
  it("propose les libellés enregistrés selon le sens de la ligne", async () => {
    const { result } = await setup();
    expect(result.current.labelOptions).toEqual({ EXPENSE: ["Boulangerie"], INCOME: [] });
  });

  it("applique les options d'un libellé enregistré, comme le formulaire, sans changer le compte du relevé", async () => {
    const { result } = await setup();
    const debit = result.current.candidates.find((c) => c.type === "EXPENSE");
    if (!debit) throw new Error("débit attendu");
    expect(result.current.getChoice(debit)).toMatchObject({ label: "CB BOUL MARIE", category: "", isExtra: false });

    act(() => result.current.setLabel(debit, "boulangerie"));
    expect(result.current.getChoice(debit)).toMatchObject({
      label: "boulangerie",
      category: "Alimentation",
      subCategory: "Boulangerie",
      beneficiaryId: "p-child",
      isExtra: true,
    });

    // Un libellé inconnu ne change que le texte
    act(() => result.current.setLabel(debit, "Pain"));
    expect(result.current.getChoice(debit)).toMatchObject({ label: "Pain", category: "Alimentation", isExtra: true });

    const [tx] = result.current.buildPayload().variables.filter((v) => v.id === debit.id);
    expect(tx).toMatchObject({
      label: "Pain",
      accountId: "acc-joint",
      category: "Alimentation",
      subCategory: "Boulangerie",
      beneficiaryId: "p-child",
      isExtra: true,
    });
  });

  it("enregistre les options hors budget et salaire choisies", async () => {
    const { result } = await setup();
    const credit = result.current.candidates.find((c) => c.type === "INCOME");
    if (!credit) throw new Error("crédit attendu");
    act(() => {
      result.current.setCategory(credit.id, "Salaires", "");
      result.current.setSalary(credit.id, true);
      result.current.setExtra(credit.id, true);
    });
    const tx = result.current.buildPayload().variables.find((v) => v.id === credit.id);
    expect(tx).toMatchObject({ type: "INCOME", category: "Salaires", isSalary: true, isRefund: false, isExtra: true });
  });
});
