import { describe, it, expect } from "vitest";
import {
  buildImportId,
  buildRecurringPaidItem,
  buildVariableTransaction,
  decodeCsvBytes,
  findSavedLabel,
  getSavedLabelOptions,
  labelsShareWord,
  parseBankCsv,
  parseFrenchAmount,
  parseFrenchDate,
  prepareImportCandidates,
  splitCsv,
  type BankCsvRow,
  type ImportChoice,
  type ImportContext,
} from "../services/bankCsvImport";
import { AccountType, type CategoryDef, type ExpenseConfig, type PaidItemDetails, type SavedLabel } from "../types";

const HEADER =
  "Date de comptabilisation;Libelle simplifie;Libelle operation;Reference;Informations complementaires;Type operation;Categorie;Sous categorie;Debit;Credit;Date operation;Date de valeur;Pointage operation";

const SAMPLE = [
  HEADER,
  "08/12/2026;PayPal;PRLV PayPal Europe S.a.r.l. et C;2634185G11075890;2634185G11075890-;Prelevement;Shopping et services;Shopping et services - autre;-41,59;;08/12/2026;08/12/2026;0",
  "08/12/2026;CB REST SCOL NE;CB REST SCOL CB NE FACT 071226;ab389b38-a1b0-4d74-928a-1db8e5ffa11b;;Carte bancaire;Juridique et administratif;Juridique et administratif - autre;-149,60;;07/12/2026;08/12/2026;0",
].join("\r\n");

const row = (overrides: Partial<BankCsvRow> = {}): BankCsvRow => ({
  line: 2,
  accountingDate: "2026-12-08",
  operationDate: "2026-12-07",
  shortLabel: "CB REST SCOL NE",
  label: "CB REST SCOL CB NE FACT 071226",
  reference: "ref-1",
  details: "",
  operationType: "Carte bancaire",
  bankCategory: "",
  bankSubCategory: "",
  amount: -149.6,
  ...overrides,
});

const categories: CategoryDef[] = [
  {
    id: "cat-food",
    name: "Alimentation",
    type: "EXPENSE",
    subCategories: [{ id: "sub-canteen", name: "Cantine", categoryId: "cat-food" }],
  },
  { id: "cat-shop", name: "Shopping", type: "EXPENSE", subCategories: [] },
  { id: "cat-salary", name: "Salaires", type: "INCOME", subCategories: [] },
];

const paidItem = (overrides: Partial<PaidItemDetails>): PaidItemDetails => ({
  instanceId: "var_1",
  amount: 149.6,
  paymentDate: "2026-12-07",
  accountId: "acc-joint",
  label: "Cantine",
  category: "Alimentation",
  type: "EXPENSE",
  isVariable: true,
  isWaiting: false,
  isExtra: false,
  ...overrides,
});

const choice = (overrides: Partial<ImportChoice> = {}): ImportChoice => ({
  label: "",
  category: "",
  subCategory: "",
  beneficiaryId: "p-family",
  isExtra: false,
  isSalary: false,
  ...overrides,
});

const context = (overrides: Partial<ImportContext> = {}): ImportContext => ({
  accountId: "acc-joint",
  defaultBeneficiaryId: "p-family",
  paidItems: {},
  transfers: [],
  configs: [],
  incomeConfigs: [],
  savedLabels: [],
  categories,
  ...overrides,
});

