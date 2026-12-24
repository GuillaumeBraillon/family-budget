import type { AppSettings } from "../types";

/**
 * Réglages par défaut, utilisés tant que la ligne `app_settings` (id = 'global') n'est pas
 * chargée ou si elle n'existe pas. Fabrique : chaque appel renvoie de nouveaux tableaux.
 */
export const createDefaultAppSettings = (): AppSettings => ({
  personal_budget_amount: 350,
  family_variable_budget: 0,
  period_type: "FIXED_DAYS",
  period_value: 7,
  operations_sorting: [],
  accounts_sorting: [],
  transfers_sorting: [],
});
