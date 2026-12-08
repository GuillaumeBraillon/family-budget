import { Account, SortOrder } from "../../types";
import { useManualSorting } from "../sorting/useManualSorting";

export type { SortOrder };

export type AccountSortKey = "manual" | "name" | "balance" | "type";

export interface AccountSortOption {
  key: AccountSortKey;
  label: string;
}

const ACCOUNT_SORT_OPTIONS: AccountSortOption[] = [
  { key: "manual", label: "Manuel" },
  { key: "name", label: "Nom" },
  { key: "balance", label: "Solde" },
  { key: "type", label: "Type" },
];

// Fonctions stables (hors composant) : évitent de recréer le tri à chaque rendu
const getAccountId = (account: Account) => account.id;

/** Comptes absents du tri manuel : ordre alphabétique */
const compareAccountNames = (a: Account, b: Account) => a.name.localeCompare(b.name);

/** Tri automatique croissant ; `useManualSorting` inverse le résultat en ordre décroissant */
const compareAccounts = (a: Account, b: Account, sortKey: AccountSortKey) => {
  switch (sortKey) {
    case "balance":
      return a.currentBalance - b.currentBalance;
    case "type":
      return a.type.localeCompare(b.type);
    default:
      return compareAccountNames(a, b);
  }
};

/**
 * Tri des comptes (Réglages > Comptes) : manuel (ordre `settings.accounts_sorting`) ou automatique.
 * Préférences mémorisées dans `localStorage` (`accountsView_sortKey` / `accountsView_sortOrder`).
 */
export const useAccountsSorting = (accountsSorting: string[] = []) => {
  const { sortKey, sortOrder, setSorting, sortItems, isManualSort, canToggleOrder } = useManualSorting<Account, AccountSortKey>({
    storageSortKey: "accountsView_sortKey",
    storageSortOrder: "accountsView_sortOrder",
    defaultSortKey: "manual",
    defaultSortOrder: "asc",
    manualSortOrder: "asc",
    manualOrderIds: accountsSorting,
    getItemId: getAccountId,
    fallbackManualCompare: compareAccountNames,
    autoCompare: compareAccounts,
  });

  return {
    sortKey,
    sortOrder,
    setSorting,
    sortAccounts: sortItems,
    isManualSort,
    canToggleOrder,
    sortOptions: ACCOUNT_SORT_OPTIONS,
  };
};