describe("lecture du fichier", () => {
  it("lit le format de la banque (débits négatifs, date d'opération)", () => {
    const { rows, errors } = parseBankCsv(SAMPLE);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      line: 2,
      accountingDate: "2026-12-08",
      operationDate: "2026-12-08",
      shortLabel: "PayPal",
      label: "PRLV PayPal Europe S.a.r.l. et C",
      reference: "2634185G11075890",
      bankCategory: "Shopping et services",
      amount: -41.59,
    });
    expect(rows[1]).toMatchObject({ operationDate: "2026-12-07", accountingDate: "2026-12-08", amount: -149.6 });
  });

  it("lit un crédit et prend la date de comptabilisation sans date d'opération", () => {
    const { rows } = parseBankCsv(`${HEADER}\n05/12/2026;SALAIRE;VIR SALAIRE;r;;Virement;;;;"2 500,00";;;0`);
    expect(rows[0]).toMatchObject({ amount: 2500, operationDate: "2026-12-05" });
  });

  it("signale les lignes invalides sans bloquer les autres", () => {
    const text = [
      HEADER,
      "32/12/2026;A;A;;;;;;-1,00;;;;0",
      "08/12/2026;B;B;;;;;;abc;;;;0",
      "08/12/2026;C;C;;;;;;;;;;0",
      "08/12/2026;;;;;;;;-1,00;;;;0",
      "08/12/2026;OK;OK;;;;;;-1,00;;;;0",
    ].join("\n");
    const { rows, errors } = parseBankCsv(text);
    expect(rows.map((r) => r.shortLabel)).toEqual(["OK"]);
    expect(errors).toHaveLength(4);
    expect(errors[0]).toContain("Ligne 2");
  });

  it("refuse un fichier dont les colonnes ne sont pas reconnues", () => {
    const { rows, errors } = parseBankCsv("Date;Montant\n01/12/2026;-10");
    expect(rows).toEqual([]);
    expect(errors[0]).toContain("colonnes manquantes");
  });

  it("signale un fichier vide ou sans opération", () => {
    expect(parseBankCsv("").errors).toEqual(["Le fichier est vide."]);
    expect(parseBankCsv(HEADER).errors).toEqual(["Le fichier ne contient aucune opération."]);
  });

  it("gère les guillemets, les séparateurs et les retours à la ligne dans une cellule", () => {
    expect(splitCsv('a;"b;c";"d ""e"""\n"f\ng";h')).toEqual([
      ["a", "b;c", 'd "e"'],
      ["f\ng", "h"],
    ]);
  });

  it("décode l'UTF-8 (BOM retiré) et, à défaut, le Windows-1252", () => {
    const utf8 = new TextEncoder().encode("﻿Libellé");
    expect(decodeCsvBytes(utf8)).toBe("Libellé");
    const latin1 = new Uint8Array([0x4c, 0x69, 0x62, 0x65, 0x6c, 0x6c, 0xe9]);
    expect(decodeCsvBytes(latin1)).toBe("Libellé");
  });

  it("reconnaît des en-têtes accentués (export en UTF-8)", () => {
    const header = HEADER.replace("Libelle simplifie", "Libellé simplifié").replace("Credit", "Crédit").replace("Debit", "Débit");
    expect(parseBankCsv(`${header}\n08/12/2026;X;X;;;;;;-2,00;;;;0`).rows).toHaveLength(1);
  });

  it("lit les montants et dates au format français", () => {
    expect(parseFrenchAmount("-41,59")).toBe(-41.59);
    expect(parseFrenchAmount("1\u00a0234,5")).toBe(1234.5);
    expect(parseFrenchAmount("1\u202f234,50")).toBe(1234.5);
    expect(parseFrenchAmount("+12")).toBe(12);
    expect(parseFrenchAmount("")).toBeNull();
    expect(parseFrenchAmount("12,3,4")).toBeNull();
    expect(parseFrenchDate("7/2/2026")).toBe("2026-02-07");
    expect(parseFrenchDate("30/02/2026")).toBeNull();
    expect(parseFrenchDate("2026-02-07")).toBeNull();
  });
});

describe("identifiant d'import", () => {
  it("est stable pour une même ligne et distinct par compte et par occurrence", () => {
    const id = buildImportId("acc-joint", row());
    expect(id).toMatch(/^imp_[0-9a-z]+$/);
    expect(buildImportId("acc-joint", row())).toBe(id);
    expect(buildImportId("acc-other", row())).not.toBe(id);
    expect(buildImportId("acc-joint", row(), 1)).not.toBe(id);
    expect(buildImportId("acc-joint", row({ amount: -149.61 }))).not.toBe(id);
  });
});

