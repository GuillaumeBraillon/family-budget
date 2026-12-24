import { describe, it, expect, vi, beforeEach } from "vitest";
import { AccountType, type PaidItemDetails, type VariableTransaction } from "../types";

const { rpcMock, fromMock, loggerMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  loggerMock: {
    log: vi.fn(),
    debug: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    group: vi.fn(),
    isDebugEnabled: vi.fn(),
  },
}));

vi.mock("../services/supabase", () => ({
  supabase: {
    rpc: rpcMock,
    from: fromMock,
  },
}));

vi.mock("../services/logger", () => ({
  logger: loggerMock,
}));

import {
  apiImportLabels,
  apiSetPaidStatus,
  apiUpdateSettings,
  apiUpsertCategory,
  apiUpsertConfig,
  apiUpsertIncome,
  apiUpsertLabel,
  apiUpsertPerson,
  apiUpsertTransfer,
  apiUpsertVariableTransaction,
} from "../services/apiCrud";

describe("apiCrud - RPC upsert_paid_item_atomic", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    fromMock.mockReset();
    loggerMock.log.mockReset();
    loggerMock.debug.mockReset();
    loggerMock.warn.mockReset();
    loggerMock.error.mockReset();
    loggerMock.group.mockReset();
    loggerMock.isDebugEnabled.mockReset();
  });

  it("normalise une transaction variable EXPENSE négative en INCOME positif", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    const tx: VariableTransaction = {
      id: "var_1",
      date: "2026-02-20",
      label: "Remboursement",
      amount: -42.5,
      category: "Dépenses",
      subCategory: "Remboursement",
      accountId: "3",
      beneficiaryId: "",
      type: "EXPENSE",
      isWaiting: false,
      isExtra: false,
    };

    await apiUpsertVariableTransaction(tx);

    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(rpcMock).toHaveBeenCalledWith(
      "upsert_paid_item_atomic",
      expect.objectContaining({
        p_instance_id: "var_1",
        p_amount: 42.5,
        p_type: "INCOME",
      })
    );
  });

  it("rejette en amont si champ obligatoire manquant", async () => {
    const tx: VariableTransaction = {
      id: "var_3",
      date: "2026-02-20",
      label: "",
      amount: 10,
      category: "Alimentation",
      accountId: "3",
      beneficiaryId: "p_joint",
      type: "EXPENSE",
      isWaiting: false,
      isExtra: false,
    };

    await expect(apiUpsertVariableTransaction(tx)).rejects.toThrow("Le libellé est obligatoire.");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("normalise aussi setPaidStatus pour les montants négatifs legacy", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    const details: PaidItemDetails = {
      instanceId: "exp_1-2026-02",
      amount: -12.71,
      paymentDate: "2026-02-20",
      accountId: "3",
      beneficiaryAmounts: [{ beneficiaryId: "p_stan", amount: 12.71 }],
      label: "CB Utile",
      category: "Achats & Shopping",
      subCategory: "Restaurants",
      type: "EXPENSE",
      isVariable: false,
      isWaiting: false,
      isExtra: false,
    };

    await apiSetPaidStatus(details, details.instanceId);

    expect(rpcMock).toHaveBeenCalledWith(
      "upsert_paid_item_atomic",
      expect.objectContaining({
        p_amount: 12.71,
        p_type: "INCOME",
      })
    );
  });

  it("journalise les détails en cas d'erreur RPC", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "boom", code: "P0001", details: "test details" } });

    const tx: VariableTransaction = {
      id: "var_4",
      date: "2026-02-20",
      label: "CB Ripe",
      amount: 93.5,
      category: "Alimentation & Restaurants",
      subCategory: "Restaurants",
      accountId: "3",
      beneficiaryId: "p_joint",
      type: "EXPENSE",
      isWaiting: false,
      isExtra: false,
    };

    const res = await apiUpsertVariableTransaction(tx);

    expect(res.error).toBeTruthy();
    expect(loggerMock.error).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// apiSetPaidStatus — pointage d'une opération récurrente
