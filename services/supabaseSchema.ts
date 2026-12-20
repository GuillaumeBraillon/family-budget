/**
 * Schéma Supabase utilisé pour typer le client.
 *
 * `database.types.ts` est généré (`npm run supabase:types`) et ne doit pas être modifié à la main.
 * Ce fichier corrige ses limites connues, sans être écrasé par une régénération : le générateur
 * déclare tous les arguments de fonction non nullables, alors que `upsert_paid_item_atomic` accepte
 * NULL pour la sous-catégorie, le commentaire, le projet et la ventilation.
 *
 * Une fonction pas encore déployée peut aussi être déclarée ici le temps d'appliquer sa migration ;
 * retirer la déclaration dès que les types ont été régénérés.
 *
 * En attente de régénération (migration 20261220150000_operation_review_answers.sql) : colonne
 * `operation_reviews.suggested_person_id` et nouveaux arguments facultatifs de
 * `answer_operation_review`. Après `npm run supabase:types`, supprimer `OperationReviewsTable`,
 * `AnswerOperationReview` et leur usage ci-dessous (garder `SchemaRow`).
 */
import type { Database as GeneratedDatabase } from "./database.types";

type GeneratedPublic = GeneratedDatabase["public"];
type GeneratedFunctions = GeneratedPublic["Functions"];
type GeneratedTables = GeneratedPublic["Tables"];

type WithNullable<T, K extends keyof T> = Omit<T, K> & { [P in K]?: T[P] | null };

type UpsertPaidItemAtomicArgs = WithNullable<
  GeneratedFunctions["upsert_paid_item_atomic"]["Args"],
  "p_sub_category" | "p_comments" | "p_project_id" | "p_beneficiary_amounts"
>;

type AnswerOperationReview = {
  Args: { p_instance_id: string; p_answer: string; p_comment?: string | null; p_suggested_person_id?: string | null };
  Returns: boolean;
};

type Functions = Omit<GeneratedFunctions, "upsert_paid_item_atomic" | "answer_operation_review"> & {
  upsert_paid_item_atomic: { Args: UpsertPaidItemAtomicArgs; Returns: undefined };
  answer_operation_review: AnswerOperationReview;
};

type SuggestedPersonColumn = { suggested_person_id: string | null };

type OperationReviewsTable = Omit<GeneratedTables["operation_reviews"], "Row" | "Insert" | "Update"> & {
  Row: GeneratedTables["operation_reviews"]["Row"] & SuggestedPersonColumn;
  Insert: GeneratedTables["operation_reviews"]["Insert"] & Partial<SuggestedPersonColumn>;
  Update: GeneratedTables["operation_reviews"]["Update"] & Partial<SuggestedPersonColumn>;
};

type Tables = Omit<GeneratedTables, "operation_reviews"> & { operation_reviews: OperationReviewsTable };

export type Database = Omit<GeneratedDatabase, "public"> & {
  public: Omit<GeneratedPublic, "Functions" | "Tables"> & { Functions: Functions; Tables: Tables };
};

/** Ligne d'une table du schéma typé (corrections de ce fichier comprises) */
export type SchemaRow<T extends keyof Tables> = Tables[T]["Row"];
