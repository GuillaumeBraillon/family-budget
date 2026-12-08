import { useMemo } from "react";
import { Account, PaidItemDetails, Transfer } from "../../types";
import { roundMoney } from "../../services/financeUtils";
import { toLocalISODate } from "../../services/dateUtils";

/**
 * Soldes des comptes à une date passée, reconstitués à partir du solde stocké.
 *
 * Le solde stocké (`currentBalance`) est ajusté par la base (triggers de la migration
 * 20261208180207_atomic_account_balances.sql) pour CHAQUE ligne de `paid_items` et de `transfers` :
 * - opération EXPENSE : solde - montant ; INCOME : solde + montant, quel que soit `is_waiting` ;
 * - virement : source - montant, destination + montant.
 *
 * Pour revenir à la date de coupure, on annule exactement ces ajustements pour les lignes
 * datées APRÈS la coupure (la coupure elle-même est incluse dans le solde).
 *
 * `paidItems` contient toutes les opérations pointées, variables comprises : les transactions
 * variables ne doivent pas être ajoutées une seconde fois (elles l'étaient avant 2.18.0, et les
 * opérations en attente étaient ignorées alors que la base les compte).
 *
 * @param cutoffKey date de coupure locale `YYYY-MM-DD`
 */
export const getAccountBalancesAtDate = (
  accounts: Account[],
  paidItems: Record<string, PaidItemDetails>,
  transfers: Transfer[],
  cutoffKey: string
): Account[] => {
  const deltas: Record<string, number> = {};
  const add = (id: string, amount: number) => {
    deltas[id] = (deltas[id] ?? 0) + amount;
  };

  Object.values(paidItems).forEach((item) => {
    if (item.paymentDate <= cutoffKey) return;
    if (item.type === "EXPENSE") add(item.accountId, item.amount);
    if (item.type === "INCOME") add(item.accountId, -item.amount);
  });

  transfers.forEach((t) => {
    if (t.date <= cutoffKey) return;
    add(t.sourceAccountId, t.amount);
    add(t.destinationAccountId, -t.amount);
  });

  return accounts.map((acc) => {
    const delta = deltas[acc.id];
    return delta === undefined ? acc : { ...acc, currentBalance: roundMoney(acc.currentBalance + delta) };
  });
};

/** Version mémoïsée pour les vues (coupure = fin de la période ou du mois sélectionné). */
export const useAccountBalancesAtDate = (
  accounts: Account[],
  paidItems: Record<string, PaidItemDetails>,
  transfers: Transfer[],
  cutoffDate: Date
): Account[] => {
  return useMemo(() => getAccountBalancesAtDate(accounts, paidItems, transfers, toLocalISODate(cutoffDate)), [accounts, paidItems, transfers, cutoffDate]);
};
