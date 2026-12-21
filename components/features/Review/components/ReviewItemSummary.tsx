/**
 * @file Résumé compact d'une opération soumise à validation (mobile d'abord)
 * @description Libellé et montant, puis date et compte. Le bénéficiaire actuel n'est affiché
 * que s'il est utile (`assignedTo`).
 */
import React from "react";
import { formatCurrency } from "../../../../services/currencyFormat";
import { parseLocalDate } from "../../../../services/dateUtils";
import type { Account, PaidItemDetails } from "../../../../types";

interface ReviewItemSummaryProps {
  item: PaidItemDetails;
  accounts: Account[];
  /** Bénéficiaire(s) actuel(s), à afficher quand l'opération est affectée à quelqu'un d'autre */
  assignedTo?: string;
  /** Badge ou mention à droite de la date */
  children?: React.ReactNode;
}

export const formatReviewDate = (dateKey: string) => parseLocalDate(dateKey).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

export const ReviewItemSummary: React.FC<ReviewItemSummaryProps> = ({ item, accounts, assignedTo, children }) => {
  const account = accounts.find((a) => a.id === item.accountId);
  const isIncome = item.type === "INCOME";

  return (
    <div className="min-w-0">
      <div className="flex items-start gap-3">
        <span className="flex-1 min-w-0 font-semibold text-slate-900 leading-snug wrap-break-word">{item.label}</span>
        <span className={`font-bold tabular-nums shrink-0 ${isIncome ? "text-emerald-600" : "text-slate-900"}`}>
          {formatCurrency(isIncome ? item.amount : -item.amount, { sign: isIncome ? "always" : "auto" })}
        </span>
      </div>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
        <span className="first-letter:uppercase">{formatReviewDate(item.paymentDate)}</span>
        {account && <span>· {account.name}</span>}
        {assignedTo && <span>· pour {assignedTo}</span>}
        {children}
      </div>
    </div>
  );
};
