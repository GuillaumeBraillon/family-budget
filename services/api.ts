import { supabase, isSupabaseConfigured } from "./supabase";
import * as mappers from "./apiMappers";
import { createDefaultAppSettings } from "../constants/settings";
import { VariableTransaction, PaidItemDetails, BeneficiaryAmount } from "../types";
import { DbOperationReview, DbPaidItem, DbPaidItemBeneficiary } from "./dbTypes";
import {
  apiToggleUserAuthorization,
  apiUpdateUserNotes,
  apiDeleteAuthorizedUser,
  apiUpsertPerson,
  apiDeletePerson,
  apiUpsertAccount,
  apiSetAccountBalance,
  apiDeleteAccount,
  apiUpsertCategory,
  apiDeleteCategory,
  apiUpsertProject,
  apiDeleteProject,
  apiUpdateUserReviewSettings,
  apiRequestOperationReviews,
  apiCancelOperationReview,
  apiAnswerOperationReview,
  apiReassignPaidItem,
  apiResolveOperationReview,
  apiConfirmOperationReview,
  apiUpdateSettings,
  apiUpsertConfig,
  apiDeleteConfig,
  apiUpsertIncome,
  apiDeleteIncome,
  apiSetPaidStatus,
  apiUpsertTransfer,
  apiDeleteTransfer,
  apiUpsertVariableTransaction,
  apiDeleteVariableTransaction,
  apiUpsertLabel,
  apiDeleteLabel,
  apiImportLabels,
  apiImportVirLabels,
  fetchAllRows,
} from "./apiCrud";

/**
 * Recharge uniquement les comptes (soldes ajustés par la base après un pointage).
 * @throws {Error} si la requête échoue
 */
export const fetchAccounts = async () => {
  const { data, error } = await supabase
    .from("accounts")
    .select("id, name, type, owner_id, current_balance, bank_name, is_joint")
    .order("id", { ascending: true });
  if (error) throw new Error(error.message || "Erreur lors du rechargement des comptes.");
  return (data || []).map(mappers.mapDbAccount);
};

/**
 * Orchestrateur de données : Récupère l'intégralité du contexte applicatif au démarrage.
 * Délègue la conversion des données brutes aux fonctions de mapping.
 */
