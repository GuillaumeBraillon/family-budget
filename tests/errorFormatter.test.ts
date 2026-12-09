import { describe, it, expect } from "vitest";
import { formatDatabaseError } from "../services/errorFormatter";

describe("formatDatabaseError", () => {
  it("explique qu'un compte encore utilisé ne peut pas être supprimé", () => {
    const raw = 'update or delete on table "accounts" violates foreign key constraint "transfers_source_account_id_fkey" on table "transfers"';
    expect(formatDatabaseError(raw)).toMatch(/Ce compte ne peut pas être supprimé/);
  });

  it("explique qu'une personne encore utilisée ne peut pas être supprimée", () => {
    const raw = 'update or delete on table "people" violates foreign key constraint "accounts_owner_id_fkey" on table "accounts"';
    expect(formatDatabaseError(raw)).toMatch(/Cette personne ne peut pas être supprimée/);
  });

  it("garde un message générique pour les autres suppressions refusées", () => {
    const raw = 'update or delete on table "projects" violates foreign key constraint "x" on table "y"';
    expect(formatDatabaseError(raw)).toMatch(/Suppression impossible/);
  });

  it("distingue une référence manquante à la création", () => {
    const raw = 'insert or update on table "income_configs" violates foreign key constraint "income_configs_beneficiary_id_fkey"';
    expect(formatDatabaseError(raw)).toBe("Cette opération fait référence à un élément qui n'existe plus.");
  });

  it("traduit les contraintes de saisie", () => {
    expect(formatDatabaseError('new row for relation "paid_items" violates check constraint "paid_items_amount_range"')).toMatch(/1 000 000 €/);
    expect(formatDatabaseError('new row for relation "transfers" violates check constraint "transfers_label_length"')).toMatch(/entre 1 et 500/);
    expect(formatDatabaseError('duplicate key value violates unique constraint "unique_sub_category_per_category"')).toMatch(/même nom/);
  });

  it("renvoie le message brut s'il n'est pas reconnu (ex. règle pivot épargne, déjà en français)", () => {
    const raw = "Un virement depuis un compte d'épargne (Livret) doit aller vers le compte joint";
    expect(formatDatabaseError(raw)).toBe(raw);
  });

  it("traduit une requête qui n'a pas atteint le serveur (Chrome, Firefox, Safari)", () => {
    const expected = "Impossible de joindre le serveur. Vérifiez votre connexion internet puis réessayez.";
    expect(formatDatabaseError("TypeError: Failed to fetch")).toBe(expected);
    expect(formatDatabaseError("TypeError: NetworkError when attempting to fetch resource.")).toBe(expected);
    expect(formatDatabaseError("TypeError: Load failed")).toBe(expected);
  });
});
