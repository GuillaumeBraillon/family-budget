/**
 * @file Opérations CRUD pour toutes les entités budgétaires
 * @description Centralise tous les appels API Supabase avec conversion automatique
 * des données (camelCase → snake_case). Chaque fonction retourne un objet
 * `{ data, error }` conforme à l'API Supabase.
 *
 * **Responsabilités :**
 * - Conversion des données applicatives vers format DB
 * - Exécution des requêtes Supabase (INSERT, UPDATE, DELETE)
 * - Gestion spéciale des relations (ex: `paid_item_beneficiaries` avec CASCADE)
 * - Retour des résultats bruts (mapping fait par apiMappers)
 *
 * Les ventilations bénéficiaires sont stockées dans une table séparée
 * avec foreign key CASCADE.
 *
 * @dependencies
 * - services/supabase : Instance client Supabase configurée
 * - services/logger : Traçage des opérations pour debug
 * - types.ts : Types applicatifs pour les paramètres
 */
import { supabase } from "./supabase";
import { logger } from "./logger";
import { roundMoney } from "./financeUtils";
import { createDefaultAppSettings } from "../constants/settings";
import {
  Person,
  Account,
  CategoryDef,
  ExpenseConfig,
  IncomeConfig,
  PaidItemDetails,
  AppSettings,
  Transfer,
  VariableTransaction,
  SavedLabel,
  BeneficiaryAmount,
  Project,
} from "../types";

// PostgREST plafonne silencieusement chaque requete a ce nombre de lignes (defaut Supabase).
export const SUPABASE_MAX_ROWS = 1000;
// Keep PostgREST `in.(...)` filters short enough for browser and proxy URL limits.
const SUPABASE_IN_FILTER_BATCH_SIZE = 200;

/**
 * Recupere toutes les lignes d'une table en paginant par blocs de SUPABASE_MAX_ROWS,
 * pour eviter la troncature silencieuse au-dela de la limite par requete de PostgREST.
 */
