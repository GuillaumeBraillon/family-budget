/**
 * @file Vue principale Analytics (refactorisée)
 * @description Composant orchestrateur simplifié qui délègue les calculs aux hooks spécialisés.
 * Applique les principes Atomic Design + SRP pour une architecture maintenable.
 *
 * @architecture
 * **Refactorisation appliquée :**
 * - Logique de calcul → useDashboardData (globalMonthlyData + annualData)
 * - Composant → Orchestration pure (~60L au lieu de 313L)
 *
 * **Réduction de complexité :**
 * - Avant : 313 lignes, logique mélangée avec UI (2 useMemo massifs)
 * - Après : ~60 lignes, séparation claire des responsabilités
 * - Gain : -81% de code dans le composant, +testabilité
 */
import React, { useState } from "react";
import { ArrowLeftRight, Briefcase, Landmark, LayoutGrid, Users, Wallet } from "lucide-react";
import { useDashboardData } from "../../../hooks/dashboard";
import { MonthSelector } from "./components/MonthSelector";
import { GlobalMonthlyAnalysis } from "./components/GlobalMonthlyAnalysis";
import { AnnualIncomeAnalysis } from "./charts/AnnualIncomeAnalysis";
import { AnnualBeneficiaryAnalysis } from "./charts/AnnualBeneficiaryAnalysis";
import {
  Account,
  Person,
  ExpenseConfig,
  IncomeConfig,
  PaidItemDetails,
  AppSettings,
  VariableTransaction,
  CategoryDef,
  OperationFilters,
  Project,
} from "../../../types";
import { SavingsByCategoryCard } from "./components/SavingsByCategoryCard";
import { ProjectsCostCard } from "./components/ProjectsCostCard";
import { PersonalBudgetHistoryCard } from "./components/PersonalBudgetHistoryCard";
import { TabBar, TabItem, TabPanel } from "../../ui/molecules/TabBar";
import { usePersistentTab } from "../../../hooks/ui/usePersistentTab";

type AnalyticsTab = "projects" | "categories" | "treasury" | "income" | "personalBudget" | "beneficiaries";

const ANALYTICS_TABS: readonly TabItem<AnalyticsTab>[] = [
  { id: "projects", label: "Projets", icon: <Briefcase size={14} /> },
  { id: "categories", label: "Catégories", icon: <LayoutGrid size={14} /> },
  { id: "treasury", label: "Trésorerie", icon: <Landmark size={14} /> },
  { id: "income", label: "Revenus & dépenses", icon: <ArrowLeftRight size={14} /> },
  { id: "personalBudget", label: "Budget personnel", icon: <Wallet size={14} /> },
  { id: "beneficiaries", label: "Bénéficiaires", icon: <Users size={14} /> },
];
const ANALYTICS_TAB_IDS = ANALYTICS_TABS.map((tab) => tab.id);

interface AnalyticsViewProps {
  accounts: Account[];
  people: Person[];
  configs: ExpenseConfig[];
  incomeConfigs: IncomeConfig[];
  paidItems: Record<string, PaidItemDetails>;
  settings: AppSettings;
  variableTransactions?: VariableTransaction[];
  categories: CategoryDef[];
  projects?: Project[];
  onNavigateToPlanner: (date: Date, filters?: Partial<OperationFilters>, weekNumber?: number) => void;
  onNavigateToConfig: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  accounts,
  people,
  configs,
  incomeConfigs,
  paidItems,
  settings,
  variableTransactions = [],
  categories,
  projects = [],
  onNavigateToPlanner,
}) => {
  // --- ÉTAT UI (Navigation année) ---
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  // Onglet mémorisé : il est retrouvé au retour depuis Opérations (clic sur un montant).
  const [activeTab, setActiveTab] = usePersistentTab<AnalyticsTab>("analyticsUI_activeTab", ANALYTICS_TAB_IDS, "projects");

  // --- HOOK SPÉCIALISÉ (Logique métier déléguée) ---

  // Hook : Calculs de données (globalMonthlyData + annualData avec périodes)
  const { globalMonthlyData, annualData } = useDashboardData({
    accounts,
    configs,
    incomeConfigs,
    paidItems,
    variableTransactions,
    settings,
    categories,
    selectedYear,
  });

  return (
    <div className="flex flex-col gap-1.5 md:gap-2 m-2">
      <TabBar idPrefix="analytics" ariaLabel="Sections de l'analyse" tabs={ANALYTICS_TABS} activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Sélecteur d'année partagé par toutes les sections annuelles (les projets ne dépendent pas de l'année) */}
      {activeTab !== "projects" && <MonthSelector year={selectedYear} onYearChange={setSelectedYear} />}

      <TabPanel idPrefix="analytics" tabId={activeTab} className="flex flex-col gap-1.5 md:gap-2">
        {/* SECTION PROJETS : Coût réel par projet/événement (transverse aux catégories) */}
        {activeTab === "projects" && (
          <ProjectsCostCard projects={projects} paidItems={paidItems} categories={categories} onNavigateToPlanner={onNavigateToPlanner} />
        )}

        {/* Soldes par catégorie */}
        {activeTab === "categories" && (
          <SavingsByCategoryCard
            accounts={accounts}
            configs={configs}
            incomeConfigs={incomeConfigs}
            paidItems={paidItems}
            variableTransactions={variableTransactions}
            categories={categories}
            year={selectedYear}
            onNavigateToPlanner={onNavigateToPlanner}
            people={people}
          />
        )}

        {/* SECTION MACRO : Trésorerie Globale & Épargne */}
        {activeTab === "treasury" && <GlobalMonthlyAnalysis data={globalMonthlyData} year={selectedYear} onNavigateToPlanner={onNavigateToPlanner} />}

        {/* SECTION MICRO : Analyse Complète (Réel) */}
        {activeTab === "income" && (
          <AnnualIncomeAnalysis data={annualData} year={selectedYear} onYearChange={setSelectedYear} onNavigateToPlanner={onNavigateToPlanner} />
        )}

        {/* SECTION BUDGET PERSONNEL : Disponible / Dépenses / Reste par bénéficiaire, mois par mois */}
        {activeTab === "personalBudget" && (
          <PersonalBudgetHistoryCard
            accounts={accounts}
            people={people}
            paidItems={paidItems}
            configs={configs}
            incomeConfigs={incomeConfigs}
            settings={settings}
            year={selectedYear}
            onNavigateToPlanner={onNavigateToPlanner}
          />
        )}

        {/* SECTION BÉNÉFICIAIRES : Analyse Complète (Bénéficiaires) */}
        {activeTab === "beneficiaries" && (
          <AnnualBeneficiaryAnalysis
            accounts={accounts}
            people={people}
            configs={configs}
            incomeConfigs={incomeConfigs}
            paidItems={paidItems}
            variableTransactions={variableTransactions}
            categories={categories}
            year={selectedYear}
            onNavigateToPlanner={onNavigateToPlanner}
          />
        )}
      </TabPanel>
    </div>
  );
};
