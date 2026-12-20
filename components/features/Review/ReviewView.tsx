/**
 * @file Vue « À valider »
 * @description La personne reliée au compte connecté valide ses opérations ; un admin suit les
 * réponses, soumet d'autres opérations et envoie le lien (`/?vue=a-valider`).
 */
import React, { useMemo, useState } from "react";
import { ReviewerPanel } from "./components/ReviewerPanel";
import { AdminReviewPanel } from "./components/AdminReviewPanel";
import type { ReviewAnswer } from "./components/ReviewAnswerForm";
import { useAdminStatus } from "../../../contexts/AdminViewContext";
import { getReviewerEntries, getReviewers } from "../../../services/operationReviews";
import type { ActionResult } from "../../../hooks/budget/actionResult";
import type { Account, AuthorizedUser, OperationReview, PaidItemDetails, Person } from "../../../types";

interface ReviewViewProps {
  currentUserEmail?: string;
  authorizedUsers: AuthorizedUser[];
  paidItems: Record<string, PaidItemDetails>;
  operationReviews: OperationReview[];
  accounts: Account[];
  people: Person[];
  onAnswer: (instanceId: string, answer: ReviewAnswer, comment: string, suggestedPersonId: string | null) => Promise<ActionResult<unknown>>;
  onRequest: (instanceIds: string[], personId: string) => Promise<ActionResult<unknown>>;
  onCancel: (instanceId: string) => Promise<ActionResult<unknown>>;
  onReassign: (instanceId: string, personId: string) => Promise<ActionResult<unknown>>;
  onResolve: (instanceId: string) => Promise<ActionResult<unknown>>;
}

const ok = async (result: Promise<ActionResult<unknown>>) => (await result).ok;

export const ReviewView: React.FC<ReviewViewProps> = ({
  currentUserEmail,
  authorizedUsers,
  paidItems,
  operationReviews,
  accounts,
  people,
  onAnswer,
  onRequest,
  onCancel,
  onReassign,
  onResolve,
}) => {
  const { isAdmin } = useAdminStatus();
  const reviewers = useMemo(() => getReviewers(authorizedUsers), [authorizedUsers]);
  const email = currentUserEmail?.toLowerCase();
  const myReviewer = reviewers.find((reviewer) => reviewer.email.toLowerCase() === email);
  const myEntries = useMemo(() => (myReviewer ? getReviewerEntries(paidItems, operationReviews, myReviewer) : null), [myReviewer, paidItems, operationReviews]);

  // Admin : personne suivie (la première par défaut, hors soi-même)
  const otherReviewers = reviewers.filter((reviewer) => reviewer !== myReviewer);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const adminReviewer = otherReviewers.find((reviewer) => reviewer.personId === selectedPersonId) ?? otherReviewers[0];

  return (
    <div className="flex flex-col gap-6 px-3 py-4 w-full max-w-xl mx-auto">
      {myReviewer && myEntries && (
        <ReviewerPanel
          reviewer={myReviewer}
          pending={myEntries.pending}
          answered={myEntries.answered}
          accounts={accounts}
          people={people}
          onAnswer={(instanceId, answer, comment, suggestedPersonId) => ok(onAnswer(instanceId, answer, comment, suggestedPersonId))}
        />
      )}

      {isAdmin && (
        <>
          {otherReviewers.length > 1 && (
            <div className="flex flex-wrap gap-2 px-1" role="group" aria-label="Personne suivie">
              {otherReviewers.map((reviewer) => (
                <button
                  key={reviewer.personId}
                  type="button"
                  aria-pressed={reviewer === adminReviewer}
                  onClick={() => setSelectedPersonId(reviewer.personId)}
                  className={`h-10 px-4 rounded-full text-sm font-semibold border ${
                    reviewer === adminReviewer ? "bg-indigo-600 border-indigo-600 text-white" : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  {reviewer.name || people.find((p) => p.id === reviewer.personId)?.name || reviewer.email}
                </button>
              ))}
            </div>
          )}
          {adminReviewer ? (
            <AdminReviewPanel
              reviewer={adminReviewer}
              paidItems={paidItems}
              operationReviews={operationReviews}
              accounts={accounts}
              people={people}
              onRequest={(ids, personId) => ok(onRequest(ids, personId))}
              onCancel={(id) => ok(onCancel(id))}
              onReassign={(id, personId) => ok(onReassign(id, personId))}
              onResolve={(id) => ok(onResolve(id))}
            />
          ) : (
            <p className="px-1 text-sm text-slate-600">
              Pour faire valider des opérations, indiquez dans <strong>Réglages &gt; Utilisateurs</strong> quelle personne du foyer correspond à chaque compte.
            </p>
          )}
        </>
      )}

      {!myReviewer && !isAdmin && <p className="px-1 text-sm text-slate-600">Rien à valider pour ce compte.</p>}
    </div>
  );
};
