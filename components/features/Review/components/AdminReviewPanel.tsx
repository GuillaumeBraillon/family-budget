/**
 * @file Suivi des validations par un admin (mobile d'abord)
 * @description Pour la personne choisie : envoi du lien, réponses « Pas pour moi » à traiter, puis,
 * repliés, les opérations en attente, l'ajout d'opérations à valider et les réponses récentes.
 */
import React, { useId, useMemo, useState } from "react";
import { Check, CheckCheck, ChevronDown, Mail, Pencil, Plus, Share2, Undo2 } from "lucide-react";
import { ReviewStatusBadge } from "../../../ui/atoms/ReviewStatusBadge";
import { ReviewItemSummary } from "./ReviewItemSummary";
import {
  buildReviewLink,
  buildReviewMailto,
  buildReviewShareText,
  getAdminReviewSummary,
  getRequestableItems,
  isAnsweredByReviewer,
  isAutoReviewCandidate,
  isReassignedAfterReview,
  type ReviewEntry,
  type Reviewer,
} from "../../../../services/operationReviews";
import { toLocalISODate } from "../../../../services/dateUtils";
import type { Account, OperationReview, PaidItemDetails, Person } from "../../../../types";

interface AdminReviewPanelProps {
  reviewer: Reviewer;
  paidItems: Record<string, PaidItemDetails>;
  operationReviews: OperationReview[];
  accounts: Account[];
  people: Person[];
  onRequest: (instanceIds: string[], personId: string) => Promise<boolean>;
  onCancel: (instanceId: string) => Promise<boolean>;
  onReassign: (instanceId: string, personId: string) => Promise<boolean>;
  onResolve: (instanceId: string) => Promise<boolean>;
  /** Confirme que l'opération est bien pour la personne : elle sort de sa vue « À valider » */
  onConfirm: (instanceId: string, personId: string) => Promise<boolean>;
  /** Ouvre l'opération dans le formulaire de saisie */
  onOpen: (instanceId: string) => void;
  /** Vrai si l'opération peut être ouverte (opération variable) */
  canOpen: (instanceId: string) => boolean;
}

const CARD = "bg-white rounded-2xl border border-slate-200";
const INPUT = "h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-hidden focus:ring-2 focus:ring-indigo-500";
// Forme commune des boutons-icônes ; ICON_BUTTON y ajoute les couleurs neutres. Un bouton coloré part de
// ICON_BUTTON_BASE : deux classes de couleur sur un même élément, la gagnante dépend de l'ordre du CSS.
const ICON_BUTTON_BASE = "h-10 w-10 flex items-center justify-center rounded-xl disabled:opacity-50 shrink-0";
const ICON_BUTTON = `${ICON_BUTTON_BASE} text-slate-500 hover:bg-slate-100`;

/** Premier et dernier jour d'un mois `YYYY-MM` */
const monthBounds = (monthKey: string) => {
  const [year = 0, month = 1] = monthKey.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return { from: `${monthKey}-01`, to: `${monthKey}-${String(lastDay).padStart(2, "0")}` };
};

/** Section repliable */
const Fold: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <details className={`group ${CARD}`}>
    <summary className="flex items-center justify-between px-4 py-3 cursor-pointer list-none text-sm font-semibold text-slate-700">
      {title}
      <ChevronDown size={18} className="text-slate-500 transition-transform group-open:rotate-180" aria-hidden="true" />
    </summary>
    <div className="border-t border-slate-100">{children}</div>
  </details>
);

/** Bouton « Ouvrir » d'une opération (formulaire de saisie) */
const OpenButton: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button type="button" onClick={onClick} className={ICON_BUTTON} aria-label={`Ouvrir « ${label} »`} title="Ouvrir l'opération">
    <Pencil size={18} aria-hidden="true" />
  </button>
);