// ---------------------------------------------------------------------------

describe("apiCrud - apiSetPaidStatus", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    fromMock.mockReset();
  });

  const baseDetails: PaidItemDetails = {
    instanceId: "exp_cfg-2026-03",
    amount: 800,
    paymentDate: "2026-03-05",
    accountId: "acc-1",
    label: "Loyer",
    category: "Logement",
    subCategory: "Loyer",
    type: "EXPENSE",
    isVariable: false,
    isWaiting: false,
    isExtra: false,
    isRefund: false,
    isSalary: false,
  };

  it("appelle la RPC avec le payload complet pour un EXPENSE standard", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    await apiSetPaidStatus(baseDetails, baseDetails.instanceId);

    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(rpcMock).toHaveBeenCalledWith(
      "upsert_paid_item_atomic",
      expect.objectContaining({
        p_instance_id: "exp_cfg-2026-03",
        p_amount: 800,
        p_type: "EXPENSE",
        p_label: "Loyer",
        p_category: "Logement",
        p_sub_category: "Loyer",
        p_is_variable: false,
        p_is_extra: false,
        p_is_salary: false,
        p_beneficiary_amounts: null,
      })
    );
  });

  it("inclut les beneficiaryAmounts dans la RPC", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    const details: PaidItemDetails = {
      ...baseDetails,
      beneficiaryAmounts: [
        { beneficiaryId: "b1", amount: 500 },
        { beneficiaryId: "b2", amount: 300 },
      ],
    };

    await apiSetPaidStatus(details, details.instanceId);

    expect(rpcMock).toHaveBeenCalledWith(
      "upsert_paid_item_atomic",
      expect.objectContaining({
        p_beneficiary_amounts: [
          { beneficiaryId: "b1", amount: 500 },
          { beneficiaryId: "b2", amount: 300 },
        ],
      })
    );
  });

  it("supprime l'item via from().delete() quand details=null", async () => {
    const deleteMock = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ data: null, error: null }) });
    fromMock.mockReturnValue({ delete: deleteMock });

    await apiSetPaidStatus(null, "exp_cfg-2026-03");

    expect(fromMock).toHaveBeenCalledWith("paid_items");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("lève une erreur de validation si instanceId vide", async () => {
    const details: PaidItemDetails = { ...baseDetails, instanceId: "" };
    await expect(apiSetPaidStatus(details, "")).rejects.toThrow("Instance ID manquant");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("accepte 0 € pour une échéance récurrente (non payée ce mois-là), sans ventilation", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });
    const details: PaidItemDetails = { ...baseDetails, amount: 0, beneficiaryAmounts: [{ beneficiaryId: "b1", amount: 800 }] };

    const res = await apiSetPaidStatus(details, details.instanceId);

    expect(res.error).toBeNull();
    expect(rpcMock).toHaveBeenCalledWith("upsert_paid_item_atomic", expect.objectContaining({ p_amount: 0, p_is_variable: false, p_beneficiary_amounts: [] }));
  });

  it("lève une erreur si montant = 0 pour une opération variable", async () => {
    const details: PaidItemDetails = { ...baseDetails, amount: 0, isVariable: true };
    await expect(apiSetPaidStatus(details, details.instanceId)).rejects.toThrow("montant doit être strictement supérieur à 0");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("accepte une catégorie vide (facultative depuis 2.14.3) et l'envoie vide", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });
    const details: PaidItemDetails = { ...baseDetails, category: "   " };

    const res = await apiSetPaidStatus(details, details.instanceId);

    expect(res.error).toBeNull();
    expect(rpcMock).toHaveBeenCalledWith("upsert_paid_item_atomic", expect.objectContaining({ p_category: "" }));
  });

  it("journalise l'erreur RPC via logger.error", async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { message: "constraint violation", code: "23514", details: "beneficiary sum exceeds total" },
    });

    // On vérifie que la fonction ne throw pas et retourne l'erreur
    const res = await apiSetPaidStatus(baseDetails, baseDetails.instanceId);
    expect(res.error).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// apiUpsertVariableTransaction — cas supplémentaires
