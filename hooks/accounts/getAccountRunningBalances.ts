import type { Account, PaidItemDetails, Transfer } from "../../types";
import { getPaidItemImpact, getTransferImpacts } from "../../services/balanceImpact";
import { roundMoney } from "../../services/financeUtils";

/**
 * Solde d'un compte juste après chacun de ses mouvements (clé : id du virement ou de l'opération).
 *
 * On part du solde enregistré et on remonte le temps en annulant chaque mouvement, avec la même
 * règle que les triggers de la base (voir `services/balanceImpact.ts`). Tous les mouvements du compte
 * comptent, même ceux que la vue n'affiche pas : les filtres et le tri ne changent pas les soldes.
 */
export const getAccountRunningBalances = (account: Account, paidItems: Record<string, PaidItemDetails>, transfers: Transfer[]): Map<string, number> => {
  const movements: { id: string; date: string; createdAt: string; delta: number }[] = [];

  Object.values(paidItems).forEach((item) => {
    if (item.accountId !== account.id) return;
    movements.push({ id: item.instanceId, date: item.paymentDate, createdAt: "", delta: getPaidItemImpact(item) });
  });
  transfers.forEach((t) => {
    const impact = getTransferImpacts(t).find(({ accountId }) => accountId === account.id);
    if (impact) movements.push({ id: t.id, date: t.date, createdAt: t.createdAt ?? "", delta: impact.delta });
  });

  // Du plus récent au plus ancien ; le même jour, l'ordre de création départage les virements
  movements.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));

  const balances = new Map<string, number>();
  let balance = account.currentBalance;
  movements.forEach((movement) => {
    balances.set(movement.id, roundMoney(balance));
    balance -= movement.delta;
  });
  return balances;
};
