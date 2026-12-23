import { useState } from "react";
import { BeneficiaryAmount, PlannedItem } from "../types";
import { toLocalISODate } from "../services/dateUtils";

/**
 * État d'interface de la vue Opérations : recherche (conservée dans localStorage) et modales de
 * pointage. Le mois et la période viennent de `usePeriodNav()`.
 */
export const usePlannerUI = () => {
  // Recherche AVEC PERSISTANCE
  const [searchQuery, setSearchQuery] = useState(() => {
    return localStorage.getItem("plannerUI_searchQuery") || "";
  });

  // Sauvegarder la recherche
  const setSearchQueryPersist = (query: string) => {
    setSearchQuery(query);
    localStorage.setItem("plannerUI_searchQuery", query);
  };

  // États des modales
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    item: PlannedItem | null;
    /** Montant saisi (texte) : il peut être vidé pendant la saisie */
    amount: string;
    paymentDate: string;
    accountId: string;
    label: string;
    comments: string;
    beneficiaryAmounts: BeneficiaryAmount[];
    projectId: string;
  }>({
    isOpen: false,
    item: null,
    amount: "",
    paymentDate: toLocalISODate(),
    accountId: "",
    label: "",
    comments: "",
    beneficiaryAmounts: [],
    projectId: "",
  });

  const [uncheckModal, setUncheckModal] = useState<{
    isOpen: boolean;
    item: PlannedItem | null;
  }>({
    isOpen: false,
    item: null,
  });

  const openConfirmModal = (item: PlannedItem, defaultAccountId: string) => {
    const fallbackBeneficiaryAmounts =
      item.beneficiaryId && item.beneficiaryId.trim().length > 0 ? [{ beneficiaryId: item.beneficiaryId, amount: item.amount }] : [];

    setConfirmModal({
      isOpen: true,
      item,
      amount: String(item.amount),
      paymentDate: toLocalISODate(),
      accountId: defaultAccountId,
      label: item.label,
      comments: item.comments || "",
      beneficiaryAmounts: item.beneficiaryAmounts && item.beneficiaryAmounts.length > 0 ? item.beneficiaryAmounts : fallbackBeneficiaryAmounts,
      projectId: item.projectId || "",
    });
  };

  const closeConfirmModal = () => setConfirmModal((prev) => ({ ...prev, isOpen: false }));
  const openUncheckModal = (item: PlannedItem) => setUncheckModal({ isOpen: true, item });
  const closeUncheckModal = () => setUncheckModal((prev) => ({ ...prev, isOpen: false }));

  return {
    searchQuery,
    confirmModal,
    uncheckModal,
    setSearchQuery: setSearchQueryPersist,
    setConfirmModal,
    openConfirmModal,
    closeConfirmModal,
    openUncheckModal,
    closeUncheckModal,
  };
};
