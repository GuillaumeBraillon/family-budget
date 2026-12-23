/**
 * @file Impact d'une opération ou d'un virement sur le solde réel des comptes
 *
 * Mêmes règles que les triggers de la base (migration
 * 20261223110000_balance_rules_pending_interest.sql) :
 * - dépense : solde - montant, revenu : solde + montant ;
 * - opération en attente : aucun impact tant qu'elle n'est pas passée à « réel » ;
 * - virement : source - montant, destination + montant ;
 * - intérêts ou ajustement (`isInterest`) : destination + montant seulement, l'argent vient de la banque.
 */
import type { PaidItemDetails, Transfer } from "../types";

/** Champs d'une opération utiles au calcul de solde */
export type BalanceImpactItem = Pick<PaidItemDetails, "accountId" | "amount" | "type"> & Partial<Pick<PaidItemDetails, "isWaiting">>;

/** Champs d'un virement utiles au calcul de solde */
export type BalanceImpactTransfer = Pick<Transfer, "sourceAccountId" | "destinationAccountId" | "amount" | "isInterest">;

export const getPaidItemImpact = (item: BalanceImpactItem): number => {
  if (item.isWaiting) return 0;
  return item.type === "INCOME" ? item.amount : -item.amount;
};

export const getTransferImpacts = (transfer: BalanceImpactTransfer): { accountId: string; delta: number }[] => {
  const credit = { accountId: transfer.destinationAccountId, delta: transfer.amount };
  return transfer.isInterest ? [credit] : [{ accountId: transfer.sourceAccountId, delta: -transfer.amount }, credit];
};
