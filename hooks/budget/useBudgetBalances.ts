/**
 * @file Affichage optimiste des soldes de comptes
 * @description Depuis la 2.16.0, les soldes stockés (`accounts.current_balance`) sont ajustés
 * UNIQUEMENT par la base de données : des triggers sur `paid_items` et `transfers` appliquent
 * l'impact de chaque opération dans la même transaction que l'opération elle-même
 * (migration `20261208180207_atomic_account_balances.sql`, audit P0-3 / P0-4).
 *
 * Le client ne persiste plus aucun solde. Ce module sert seulement à :
 * - calculer l'impact d'une opération (fonctions pures, testées) pour mettre l'UI à jour
 *   immédiatement (mise à jour optimiste, locale) ;
 * - relire les soldes réels depuis la base une fois l'écriture terminée.
 *
 * **Règles métier (identiques aux triggers SQL) :**
 * - Opération (récurrente pointée ou variable), quel que soit son statut d'attente :
 *   dépense → solde - montant, revenu → solde + montant
 * - Virement → source - montant, destination + montant
 * - Modification → annulation de l'ancien impact puis application du nouveau
 */
import { useCallback, useRef } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { Account, PaidItemDetails, Transfer } from "../../types";
import { fetchAccounts } from "../../services/api";
import { roundMoney } from "../../services/financeUtils";

/** Variation de solde par compte (clé : id du compte, valeur : delta en euros) */
export type BalanceDeltas = Record<string, number>;

/** Champs d'une opération (pointage ou transaction variable) utiles au calcul de solde */
export type BalanceImpactItem = Pick<PaidItemDetails, "accountId" | "amount" | "type">;

type BalanceImpactTransfer = Pick<Transfer, "sourceAccountId" | "destinationAccountId" | "amount">;

const addDelta = (deltas: BalanceDeltas, accountId: string | undefined, delta: number) => {
  if (!accountId || !Number.isFinite(delta) || delta === 0) return;
  deltas[accountId] = (deltas[accountId] ?? 0) + delta;
};

/** Retire les comptes dont les variations s'annulent (ex. : même montant avant et après) */
const withoutZeroDeltas = (deltas: BalanceDeltas): BalanceDeltas => Object.fromEntries(Object.entries(deltas).filter(([, delta]) => Math.abs(delta) >= 0.005));

const paidItemImpact = (item: BalanceImpactItem) => (item.type === "INCOME" ? item.amount : -item.amount);

/**
 * Variations de solde provoquées par la création, la modification ou la suppression
 * d'une opération (pointage récurrent ou transaction variable).
 *
 * @param oldItem - Opération avant modification (absente si création)
 * @param newItem - Opération après modification (absente si suppression / dépointage)
 */
export const getPaidItemBalanceDeltas = (oldItem: BalanceImpactItem | null | undefined, newItem: BalanceImpactItem | null | undefined): BalanceDeltas => {
  const deltas: BalanceDeltas = {};
  if (oldItem) addDelta(deltas, oldItem.accountId, -paidItemImpact(oldItem));
  if (newItem) addDelta(deltas, newItem.accountId, paidItemImpact(newItem));
  return withoutZeroDeltas(deltas);
};

/**
 * Variations de solde provoquées par la création, la modification ou la suppression d'un virement.
 */
export const getTransferBalanceDeltas = (
  oldTransfer: BalanceImpactTransfer | null | undefined,
  newTransfer: BalanceImpactTransfer | null | undefined
): BalanceDeltas => {
  const deltas: BalanceDeltas = {};
  if (oldTransfer) {
    addDelta(deltas, oldTransfer.sourceAccountId, oldTransfer.amount);
    addDelta(deltas, oldTransfer.destinationAccountId, -oldTransfer.amount);
  }
  if (newTransfer) {
    addDelta(deltas, newTransfer.sourceAccountId, -newTransfer.amount);
    addDelta(deltas, newTransfer.destinationAccountId, newTransfer.amount);
  }
  return withoutZeroDeltas(deltas);
};

/**
 * Applique des variations aux comptes (nouveau tableau, soldes arrondis au centime).
 * Les comptes sans variation (ou avec une variation inférieure au centime) sont renvoyés tels quels.
 */
export const applyBalanceDeltas = (accounts: Account[], deltas: BalanceDeltas): Account[] =>
  accounts.map((account) => {
    const delta = deltas[account.id];
    if (delta === undefined || Math.abs(delta) < 0.005) return account;
    return { ...account, currentBalance: roundMoney(account.currentBalance + delta) };
  });

/**
 * Hook d'affichage optimiste des soldes.
 *
 * @param setBudgetData - Setter de l'état global (seul `accounts` est modifié)
 * @returns
 * - `applyOptimisticDeltas(deltas)` : met à jour les soldes affichés, sans rien écrire en base ;
 * - `refreshAccountBalances()` : relit les comptes en base et remplace les soldes affichés,
 *   sauf si une autre mise à jour optimiste a eu lieu entre-temps (sa propre relecture suivra).
 */
export const useBudgetBalances = <T extends { accounts: Account[] }>(setBudgetData: Dispatch<SetStateAction<T>>) => {
  // Incrémenté à chaque mise à jour optimiste : une relecture lancée avant ne doit pas l'écraser
  const generationRef = useRef(0);

  const applyOptimisticDeltas = useCallback(
    (deltas: BalanceDeltas) => {
      if (Object.keys(deltas).length === 0) return;
      generationRef.current += 1;
      setBudgetData((prev) => ({ ...prev, accounts: applyBalanceDeltas(prev.accounts, deltas) }));
    },
    [setBudgetData]
  );

  const refreshAccountBalances = useCallback(async () => {
    const generation = generationRef.current;
    const accounts = await fetchAccounts();
    if (generation !== generationRef.current) return;
    setBudgetData((prev) => ({ ...prev, accounts }));
  }, [setBudgetData]);

  return { applyOptimisticDeltas, refreshAccountBalances };
};
