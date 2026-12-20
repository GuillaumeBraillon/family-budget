/**
 * @file Demande de validation depuis un formulaire de saisie d'opération
 * @description Calcule l'état de validation de l'opération en cours de saisie et garde le choix
 * de l'admin (« Faire valider par … ») jusqu'à l'enregistrement. Les écritures sont faites par
 * l'appelant après l'enregistrement de l'opération (la ligne `paid_items` doit exister).
 */
import { useState } from "react";
import { getReviewRequestState, planReviewRequestChange, type ReviewDraft, type ReviewRequestState, type Reviewer } from "../../services/operationReviews";
import type { OperationReview } from "../../types";

/** Écritures à faire après l'enregistrement de l'opération */
export interface ReviewRequestChange {
  cancel: boolean;
  requestPersonId: string | null;
}

/** Applique un changement de demande de validation (fourni par la vue Opérations) */
export type ApplyReviewRequestChange = (instanceId: string, change: ReviewRequestChange) => Promise<void>;

export const NO_REVIEW_CHANGE: ReviewRequestChange = { cancel: false, requestPersonId: null };

export interface UseReviewRequestParams {
  /** Identifiant de l'opération pointée ; absent pour une nouvelle opération */
  instanceId?: string;
  draft: ReviewDraft;
  reviews: OperationReview[];
  reviewers: Reviewer[];
}

export const useReviewRequest = ({ instanceId, draft, reviews, reviewers }: UseReviewRequestParams) => {
  const key = instanceId ?? "";
  // Choix de l'admin, rattaché à l'opération affichée : ignoré si le formulaire change d'opération
  const [choice, setChoice] = useState<{ key: string; personId: string | null } | null>(null);

  const state: ReviewRequestState = getReviewRequestState(instanceId, draft, reviews, reviewers);
  const initialPersonId = state.kind === "editable" ? state.requestedPersonId : null;
  const wantedPersonId = state.kind === "editable" ? (choice?.key === key ? choice.personId : initialPersonId) : null;
  const change: ReviewRequestChange = state.kind === "editable" ? planReviewRequestChange(initialPersonId, wantedPersonId) : NO_REVIEW_CHANGE;

  return {
    state,
    wantedPersonId,
    change,
    choose: (personId: string | null) => setChoice({ key, personId }),
    reset: () => setChoice(null),
  };
};