describe("rapprochement", () => {
  it("propose une nouvelle opération cochée par défaut", () => {
    const [candidate] = prepareImportCandidates([row()], context());
    expect(candidate).toMatchObject({ type: "EXPENSE", amount: 149.6, date: "2026-12-08", label: "CB REST SCOL NE", selectedByDefault: true });
    expect(candidate?.match).toEqual({ kind: "NEW" });
    expect(candidate?.suggestion).toMatchObject({ beneficiaryId: "p-family", category: "", source: "NONE" });
  });

  it("reconnaît une ligne déjà importée", () => {
    const id = buildImportId("acc-joint", row());
    const [candidate] = prepareImportCandidates([row()], context({ paidItems: { [id]: paidItem({ instanceId: id }) } }));
    expect(candidate?.match.kind).toBe("ALREADY_IMPORTED");
    expect(candidate?.selectedByDefault).toBe(false);
  });

  it("distingue deux lignes identiques du même fichier", () => {
    const candidates = prepareImportCandidates([row(), row()], context());
    expect(candidates[0]?.id).not.toBe(candidates[1]?.id);
    expect(candidates.map((c) => c.match.kind)).toEqual(["NEW", "NEW"]);
  });

  it("reconnaît une opération déjà saisie (même compte, sens et montant, entre date d'opération et comptabilisation ±1 jour), une seule fois", () => {
    const paidItems = { var_1: paidItem({ paymentDate: "2026-12-09" }) };
    const candidates = prepareImportCandidates([row(), row({ reference: "ref-2" })], context({ paidItems }));
    expect(candidates[0]?.match).toEqual({ kind: "DUPLICATE", label: "Cantine", date: "2026-12-09" });
    expect(candidates[0]?.selectedByDefault).toBe(false);
    expect(candidates[1]?.match.kind).toBe("NEW");
  });

  it("ne rapproche pas une opération d'un autre compte, d'un autre sens ou trop éloignée", () => {
    const paidItems = {
      a: paidItem({ instanceId: "a", accountId: "acc-other" }),
      b: paidItem({ instanceId: "b", type: "INCOME" }),
      c: paidItem({ instanceId: "c", paymentDate: "2026-12-10" }),
      d: paidItem({ instanceId: "d", paymentDate: "2026-12-05" }),
    };
    expect(prepareImportCandidates([row()], context({ paidItems }))[0]?.match.kind).toBe("NEW");
  });

  it("ne prend pas une opération 6 jours plus tôt pour un doublon (paiement carte comptabilisé plus tard)", () => {
    const velov = row({ shortLabel: "JCDECAUX FRANCE", label: "CB JCDECAUX FRANCE", operationDate: "2026-12-08", accountingDate: "2026-12-11", amount: -1 });
    const paidItems = { var_velov: paidItem({ instanceId: "var_velov", label: "CB Velov", amount: 1, paymentDate: "2026-12-05" }) };
    expect(prepareImportCandidates([velov], context({ paidItems }))[0]?.match.kind).toBe("NEW");
  });

  it("ne prend jamais une autre ligne déjà importée pour un doublon", () => {
    const paidItems = { imp_autre: paidItem({ instanceId: "imp_autre", paymentDate: "2026-12-08" }) };
    expect(prepareImportCandidates([row()], context({ paidItems }))[0]?.match.kind).toBe("NEW");
  });

  it("reconnaît un virement enregistré depuis le compte", () => {
    const transfers = [{ id: "t1", date: "2026-12-08", label: "Épargne", amount: 149.6, sourceAccountId: "acc-joint", destinationAccountId: "acc-ldd" }];
    const [candidate] = prepareImportCandidates([row()], context({ transfers }));
    expect(candidate?.match).toEqual({ kind: "TRANSFER", label: "Épargne", date: "2026-12-08" });
    // Un crédit ne correspond pas à un virement sortant
    expect(prepareImportCandidates([row({ amount: 149.6 })], context({ transfers }))[0]?.match.kind).toBe("NEW");
    // Des intérêts ne débitent pas le compte joint : ce débit de la banque est une autre opération
    const interest = transfers.map((t) => ({ ...t, isInterest: true }));
    expect(prepareImportCandidates([row()], context({ transfers: interest }))[0]?.match.kind).toBe("NEW");
  });

  it("reconnaît une échéance récurrente non pointée du mois et la coche", () => {
    const config: ExpenseConfig = {
      id: "cfg-canteen",
      label: "Restaurant scolaire",
      amount: 149.6,
      category: "Alimentation",
      subCategory: "Cantine",
      beneficiaryId: "p-child",
      accountId: "acc-joint",
      dayOfMonth: 5,
    };
    const [candidate] = prepareImportCandidates([row()], context({ configs: [config] }));
    expect(candidate?.match).toEqual({ kind: "RECURRING", instanceId: "cfg-canteen-2026-12", config });
    expect(candidate?.selectedByDefault).toBe(true);

    // Déjà pointée, hors période ou sur un autre compte : nouvelle opération
    const paid = { "cfg-canteen-2026-12": paidItem({ instanceId: "cfg-canteen-2026-12", accountId: "acc-other" }) };
    expect(prepareImportCandidates([row()], context({ configs: [config], paidItems: paid }))[0]?.match.kind).toBe("NEW");
    expect(prepareImportCandidates([row()], context({ configs: [{ ...config, endMonth: "2026-11" }] }))[0]?.match.kind).toBe("NEW");
    expect(prepareImportCandidates([row()], context({ configs: [{ ...config, accountId: "acc-other" }] }))[0]?.match.kind).toBe("NEW");
  });

  it("retient la date de comptabilisation, y compris d'un mois sur l'autre", () => {
    const config: ExpenseConfig = {
      id: "cfg-canteen",
      label: "Rest scol",
      amount: 149.6,
      category: "Enfants",
      subCategory: "",
      accountId: "acc-joint",
      beneficiaryId: "p-family",
      dayOfMonth: 5,
    };
    const lateRow = row({ operationDate: "2026-11-30", accountingDate: "2026-12-01" });
    const [candidate] = prepareImportCandidates([lateRow], context({ configs: [config] }));
    expect(candidate?.date).toBe("2026-12-01");
    expect(candidate?.match).toEqual({ kind: "RECURRING", instanceId: "cfg-canteen-2026-12", config });
  });

  it("ne pointe une échéance que si son libellé se retrouve dans le libellé bancaire", () => {
    const config: ExpenseConfig = {
      id: "cfg-phone",
      label: "Prlv Fulli Mobilis",
      amount: 40,
      category: "Abonnements",
      accountId: "acc-joint",
      beneficiaryId: "p-family",
      dayOfMonth: 10,
    };
    const cash = row({ shortLabel: "RETRAIT D'ESPECES", label: "RETRAIT DAB 11/12 LYON", operationType: "Retrait", amount: -40, accountingDate: "2026-12-11" });
    expect(prepareImportCandidates([cash], context({ configs: [config] }))[0]?.match.kind).toBe("NEW");

    const phone = row({
      shortLabel: "FULLI MOBILIS",
      label: "PRLV SEPA FULLI MOBILIS SAS",
      operationType: "Prelevement",
      amount: -40,
      accountingDate: "2026-12-10",
    });
    expect(prepareImportCandidates([phone], context({ configs: [config] }))[0]?.match).toEqual({ kind: "RECURRING", instanceId: "cfg-phone-2026-12", config });
  });
});