export const fetchInitialData = async () => {
  // PROTECTION : Si Supabase n'est pas configuré (ou placeholder), on ne lance pas les requêtes
  if (!isSupabaseConfigured()) {
    return {
      people: [],
      accounts: [],
      categories: [],
      configs: [],
      incomeConfigs: [],
      paidItems: {},
      settings: createDefaultAppSettings(),
      transfers: [],
      variableTransactions: [],
      savedLabels: [],
      projects: [],
      operationReviews: [],
    };
  }

  const [
    peopleRes,
    accountsRes,
    categoriesRes,
    subCategoriesRes,
    configsRes,
    incomesRes,
    paidItemsRes,
    settingsRes,
    transfersRes,
    savedLabelsRes,
    authUsersRes,
    projectsRes,
    beneficiariesRes,
    reviewsRes,
  ] = await Promise.all([
    supabase.from("people").select("id, name, is_child, display_order"),
    supabase.from("accounts").select("id, name, type, owner_id, current_balance, bank_name, is_joint").order("id", { ascending: true }),
    supabase.from("categories").select("id, name, type"),
    supabase.from("sub_categories").select("id, name, category_id, created_at"),
    supabase
      .from("expense_configs")
      .select("id, label, amount, category, sub_category, beneficiary_id, account_id, day_of_month, start_month, end_month, is_extra"),
    supabase
      .from("income_configs")
      .select("id, label, amount, account_id, beneficiary_id, day_of_month, category, sub_category, is_extra, is_salary, start_month, end_month"),
    fetchAllRows<DbPaidItem>((from, to) =>
      supabase
        .from("paid_items")
        .select(
          "instance_id, amount, payment_date, account_id, label, category, sub_category, type, is_variable, is_waiting, is_extra, is_refund, is_salary, comments, project_id"
        )
        .order("instance_id", { ascending: true })
        .range(from, to)
    ),
    supabase
      .from("app_settings")
      .select("id, personal_budget_amount, family_variable_budget, period_type, period_value, operations_sorting, accounts_sorting, transfers_sorting")
      .maybeSingle(),
    fetchAllRows((from, to) =>
      supabase
        .from("transfers")
        .select("id, date, label, amount, source_account_id, destination_account_id, created_at, is_interest")
        .order("date", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to)
    ),
    supabase.from("saved_labels").select("id, name, type, is_expense, category_id, sub_category_id, account_id, beneficiary_id, is_extra, is_refund"),
    supabase
      .from("authorized_users")
      .select("email, name, avatar_url, is_allowed, added_at, added_by, last_login_at, notes, is_admin, person_id, review_since")
      .order("added_at", { ascending: false }),
    supabase.from("projects").select("id, name, is_archived, created_at").order("name", { ascending: true }),
    // Ventilations : chargées en parallèle (elles étaient lues après les autres tables, un aller-retour
    // de plus au démarrage). Une ventilation n'existe que pour un pointage existant (clé étrangère).
    fetchAllRows<DbPaidItemBeneficiary>((from, to) =>
      supabase
        .from("paid_item_beneficiaries")
        .select("id, paid_item_instance_id, beneficiary_id, amount, created_at")
        .order("id", { ascending: true })
        .range(from, to)
    ),
    fetchAllRows<DbOperationReview>((from, to) =>
      supabase
        .from("operation_reviews")
        .select(
          "paid_item_instance_id, person_id, status, comment, suggested_person_id, requested_at, requested_by, answered_at, answered_by, reassigned, resolved_at"
        )
        .order("paid_item_instance_id", { ascending: true })
        .range(from, to)
    ),
  ]);

  const responses = [
    peopleRes,
    accountsRes,
    categoriesRes,
    subCategoriesRes,
    configsRes,
    incomesRes,
    paidItemsRes,
    settingsRes,
    transfersRes,
    savedLabelsRes,
    authUsersRes,
    projectsRes,
    beneficiariesRes,
    reviewsRes,
  ];
  const errors = responses.map((r) => r.error).filter((e) => e !== null);

  if (errors.length > 0) {
    throw new Error(errors[0]?.message || "Erreur lors du chargement des données.");
  }

  const people = (peopleRes.data || []).map(mappers.mapDbPerson);
  const accounts = (accountsRes.data || []).map(mappers.mapDbAccount);
  const subCategories = subCategoriesRes.data || [];
  const categories = (categoriesRes.data || []).map((cat) => mappers.mapDbCategory(cat, subCategories));
  const configs = (configsRes.data || []).map(mappers.mapDbExpenseConfig);
  const incomeConfigs = (incomesRes.data || []).map(mappers.mapDbIncomeConfig);
  const settings = mappers.mapDbSettings(settingsRes.data);
  const transfers = (transfersRes.data || []).map(mappers.mapDbTransfer);
  const savedLabels = (savedLabelsRes.data || []).map(mappers.mapDbSavedLabel);
  const authorizedUsers = (authUsersRes.data || []).map(mappers.mapDbAuthorizedUser);
  const projects = (projectsRes.data || []).map(mappers.mapDbProject);
  const operationReviews = (reviewsRes.data || []).map(mappers.mapDbOperationReview);

  const paidItemBeneficiariesData: DbPaidItemBeneficiary[] = beneficiariesRes.data || [];

  const beneficiaryAmountsByInstance: Record<string, BeneficiaryAmount[]> = {};
  paidItemBeneficiariesData.forEach((beneficiaryAmount: DbPaidItemBeneficiary) => {
    (beneficiaryAmountsByInstance[beneficiaryAmount.paid_item_instance_id] ??= []).push(mappers.mapDbBeneficiaryAmount(beneficiaryAmount));
  });

  const paidItems: Record<string, PaidItemDetails> = {};
  const variableTransactions: VariableTransaction[] = [];

  (paidItemsRes.data || []).forEach((item: DbPaidItem) => {
    const mapped = mappers.mapDbPaidItem(item);
    if (beneficiaryAmountsByInstance[item.instance_id]) {
      mapped.beneficiaryAmounts = beneficiaryAmountsByInstance[item.instance_id];
    }
    paidItems[item.instance_id] = mapped;

    // Si c'est une opération VARIABLE (is_variable = true)
    if (mapped.isVariable) variableTransactions.push(mappers.paidItemToVariableTransaction(mapped));
  });

  return {
    people,
    accounts,
    categories,
    configs,
    incomeConfigs,
    paidItems,
    settings,
    transfers,
    variableTransactions,
    savedLabels,
    authorizedUsers,
    projects,
    operationReviews,
  };
};

// Ré-exports explicites
export {
  apiToggleUserAuthorization,
  apiUpdateUserNotes,
  apiDeleteAuthorizedUser,
  apiUpsertPerson,
  apiDeletePerson,
  apiUpsertAccount,
  apiSetAccountBalance,
  apiDeleteAccount,
  apiUpsertCategory,
  apiDeleteCategory,
  apiUpsertProject,
  apiDeleteProject,
  apiUpdateUserReviewSettings,
  apiRequestOperationReviews,
  apiCancelOperationReview,
  apiAnswerOperationReview,
  apiReassignPaidItem,
  apiResolveOperationReview,
  apiConfirmOperationReview,
  apiUpdateSettings,
  apiUpsertConfig,
  apiDeleteConfig,
  apiUpsertIncome,
  apiDeleteIncome,
  apiSetPaidStatus,
  apiUpsertTransfer,
  apiDeleteTransfer,
  apiUpsertVariableTransaction,
  apiDeleteVariableTransaction,
  apiUpsertLabel,
  apiDeleteLabel,
  apiImportLabels,
  apiImportVirLabels,
};
