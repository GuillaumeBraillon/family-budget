import React, { useState, useEffect } from "react";
import type { Reviewer, ReviewStatusMap } from "../../../services/operationReviews";
import type { ApplyReviewRequestChange } from "../../../hooks/operations";
import { usePlannerUI } from "../../../hooks/usePlannerUI";
import { usePlanner } from "../../../hooks/usePlanner";
import { useCsvExport } from "../../../hooks/useCsvExport";
import { useOperationsFilters, useOperationsSorting, useOperationsData } from "../../../hooks/operations";
import { usePeriodNav } from "../../../contexts/PeriodNavigationContext";
import { useAdminStatus } from "../../../contexts/AdminViewContext";
import {
  ExpenseConfig,
  IncomeConfig,
  Account,
  Person,
  PaidItemDetails,
  PlannedItem,
  AppSettings,
  VariableTransaction,
  SavedLabel,
  CategoryDef,
  OperationFilters,
  Project,
  Transfer,
  OperationReview,
} from "../../../types";

// Imports UI Atomic (Generic)
import { Toast } from "../../ui/Toast";
import { PeriodNavigationBar } from "../../ui/molecules/PeriodNavigationBar";
import { FilterBar } from "../../ui/molecules/FilterBar";
import { QuickPeriodSummary } from "../../ui/molecules/QuickPeriodSummary";
import { SearchBar } from "../../ui/atoms/SearchBar";

// Imports Feature-Specific Components
import { OperationsList } from "./components/OperationsList";
import { PlannerModals } from "./components/PlannerModals";
import { VariableTransactionForm } from "./components/VariableTransactionForm";
import { BankCsvImportModal } from "./components/BankCsvImportModal";
import type { BankImportPayload, BankImportSummary } from "../../../services/bankCsvImport";
import { toLocalISODate } from "../../../services/dateUtils";
import { formatCurrency } from "../../../services/currencyFormat";
import type { ActionResult } from "../../../hooks/budget/actionResult";

interface OperationsViewProps {
  initialDate?: Date;
  initialWeek?: number;
  initialFilters?: Partial<OperationFilters>;
  configs: ExpenseConfig[];
  incomeConfigs: IncomeConfig[];
  variableTransactions: VariableTransaction[];
  accounts: Account[];
  people: Person[];
  paidItems: Record<string, PaidItemDetails>;
  settings: AppSettings;
  categories: CategoryDef[];
  savedLabels?: SavedLabel[];
  projects?: Project[];
  transfers?: Transfer[];
  /** État de validation des opérations par la personne concernée (badges) */
  reviewStatuses?: ReviewStatusMap;
  /** Personnes qui valident leurs opérations, et validations existantes (saisie « Faire valider par … ») */
  reviewers?: Reviewer[];
  operationReviews?: OperationReview[];
  onRequestReviews?: (instanceIds: string[], personId: string) => Promise<ActionResult<unknown>>;
  onCancelReview?: (instanceId: string) => Promise<ActionResult<unknown>>;
  onTogglePaid: (details: PaidItemDetails | null, instanceId: string) => Promise<ActionResult>;
  onUpsertVariable: (t: VariableTransaction) => Promise<ActionResult>;
  onDeleteVariable: (id: string) => Promise<ActionResult>;
  onMoveItem?: (item: PlannedItem, targetId: string) => Promise<ActionResult>;
  onVariableCreated?: (type: "EXPENSE" | "INCOME") => void;
  onImportOperations?: (payload: BankImportPayload) => Promise<ActionResult<BankImportSummary>>;
}