interface ToHandleCardProps {
  entry: ReviewEntry;
  reviewer: Reviewer;
  accounts: Account[];
  people: Person[];
  onReassign: (instanceId: string, personId: string) => Promise<boolean>;
  onResolve: (instanceId: string) => Promise<boolean>;
  /** Absent si l'opération ne peut pas être ouverte */
  onOpen?: () => void;
}

const ToHandleCard: React.FC<ToHandleCardProps> = ({ entry, reviewer, accounts, people, onReassign, onResolve, onOpen }) => {
  const otherPeople = people.filter((p) => p.id !== reviewer.personId);
  const suggestedId = entry.review?.suggestedPersonId;
  const [target, setTarget] = useState(suggestedId && otherPeople.some((p) => p.id === suggestedId) ? suggestedId : (otherPeople[0]?.id ?? ""));
  const [isBusy, setIsBusy] = useState(false);
  const selectId = useId();
  const suggestedName = people.find((p) => p.id === suggestedId)?.name;

  const run = async (action: () => Promise<boolean>) => {
    setIsBusy(true);
    await action();
    setIsBusy(false);
  };

  return (
    <li className={`${CARD} p-4`}>
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <ReviewItemSummary item={entry.item} accounts={accounts} />
        </div>
        {onOpen && <OpenButton label={entry.item.label} onClick={onOpen} />}
      </div>
      <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-900">
        {suggestedName && <span className="font-semibold">Pour {suggestedName}. </span>}
        {entry.review?.comment}
      </p>
      <label htmlFor={selectId} className="sr-only">
        Réaffecter à
      </label>
      <div className="mt-3 flex gap-2">
        <select id={selectId} value={target} onChange={(e) => setTarget(e.target.value)} className={`${INPUT} flex-1 min-w-0`}>
          {otherPeople.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!target || isBusy}
          onClick={() => void run(() => onReassign(entry.item.instanceId, target))}
          className="h-11 px-4 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 disabled:opacity-50"
        >
          Réaffecter
        </button>
      </div>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => void run(() => onResolve(entry.item.instanceId))}
        className="mt-2 text-sm font-semibold text-slate-500 hover:text-slate-700"
      >
        Laisser tel quel
      </button>
    </li>
  );
};

