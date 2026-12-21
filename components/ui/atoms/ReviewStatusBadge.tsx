/**
 * @file Badge de l'état de validation d'une opération par la personne concernée
 */
import React from "react";
import type { OperationReviewStatus } from "../../../types";

const BADGES: Record<OperationReviewStatus, { text: string; className: string }> = {
  PENDING: { text: "À valider", className: "bg-sky-100 text-sky-800" },
  MINE: { text: "Validée", className: "bg-teal-100 text-teal-800" },
  NOT_MINE: { text: "Contestée", className: "bg-rose-100 text-rose-700" },
};

interface ReviewStatusBadgeProps {
  status: OperationReviewStatus;
  /** Nom de la personne qui valide (précisé dans l'infobulle) */
  personName?: string;
  comment?: string;
}

export const ReviewStatusBadge: React.FC<ReviewStatusBadgeProps> = ({ status, personName, comment }) => {
  const badge = BADGES[status];
  const title = [
    status === "PENDING" ? `En attente de validation${personName ? ` par ${personName}` : ""}` : `${badge.text}${personName ? ` par ${personName}` : ""}`,
    comment,
  ]
    .filter(Boolean)
    .join(" : ");
  return (
    <span className={`text-[11px] px-1.5 py-0.5 rounded-sm font-bold uppercase whitespace-nowrap ${badge.className}`} title={title}>
      {badge.text}
    </span>
  );
};