// ---------------------------------------------------------------------------

describe("apiCrud - apiUpsertVariableTransaction (cas complémentaires)", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    fromMock.mockReset();
  });

  it("passe isExtra=true dans la RPC", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    const tx: VariableTransaction = {
      id: "var_extra",
      date: "2026-03-10",
      label: "Achat exceptionnel",
      amount: 250,
      category: "Loisirs",
      accountId: "acc-1",
      beneficiaryId: "b1",
      type: "EXPENSE",
      isWaiting: false,
      isExtra: true,
    };

    await apiUpsertVariableTransaction(tx);

    expect(rpcMock).toHaveBeenCalledWith(
      "upsert_paid_item_atomic",
      expect.objectContaining({
        p_is_extra: true,
      })
    );
  });

  it("envoie p_is_variable=true pour toutes les transactions variables", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    const tx: VariableTransaction = {
      id: "var_check",
      date: "2026-03-15",
      label: "Course",
      amount: 45,
      category: "Alimentation",
      accountId: "acc-1",
      beneficiaryId: "b1",
      type: "EXPENSE",
      isWaiting: false,
      isExtra: false,
    };

    await apiUpsertVariableTransaction(tx);

    expect(rpcMock).toHaveBeenCalledWith(
      "upsert_paid_item_atomic",
      expect.objectContaining({
        p_is_variable: true,
        p_is_salary: false, // Toujours false pour les variables
      })
    );
  });

  it("lève une erreur si accountId vide", async () => {
    const tx: VariableTransaction = {
      id: "var_no_account",
      date: "2026-03-15",
      label: "Course",
      amount: 45,
      category: "Alimentation",
      accountId: "",
      beneficiaryId: "b1",
      type: "EXPENSE",
      isWaiting: false,
      isExtra: false,
    };

    await expect(apiUpsertVariableTransaction(tx)).rejects.toThrow("compte est obligatoire");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("accepte une catégorie vide (facultative depuis 2.14.3) et l'envoie vide", async () => {
    const tx: VariableTransaction = {
      id: "var_no_cat",
      date: "2026-03-15",
      label: "Course",
      amount: 45,
      category: "",
      accountId: "acc-1",
      beneficiaryId: "b1",
      type: "EXPENSE",
      isWaiting: false,
      isExtra: false,
    };

    rpcMock.mockResolvedValue({ data: null, error: null });

    const res = await apiUpsertVariableTransaction(tx);

    expect(res.error).toBeNull();
    expect(rpcMock).toHaveBeenCalledWith("upsert_paid_item_atomic", expect.objectContaining({ p_category: "" }));
  });
});

describe("apiCrud - catégories (RPC upsert_category_with_sub_categories)", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    fromMock.mockReset();
  });

  it("enregistre chaque catégorie et ses sous-catégories en un seul appel, sans requête directe sur les tables", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    const res = await apiUpsertCategory([
      { id: "c1", name: "Maison", type: "EXPENSE", subCategories: [{ id: "s1", name: "Loyer", categoryId: "c1" }] },
      { id: "c2", name: "Salaire", type: "INCOME", subCategories: [] },
    ]);

    expect(res.error).toBeNull();
    expect(fromMock).not.toHaveBeenCalled();
    expect(rpcMock).toHaveBeenCalledTimes(2);
    expect(rpcMock).toHaveBeenNthCalledWith(1, "upsert_category_with_sub_categories", {
      p_id: "c1",
      p_name: "Maison",
      p_type: "EXPENSE",
      p_sub_categories: [{ id: "s1", name: "Loyer" }],
    });
  });

  it("envoie une liste vide quand la dernière sous-catégorie est retirée (elle doit être supprimée en base)", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    await apiUpsertCategory({ id: "c1", name: "Maison", type: "EXPENSE", subCategories: [] });

    expect(rpcMock).toHaveBeenCalledWith("upsert_category_with_sub_categories", expect.objectContaining({ p_id: "c1", p_sub_categories: [] }));
  });

  it("s'arrête et renvoie l'erreur de la base dès qu'une catégorie échoue", async () => {
    const dbError = { message: 'duplicate key value violates unique constraint "unique_sub_category_per_category"' };
    rpcMock.mockResolvedValueOnce({ data: null, error: dbError });

    const res = await apiUpsertCategory([
      { id: "c1", name: "Maison", type: "EXPENSE", subCategories: [] },
      { id: "c2", name: "Loisirs", type: "EXPENSE", subCategories: [] },
    ]);

    expect(res.error).toBe(dbError);
    expect(rpcMock).toHaveBeenCalledTimes(1);
  });
});

