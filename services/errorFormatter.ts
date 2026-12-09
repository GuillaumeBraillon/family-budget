/**
 * Formatte les messages d'erreur PostgreSQL en messages user-friendly
 */
export const formatDatabaseError = (errorMessage: string): string => {
  // Requête qui n'a pas atteint le serveur (coupure réseau, changement de réseau sur mobile, onglet
  // réveillé…) : Chrome « Failed to fetch », Firefox « NetworkError… », Safari « Load failed ».
  // supabase-js renvoie alors `{ error: { message: "TypeError: Failed to fetch" } }`.
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(errorMessage)) {
    return "Impossible de joindre le serveur. Vérifiez votre connexion internet puis réessayez.";
  }

  // Erreurs de contrainte CHECK
  if (errorMessage.includes('check constraint "check_day_of_month_valid"')) {
    return "Le jour du mois doit être compris entre 1 et 31.";
  }

  if (errorMessage.includes('check constraint "check_amount_positive"')) {
    return "Le montant doit être positif (supérieur à 0).";
  }

  if (errorMessage.includes('check constraint "check_amount_not_zero"')) {
    return "Le montant ne peut pas être nul (0€).";
  }

  if (errorMessage.includes('check constraint "check_no_self_transfer"')) {
    return "Impossible de faire un virement vers le même compte.";
  }

  if (errorMessage.includes('check constraint "check_period_value_positive"')) {
    return "La valeur de période doit être positive.";
  }

  if (errorMessage.includes('check constraint "check_month_format_start"') || errorMessage.includes('check constraint "check_month_format_end"')) {
    return "Le format du mois doit être AAAA-MM (exemple: 2025-12).";
  }

  if (errorMessage.includes('check constraint "check_month_order"')) {
    return "Le mois de fin doit être après le mois de début.";
  }

  // Erreurs de contrainte NOT NULL
  if (errorMessage.includes("violates not-null constraint")) {
    const match = errorMessage.match(/column "([^"]+)"/);
    const column = match ? match[1] : "champ";
    return `Le champ "${column}" est obligatoire.`;
  }

  // Contraintes de saisie (migration 20261208211040_input_constraints.sql)
  if (errorMessage.includes('"paid_items_amount_range"') || errorMessage.includes('"transfers_amount_max"')) {
    return "Le montant doit être supérieur à 0 (0 € seulement pour une échéance récurrente non payée) et ne pas dépasser 1 000 000 €.";
  }

  if (errorMessage.includes("échéance non payée (0 €) n'a pas de bénéficiaire")) {
    return "Une échéance non payée (0 €) ne peut pas avoir de bénéficiaire.";
  }

  if (errorMessage.includes('"paid_items_label_length"') || errorMessage.includes('"transfers_label_length"')) {
    return "Le libellé doit contenir entre 1 et 500 caractères.";
  }

  if (errorMessage.includes('"unique_sub_category_per_category"')) {
    return "Deux sous-catégories de cette catégorie portent le même nom.";
  }

  // Suppression refusée : l'élément est encore utilisé (clés étrangères ON DELETE RESTRICT,
  // migration 20261208213138_data_integrity.sql). L'historique n'est jamais supprimé en cascade.
  if (errorMessage.includes('update or delete on table "accounts" violates foreign key constraint')) {
    return "Ce compte ne peut pas être supprimé : des opérations, des virements ou des règles y sont encore rattachés.";
  }

  if (errorMessage.includes('update or delete on table "people" violates foreign key constraint')) {
    return "Cette personne ne peut pas être supprimée : elle possède encore des comptes, ou elle est bénéficiaire d'opérations ou de règles.";
  }

  if (errorMessage.includes("update or delete on table") && errorMessage.includes("violates foreign key constraint")) {
    return "Suppression impossible : cet élément est encore utilisé ailleurs dans l'application.";
  }

  // Erreurs de clé étrangère (création ou modification)
  if (errorMessage.includes("violates foreign key constraint")) {
    return "Cette opération fait référence à un élément qui n'existe plus.";
  }

  // Erreurs d'unicité
  if (errorMessage.includes("duplicate key value violates unique constraint")) {
    return "Cette valeur existe déjà dans la base de données.";
  }

  // Erreurs de type ENUM
  if (errorMessage.includes("invalid input value for enum")) {
    return "Valeur non valide pour ce type de champ.";
  }

  // Message par défaut (affiche le message brut si non reconnu)
  return errorMessage;
};
