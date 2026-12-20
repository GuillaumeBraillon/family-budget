/**
 * @file Vue « À valider »
 * @description La personne reliée au compte connecté valide ses opérations ; un admin suit les
 * réponses, soumet d'autres opérations et envoie le lien (`/?vue=a-valider`). Il peut aussi ouvrir une
 * opération variable dans le formulaire habituel (catégorie, options…), par exemple après l'avoir réaffectée.
 */
import React, { useMemo, useState } from "react";
import { ReviewerPanel } from "./components/ReviewerPanel";
import { AdminReviewPanel } from "./components/AdminReviewPanel";
import { VariableTransactionForm } from "../Operations/components/VariableTransactionForm";
import type { ReviewAnswer } from "./components/ReviewAnswerForm";
import { useAdminStatus } from "../../../contexts/AdminViewContext";
import { getReviewerEntries, getReviewers, isAnsweredByReviewer } from "../../../services/operationReviews";
import type { ActionResult } from "../../../hooks/budget/actionResult";
import type { Account, AuthorizedUser, CategoryDef, OperationReview, PaidItemDetails, Person, Project, SavedLabel, VariableTransaction } from "../../../types";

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
  onConfirm: (instanceId: string, personId: string) => Promise<ActionResult<unknown>>;
  /** Formulaire d'opération (admin) */
  variableTransactions: VariableTransaction[];
  categories: CategoryDef[];
  savedLabels: SavedLabel[];
  projects: Project[];
  labelsSuggestions?: string[];
  onUpsertVariable: (t: VariableTransaction) => Promise<ActionResult>;
  onDeleteVariable: (id: string) => Promise<ActionResult>;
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
  onConfirm,
  variableTransactions,
  categories,
  savedLabels,
  projects,
  labelsSuggestions,
  onUpsertVariable,
  onDeleteVariable,
}) => {
  const { isAdmin } = useAdminStatus();
  const reviewers = useMemo(() => getReviewers(authorizedUsers), [authorizedUsers]);
  const email = currentUserEmail?.toLowerCase();
  const myReviewer = reviewers.find((reviewer) => reviewer.email.toLowerCase() === email);
  const myEntries = useMemo(() => {
    if (!myReviewer) return null;
    const { pending, answered } = getReviewerEntries(paidItems, operationReviews, myReviewer);
    // Une opération confirmée par un admin (« C'est pour elle ») ne lui est plus présentée
    return { pending, answered: answered.filter((entry) => !entry.review || isAnsweredByReviewer(entry.review, myReviewer)) };
  }, [myReviewer, paidItems, operationReviews]);

  // Admin : personne suivie (la première par défaut, hors soi-même)
  const otherReviewers = reviewers.filter((reviewer) => reviewer !== myReviewer);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const adminReviewer = otherReviewers.find((reviewer) => reviewer.personId === selectedPersonId) ?? otherReviewers[0];

  // Opération ouverte dans le formulaire (relue à chaque rendu : à jour après une réaffectation)
  const [openedId, setOpenedId] = useState<string | null>(null);
  const openedTransaction = openedId ? (variableTransactions.find((t) => t.id === openedId) ?? null) : null;
  const variableIds = useMemo(() => new Set(variableTransactions.map((t) => t.id)), [variableTransactions]);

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
              onConfirm={(id, personId) => ok(onConfirm(id, personId))}
              onOpen={(id) => setOpenedId(id)}
              canOpen={(id) => variableIds.has(id)}
            />
          ) : (
            <p className="px-1 text-sm text-slate-600">
              Pour faire valider des opérations, indiquez dans <strong>Réglages &gt; Utilisateurs</strong> quelle personne du foyer correspond à chaque compte.
            </p>
          )}
        </>
      )}

      {isAdmin && openedTransaction && (
        <VariableTransactionForm
          isOpen={true}
          onClose={() => setOpenedId(null)}
          accounts={accounts}
          categories={categories}
          people={people}
          projects={projects}
          onAddTransaction={onUpsertVariable}
          onDeleteTransaction={onDeleteVariable}
          defaultDate={openedTransaction.date}
          savedLabels={savedLabels}
          labelsSuggestions={labelsSuggestions}
          editingTransaction={openedTransaction}
        />
      )}

      {!myReviewer && !isAdmin && <p className="px-1 text-sm text-slate-600">Rien à valider pour ce compte.</p>}
    </div>
  );
};