describe("labelsShareWord", () => {
  it("compare les mots significatifs, sans casse, accents ni mots bancaires génériques", () => {
    expect(labelsShareWord("Prlv Fulli Mobilis", ["PRLV SEPA FULLI MOBILIS"])).toBe(true);
    expect(labelsShareWord("Prlv Fulli Mobilis", ["RETRAIT D'ESPECES", "PRLV SEPA RETRAIT"])).toBe(false);
    expect(labelsShareWord("Électricité EDF", ["PRLV EDF CLIENTS PARTICULIERS"])).toBe(true);
    expect(labelsShareWord("Mobilis", ["MOBILISATION"])).toBe(true);
    expect(labelsShareWord("Prêt immo", ["ECH PRET 0012345"])).toBe(false);
    expect(labelsShareWord("Loyer", ["VIR SEPA SCI DUPONT"])).toBe(false);
  });
});

describe("suggestions", () => {
  it("reprend un libellé enregistré (catégorie, bénéficiaire, extra)", () => {
    const savedLabels = [
      {
        id: "l1",
        name: "cb rest scol ne",
        type: AccountType.CHECKING,
        isExpense: true,
        categoryId: "cat-food",
        subCategoryId: "sub-canteen",
        beneficiaryId: "p-child",
        isExtra: true,
      },
    ];
    const [candidate] = prepareImportCandidates([row()], context({ savedLabels }));
    expect(candidate?.suggestion).toMatchObject({
      category: "Alimentation",
      subCategory: "Cantine",
      beneficiaryId: "p-child",
      isExtra: true,
      source: "SAVED_LABEL",
    });
  });

  it("reprend la dernière opération de même libellé, sinon la catégorie de la banque", () => {
    const paidItems = {
      old: paidItem({ instanceId: "old", label: "CB REST SCOL NE", paymentDate: "2026-10-01", category: "Shopping", amount: 10 }),
      recent: paidItem({
        instanceId: "recent",
        label: "CB REST SCOL NE",
        paymentDate: "2026-11-01",
        amount: 12,
        subCategory: "Cantine",
        beneficiaryAmounts: [{ beneficiaryId: "p-child", amount: 12 }],
      }),
    };
    expect(prepareImportCandidates([row()], context({ paidItems }))[0]?.suggestion).toMatchObject({
      category: "Alimentation",
      subCategory: "Cantine",
      beneficiaryId: "p-child",
      source: "HISTORY",
    });

    const bankRow = row({ shortLabel: "Inconnu", bankCategory: "shopping", bankSubCategory: "Autre" });
    expect(prepareImportCandidates([bankRow], context())[0]?.suggestion).toMatchObject({ category: "Shopping", subCategory: "", source: "BANK" });
  });
});

