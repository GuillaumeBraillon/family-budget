import React from "react";
import { PlannedItem, Person, Account, Project } from "../../../../types";
import { DataList } from "../../../ui/molecules/DataList";
import { DataListRow } from "../../../ui/molecules/DataListRow";
import { SortableRow } from "../../../ui/molecules/SortableRow";
import { ExportCsvButton } from "../../../ui/atoms/ExportCsvButton";
import { ShoppingBag, CalendarClock, Plus, Briefcase, FileUp, FolderOpen } from "lucide-react";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { formatCurrency } from "../../../../services/currencyFormat";
import { parseLocalDate } from "../../../../services/dateUtils";
import { isRecurringNotPaid } from "../../../../services/financeUtils";
import type { ReviewStatusMap } from "../../../../services/operationReviews";
import { ReviewStatusBadge } from "../../../ui/atoms/ReviewStatusBadge";

interface OperationsListProps {
  items: PlannedItem[];
  monthShort: string;
  people: Person[];
  accounts: Account[];
  currentDate: Date;
  onItemClick: (item: PlannedItem) => void;
  onAddClick: () => void;
  onExport?: () => void;
  /** Ouvre l'import d'un relevé CSV (fourni seulement aux administrateurs) */
  onImport?: () => void;
  onReorder?: (item: PlannedItem, oldIndex: number, newIndex: number) => void;
  isAdmin?: boolean;
  projects?: Project[];
  /** État de validation des opérations par la personne concernée */
  reviewStatuses?: ReviewStatusMap;
}

