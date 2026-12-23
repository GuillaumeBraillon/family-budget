import type { ExpenseConfig, IncomeConfig, PaidItemDetails } from "../types";
import { isBudgetExcluded } from "./financeUtils";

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

/** Vrai si une règle récurrente s'applique au mois donné (YYYY-MM) : début et fin inclus, chacun facultatif */
export const isConfigActiveInMonth = (config: { startMonth?: string; endMonth?: string }, monthKey: string): boolean => {
  if (config.startMonth && monthKey < config.startMonth) return false;
  if (config.endMonth && monthKey > config.endMonth) return false;
  return true;
};

/** Échéance récurrente réellement enregistrée ; les champs vides sont complétés par la règle si elle existe encore */
export interface RecurringPayment {
  paid: PaidItemDetails;
  type: "EXPENSE" | "INCOME";
  accountId: string;
  category: string;
  subCategory?: string;
  beneficiaryId: string;
  isSalary: boolean;
}

/**
 * Échéances récurrentes pointées, regroupées par mois de rattachement (YYYY-MM), pour les analyses.
 *
 * Part des paiements et non des règles : l'historique reste complet quand une règle est supprimée ou
 * que ses dates changent. Sont exclus : les opérations variables, en attente ou marquées non payées
 * (0 €), les virements internes et les intérêts (`isBudgetExcluded`).
 */
export const groupRecurringPaymentsByMonth = (
  configs: ExpenseConfig[],
  incomeConfigs: IncomeConfig[],
  paidItems: Record<string, PaidItemDetails>
): Map<string, RecurringPayment[]> => {
  const configById = new Map<string, ExpenseConfig | IncomeConfig>([...configs, ...incomeConfigs].map((config) => [config.id, config]));
  const byMonth = new Map<string, RecurringPayment[]>();

  Object.values(paidItems).forEach((paid) => {
    if (paid.isVariable || paid.isWaiting || paid.amount === 0) return;
    const config: Partial<IncomeConfig> | undefined = configById.get(parseInstanceId(paid.instanceId)?.configId ?? "");
    const category = paid.category || config?.category || "";
    const subCategory = paid.category ? paid.subCategory : config?.subCategory;
    if (isBudgetExcluded({ category, subCategory })) return;

    const payment: RecurringPayment = {
      paid,
      type: paid.type,
      accountId: paid.accountId,
      category,
      subCategory,
      beneficiaryId: paid.beneficiaryAmounts?.[0]?.beneficiaryId || config?.beneficiaryId || "",
      isSalary: !!(config ? config.isSalary : paid.isSalary),
    };
    const monthKey = getPaidItemMonthKey(paid);
    const payments = byMonth.get(monthKey);
    if (payments) payments.push(payment);
    else byMonth.set(monthKey, [payment]);
  });

  return byMonth;
};