export async function fetchAllRows<T>(
  buildQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<{ data: T[]; error: { message: string } | null }> {
  const allRows: T[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await buildQuery(from, from + SUPABASE_MAX_ROWS - 1);
    if (error) return { data: allRows, error };
    allRows.push(...(data || []));
    if (!data || data.length < SUPABASE_MAX_ROWS) break;
    from += SUPABASE_MAX_ROWS;
  }
  return { data: allRows, error: null };
}

async function fetchRowsByPaidItemInstanceIds<T>(
  instanceIds: string[],
  buildQuery: (ids: string[], from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<{ data: T[]; error: { message: string } | null }> {
  const allRows: T[] = [];
  for (let index = 0; index < instanceIds.length; index += SUPABASE_IN_FILTER_BATCH_SIZE) {
    const ids = instanceIds.slice(index, index + SUPABASE_IN_FILTER_BATCH_SIZE);
    const { data, error } = await fetchAllRows<T>((from, to) => buildQuery(ids, from, to));
    if (error) return { data: allRows, error };
    allRows.push(...data);
  }
  return { data: allRows, error: null };
}

/** Ventilation envoyée à la RPC (type objet littéral : compatible avec le type `Json` du client typé). */
type RpcBeneficiaryAmount = { beneficiaryId: string; amount: number };

const normalizeBeneficiaryAmountsForRpc = (beneficiaryAmounts: BeneficiaryAmount[] | undefined): RpcBeneficiaryAmount[] | null => {
  if (beneficiaryAmounts === undefined) return null;

  return beneficiaryAmounts
    .filter((beneficiaryAmount) => Boolean(beneficiaryAmount.beneficiaryId) && Number.isFinite(beneficiaryAmount.amount) && beneficiaryAmount.amount > 0)
    .map((beneficiaryAmount) => ({
      beneficiaryId: beneficiaryAmount.beneficiaryId,
      amount: roundMoney(beneficiaryAmount.amount),
    }))
    .filter((beneficiaryAmount) => beneficiaryAmount.amount > 0);
};

const normalizePaidItemForRpc = (amount: number, type: "EXPENSE" | "INCOME") => {
  const normalizedAmount = roundMoney(Math.abs(Number(amount)));
  const normalizedType = amount < 0 && type === "EXPENSE" ? "INCOME" : type;

  return {
    amount: normalizedAmount,
    type: normalizedType,
  };
};

const validatePaidItemForRpc = (payload: {
  instanceId: string;
  amount: number;
  paymentDate: string;
  accountId: string;
  label: string;
  category: string;
  isVariable: boolean;
}) => {
  if (!payload.instanceId?.trim()) {
    throw new Error("Instance ID manquant pour l'enregistrement de l'opération.");
  }
  // 0 € : échéance récurrente non payée ce mois-là (migration 20261209100000_recurring_not_paid.sql)
  const isRecurringNotPaid = !payload.isVariable && payload.amount === 0;
  if (!Number.isFinite(payload.amount) || (payload.amount <= 0 && !isRecurringNotPaid)) {
    throw new Error("Le montant doit être strictement supérieur à 0.");
  }
  if (!payload.paymentDate?.trim()) {
    throw new Error("La date de paiement est obligatoire.");
  }
  if (!payload.accountId?.trim()) {
    throw new Error("Le compte est obligatoire.");
  }
  if (!payload.label?.trim()) {
    throw new Error("Le libellé est obligatoire.");
  }
};

const normalizePaidItemCategory = (category: string | null | undefined) => category?.trim() || "";

const formatSupabaseError = (error: unknown) => {
  if (!error || typeof error !== "object") {
    return { message: String(error) };
  }

  const candidate = error as {
    message?: string;
    details?: string;
    hint?: string;
    code?: string;
  };

  return {
    message: candidate.message || "Erreur Supabase inconnue",
    details: candidate.details,
    hint: candidate.hint,
    code: candidate.code,
  };
};

/**
 * Opérations sur les Utilisateurs Autorisés
 */
export const apiToggleUserAuthorization = async (email: string, isAllowed: boolean) => {
  // Si on autorise quelqu'un, on enregistre qui l'a autorisé
  if (isAllowed) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const result = await supabase
      .from("authorized_users")
      .update({
        is_allowed: isAllowed,
        added_by: user?.email || null,
      })
      .eq("email", email);
    return result;
  }

  // Si on révoque, on met juste à jour is_allowed
  const result = await supabase.from("authorized_users").update({ is_allowed: isAllowed }).eq("email", email);
  return result;
};

export const apiUpdateUserNotes = async (email: string, notes: string) => supabase.from("authorized_users").update({ notes }).eq("email", email);

export const apiDeleteAuthorizedUser = async (email: string) => supabase.from("authorized_users").delete().eq("email", email);

// Un champ facultatif vidé s'envoie à `null` : `undefined` disparaît du JSON et la base garde l'ancienne valeur.

/**
 * Opérations sur les Membres (People)
 */
export const apiUpsertPerson = async (person: Person) =>
  supabase.from("people").upsert({ id: person.id, name: person.name, is_child: person.isChild, display_order: person.displayOrder ?? null });

export const apiDeletePerson = async (id: string) => supabase.from("people").delete().eq("id", id);

/**
 * Opérations sur les Comptes (Accounts)
 */
/**
 * Crée ou modifie un compte.
 *
 * Le solde (`current_balance`) n'est écrit qu'à la création (solde initial). Ensuite il est
 * ajusté uniquement par la base : triggers sur `paid_items` / `transfers`, ou RPC
 * `set_account_balance` (voir `apiSetAccountBalance`). Le rôle `authenticated` n'a pas le droit
 * UPDATE sur cette colonne (migration 20261208180207_atomic_account_balances.sql) : un upsert
 * de la ligne entière serait refusé.
 */
export const apiUpsertAccount = async (account: Account) => {
  const fields = {
    name: account.name,
    type: account.type,
    owner_id: account.ownerId,
    bank_name: account.bankName || null,
    is_joint: !!account.isJoint,
  };

  const updated = await supabase.from("accounts").update(fields).eq("id", account.id).select("id");
  if (updated.error || (updated.data && updated.data.length > 0)) return updated;

  // Aucune ligne modifiée : le compte n'existe pas encore → création avec son solde initial
  return supabase
    .from("accounts")
    .insert({ id: account.id, ...fields, current_balance: roundMoney(account.currentBalance) })
    .select("id");
};

/**
 * Régularise le solde d'un compte (saisie manuelle dans la vue Soldes).
 * RPC réservée aux administrateurs ; la base arrondit au centime et renvoie le solde enregistré.
 */
export const apiSetAccountBalance = async (accountId: string, balance: number) =>
  supabase.rpc("set_account_balance", { p_account_id: accountId, p_balance: roundMoney(balance) });

export const apiDeleteAccount = async (id: string) => supabase.from("accounts").delete().eq("id", id);

/**
 * Opérations sur les Catégories
 */
export const apiUpsertCategory = async (categoryOrList: CategoryDef | CategoryDef[]) => {
  const categories = Array.isArray(categoryOrList) ? categoryOrList : [categoryOrList];

  // Une RPC par catégorie : la catégorie et ses sous-catégories sont enregistrées dans une seule
  // transaction (migration 20261208213138_data_integrity.sql). Les sous-catégories conservées gardent
  // leur ligne et leurs références ; celles absentes de la liste sont supprimées, liste vide comprise.
  for (const category of categories) {
    const { error } = await supabase.rpc("upsert_category_with_sub_categories", {
      p_id: category.id,
      p_name: category.name,
      p_type: category.type,
      p_sub_categories: (category.subCategories ?? []).map((sc) => ({ id: sc.id, name: sc.name })),
    });
    if (error) return { data: null, error };
  }

  return { data: null, error: null };
};

export const apiDeleteCategory = async (id: string) => supabase.from("categories").delete().eq("id", id);

/**
 * Opérations sur les Projets (regroupements d'opérations pour coût réel d'événement)
 */
export const apiUpsertProject = async (project: Project) =>
  supabase.from("projects").upsert({
    id: project.id,
    name: project.name,
    is_archived: !!project.isArchived,
  });

export const apiDeleteProject = async (id: string) => supabase.from("projects").delete().eq("id", id);

/**
 * Opérations sur les Libellés Sauvegardés (Saved Labels)
 */
export const apiUpsertLabel = async (label: SavedLabel) =>
  supabase.from("saved_labels").upsert({
    id: label.id,
    name: label.name,
    type: label.type,
    is_expense: label.isExpense,
    category_id: label.categoryId || null,
    sub_category_id: label.subCategoryId || null,
    account_id: label.accountId || null,
    beneficiary_id: label.beneficiaryId || null,
    is_extra: !!label.isExtra,
    is_refund: !!label.isRefund,
  });

export const apiDeleteLabel = async (id: string) => supabase.from("saved_labels").delete().eq("id", id);

/**
 * Importe dans `saved_labels` les libellés de l'historique (paid_items) qui n'y sont pas encore.
 * Pour chaque libellé, la combinaison catégorie / sous-catégorie / compte / bénéficiaire la plus
 * fréquente est retenue. Commun aux imports « Dépenses » (EXPENSE) et « Revenus » (INCOME).
 */
const importLabelsFromHistory = async (type: "EXPENSE" | "INCOME") => {
  const isExpense = type === "EXPENSE";
  // Récupérer tous les paid_items du type demandé
  const { data: items, error: fetchError } = await fetchAllRows((from, to) =>
    // Tri obligatoire : sans lui, des lignes peuvent être sautées ou répétées d'une page à l'autre
    supabase.from("paid_items").select("instance_id, label, category, sub_category, account_id").eq("type", type).order("instance_id").range(from, to)
  );

  if (fetchError) return { error: fetchError };

  const instanceIds = Array.from(new Set((items || []).map((item) => item.instance_id).filter(Boolean)));

  let primaryBeneficiaryByInstance: Record<string, string> = {};
  if (instanceIds.length > 0) {
    const { data: beneficiaryRows, error: beneficiaryError } = await fetchRowsByPaidItemInstanceIds(instanceIds, (ids, from, to) =>
      supabase
        .from("paid_item_beneficiaries")
        .select("paid_item_instance_id, beneficiary_id, amount")
        .in("paid_item_instance_id", ids)
        .order("id")
        .range(from, to)
    );

    if (beneficiaryError) return { error: beneficiaryError };

    const bestByInstance: Record<string, { beneficiaryId: string; amount: number }> = {};
    (beneficiaryRows || []).forEach((row) => {
      const current = bestByInstance[row.paid_item_instance_id];
      const amount = Number(row.amount || 0);
      if (!current || amount > current.amount) {
        bestByInstance[row.paid_item_instance_id] = {
          beneficiaryId: row.beneficiary_id,
          amount,
        };
      }
    });

    primaryBeneficiaryByInstance = Object.fromEntries(Object.entries(bestByInstance).map(([instanceId, value]) => [instanceId, value.beneficiaryId]));
  }

  const { data: existing, error: existError } = await supabase.from("saved_labels").select("name");

  if (existError) return { error: existError };

  // Récupérer toutes les catégories pour résoudre les IDs
  const { data: categories, error: catError } = await supabase.from("categories").select("id, name");
  if (catError) return { error: catError };

  const { data: subCategories, error: subCatError } = await supabase.from("sub_categories").select("id, name, category_id");
  if (subCatError) return { error: subCatError };

  const existingSet = new Set(existing?.map((e) => (e.name || "").trim()));

  // Grouper par libellé et compter les occurrences de chaque catégorie ET compte
  const labelStats: Record<
    string,
    Record<
      string,
      {
        count: number;
        subCategory?: string;
        accountId?: string;
        beneficiaryId?: string;
      }
    >
  > = {};

  items?.forEach((item) => {
    const trimmedLabel = (item.label || "").trim();
    if (!trimmedLabel) return;
    const statsForLabel = (labelStats[trimmedLabel] ??= {});
    const beneficiaryId = primaryBeneficiaryByInstance[item.instance_id] || "";
    const key = `${item.category}|${item.sub_category || ""}|${item.account_id || ""}|${beneficiaryId}`;
    const combination = (statsForLabel[key] ??= {
      count: 0,
      subCategory: item.sub_category ?? undefined,
      accountId: item.account_id,
      beneficiaryId: beneficiaryId || undefined,
    });
    combination.count++;
  });

  const toInsert = Object.keys(labelStats)
    .filter((label) => label && !existingSet.has(label))
    .map((label) => {
      // Trouver la combinaison la plus fréquente pour ce libellé
      const stats = labelStats[label] ?? {};
      let maxCount = 0;
      let mostFrequentCategory = "";
      let mostFrequentSubCategory = "";
      let mostFrequentAccountId: string | undefined;
      let mostFrequentBeneficiaryId: string | undefined;

      Object.entries(stats).forEach(([key, data]) => {
        if (data.count > maxCount) {
          maxCount = data.count;
          const [cat = "", sub = ""] = key.split("|");
          mostFrequentCategory = cat;
          mostFrequentSubCategory = sub;
          mostFrequentAccountId = data.accountId;
          mostFrequentBeneficiaryId = data.beneficiaryId;
        }
      });

      // Résoudre les IDs à partir des noms
      const categoryId = categories?.find((c) => c.name === mostFrequentCategory)?.id;
      const subCategoryId = mostFrequentSubCategory
        ? subCategories?.find((sc) => sc.name === mostFrequentSubCategory && sc.category_id === categoryId)?.id
        : null;

      return {
        id: `${isExpense ? "lbl_imp" : "lbl_vir"}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        name: label,
        type: "COURANT",
        is_expense: isExpense,
        category_id: categoryId || null,
        sub_category_id: subCategoryId || null,
        account_id: mostFrequentAccountId || null,
        beneficiary_id: mostFrequentBeneficiaryId || null,
      };
    });

  if (toInsert.length === 0) return { count: 0 };

  const { error: insertError } = await supabase.from("saved_labels").insert(toInsert);

  return { error: insertError, count: toInsert.length };
};

/** Importe les libellés de dépenses de l'historique */
export const apiImportLabels = () => importLabelsFromHistory("EXPENSE");

/** Importe les libellés de revenus (virements reçus) de l'historique */
export const apiImportVirLabels = () => importLabelsFromHistory("INCOME");

/**
 * Opérations sur les Paramètres (Settings)
 */
const toSettingsRow = (settings: Partial<AppSettings>) => ({
  personal_budget_amount: settings.personal_budget_amount === undefined ? undefined : roundMoney(Number(settings.personal_budget_amount)),
  family_variable_budget: settings.family_variable_budget === undefined ? undefined : roundMoney(Number(settings.family_variable_budget)),
  period_type: settings.period_type,
  period_value: settings.period_value === undefined ? undefined : Math.floor(Number(settings.period_value)),
  operations_sorting: settings.operations_sorting,
  accounts_sorting: settings.accounts_sorting,
  transfers_sorting: settings.transfers_sorting,
});

/**
 * Enregistre seulement les réglages passés (les clés `undefined` ne sont pas envoyées) : un onglet
 * resté ouvert ne réécrit pas les autres réglages avec ses anciennes valeurs.
 */
export const apiUpdateSettings = async (changes: Partial<AppSettings>) => {
  // UPDATE et non upsert : `period_type` est obligatoire, un upsert partiel serait refusé
  const updated = await supabase.from("app_settings").update(toSettingsRow(changes)).eq("id", "global").select("id");
  if (updated.error || (updated.data && updated.data.length > 0)) return updated;

  // Aucune ligne : premiers réglages de l'installation
  const defaults = createDefaultAppSettings();
  return supabase
    .from("app_settings")
    .insert({ id: "global", ...toSettingsRow({ ...defaults, ...changes }), period_type: changes.period_type ?? defaults.period_type })
    .select("id");
};

/**
 * Opérations sur les Modèles de Dépenses (ExpenseConfigs)
 */
export const apiUpsertConfig = async (config: ExpenseConfig) =>
  supabase.from("expense_configs").upsert({
    id: config.id,
    label: config.label,
    amount: roundMoney(config.amount),
    category: config.category,
    sub_category: config.subCategory || null,
    beneficiary_id: config.beneficiaryId,
    account_id: config.accountId,
    day_of_month: config.dayOfMonth,
    start_month: config.startMonth || null,
    end_month: config.endMonth || null,
    is_extra: config.isExtra,
  });

export const apiDeleteConfig = async (id: string) => supabase.from("expense_configs").delete().eq("id", id);

/**
 * Opérations sur les Modèles de Revenus (IncomeConfigs)
 */
export const apiUpsertIncome = async (income: IncomeConfig) =>
  supabase.from("income_configs").upsert({
    id: income.id,
    label: income.label,
    amount: roundMoney(income.amount),
    account_id: income.accountId,
    beneficiary_id: income.beneficiaryId,
    day_of_month: income.dayOfMonth,
    category: income.category,
    sub_category: income.subCategory || null,
    is_extra: income.isExtra,
    is_salary: income.isSalary,
    start_month: income.startMonth || null,
    end_month: income.endMonth || null,
  });

export const apiDeleteIncome = async (id: string) => supabase.from("income_configs").delete().eq("id", id);

/**
 * Enregistre ou supprime le pointage d'une opération récurrente.
 *
 * @description
 * Gère la persistence des pointages mensuels.
 *
 * **Comportement :**
 * - Si `details` fourni : Upsert du pointage
 * - Si `details = null` : Suppression du pointage
 *
 * @param {PaidItemDetails | null} details - Détails du pointage ou null pour supprimer
 * @param {string} instanceId - Identifiant de l'instance (non utilisé si details fourni)
 * @returns {Promise<{data: any, error: any}>} Résultat Supabase
 *
 * @example
 * ```tsx
 * // Pointer une opération
 * await apiSetPaidStatus({
 *   instanceId: "exp_123-2025-01",
 *   amount: 150,
 *   // ... autres champs
 * }, "exp_123-2025-01");
 *
 * // Dépointer
 * await apiSetPaidStatus(null, "exp_123-2025-01");
 * ```
 */
export const apiSetPaidStatus = async (details: PaidItemDetails | null, instanceId: string) => {
  if (details) {
    const normalizedBeneficiaryAmounts = normalizeBeneficiaryAmountsForRpc(details.beneficiaryAmounts);
    const normalizedPaidItem = normalizePaidItemForRpc(details.amount, details.type);

    validatePaidItemForRpc({
      instanceId: details.instanceId,
      amount: normalizedPaidItem.amount,
      paymentDate: details.paymentDate,
      accountId: details.accountId,
      label: details.label,
      category: details.category,
      isVariable: !!details.isVariable,
    });

    const rpcPayload = {
      p_instance_id: details.instanceId,
      p_amount: normalizedPaidItem.amount,
      p_payment_date: details.paymentDate,
      p_account_id: details.accountId,
      p_label: details.label,
      p_category: normalizePaidItemCategory(details.category),
      p_sub_category: details.subCategory || null,
      p_type: normalizedPaidItem.type,
      p_is_variable: !!details.isVariable,
      p_is_waiting: !!details.isWaiting,
      p_is_extra: !!details.isExtra,
      p_is_refund: !!details.isRefund,
      p_is_salary: !!details.isSalary,
      p_comments: details.comments || null,
      // Échéance non payée (0 €) : aucune ventilation, la base refuse un bénéficiaire
      p_beneficiary_amounts: normalizedPaidItem.amount === 0 ? [] : normalizedBeneficiaryAmounts,
      p_project_id: details.projectId || null,
    };

    const rpcResult = await supabase.rpc("upsert_paid_item_atomic", rpcPayload);
    if (rpcResult.error) {
      logger.error("crud", "RPC upsert_paid_item_atomic failed", {
        context: "apiSetPaidStatus",
        instanceId: details.instanceId,
        amount: normalizedPaidItem.amount,
        type: normalizedPaidItem.type,
        beneficiaryCount: normalizedBeneficiaryAmounts?.length ?? null,
        error: formatSupabaseError(rpcResult.error),
      });
    }

    return rpcResult;
  } else {
    // La suppression du paid_item déclenche automatiquement la suppression des relations CASCADE.
    return supabase.from("paid_items").delete().eq("instance_id", instanceId);
  }
};

/**
 * Opérations sur les Virements (Transfers)
 */
export const apiUpsertTransfer = async (transfer: Transfer) =>
  supabase.from("transfers").upsert({
    id: transfer.id,
    date: transfer.date,
    label: transfer.label,
    amount: roundMoney(transfer.amount),
    source_account_id: transfer.sourceAccountId,
    destination_account_id: transfer.destinationAccountId,
    is_interest: transfer.isInterest || false,
  });

export const apiDeleteTransfer = async (id: string) => supabase.from("transfers").delete().eq("id", id);

/**
 * Opérations sur les Transactions Variables (Suivi Réel)
 */
export const apiUpsertVariableTransaction = async (transaction: VariableTransaction) => {
  const normalizedBeneficiaryAmounts = normalizeBeneficiaryAmountsForRpc(transaction.beneficiaryAmounts);
  const normalizedPaidItem = normalizePaidItemForRpc(transaction.amount, transaction.type);

  validatePaidItemForRpc({
    instanceId: transaction.id,
    amount: normalizedPaidItem.amount,
    paymentDate: transaction.date,
    accountId: transaction.accountId,
    label: transaction.label,
    category: transaction.category,
    isVariable: true,
  });

  const rpcPayload = {
    p_instance_id: transaction.id,
    p_amount: normalizedPaidItem.amount,
    p_payment_date: transaction.date,
    p_account_id: transaction.accountId,
    p_label: transaction.label,
    p_category: normalizePaidItemCategory(transaction.category),
    p_sub_category: transaction.subCategory || null,
    p_type: normalizedPaidItem.type,
    p_is_variable: true,
    p_is_waiting: !!transaction.isWaiting,
    p_is_extra: !!transaction.isExtra,
    p_is_refund: !!transaction.isRefund,
    p_is_salary: !!transaction.isSalary,
    p_comments: transaction.comments || null,
    p_beneficiary_amounts: normalizedBeneficiaryAmounts,
    p_project_id: transaction.projectId || null,
  };

  const rpcResult = await supabase.rpc("upsert_paid_item_atomic", rpcPayload);
  if (rpcResult.error) {
    logger.error("crud", "RPC upsert_paid_item_atomic failed", {
      context: "apiUpsertVariableTransaction",
      instanceId: transaction.id,
      amount: normalizedPaidItem.amount,
      type: normalizedPaidItem.type,
      beneficiaryCount: normalizedBeneficiaryAmounts?.length ?? null,
      error: formatSupabaseError(rpcResult.error),
    });
  }

  return rpcResult;
};

export const apiDeleteVariableTransaction = async (id: string) => supabase.from("paid_items").delete().eq("instance_id", id);

/**
 * Validation des opérations par la personne concernée (migration 20261220120000_operation_reviews.sql)
 */

/** Relie un compte à une personne du foyer et fixe le début des validations automatiques (admin) */
export const apiUpdateUserReviewSettings = async (email: string, personId: string | null, reviewSince: string | null) =>
  supabase
    .from("authorized_users")
    .update({ person_id: personId, review_since: personId ? reviewSince : null })
    .eq("email", email);

/** Soumet des opérations à la validation d'une personne (admin). Une validation existante est conservée. */
export const apiRequestOperationReviews = async (instanceIds: string[], personId: string) => {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const rows = instanceIds.map((instanceId) => ({ paid_item_instance_id: instanceId, person_id: personId, requested_by: user?.email ?? null }));
  return supabase.from("operation_reviews").upsert(rows, { onConflict: "paid_item_instance_id", ignoreDuplicates: true });
};

/** Retire une demande de validation encore sans réponse (admin) */
export const apiCancelOperationReview = async (instanceId: string) =>
  supabase.from("operation_reviews").delete().eq("paid_item_instance_id", instanceId).eq("status", "PENDING");

/**
 * Réponse de la personne connectée (RPC) : renvoie vrai si l'opération lui a été réaffectée.
 * Commentaire obligatoire pour « Pas pour moi » seulement ; `suggestedPersonId` indique alors pour qui elle est.
 */
export const apiAnswerOperationReview = async (instanceId: string, answer: "MINE" | "NOT_MINE", comment: string, suggestedPersonId?: string | null) =>
  supabase.rpc("answer_operation_review", {
    p_instance_id: instanceId,
    p_answer: answer,
    p_comment: comment.trim() || null,
    p_suggested_person_id: answer === "NOT_MINE" ? suggestedPersonId || null : null,
  });

/** Réaffecte entièrement une opération à une personne et clôt sa validation (admin, RPC) */
export const apiReassignPaidItem = async (instanceId: string, personId: string) =>
  supabase.rpc("reassign_paid_item", { p_instance_id: instanceId, p_person_id: personId });

/** Marque une réponse comme traitée sans modifier l'opération (admin) */
export const apiResolveOperationReview = async (instanceId: string) =>
  supabase.from("operation_reviews").update({ resolved_at: new Date().toISOString() }).eq("paid_item_instance_id", instanceId);

/**
 * L'admin confirme qu'une opération à valider est bien pour la personne : elle sort de sa vue
 * « À valider » sans qu'elle ait à répondre (réponse « Pour moi » enregistrée au nom de l'admin,
 * ventilation inchangée). Aussi pour une dépense soumise d'office, qui n'a pas encore de ligne.
 */
export const apiConfirmOperationReview = async (instanceId: string, personId: string) => {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const now = new Date().toISOString();
  return supabase.from("operation_reviews").upsert(
    {
      paid_item_instance_id: instanceId,
      person_id: personId,
      status: "MINE",
      comment: null,
      suggested_person_id: null,
      answered_at: now,
      answered_by: user?.email?.toLowerCase() ?? null,
      reassigned: false,
      resolved_at: now,
    },
    { onConflict: "paid_item_instance_id" }
  );
};
