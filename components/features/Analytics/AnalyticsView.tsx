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
import { useDashboardData } from "../../../hooks/dashboard";
import { MonthSelector } from "../Dashboard/components/MonthSelector";
import { GlobalMonthlyAnalysis } from "../Dashboard/components/GlobalMonthlyAnalysis";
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
import { SavingsByCategoryCard } from "../Dashboard/components/SavingsByCategoryCard";
import { ProjectsCostCard } from "./components/ProjectsCostCard";
import { PersonalBudgetHistoryCard } from "./components/PersonalBudgetHistoryCard";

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
      {/* HEADER : Situation financière + Sélecteur d'année + navigation vers la config */}
      <MonthSelector year={selectedYear} onYearChange={setSelectedYear} />

      {/* SECTION PROJETS : Coût réel par projet/événement (transverse aux catégories) */}
      <ProjectsCostCard projects={projects} paidItems={paidItems} categories={categories} onNavigateToPlanner={onNavigateToPlanner} />

      {/* Soldes par catégorie */}
      <SavingsByCategoryCard
        accounts={accounts}
        configs={configs}
        incomeConfigs={incomeConfigs}
        paidItems={paidItems}
        variableTransactions={variableTransactions}
        categories={categories}
        year={selectedYear}
        onYearChange={setSelectedYear}
        onNavigateToPlanner={onNavigateToPlanner}
        people={people}
      />

      {/* SECTION MACRO : Trésorerie Globale & Épargne */}
      <GlobalMonthlyAnalysis data={globalMonthlyData} year={selectedYear} onNavigateToPlanner={onNavigateToPlanner} onYearChange={setSelectedYear} />
      {/* SECTION MICRO : Analyse Complète (Réel) */}
      <AnnualIncomeAnalysis data={annualData} year={selectedYear} onYearChange={setSelectedYear} onNavigateToPlanner={onNavigateToPlanner} />

      {/* SECTION BUDGET PERSONNEL : Disponible / Dépenses / Reste par bénéficiaire, mois par mois */}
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

      {/* SECTION BÉNÉFICIAIRES : Analyse Complète (Bénéficiaires) */}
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
    </div>
  );
};
