/**
 * Schéma Supabase utilisé pour typer le client.
 *
 * `database.types.ts` est généré (`npm run supabase:types`) et ne doit pas être modifié à la main.
 * Ce fichier corrige ses limites connues, sans être écrasé par une régénération : le générateur
 * déclare tous les arguments de fonction non nullables, alors que `upsert_paid_item_atomic` accepte
 * NULL pour la sous-catégorie, le commentaire, le projet et la ventilation, et
 * `answer_operation_review` pour le commentaire et la personne proposée.
 *
 * Une fonction pas encore déployée peut aussi être déclarée ici le temps d'appliquer sa migration ;
 * retirer la déclaration dès que les types ont été régénérés.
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

type AnswerOperationReviewArgs = WithNullable<GeneratedFunctions["answer_operation_review"]["Args"], "p_comment" | "p_suggested_person_id">;

type Functions = Omit<GeneratedFunctions, "upsert_paid_item_atomic" | "answer_operation_review"> & {
  upsert_paid_item_atomic: { Args: UpsertPaidItemAtomicArgs; Returns: undefined };
  answer_operation_review: { Args: AnswerOperationReviewArgs; Returns: GeneratedFunctions["answer_operation_review"]["Returns"] };
};

// Migration 20261224110000 : à retirer une fois appliquée et les types régénérés
type GeneratedSettings = GeneratedTables["app_settings"];
type Tables = Omit<GeneratedTables, "app_settings"> & {
  app_settings: Omit<GeneratedSettings, "Row" | "Insert" | "Update"> & {
    Row: GeneratedSettings["Row"] & { transfers_sorting: string[] };
    Insert: GeneratedSettings["Insert"] & { transfers_sorting?: string[] };
    Update: GeneratedSettings["Update"] & { transfers_sorting?: string[] };
  };
};

export type Database = Omit<GeneratedDatabase, "public"> & {
  public: Omit<GeneratedPublic, "Functions" | "Tables"> & { Functions: Functions; Tables: Tables };
};

/** Ligne d'une table du schéma typé */
export type SchemaRow<T extends keyof Tables> = Tables[T]["Row"];
