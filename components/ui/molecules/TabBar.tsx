/**
 * @file Barre d'onglets réutilisable (+ panneau associé)
 * @description Onglets en « pilules » (style de la vue Réglages), accessibles :
 * `role="tablist"` / `role="tab"` / `role="tabpanel"`, `aria-selected`, focus itinérant
 * (seul l'onglet actif est dans l'ordre de tabulation), flèches gauche/droite, Début/Fin.
 *
 * @example
 * ```tsx
 * <TabBar idPrefix="analytics" ariaLabel="Sections" tabs={TABS} activeTab={tab} onTabChange={setTab} />
 * <TabPanel idPrefix="analytics" tabId={tab}>…</TabPanel>
 * ```
 */
import React from "react";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

interface TabBarProps<T extends string> {
  tabs: readonly TabItem<T>[];
  activeTab: T;
  onTabChange: (tab: T) => void;
  /** Nom accessible de la liste d'onglets. */
  ariaLabel: string;
  /** Préfixe des id DOM, partagé avec `TabPanel` (unique dans la page). */
  idPrefix: string;
  className?: string;
}

export const getTabId = (idPrefix: string, tabId: string) => `${idPrefix}-tab-${tabId}`;
export const getTabPanelId = (idPrefix: string, tabId: string) => `${idPrefix}-panel-${tabId}`;

const NEXT_INDEX_BY_KEY: Record<string, (index: number, count: number) => number> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_index, count) => count - 1,
};

export const TabBar = <T extends string>({ tabs, activeTab, onTabChange, ariaLabel, idPrefix, className = "" }: TabBarProps<T>) => {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const getNextIndex = NEXT_INDEX_BY_KEY[event.key];
    if (!getNextIndex) return;
    const next = tabs[getNextIndex(index, tabs.length)];
    if (!next) return;
    event.preventDefault();
    onTabChange(next.id);
    document.getElementById(getTabId(idPrefix, next.id))?.focus();
  };

  return (
    <div role="tablist" aria-label={ariaLabel} className={`flex flex-wrap gap-2 ${className}`}>
      {tabs.map((tab, index) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={getTabId(idPrefix, tab.id)}
            aria-selected={isActive}
            aria-controls={isActive ? getTabPanelId(idPrefix, tab.id) : undefined}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onTabChange(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all border ${
              isActive
                ? "bg-indigo-600 border-indigo-600 text-white shadow-md"
                : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600 shadow-sm"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};

interface TabPanelProps {
  idPrefix: string;
  /** Onglet affiché (le panneau n'est rendu que pour l'onglet actif). */
  tabId: string;
  className?: string;
  children: React.ReactNode;
}

export const TabPanel: React.FC<TabPanelProps> = ({ idPrefix, tabId, className = "", children }) => (
  <div role="tabpanel" id={getTabPanelId(idPrefix, tabId)} aria-labelledby={getTabId(idPrefix, tabId)} className={className}>
    {children}
  </div>
);
