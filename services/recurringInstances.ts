import type { PaidItemDetails } from "../types";

/**
 * @file Rattachement des échéances récurrentes à un mois
 * @description Une instance (`{configId}-YYYY-MM`) naît dans le mois de l'échéance, mais une fois
 * enregistrée elle compte dans le mois de sa **date de paiement**, comme pour les soldes.
 * Toutes les vues (Opérations, tableau de bord, budgets, analyses) doivent passer par ce fichier.
 */

const INSTANCE_ID_PATTERN = /^(.+)-(\d{4}-\d{2})$/;

/** Identifiant de la règle et mois de l'échéance (YYYY-MM), ou null si l'identifiant n'est pas celui d'une instance */
export const parseInstanceId = (instanceId: string): { configId: string; monthKey: string } | null => {
  const [, configId, monthKey] = INSTANCE_ID_PATTERN.exec(instanceId) ?? [];
  return configId && monthKey ? { configId, monthKey } : null;
};

/**
 * Mois (YYYY-MM) dans lequel compte une opération enregistrée : celui de la date de paiement.
 * Exception : une échéance marquée « non payée » (0 €) n'a pas de paiement, elle reste dans son mois.
 */
export const getPaidItemMonthKey = (paid: PaidItemDetails): string => {
  const instance = !paid.isVariable && paid.amount === 0 ? parseInstanceId(paid.instanceId) : null;
  return instance?.monthKey ?? paid.paymentDate.slice(0, 7);
};

/** Jour d'une échéance dans un mois donné : le 31 devient le dernier jour des mois plus courts */
export const clampDayToMonth = (day: number, daysInMonth: number): number => Math.min(day, daysInMonth);

export interface RecurringPayment<C> {
  config: C;
  paid: PaidItemDetails;
}

/** Échéances enregistrées des règles données, regroupées par mois de rattachement (YYYY-MM) */
export const groupRecurringPaymentsByMonth = <C extends { id: string }>(
  configs: C[],
  paidItems: Record<string, PaidItemDetails>
): Map<string, RecurringPayment<C>[]> => {
  const configById = new Map(configs.map((config) => [config.id, config]));
  const byMonth = new Map<string, RecurringPayment<C>[]>();

  Object.values(paidItems).forEach((paid) => {
    if (paid.isVariable) return;
    const config = configById.get(parseInstanceId(paid.instanceId)?.configId ?? "");
    if (!config) return;

    const monthKey = getPaidItemMonthKey(paid);
    const payments = byMonth.get(monthKey);
    if (payments) payments.push({ config, paid });
    else byMonth.set(monthKey, [{ config, paid }]);
  });

  return byMonth;
};