export const AdminReviewPanel: React.FC<AdminReviewPanelProps> = ({
  reviewer,
  paidItems,
  operationReviews,
  accounts,
  people,
  onRequest,
  onCancel,
  onReassign,
  onResolve,
  onConfirm,
  onOpen,
  canOpen,
}) => {
  const [month, setMonth] = useState(() => toLocalISODate().slice(0, 7));
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Dernière opération réaffectée : proposée à l'ouverture (catégorie, options…)
  const [lastReassigned, setLastReassigned] = useState<{ instanceId: string; personId: string } | null>(null);
  const monthId = useId();
  const queryId = useId();

  const reviewerName = people.find((p) => p.id === reviewer.personId)?.name || reviewer.name || reviewer.email;
  const { toHandle, recent, pending } = useMemo(() => getAdminReviewSummary(paidItems, operationReviews, reviewer), [paidItems, operationReviews, reviewer]);
  const requestable = useMemo(
    () => (month ? getRequestableItems(paidItems, operationReviews, reviewer, { ...monthBounds(month), query }) : []),
    [paidItems, operationReviews, reviewer, month, query]
  );
  const link = buildReviewLink(window.location.origin);
  const nameOf = (personId?: string) => people.find((p) => p.id === personId)?.name;

  /**
   * Feuille de partage du téléphone (SMS, messagerie…) avec un message et le lien. Sans partage
   * (navigateur de bureau, page non sécurisée), le message et le lien sont copiés.
   */
  const handleShare = async () => {
    const text = buildReviewShareText(pending.length);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text, url: link });
      } catch {
        // Partage annulé : rien à faire
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text} : ${link}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papiers indisponible : le bouton e-mail reste disponible
    }
  };

  const handleReassign = async (instanceId: string, personId: string) => {
    const done = await onReassign(instanceId, personId);
    if (done) setLastReassigned({ instanceId, personId });
    return done;
  };
  const lastReassignedItem = lastReassigned ? paidItems[lastReassigned.instanceId] : undefined;
  const openerFor = (instanceId: string) => (canOpen(instanceId) ? () => onOpen(instanceId) : undefined);

  const runFor = async (instanceId: string, action: () => Promise<boolean>) => {
    setBusyId(instanceId);
    await action();
    setBusyId(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 px-1">
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold text-slate-900 truncate">{reviewerName}</h2>
          <p className="text-sm text-slate-500">
            {pending.length} en attente · {toHandle.length} à traiter
          </p>
        </div>
        <a href={buildReviewMailto(reviewer, pending.length, link)} className={ICON_BUTTON} aria-label="Prévenir par e-mail" title="Prévenir par e-mail">
          <Mail size={20} aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={() => void handleShare()}
          className="h-10 px-3 flex items-center gap-1.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700"
        >
          {copied ? (
            <>
              <Check size={16} aria-hidden="true" /> Copié
            </>
          ) : (
            <>
              <Share2 size={16} aria-hidden="true" /> Partager
            </>
          )}
        </button>
      </div>

      {!reviewer.reviewSince && (
        <p className="px-1 text-sm text-amber-700">
          Aucune date de début : seules les opérations ajoutées à la main sont à valider (Réglages &gt; Utilisateurs).
        </p>
      )}

      {lastReassigned && lastReassignedItem && (
        <div className="flex items-center gap-2 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3" role="status">
          <p className="flex-1 min-w-0 text-sm text-teal-900">
            « {lastReassignedItem.label} » réaffectée à {nameOf(lastReassigned.personId) ?? "la personne choisie"}.
          </p>
          {canOpen(lastReassigned.instanceId) && (
            <button
              type="button"
              onClick={() => onOpen(lastReassigned.instanceId)}
              className="h-9 px-3 rounded-xl bg-white border border-teal-200 text-sm font-bold text-teal-800 hover:bg-teal-100 shrink-0"
            >
              Ouvrir
            </button>
          )}
          <button
            type="button"
            onClick={() => setLastReassigned(null)}
            className="h-9 px-2 text-sm font-semibold text-teal-700 hover:text-teal-900 shrink-0"
            aria-label="Masquer"
          >
            OK
          </button>
        </div>
      )}

      {toHandle.length > 0 && (
        <section aria-label="Réponses « Pas pour moi » à traiter" className="space-y-3">
          <h3 className="px-1 text-sm font-semibold text-slate-700">À traiter</h3>
          <ul className="space-y-3">
            {toHandle.map((entry) => (
              <ToHandleCard
                key={entry.item.instanceId}
                entry={entry}
                reviewer={reviewer}
                accounts={accounts}
                people={people}
                onReassign={handleReassign}
                onResolve={onResolve}
                onOpen={openerFor(entry.item.instanceId)}
              />
            ))}
          </ul>
        </section>
      )}

      <Fold title={`En attente (${pending.length})`}>
        {pending.length === 0 ? (
          <p className="px-4 py-3 text-sm text-slate-500">Rien en attente.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {pending.map((entry) => (
              <li key={entry.item.instanceId} className="px-4 py-3 flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <ReviewItemSummary item={entry.item} accounts={accounts} />
                </div>
                {canOpen(entry.item.instanceId) && <OpenButton label={entry.item.label} onClick={() => onOpen(entry.item.instanceId)} />}
                {(entry.item.beneficiaryAmounts ?? []).some((share) => share.beneficiaryId === reviewer.personId) && (
                  <button
                    type="button"
                    disabled={busyId === entry.item.instanceId}
                    onClick={() => void runFor(entry.item.instanceId, () => onConfirm(entry.item.instanceId, reviewer.personId))}
                    className={`${ICON_BUTTON_BASE} text-teal-700 hover:bg-teal-50`}
                    aria-label={`« ${entry.item.label} » est bien pour ${reviewerName} : retirer de « À valider »`}
                    title={`C'est bien pour ${reviewerName} : retirer de « À valider »`}
                  >
                    <CheckCheck size={18} aria-hidden="true" />
                  </button>
                )}
                {/* Retirer une demande : seulement si l'opération ne revient pas d'office (sinon, confirmer) */}
                {entry.review && !isAutoReviewCandidate(entry.item, reviewer) && (
                  <button
                    type="button"
                    disabled={busyId === entry.item.instanceId}
                    onClick={() => void runFor(entry.item.instanceId, () => onCancel(entry.item.instanceId))}
                    className={ICON_BUTTON}
                    aria-label={`Retirer « ${entry.item.label} »`}
                    title="Retirer"
                  >
                    <Undo2 size={18} aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Fold>

      <Fold title="Ajouter des opérations">
        <div className="p-4 space-y-2">
          <p className="text-sm text-slate-500">En cas de doute sur une opération affectée à quelqu&apos;un d&apos;autre. « Pour moi » la passe à son nom.</p>
          <div className="flex gap-2">
            <label htmlFor={monthId} className="sr-only">
              Mois
            </label>
            <input id={monthId} type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={`${INPUT} w-40 shrink-0`} />
            <label htmlFor={queryId} className="sr-only">
              Rechercher
            </label>
            <input
              id={queryId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher"
              className={`${INPUT} flex-1 min-w-0`}
            />
          </div>
        </div>
        {requestable.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-slate-500">Aucune opération.</p>
        ) : (
          <ul className="divide-y divide-slate-100 border-t border-slate-100 max-h-[60vh] overflow-y-auto">
            {requestable.slice(0, 100).map((item) => (
              <li key={item.instanceId} className="px-4 py-3 flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <ReviewItemSummary
                    item={item}
                    accounts={accounts}
                    assignedTo={
                      (item.beneficiaryAmounts ?? [])
                        .map((share) => nameOf(share.beneficiaryId))
                        .filter(Boolean)
                        .join(", ") || undefined
                    }
                  />
                </div>
                <button
                  type="button"
                  disabled={busyId === item.instanceId}
                  onClick={() => void runFor(item.instanceId, () => onRequest([item.instanceId], reviewer.personId))}
                  className={`${ICON_BUTTON_BASE} bg-sky-50 text-sky-800 hover:bg-sky-100`}
                  aria-label={`Faire valider « ${item.label} » par ${reviewerName}`}
                  title="Faire valider"
                >
                  <Plus size={20} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Fold>

      {recent.length > 0 && (
        <Fold title="Réponses récentes">
          <ul className="divide-y divide-slate-100">
            {recent.map((entry) =>
              entry.review && entry.review.status !== "PENDING" ? (
                <li key={entry.item.instanceId} className="px-4 py-3 flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <ReviewItemSummary item={entry.item} accounts={accounts}>
                      <ReviewStatusBadge status={entry.review.status} />
                      {isReassignedAfterReview(entry, reviewer) && <span>· réaffectée</span>}
                      {!isAnsweredByReviewer(entry.review, reviewer) && <span>· confirmée par un admin</span>}
                    </ReviewItemSummary>
                    {(entry.review.comment || entry.review.suggestedPersonId) && (
                      <p className="mt-1 text-sm text-slate-600">
                        {entry.review.status === "NOT_MINE" && nameOf(entry.review.suggestedPersonId) && (
                          <span className="font-semibold">Pour {nameOf(entry.review.suggestedPersonId)}. </span>
                        )}
                        {entry.review.comment}
                      </p>
                    )}
                  </div>
                  {canOpen(entry.item.instanceId) && <OpenButton label={entry.item.label} onClick={() => onOpen(entry.item.instanceId)} />}
                </li>
              ) : null
            )}
          </ul>
        </Fold>
      )}
    </div>
  );
};