describe("libellés enregistrés", () => {
  const savedLabels: SavedLabel[] = [
    { id: "l1", name: "Courses", type: AccountType.CHECKING, isExpense: true },
    { id: "l2", name: "Boulangerie", type: AccountType.CHECKING, isExpense: true, isExtra: true },
    { id: "l3", name: "Remboursement mutuelle", type: AccountType.CHECKING, isExpense: true, isRefund: true },
    { id: "l4", name: "Salaire", type: AccountType.CHECKING, isExpense: false },
    { id: "l5", name: "Livret A", type: AccountType.SAVINGS, isExpense: true },
  ];

  it("propose les dépenses pour un débit, les revenus et remboursements pour un crédit (hors épargne)", () => {
    expect(getSavedLabelOptions(savedLabels, "EXPENSE")).toEqual(["Boulangerie", "Courses"]);
    expect(getSavedLabelOptions(savedLabels, "INCOME")).toEqual(["Remboursement mutuelle", "Salaire"]);
  });

  it("retrouve un libellé sans tenir compte de la casse ni des accents", () => {
    expect(findSavedLabel(savedLabels, " BOULANGERIE ", "EXPENSE")?.id).toBe("l2");
    expect(findSavedLabel(savedLabels, "Boulangerie", "INCOME")).toBeUndefined();
    expect(findSavedLabel(savedLabels, "Livret A", "EXPENSE")).toBeUndefined();
    expect(findSavedLabel(savedLabels, "", "EXPENSE")).toBeUndefined();
  });
});

