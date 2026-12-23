import { useMemo } from "react";
import { Account, PaidItemDetails, Transfer } from "../../types";
import { getPaidItemImpact, getTransferImpacts } from "../../services/balanceImpact";
import { roundMoney } from "../../services/financeUtils";
import { toLocalISODate } from "../../services/dateUtils";

/**
 * Soldes des comptes à une date passée, reconstitués à partir du solde stocké.
 *
 * Le solde stocké (`currentBalance`) est ajusté par la base (triggers) pour chaque ligne de
 * `paid_items` et de `transfers`, selon les règles de `services/balanceImpact.ts` : une opération en
 * attente ne compte pas, des intérêts ne débitent aucun compte.
 *
 * Pour revenir à la date de coupure, on annule exactement ces ajustements pour les lignes
 * datées APRÈS la coupure (la coupure elle-même est incluse dans le solde).
 *
 * `paidItems` contient toutes les opérations pointées, variables comprises : les transactions
 * variables ne doivent pas être ajoutées une seconde fois (elles l'étaient avant 2.18.0).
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
    const impact = getPaidItemImpact(item);
    if (impact !== 0) add(item.accountId, -impact);
  });

  transfers.forEach((t) => {
    if (t.date <= cutoffKey) return;
    getTransferImpacts(t).forEach(({ accountId, delta }) => add(accountId, -delta));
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
