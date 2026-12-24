/**
 * Types des lignes lues dans Supabase (snake_case).
 *
 * Dérivés de `services/database.types.ts`, généré depuis le schéma réel (`npm run supabase:types`) :
 * une colonne renommée, supprimée ou devenue nullable casse désormais la compilation au lieu de
 * passer inaperçue. Chaque type correspond exactement à la liste de colonnes du `select()` qui le lit
 * (`services/api.ts`) ; le client Supabase est typé, donc un nom de colonne inconnu dans un `select()`
 * est aussi détecté.
 */
import type { Tables } from "./database.types";
import type { SchemaRow } from "./supabaseSchema";

export type DbPerson = Tables<"people">;
export type DbAuthorizedUser = SchemaRow<"authorized_users">;
export type DbOperationReview = SchemaRow<"operation_reviews">;
export type DbPaidItemBeneficiary = Tables<"paid_item_beneficiaries">;
export type DbAccount = Tables<"accounts">;
export type DbCategory = Tables<"categories">;
export type DbSubCategory = Tables<"sub_categories">;
export type DbSavedLabel = Tables<"saved_labels">;
export type DbExpenseConfig = Tables<"expense_configs">;
export type DbIncomeConfig = Tables<"income_configs">;
export type DbProject = Tables<"projects">;
export type DbTransfer = Tables<"transfers">;

/** `position` (ancien tri manuel) n'est plus lu. */
export type DbPaidItem = Omit<Tables<"paid_items">, "position">;

/** Seules les colonnes encore utilisées par l'application sont lues. */
export type DbSettings = Pick<
  SchemaRow<"app_settings">,
  "id" | "personal_budget_amount" | "family_variable_budget" | "period_type" | "period_value" | "operations_sorting" | "accounts_sorting" | "transfers_sorting"
>;
