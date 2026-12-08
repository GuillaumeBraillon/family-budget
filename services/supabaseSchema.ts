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
 */
import type { Database as GeneratedDatabase } from "./database.types";

type GeneratedPublic = GeneratedDatabase["public"];
type GeneratedFunctions = GeneratedPublic["Functions"];

type WithNullable<T, K extends keyof T> = Omit<T, K> & { [P in K]?: T[P] | null };

type UpsertPaidItemAtomicArgs = WithNullable<
  GeneratedFunctions["upsert_paid_item_atomic"]["Args"],
  "p_sub_category" | "p_comments" | "p_project_id" | "p_beneficiary_amounts"
>;

type Functions = Omit<GeneratedFunctions, "upsert_paid_item_atomic"> & {
  upsert_paid_item_atomic: { Args: UpsertPaidItemAtomicArgs; Returns: undefined };
};

export type Database = Omit<GeneratedDatabase, "public"> & {
  public: Omit<GeneratedPublic, "Functions"> & { Functions: Functions };
};