export const OperationsView: React.FC<OperationsViewProps> = ({
  initialDate,
  initialWeek,
  initialFilters,
  configs,
  incomeConfigs,
  variableTransactions,
  accounts,
  people,
  paidItems,
  settings,
  categories,
  savedLabels,
  projects = [],
  transfers = [],
  reviewStatuses,
  reviewers = [],
  operationReviews = [],
  onRequestReviews,
  onCancelReview,
  onTogglePaid,
  onUpsertVariable,
  onDeleteVariable,
  onMoveItem,
  onVariableCreated,
  onImportOperations,
}) => {
  const { exportToCsv, escapeCsv, formatNumberFr } = useCsvExport();

  // Navigation partagée (contexte global, persistante entre vues)
  const { currentDate, scope, setScope, activeWeek, setActiveWeek, setCurrentDate } = usePeriodNav();

  // Sync initialDate/initialWeek depuis navigations externes (ex: Dashboard → Operations)
  useEffect(() => {
    if (initialDate) {
      setCurrentDate(initialDate);
      if (initialWeek !== undefined) {
        setActiveWeek(initialWeek);
        setScope("PERIOD");
      } else {
        setScope("MONTH");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // UI local : modales + recherche
  const ui = usePlannerUI();
  const { filters, setFilters, resetFilters } = useOperationsFilters(initialFilters);

  // Récupération des périodes pour le WeekSelector
  const { filteredPeriodBudgets } = usePlanner(
    configs,
    incomeConfigs,
    paidItems,
    variableTransactions,
    currentDate,
    ui.searchQuery,
    settings,
    categories,
    filters
  );

  const { unsortedItems, quickStats, monthShort, availableCategoryIds, availableSubCategoryIds } = useOperationsData({
    accounts,
    configs,
    incomeConfigs,
    paidItems,
    variableTransactions,
    currentDate,
    searchQuery: ui.searchQuery,
    settings,
    categories,
    filters,
    scope,
    activeWeek,
  });

  // Hook de tri avec callback de persistance
  const {
    sortKey,
    sortOrder,
    setSorting,
    sortItems: sortItemsWithCallback,
    isManualSort,
    sortOptions,
    canToggleOrder,
  } = useOperationsSorting(settings.operations_sorting || []);

  // État UI local
  const [isVarFormOpen, setIsVarFormOpen] = useState(false);
  const [editingVar, setEditingVar] = useState<VariableTransaction | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);

  // Tri des items
  const currentItems = sortItemsWithCallback(unsortedItems);

  // Handlers
  // Les actions affichent elles-mêmes leurs erreurs (ActionResult) : on ne réagit qu'au succès
  const handleDeleteVariable = async (id: string): Promise<ActionResult> => {
    const result = await onDeleteVariable(id);
    if (result.ok) {
      setFeedback({ type: "success", message: "Opération supprimée" });
      setTimeout(() => setFeedback(null), 3000);
    }
    return result;
  };

  const handleUpsertVariable = async (transaction: VariableTransaction): Promise<ActionResult> => {
    const isCreation = !editingVar;
    const result = await onUpsertVariable(transaction);
    if (result.ok && isCreation) {
      onVariableCreated?.(transaction.type);
    }
    return result;
  };

  const { actualIsAdmin, isAdmin } = useAdminStatus();

  // Demande de validation choisie dans un formulaire, appliquée une fois l'opération enregistrée.
  // Les actions affichent elles-mêmes leurs erreurs ; l'opération reste enregistrée.
  const applyReviewRequestChange: ApplyReviewRequestChange | undefined =
    isAdmin && reviewers.length > 0 && onRequestReviews && onCancelReview
      ? async (instanceId, { cancel, requestPersonId }) => {
          if (cancel && !(await onCancelReview(instanceId)).ok) return;
          if (requestPersonId) await onRequestReviews([instanceId], requestPersonId);
        }
      : undefined;

  const handleImported = (summary: BankImportSummary, payload: BankImportPayload) => {
    setIsImportOpen(false);
    setFeedback({ type: "success", message: `${summary.imported} opération${summary.imported > 1 ? "s importées" : " importée"}` });
    setTimeout(() => setFeedback(null), 3000);
    // Propose ensuite d'enregistrer les nouveaux libellés (comme après une saisie manuelle)
    if (payload.variables.some((tx) => tx.type === "EXPENSE" || tx.isRefund)) onVariableCreated?.("EXPENSE");
    if (payload.variables.some((tx) => tx.type === "INCOME" && !tx.isRefund)) onVariableCreated?.("INCOME");
  };

  const handleItemClick = (item: PlannedItem) => {
    // Édition réservée aux admins (silent no-op pour non-admins)
    if (!isAdmin) return;

    if (item.source === "RECURRING") {
      if (item.isPaid) {
        ui.openUncheckModal(item);
      } else {
        ui.openConfirmModal(item, accounts.find((a) => a.id === item.accountId)?.id || accounts[0]?.id || "");
      }
    } else {
      const tx = variableTransactions.find((t) => t.id === item.instanceId);
      if (tx) {
        setEditingVar(tx);
        setIsVarFormOpen(true);
      }
    }
  };

  const handleExport = () => {
    if (currentItems.length === 0) return;

    const headers = ["Date", "Libellé", "Montant", "Type", "Catégorie", "Sous-Catégorie", "Bénéficiaire", "Compte", "Statut", "Note"];

    const rows = currentItems.map((item) => {
      const dateStr =
        item.paidDetails?.paymentDate ||
        `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(item.day).padStart(2, "0")}`;
      const personName =
        item.beneficiaryAmounts && item.beneficiaryAmounts.length > 0
          ? item.beneficiaryAmounts
              .map((beneficiaryAmount) => {
                const person = people.find((p) => p.id === beneficiaryAmount.beneficiaryId);
                return person ? `${person.name} (${formatCurrency(beneficiaryAmount.amount)})` : "";
              })
              .filter(Boolean)
              .join(" | ")
          : people.find((p) => p.id === item.beneficiaryId)?.name || "";
      const accountName = accounts.find((a) => a.id === item.accountId)?.name || "";
      const status = item.isPaid ? "Réel" : "En attente";
      const type = item.type === "INCOME" ? "Revenu" : "Dépense";
      const amount = formatNumberFr(item.amount);

      return [
        escapeCsv(dateStr),
        escapeCsv(item.label),
        amount,
        escapeCsv(type),
        escapeCsv(item.category),
        escapeCsv(item.subCategory || ""),
        escapeCsv(personName),
        escapeCsv(accountName),
        escapeCsv(status),
        escapeCsv(item.comments || ""),
      ];
    });

    exportToCsv(headers, rows, `budget_operations_${scope.toLowerCase()}`);
  };

  // Date du jour en heure locale (les deux branches de l'ancien calcul renvoyaient déjà aujourd'hui)
  const defaultVarDate = toLocalISODate();

  // DRAG & DROP : SYSTÈME ROBUSTE BASÉ SUR ARRAY DETERMINISTE
  const handleReorder = (item: PlannedItem, _oldIndex: number, newIndex: number) => {
    if (!onMoveItem || sortKey !== "manual") return;
    // On passe l'instanceId du drop target (et non un index d'affichage)
    // pour que moveItem trouve la bonne position dans l'array global operations_sorting.
    // En cas d'échec, moveItem recharge le tri enregistré et affiche l'erreur.
    const targetId = currentItems[newIndex]?.instanceId;
    if (targetId) void onMoveItem(item, targetId);
  };

  return (
    <div className="flex flex-col gap-1.5 md:gap-2 m-2">
      {feedback && <Toast type={feedback.type} message={feedback.message} onClose={() => setFeedback(null)} />}

      {/* Navigation de période */}
      <PeriodNavigationBar filteredPeriodBudgets={filteredPeriodBudgets}>
        <SearchBar value={ui.searchQuery} onChange={ui.setSearchQuery} />
      </PeriodNavigationBar>

      <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
        <FilterBar
          filters={filters}
          onFilterChange={setFilters}
          accounts={accounts}
          people={people}
          categories={categories}
          availableCategoryIds={availableCategoryIds}
          availableSubCategoryIds={availableSubCategoryIds}
          projects={projects}
          onReset={resetFilters}
          sortOptions={sortOptions}
          sortKey={sortKey}
          sortOrder={sortOrder}
          onSortChange={(key, order) => setSorting(key as Parameters<typeof setSorting>[0], order)}
          canToggleOrder={canToggleOrder}
        />
      </div>

      <QuickPeriodSummary expenses={quickStats.expenses} income={quickStats.income} />

      <OperationsList
        items={currentItems}
        monthShort={monthShort}
        people={people}
        accounts={accounts}
        projects={projects}
        reviewStatuses={reviewStatuses}
        currentDate={currentDate}
        onItemClick={handleItemClick}
        onAddClick={() => {
          if (!isAdmin) return;
          setEditingVar(null);
          setIsVarFormOpen(true);
        }}
        isAdmin={isAdmin}
        onExport={handleExport}
        onImport={isAdmin && onImportOperations ? () => setIsImportOpen(true) : undefined}
        onReorder={isManualSort && actualIsAdmin ? handleReorder : undefined}
      />

      <PlannerModals
        confirmModal={ui.confirmModal}
        uncheckModal={ui.uncheckModal}
        accounts={accounts}
        people={people}
        projects={projects}
        onTogglePaid={onTogglePaid}
        onCloseConfirm={ui.closeConfirmModal}
        onCloseUncheck={ui.closeUncheckModal}
        setConfirmModal={ui.setConfirmModal}
        reviewers={reviewers}
        operationReviews={operationReviews}
        onReviewRequestChange={applyReviewRequestChange}
      />

      <VariableTransactionForm
        isOpen={isVarFormOpen}
        onClose={() => setIsVarFormOpen(false)}
        accounts={accounts}
        categories={categories}
        people={people}
        projects={projects}
        onAddTransaction={handleUpsertVariable}
        onDeleteTransaction={handleDeleteVariable}
        defaultDate={defaultVarDate}
        savedLabels={savedLabels}
        labelsSuggestions={settings.variable_labels}
        editingTransaction={editingVar}
        initialMode="STANDARD"
        lockMode={true}
        reviewers={reviewers}
        operationReviews={operationReviews}
        onReviewRequestChange={applyReviewRequestChange}
      />

      {isImportOpen && isAdmin && onImportOperations && (
        <BankCsvImportModal
          onClose={() => setIsImportOpen(false)}
          onImport={onImportOperations}
          onImported={handleImported}
          accounts={accounts}
          people={people}
          categories={categories}
          configs={configs}
          incomeConfigs={incomeConfigs}
          paidItems={paidItems}
          transfers={transfers}
          savedLabels={savedLabels ?? []}
        />
      )}
    </div>
  );
};
