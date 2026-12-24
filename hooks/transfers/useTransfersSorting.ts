import { arrayMove } from "@dnd-kit/sortable";
import { CombinedOperation } from "./useTransfersData";
import { useManualSorting, SortOrder } from "../sorting/useManualSorting";
import { parseLocalDate } from "../../services/dateUtils";

export type TransferSortKey = "manual" | "date" | "amount" | "label";

export interface TransferSortOption {
  key: TransferSortKey;
  label: string;
}

/**
 * Nouvel ordre manuel après un glisser-déposer, à enregistrer dans `settings.transfers_sorting`.
 * Les lignes affichées qui n'y sont pas encore sont ajoutées à la fin, les identifiants qui n'existent
 * plus (`existingIds`) sont retirés. Renvoie `null` s'il n'y a rien à déplacer.
 */
export const moveInTransfersOrder = (
  savedOrder: string[],
  visibleIds: string[],
  existingIds: ReadonlySet<string>,
  activeId: string,
  overId: string
): string[] | null => {
  const order = [...new Set([...savedOrder.filter((id) => existingIds.has(id)), ...visibleIds])];
  const from = order.indexOf(activeId);
  const to = order.indexOf(overId);
  if (from === -1 || to === -1 || from === to) return null;
  return arrayMove(order, from, to);
};

export const useTransfersSorting = (transfersSorting: string[] = []) => {
  const { sortKey, sortOrder, setSorting, sortItems, isManualSort, canToggleOrder } = useManualSorting<CombinedOperation, TransferSortKey>({
    storageSortKey: "transfersView_sortKey",
    storageSortOrder: "transfersView_sortOrder",
    defaultSortKey: "manual",
    defaultSortOrder: "desc",
    manualSortOrder: "desc",
    manualOrderIds: transfersSorting,
    getItemId: (item) => item.id,
    fallbackManualCompare: (a, b) => {
      const dateDiff = parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime();
      if (dateDiff !== 0) return dateDiff;
      return (b.createdAt || "").localeCompare(a.createdAt || "");
    },
    autoCompare: (a, b, key) => {
      if (key === "amount") {
        return Math.abs(a.amount) - Math.abs(b.amount);
      }
      if (key === "label") {
        return a.label.localeCompare(b.label);
      }

      const dateDiff = parseLocalDate(a.date).getTime() - parseLocalDate(b.date).getTime();
      if (dateDiff !== 0) return dateDiff;
      return (a.createdAt || "").localeCompare(b.createdAt || "");
    },
  });

  return {
    sortKey,
    sortOrder,
    setSorting,
    sortItems,
    isManualSort,
    canToggleOrder,
    sortOptions: [
      { key: "manual", label: "Manuel" },
      { key: "date", label: "Date" },
      { key: "amount", label: "Montant" },
      { key: "label", label: "Motif" },
    ] as TransferSortOption[],
  };
};

export type { SortOrder };
