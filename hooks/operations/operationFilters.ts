/**
 * @file Filtres de la liste des opérations (recherche + barre de filtres)
 *
 * Extrait de `usePlanner` pour être testé seul. Règle à retenir : un filtre ACTIF mais VIDE
 * (tout décoché) exclut TOUS les résultats ; un filtre inactif et vide n'exclut rien.
 */
import { resolveBeneficiaryAmounts } from "../../services/financeUtils";
import type { OperationFilters, PlannedItem } from "../../types";

export const filterPlannedItems = (sourceItems: PlannedItem[], filters: OperationFilters | undefined, searchQuery: string): PlannedItem[] => {
  let items = sourceItems;

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase().replace(/,/g, ".");
    items = items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.amount.toString().includes(q) ||
        (i.comments && i.comments.toLowerCase().includes(q))
    );
  }

  if (filters) {
    if (filters.flux !== "ALL") {
      if (filters.flux === "EXPENSE") {
        // Dépenses + remboursements (réduisent les dépenses)
        items = items.filter((i) => i.type === "EXPENSE" || (i.type === "INCOME" && i.isRefund));
      } else if (filters.flux === "INCOME") {
        // Revenus purs (sans remboursements)
        items = items.filter((i) => i.type === "INCOME" && !i.isRefund);
      } else if (filters.flux === "REFUND") {
        // Remboursements uniquement
        items = items.filter((i) => i.isRefund === true);
      }
    }
    if (filters.source !== "ALL") items = items.filter((i) => i.source === filters.source);
    if (filters.status !== "ALL") {
      const wantWaiting = filters.status === "WAITING";
      items = items.filter((i) => i.isWaiting === wantWaiting);
    }

    if (filters.nature === "ONLY") {
      items = items.filter((i) => i.isExtra === true);
    } else if (filters.nature === "EXCLUDE") {
      items = items.filter((i) => !i.isExtraGlobal);
    }

    if (filters.salary === "ONLY") items = items.filter((i) => i.isSalary === true);
    else if (filters.salary === "EXCLUDE") items = items.filter((i) => !i.isSalary);
    else if (filters.salary === "NONE") items = [];

    if (filters.isCategoryFilterActive || (filters.includedCategoryIds || []).length > 0) {
      items = items.filter((i) => i.categoryId && (filters.includedCategoryIds || []).includes(i.categoryId));
    }

    if (filters.isSubCategoryFilterActive || (filters.includedSubCategoryIds || []).length > 0) {
      items = items.filter((i) => i.subCategoryId && (filters.includedSubCategoryIds || []).includes(i.subCategoryId));
    }

    const projectFilterMode =
      filters.projectFilterMode || (filters.isProjectFilterActive || (filters.includedProjectIds || []).length > 0 ? "SELECTED" : "ALL");
    if (projectFilterMode === "WITH_PROJECT") {
      items = items.filter((i) => !!i.projectId);
    } else if (projectFilterMode === "WITHOUT_PROJECT") {
      items = items.filter((i) => !i.projectId);
    } else if (projectFilterMode === "SELECTED" || filters.isProjectFilterActive || (filters.includedProjectIds || []).length > 0) {
      items = items.filter((i) => i.projectId && (filters.includedProjectIds || []).includes(i.projectId));
    }

    if (filters.isAccountFilterActive || filters.accountIds.length > 0) {
      items = items.filter((i) => filters.accountIds.includes(i.accountId));
    }
    if (filters.isBeneficiaryFilterActive || filters.beneficiaryIds.length > 0) {
      items = items.filter((i) => resolveBeneficiaryAmounts(i).some((ba) => filters.beneficiaryIds.includes(ba.beneficiaryId)));
    }
  }

  return items;
};
