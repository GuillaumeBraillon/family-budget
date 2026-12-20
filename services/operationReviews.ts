/**
 * @file Validation des opérations par la personne concernée (logique pure)
 * @description Une personne du foyer reliée à un compte (`AuthorizedUser.personId`) valide les
 * opérations pointées qui la concernent : « Pour moi » ou « Pas pour moi », avec un commentaire.
 *
 * Opérations soumises à une personne :
 * - automatiquement : ses dépenses variables (elle fait partie des bénéficiaires), à partir de
 *   `reviewSince` — même règle que la RPC `answer_operation_review` ;
 * - sur demande d'un admin : toute opération pointée qui a une ligne `operation_reviews` à son nom.
 *
 * Les réponses passent par la RPC ; ce fichier ne fait que trier et filtrer.
 */
import { normalizeText } from "./bankCsvImport";
import type { AuthorizedUser, OperationReview, OperationReviewStatus, PaidItemDetails } from "../types";

/** Personne qui valide et début de ses validations automatiques */
export interface Reviewer {
  personId: string;
  /** `YYYY-MM-DD` ; absent = seulement les opérations demandées par un admin */
  reviewSince?: string;
  email: string;
  name?: string;
}

/** Opération à valider (ou déjà validée) et sa validation éventuelle */
export interface ReviewEntry {
  item: PaidItemDetails;
  /** Absente pour une opération soumise automatiquement et pas encore traitée */
  review?: OperationReview;
}

/** Comptes approuvés reliés à une personne, dans l'ordre de la liste */
export const getReviewers = (users: AuthorizedUser[]): Reviewer[] =>
  users
    .filter((user): user is AuthorizedUser & { personId: string } => user.isAllowed && !!user.personId)
    .map((user) => ({ personId: user.personId, reviewSince: user.reviewSince, email: user.email, name: user.name }));

const isBeneficiary = (item: PaidItemDetails, personId: string) => (item.beneficiaryAmounts ?? []).some((share) => share.beneficiaryId === personId);

/** Dépense variable de la personne, à valider sans demande (même règle que la RPC) */
export const isAutoReviewCandidate = (item: PaidItemDetails, reviewer: Pick<Reviewer, "personId" | "reviewSince">): boolean =>
  !!reviewer.reviewSince &&
  item.isVariable &&
  item.type === "EXPENSE" &&
  item.amount > 0 &&
  item.paymentDate >= reviewer.reviewSince &&
  isBeneficiary(item, reviewer.personId);

const indexReviews = (reviews: OperationReview[]) => new Map(reviews.map((review) => [review.instanceId, review]));

const byDateDesc = (a: ReviewEntry, b: ReviewEntry) => b.item.paymentDate.localeCompare(a.item.paymentDate) || a.item.label.localeCompare(b.item.label, "fr");

const byAnswerDesc = (a: ReviewEntry, b: ReviewEntry) => (b.review?.answeredAt ?? "").localeCompare(a.review?.answeredAt ?? "") || byDateDesc(a, b);

/**
 * Opérations soumises à une personne : en attente de réponse (les plus récentes d'abord) et déjà
 * répondues (dernière réponse d'abord). Une opération soumise à une autre personne est ignorée.
 */
export const getReviewerEntries = (paidItems: Record<string, PaidItemDetails>, reviews: OperationReview[], reviewer: Reviewer) => {
  const reviewsById = indexReviews(reviews);
  const pending: ReviewEntry[] = [];
  const answered: ReviewEntry[] = [];

  Object.values(paidItems).forEach((item) => {
    const review = reviewsById.get(item.instanceId);
    if (review) {
      if (review.personId !== reviewer.personId) return;
      (review.status === "PENDING" ? pending : answered).push({ item, review });
    } else if (isAutoReviewCandidate(item, reviewer)) {
      pending.push({ item });
    }
  });

  return { pending: pending.sort(byDateDesc), answered: answered.sort(byAnswerDesc) };
};

/** Vue admin : réponses « Pas pour moi » à traiter, réponses récentes et opérations sans réponse */
export const getAdminReviewSummary = (paidItems: Record<string, PaidItemDetails>, reviews: OperationReview[], reviewer: Reviewer, recentLimit = 30) => {
  const { pending, answered } = getReviewerEntries(paidItems, reviews, reviewer);
  const toHandle = answered.filter((entry) => entry.review?.status === "NOT_MINE" && !entry.review.resolvedAt);
  const recent = answered.filter((entry) => !toHandle.includes(entry)).slice(0, recentLimit);
  return { toHandle, recent, pending };
};

/**
 * Opérations qu'un admin peut soumettre à la personne : pointées, non nulles, sans validation,
 * pas déjà soumises automatiquement, dans la période et contenant le texte cherché.
 */
export const getRequestableItems = (
  paidItems: Record<string, PaidItemDetails>,
  reviews: OperationReview[],
  reviewer: Reviewer,
  { from, to, query = "" }: { from: string; to: string; query?: string }
): PaidItemDetails[] => {
  const reviewsById = indexReviews(reviews);
  const normalizedQuery = normalizeText(query);
  return Object.values(paidItems)
    .filter(
      (item) =>
        item.amount > 0 &&
        item.paymentDate >= from &&
        item.paymentDate <= to &&
        !reviewsById.has(item.instanceId) &&
        !isAutoReviewCandidate(item, reviewer) &&
        (!normalizedQuery || normalizeText(`${item.label} ${item.category} ${item.subCategory ?? ""}`).includes(normalizedQuery))
    )
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || a.label.localeCompare(b.label, "fr"));
};

/** État de validation d'une opération et personne qui la valide */
export interface ReviewStatusInfo {
  status: OperationReviewStatus;
  comment?: string;
  personId: string;
}

/** États de validation, par identifiant d'opération pointée */
export type ReviewStatusMap = ReadonlyMap<string, ReviewStatusInfo>;

/** État de validation de chaque opération concernée (badges de la liste des opérations) */
export const buildReviewStatusMap = (paidItems: Record<string, PaidItemDetails>, reviews: OperationReview[], reviewers: Reviewer[]): ReviewStatusMap => {
  const statuses = new Map<string, ReviewStatusInfo>();
  reviewers.forEach((reviewer) => {
    const { pending, answered } = getReviewerEntries(paidItems, reviews, reviewer);
    [...pending, ...answered].forEach(({ item, review }) =>
      statuses.set(item.instanceId, { status: review?.status ?? "PENDING", comment: review?.comment, personId: reviewer.personId })
    );
  });
  return statuses;
};

/** Paramètre d'URL qui ouvre directement la vue « À valider » (lien envoyé à la personne) */
export const REVIEW_LINK_QUERY = "vue=a-valider";

export const buildReviewLink = (origin: string): string => `${origin.replace(/\/+$/, "")}/?${REVIEW_LINK_QUERY}`;

/** Lien `mailto:` prérempli pour prévenir la personne */
export const buildReviewMailto = (reviewer: Reviewer, pendingCount: number, link: string): string => {
  const firstName = reviewer.name?.split(" ")[0] ?? "";
  const subject = pendingCount > 1 ? `${pendingCount} opérations à valider` : "Une opération à valider";
  const body = [
    `Bonjour${firstName ? ` ${firstName}` : ""},`,
    "",
    `${pendingCount > 1 ? `${pendingCount} opérations t'attendent` : "Une opération t'attend"} dans le budget : dis-moi pour chacune si c'est pour toi ou pour la famille (avec un petit commentaire).`,
    "",
    link,
  ].join("\n");
  return `mailto:${encodeURIComponent(reviewer.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};