describe("apiCrud - montants arrondis au centime avant écriture", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    fromMock.mockReset();
  });

  it("arrondit le montant d'un virement", async () => {
    const upsertMock = vi.fn().mockResolvedValue({ data: null, error: null });
    fromMock.mockReturnValue({ upsert: upsertMock });

    await apiUpsertTransfer({ id: "t1", date: "2026-12-01", label: "Épargne", amount: 0.1 + 0.2, sourceAccountId: "a", destinationAccountId: "b" });

    expect(upsertMock).toHaveBeenCalledWith(expect.objectContaining({ amount: 0.3 }));
  });

  it("arrondit le montant et la ventilation envoyés à la RPC de pointage", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });

    await apiUpsertVariableTransaction({
      id: "v1",
      label: "Courses",
      amount: 10.005,
      date: "2026-12-01",
      accountId: "a",
      category: "Alimentation",
      type: "EXPENSE",
      beneficiaryAmounts: [{ beneficiaryId: "p1", amount: 10.005 }],
      isWaiting: false,
      isExtra: false,
    });

    expect(rpcMock).toHaveBeenCalledWith(
      "upsert_paid_item_atomic",
      expect.objectContaining({ p_amount: 10.01, p_beneficiary_amounts: [{ beneficiaryId: "p1", amount: 10.01 }] })
    );
  });
});

describe("apiCrud - champs facultatifs vidés", () => {
  const upsertMock = vi.fn();
  // Contenu réellement envoyé : JSON.stringify retire les clés `undefined`
  const sentPayload = () => JSON.parse(JSON.stringify(upsertMock.mock.calls[0]?.[0])) as Record<string, unknown>;

  beforeEach(() => {
    upsertMock.mockReset().mockResolvedValue({ data: null, error: null });
    fromMock.mockReset().mockReturnValue({ upsert: upsertMock });
  });

  const rule = {
    id: "r1",
    label: "Règle",
    amount: 10,
    category: "Maison",
    beneficiaryId: "p1",
    accountId: "a1",
    dayOfMonth: 5,
    startMonth: "",
    endMonth: "",
    subCategory: "",
  };

  it("efface les dates et la sous-catégorie d'une dépense récurrente", async () => {
    await apiUpsertConfig(rule);
    expect(sentPayload()).toMatchObject({ start_month: null, end_month: null, sub_category: null });
  });

  it("efface les dates et la sous-catégorie d'un revenu récurrent", async () => {
    await apiUpsertIncome({ ...rule, startMonth: undefined, endMonth: undefined, subCategory: undefined });
    expect(sentPayload()).toMatchObject({ start_month: null, end_month: null, sub_category: null });
  });

  it("garde les valeurs remplies", async () => {
    await apiUpsertConfig({ ...rule, startMonth: "2026-01", endMonth: "2026-06", subCategory: "Loyer" });
    expect(sentPayload()).toMatchObject({ start_month: "2026-01", end_month: "2026-06", sub_category: "Loyer" });
  });

  it("efface les options d'un libellé", async () => {
    await apiUpsertLabel({ id: "l1", name: "Courses", type: AccountType.CHECKING, isExpense: true });
    expect(sentPayload()).toMatchObject({ category_id: null, sub_category_id: null, account_id: null, beneficiary_id: null });
  });

  it("efface l'ordre d'affichage d'une personne, mais garde 0", async () => {
    await apiUpsertPerson({ id: "p1", name: "Alex" });
    expect(sentPayload()).toMatchObject({ display_order: null });
    upsertMock.mockClear();
    await apiUpsertPerson({ id: "p1", name: "Alex", displayOrder: 0 });
    expect(sentPayload()).toMatchObject({ display_order: 0 });
  });
});