export const OperationsList: React.FC<OperationsListProps> = ({
  items,
  monthShort,
  people,
  accounts,
  currentDate,
  onItemClick,
  onAddClick,
  onExport,
  onImport,
  onReorder,
  isAdmin,
  projects = [],
  reviewStatuses,
}) => {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (active.id !== over?.id && onReorder) {
      const oldIndex = items.findIndex((i) => i.instanceId === active.id);
      const newIndex = items.findIndex((i) => i.instanceId === over?.id);
      const itemToMove = items[oldIndex];
      if (itemToMove && newIndex !== -1) {
        // On passe simplement les index, le parent calculera la position mathématique
        onReorder(itemToMove, oldIndex, newIndex);
      }
    } else {
      // no-op
    }
  };

  const getExtraProgress = (item: PlannedItem) => {
    if (!item.isExtra || !item.startMonth || !item.endMonth) return null;
    const start = parseLocalDate(`${item.startMonth}-01`);
    const end = parseLocalDate(`${item.endMonth}-01`);
    const current = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const totalMonths = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()) + 1;
    const currentMonthIndex = (current.getFullYear() - start.getFullYear()) * 12 + (current.getMonth() - start.getMonth()) + 1;
    return { text: `${currentMonthIndex}/${totalMonths}`, isLast: currentMonthIndex === totalMonths };
  };

  const headerActions = (
    <>
      {onImport && (
        <button
          type="button"
          onClick={onImport}
          aria-label="Importer un relevé CSV"
          title="Importer un relevé CSV"
          className="flex items-center gap-2 bg-white border border-slate-200 text-slate-600 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-50 hover:text-indigo-600 transition-colors shadow-xs"
        >
          <FileUp size={14} aria-hidden="true" />
          <span className="hidden sm:inline">Import CSV</span>
        </button>
      )}
      {onExport && items.length > 0 && <ExportCsvButton onClick={onExport} disabled={items.length === 0} />}
    </>
  );

  const formatFullDate = (day: number) => {
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    const fullDate = date.toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    return fullDate.charAt(0).toUpperCase() + fullDate.slice(1);
  };

  const formatSignedAmount = (amount: number) => formatCurrency(amount, { sign: "always" });

  const dailyGroups = Array.from(
    items.reduce((acc, item) => {
      const day = item.day;
      if (!acc.has(day)) {
        acc.set(day, []);
      }
      acc.get(day)?.push(item);
      return acc;
    }, new Map<number, PlannedItem[]>())
  ).map(([day, dayItems]) => {
    const dailyBalance = dayItems.reduce((sum, item) => sum + (item.type === "INCOME" ? item.amount : -item.amount), 0);
    return {
      day,
      dayItems,
      fullDateLabel: formatFullDate(day),
      dailyBalance,
    };
  });

  const renderDaySeparator = (day: number, fullDateLabel: string, dailyBalance: number) => (
    <div key={`sep-${day}`} className="px-4 py-2 bg-slate-50 border-y border-slate-200 flex items-center justify-between gap-3">
      <span className="text-xs sm:text-sm font-bold text-slate-700">{fullDateLabel}</span>
      <span className={`text-xs sm:text-sm font-black ${dailyBalance > 0 ? "text-emerald-700" : dailyBalance < 0 ? "text-rose-700" : "text-slate-600"}`}>
        Solde du jour: {formatSignedAmount(dailyBalance)}
      </span>
    </div>
  );

  const renderRow = (item: PlannedItem) => {
    const progress = getExtraProgress(item);
    const person = people.find((p) => p.id === item.beneficiaryId);
    const beneficiaryLabel =
      item.beneficiaryAmounts && item.beneficiaryAmounts.length > 0
        ? item.beneficiaryAmounts
            .map((ba) => {
              const p = people.find((p) => p.id === ba.beneficiaryId);
              return p ? `${p.name} (${formatCurrency(ba.amount)})` : null;
            })
            .filter(Boolean)
            .join(" • ")
        : person?.name;
    const account = accounts.find((a) => a.id === item.accountId);
    const isVariable = item.source === "VARIABLE";
    const project = item.projectId ? projects.find((p) => p.id === item.projectId) : undefined;
    const projectName = project?.name ?? "Projet";
    const review = reviewStatuses?.get(item.instanceId);

    return (
      <DataListRow
        date={{ day: item.day, month: monthShort }}
        label={item.label}
        amount={item.amount}
        originalAmount={isVariable ? undefined : item.originalAmount}
        isIncome={item.type === "INCOME"}
        isRefund={!!item.isRefund}
        category={item.category}
        subCategory={item.subCategory}
        beneficiary={beneficiaryLabel}
        isChild={person?.isChild}
        accountName={account?.name}
        isPaid={!!item.isPaid}
        onClick={isAdmin ? () => onItemClick(item) : undefined}
        comments={item.comments}
        badge={
          <div className="flex flex-wrap gap-1 items-center">
            {isVariable ? (
              <span className="text-[11px] bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded-sm font-bold uppercase flex items-center gap-1">
                <ShoppingBag size={10} /> Variable
              </span>
            ) : (
              <span className="text-[11px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-sm font-bold uppercase flex items-center gap-1">
                <CalendarClock size={10} /> Récurrent
              </span>
            )}
            {isRecurringNotPaid(item) && (
              <span className="text-[11px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded-sm font-bold uppercase">Non payée</span>
            )}
            {item.isSalary && (
              <span className="text-[11px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-sm font-bold uppercase flex items-center gap-1">
                <Briefcase size={10} /> Salaire
              </span>
            )}
            {item.projectId && (
              <span
                className="text-[11px] bg-fuchsia-600 text-white px-1.5 py-0.5 rounded-sm font-bold uppercase flex items-center gap-1 max-w-[160px]"
                title={`Projet : ${projectName}`}
              >
                <FolderOpen size={10} aria-hidden="true" />
                <span className="truncate">{projectName}</span>
              </span>
            )}
            {review && <ReviewStatusBadge status={review.status} comment={review.comment} personName={people.find((p) => p.id === review.personId)?.name} />}
            {item.isExtra &&
              (progress ? (
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded font-bold uppercase ${
                    progress.isLast ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                  }`}
                >
                  Temp {progress.text}
                </span>
              ) : (
                <span className="text-[11px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-sm font-bold uppercase">EXTRA</span>
              ))}
          </div>
        }
      />
    );
  };

  return (
    <div className="space-y-4">
      <DataList
        title="Détail des opérations"
        count={items.length}
        onAdd={onAddClick}
        addButtonLabel="Ajouter"
        emptyMessage="Aucune opération ne correspond à vos filtres pour cette période."
        headerActions={headerActions}
      >
        {onReorder ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={items.map((i) => i.instanceId)} strategy={verticalListSortingStrategy}>
              {dailyGroups.map((group) => (
                <React.Fragment key={`day-${group.day}`}>
                  {renderDaySeparator(group.day, group.fullDateLabel, group.dailyBalance)}
                  {group.dayItems.map((item) => (
                    <SortableRow key={item.instanceId} id={item.instanceId}>
                      {renderRow(item)}
                    </SortableRow>
                  ))}
                </React.Fragment>
              ))}
            </SortableContext>
          </DndContext>
        ) : (
          <div>
            {dailyGroups.map((group) => (
              <React.Fragment key={`day-static-${group.day}`}>
                {renderDaySeparator(group.day, group.fullDateLabel, group.dailyBalance)}
                {group.dayItems.map((item) => (
                  <div key={item.instanceId}>{renderRow(item)}</div>
                ))}
              </React.Fragment>
            ))}
          </div>
        )}
      </DataList>
      {items.length > 0 && isAdmin && (
        <button
          onClick={onAddClick}
          className="w-full py-4 border-2 border-dashed border-slate-200 rounded-2xl text-slate-500 font-bold text-sm flex items-center justify-center gap-2 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50 transition-all active:scale-95"
        >
          <Plus size={18} /> Nouvelle opération
        </button>
      )}
    </div>
  );
};