describe("construction des opérations", () => {
  const [candidate] = prepareImportCandidates([row()], context());

  it("crée une opération variable pointée sur le compte choisi", () => {
    if (!candidate) throw new Error("candidat attendu");
    const tx = buildVariableTransaction(
      candidate,
      choice({ category: "Alimentation", subCategory: "Cantine", beneficiaryId: "p-child" }),
      "acc-joint",
      categories
    );
    expect(tx).toMatchObject({
      id: candidate.id,
      date: "2026-12-08",
      label: "CB REST SCOL NE",
      amount: 149.6,
      type: "EXPENSE",
      category: "Alimentation",
      subCategory: "Cantine",
      accountId: "acc-joint",
      beneficiaryId: "p-child",
      beneficiaryAmounts: [{ beneficiaryId: "p-child", amount: 149.6 }],
      isRefund: false,
      isWaiting: false,
      isExtra: false,
      comments: "Import CSV : CB REST SCOL CB NE FACT 071226",
    });
  });

  it("classe un crédit dans une catégorie de dépense comme un remboursement", () => {
    const [credit] = prepareImportCandidates([row({ amount: 20 })], context());
    if (!credit) throw new Error("candidat attendu");
    const refund = buildVariableTransaction(credit, choice({ category: "Shopping", isSalary: true }), "acc-joint", categories);
    // Un remboursement n'est jamais un salaire
    expect(refund).toMatchObject({ type: "INCOME", isRefund: true, amount: 20, isSalary: undefined });
    const income = buildVariableTransaction(credit, choice({ category: "Salaires", isSalary: true }), "acc-joint", categories);
    expect(income).toMatchObject({ type: "INCOME", isRefund: false, isSalary: true });
  });

  it("reprend le libellé et les options choisis, et garde le libellé du relevé en commentaire", () => {
    if (!candidate) throw new Error("candidat attendu");
    const tx = buildVariableTransaction(candidate, choice({ label: "  Cantine école  ", category: "Alimentation", isExtra: true }), "acc-joint", categories);
    expect(tx).toMatchObject({ label: "Cantine école", isExtra: true, comments: "Import CSV : CB REST SCOL CB NE FACT 071226" });
    // Libellé vidé : celui du relevé
    expect(buildVariableTransaction(candidate, choice({ label: " " }), "acc-joint", categories).label).toBe("CB REST SCOL NE");
  });

  it("pointe une échéance récurrente au montant et à la date du relevé", () => {
    const config: ExpenseConfig = {
      id: "cfg",
      label: "Rest scol",
      amount: 149.6,
      category: "Alimentation",
      beneficiaryId: "p-child",
      accountId: "acc-joint",
      dayOfMonth: 5,
      isExtra: true,
    };
    const [recurring] = prepareImportCandidates([row()], context({ configs: [config] }));
    if (!recurring || recurring.match.kind !== "RECURRING") throw new Error("échéance attendue");
    expect(buildRecurringPaidItem(recurring, recurring.match, "acc-joint")).toEqual({
      instanceId: "cfg-2026-12",
      amount: 149.6,
      paymentDate: "2026-12-08",
      accountId: "acc-joint",
      beneficiaryAmounts: [{ beneficiaryId: "p-child", amount: 149.6 }],
      label: "Rest scol",
      category: "Alimentation",
      subCategory: undefined,
      type: "EXPENSE",
      isSalary: undefined,
      isVariable: false,
      isWaiting: false,
      isExtra: true,
    });
  });
});