describe("apiCrud - réglages", () => {
  const updateMock = vi.fn();
  const insertMock = vi.fn();
  const sent = (mock: typeof updateMock) => JSON.parse(JSON.stringify(mock.mock.calls[0]?.[0])) as Record<string, unknown>;
  const givenUpdatedRows = (rows: { id: string }[], error: unknown = null) =>
    updateMock.mockReturnValue({ eq: () => ({ select: () => Promise.resolve({ data: error ? null : rows, error }) }) });

  beforeEach(() => {
    updateMock.mockReset();
    insertMock.mockReset().mockReturnValue({ select: () => Promise.resolve({ data: [{ id: "global" }], error: null }) });
    fromMock.mockReset().mockReturnValue({ update: updateMock, insert: insertMock });
  });

  it("n'envoie que les réglages modifiés", async () => {
    givenUpdatedRows([{ id: "global" }]);
    await apiUpdateSettings({ operations_sorting: ["a"] });
    expect(sent(updateMock)).toEqual({ operations_sorting: ["a"] });
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("accepte un budget personnel de 0 €", async () => {
    givenUpdatedRows([{ id: "global" }]);
    await apiUpdateSettings({ personal_budget_amount: 0 });
    expect(sent(updateMock)).toEqual({ personal_budget_amount: 0 });
  });

  it("crée la ligne, complétée par les valeurs par défaut, si elle n'existe pas", async () => {
    givenUpdatedRows([]);
    await apiUpdateSettings({ family_variable_budget: 100 });
    expect(sent(insertMock)).toMatchObject({ id: "global", family_variable_budget: 100, period_type: "FIXED_DAYS", period_value: 7 });
  });

  it("renvoie l'erreur de la base sans tenter de création", async () => {
    givenUpdatedRows([], { message: "refusé" });
    expect((await apiUpdateSettings({ period_value: 7 })).error).toEqual({ message: "refusé" });
    expect(insertMock).not.toHaveBeenCalled();
  });
});

describe("import des libellés depuis l'historique", () => {
  it("trie chaque lecture paginée par une clé unique", async () => {
    const orders: Record<string, string[]> = {};
    const rows: Record<string, unknown[]> = {
      paid_items: [{ instance_id: "v1", label: "Courses", category: "Alimentation", sub_category: null, account_id: "a1" }],
      paid_item_beneficiaries: [{ paid_item_instance_id: "v1", beneficiary_id: "p1", amount: 10 }],
    };
    fromMock.mockReset();
    fromMock.mockImplementation((table: string) => {
      const response = { data: rows[table] ?? [], error: null };
      const query = Object.assign(Promise.resolve(response), {
        select: () => query,
        eq: () => query,
        in: () => query,
        insert: () => query,
        upsert: () => query,
        order: (column: string) => {
          (orders[table] ??= []).push(column);
          return query;
        },
        range: () => query,
      });
      return query;
    });
    const result = await apiImportLabels();
    expect(result.error ?? null).toBeNull();
    expect(orders).toEqual({ paid_items: ["instance_id"], paid_item_beneficiaries: ["id"] });
  });
});
