/**
 * @file Validation par la personne connectée de ses opérations (mobile d'abord)
 * @description Une carte par opération en attente, avec deux gros boutons. Les réponses déjà
 * données s'affichent avec « Modifier une opération » et restent modifiables.
 */
import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { ReviewStatusBadge } from "../../../ui/atoms/ReviewStatusBadge";
import { ReviewItemSummary } from "./ReviewItemSummary";
import { ReviewAnswerForm, type SubmitReviewAnswer } from "./ReviewAnswerForm";
import type { ReviewEntry, Reviewer } from "../../../../services/operationReviews";
import type { Account, Person } from "../../../../types";

interface ReviewerPanelProps {
  reviewer: Reviewer;
  pending: ReviewEntry[];
  answered: ReviewEntry[];
  accounts: Account[];
  people: Person[];
  onAnswer: (instanceId: string, ...answer: Parameters<SubmitReviewAnswer>) => Promise<boolean>;
}

/** Bénéficiaires actuels, s'ils ne sont pas la personne qui valide */
const otherBeneficiaries = (entry: ReviewEntry, reviewer: Reviewer, people: Person[]) => {
  const shares = entry.item.beneficiaryAmounts ?? [];
  if (shares.some((share) => share.beneficiaryId === reviewer.personId)) return undefined;
  return (
    shares
      .map((share) => people.find((p) => p.id === share.beneficiaryId)?.name)
      .filter(Boolean)
      .join(", ") || undefined
  );
};

export const ReviewerPanel: React.FC<ReviewerPanelProps> = ({ reviewer, pending, answered, accounts, people, onAnswer }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAnswered, setShowAnswered] = useState(false);
  const otherPeople = people.filter((p) => p.id !== reviewer.personId);
  const nameOf = (personId?: string) => people.find((p) => p.id === personId)?.name;

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="text-xl font-bold text-slate-900">À valider</h2>
        <span className="text-sm text-slate-500">
          {pending.length === 0 ? "Rien à valider" : `${pending.length} opération${pending.length > 1 ? "s" : ""}`}
        </span>
      </div>

      {pending.length > 0 && (
        <ul className="space-y-3">
          {pending.map((entry) => (
            <li key={entry.item.instanceId} className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4">
              <ReviewItemSummary item={entry.item} accounts={accounts} assignedTo={otherBeneficiaries(entry, reviewer, people)} />
              <ReviewAnswerForm otherPeople={otherPeople} onSubmit={(...answer) => onAnswer(entry.item.instanceId, ...answer)} />
            </li>
          ))}
        </ul>
      )}

      {answered.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200">
          <button
            type="button"
            aria-expanded={showAnswered}
            onClick={() => setShowAnswered((open) => !open)}
            className="w-full h-12 flex items-center justify-between px-4 text-sm font-semibold text-indigo-700"
          >
            Modifier une opération ({answered.length})
            <ChevronDown size={18} className={`transition-transform ${showAnswered ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {showAnswered && (
            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {answered.map((entry) => {
                const { review } = entry;
                if (!review || review.status === "PENDING") return null;
                const isEditing = editingId === entry.item.instanceId;
                const suggested = review.status === "NOT_MINE" ? nameOf(review.suggestedPersonId) : undefined;
                return (
                  <li key={entry.item.instanceId} className="px-4 py-3">
                    <ReviewItemSummary item={entry.item} accounts={accounts}>
                      <ReviewStatusBadge status={review.status} />
                    </ReviewItemSummary>
                    {isEditing ? (
                      <>
                        <ReviewAnswerForm
                          otherPeople={otherPeople}
                          initialComment={review.comment}
                          initialSuggestedPersonId={review.suggestedPersonId}
                          startWithNotMine={review.status === "NOT_MINE"}
                          onSubmit={(...answer) => onAnswer(entry.item.instanceId, ...answer)}
                          onCancel={() => setEditingId(null)}
                        />
                        {review.status === "MINE" && (
                          <button type="button" onClick={() => setEditingId(null)} className="mt-2 text-sm font-semibold text-slate-500">
                            Annuler
                          </button>
                        )}
                      </>
                    ) : (
                      <div className="mt-1 flex items-start gap-3">
                        <p className="flex-1 text-sm text-slate-600">
                          {suggested && <span className="font-semibold">Pour {suggested}. </span>}
                          {review.comment}
                        </p>
                        <button type="button" onClick={() => setEditingId(entry.item.instanceId)} className="text-sm font-semibold text-indigo-600 shrink-0">
                          Modifier
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
