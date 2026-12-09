import { useCallback, useState } from "react";

/**
 * Onglet actif mémorisé dans localStorage (préférence d'affichage, pas une donnée métier) :
 * il est retrouvé après un aller-retour vers une autre vue ou un rechargement.
 * Une valeur enregistrée qui ne correspond plus à un onglet connu est ignorée.
 */
export const usePersistentTab = <T extends string>(storageKey: string, tabIds: readonly T[], defaultTab: T): [T, (tab: T) => void] => {
  const [activeTab, setActiveTabState] = useState<T>(() => {
    const saved = localStorage.getItem(storageKey);
    return tabIds.find((id) => id === saved) ?? defaultTab;
  });

  const setActiveTab = useCallback(
    (tab: T) => {
      setActiveTabState(tab);
      localStorage.setItem(storageKey, tab);
    },
    [storageKey]
  );

  return [activeTab, setActiveTab];
};
