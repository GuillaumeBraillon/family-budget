import React, { useState } from "react";
import { X, Check, MessageSquare, Ban } from "lucide-react";
import { Modal } from "../../../ui/Modal";
import { FormField } from "../../../ui/atoms/FormField";
import { Account, PaidItemDetails, PlannedItem, Person, BeneficiaryAmount, Project, OperationReview } from "../../../../types";
import { AdvancedOptionsAccordion } from "../../../ui/molecules/AdvancedOptionsAccordion";
import { BeneficiaryAmountSelector } from "../../../ui/molecules/BeneficiaryAmountSelector";
import { ProjectSelector } from "../../../ui/molecules/SmartSelectors";
import type { ActionResult } from "../../../../hooks/budget/actionResult";
import { getPaymentInputErrors, parseAmountInput } from "../../../../services/validation";
import { useDialog } from "../../../../hooks/ui/useDialog";
import { useReviewRequest, type ApplyReviewRequestChange } from "../../../../hooks/operations";
import type { Reviewer } from "../../../../services/operationReviews";
import { ReviewRequestField } from "./ReviewRequestField";

type ConfirmModalState = {
  isOpen: boolean;
  item: PlannedItem | null;
  /** Montant saisi (texte) : il peut être vidé pendant la saisie */
  amount: string;
  paymentDate: string;
  accountId: string;
  label: string;
  comments: string;
  beneficiaryAmounts: BeneficiaryAmount[];
  projectId: string;
};

type UncheckModalState = {
  isOpen: boolean;
  item: PlannedItem | null;
};

interface PlannerModalsProps {
  confirmModal: ConfirmModalState;
  uncheckModal: UncheckModalState;
  accounts: Account[];
  people: Person[];
  projects?: Project[];
  onTogglePaid: (details: PaidItemDetails | null, instanceId: string) => Promise<ActionResult>;
  onCloseConfirm: () => void;
  onCloseUncheck: () => void;
  setConfirmModal: React.Dispatch<React.SetStateAction<ConfirmModalState>>;
  /** Personnes qui valident leurs opérations (vue « À valider ») */
  reviewers?: Reviewer[];
  operationReviews?: OperationReview[];
  /** Soumet ou retire l'opération après son pointage */
  onReviewRequestChange?: ApplyReviewRequestChange;
}

export const PlannerModals: React.FC<PlannerModalsProps> = ({
  confirmModal,
  uncheckModal,
  accounts,
  people,
  projects = [],
  onTogglePaid,
  onCloseConfirm,
  onCloseUncheck,
  setConfirmModal,
  reviewers = [],
  operationReviews = [],
  onReviewRequestChange,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const validBeneficiaryAmounts = confirmModal.beneficiaryAmounts.filter(
    (beneficiaryAmount) => beneficiaryAmount.beneficiaryId?.trim() && Number.isFinite(beneficiaryAmount.amount) && beneficiaryAmount.amount > 0
  );
  const hasValidBeneficiaryAllocation = validBeneficiaryAmounts.length > 0;
  // 0 € : échéance non payée ce mois-là, sans bénéficiaire (migration 20261209100000_recurring_not_paid.sql)
  const parsedAmount = parseAmountInput(confirmModal.amount);
  const isNotPaid = parsedAmount === 0;
  const inputErrors = getPaymentInputErrors(confirmModal.label, confirmModal.paymentDate, parsedAmount);
  if (!isNotPaid && !hasValidBeneficiaryAllocation) inputErrors.push("Ajoutez au moins un bénéficiaire valide");
  const canSubmit = inputErrors.length === 0;
  // « Non payée ce mois-ci » remplace le montant par 0 : seuls le libellé et la date comptent
  const canMarkNotPaid = getPaymentInputErrors(confirmModal.label, confirmModal.paymentDate, 0).length === 0;
  const reviewRequest = useReviewRequest({
    instanceId: confirmModal.item?.instanceId,
    draft: {
      isVariable: false,
      type: confirmModal.item?.type ?? "EXPENSE",
      amount: parsedAmount ?? 0,
      paymentDate: confirmModal.paymentDate,
      beneficiaryAmounts: validBeneficiaryAmounts,
    },
    reviews: operationReviews,
    reviewers,
  });

  const closeConfirm = () => {
    reviewRequest.reset();
    onCloseConfirm();
  };
  const { titleId: confirmTitleId, dialogProps: confirmDialogProps } = useDialog(confirmModal.isOpen, closeConfirm);

  /** Pointe l'échéance ; `amount` = 0 la marque comme non payée ce mois-là */
  const submitConfirm = async (amount: number) => {
    const notPaid = amount === 0;
    if (notPaid ? !canMarkNotPaid : !canSubmit) return;

    // L'action affiche elle-même l'erreur ; la modale reste ouverte en cas d'échec
    if (confirmModal.item) {
      const result = await onTogglePaid(
        {
          ...confirmModal.item,
          amount,
          paymentDate: confirmModal.paymentDate,
          accountId: confirmModal.accountId,
          beneficiaryId: notPaid ? confirmModal.item.beneficiaryId : validBeneficiaryAmounts[0]?.beneficiaryId || confirmModal.item.beneficiaryId,
          beneficiaryAmounts: notPaid ? [] : validBeneficiaryAmounts,
          label: confirmModal.label,
          comments: confirmModal.comments.trim() || undefined,
          isWaiting: false,
          isVariable: false,
          projectId: confirmModal.projectId || undefined,
        } as PaidItemDetails,
        confirmModal.item.instanceId
      );
      if (!result.ok) return;
      // Une échéance non payée n'est pas soumise (aucun bénéficiaire) : sa demande éventuelle est retirée
      const change = notPaid
        ? { cancel: reviewRequest.state.kind === "editable" && reviewRequest.state.requestedPersonId !== null, requestPersonId: null }
        : reviewRequest.change;
      await onReviewRequestChange?.(confirmModal.item.instanceId, change);
    }
    closeConfirm();
  };

  return (
    <>
      {confirmModal.isOpen && (
        <div
          role="presentation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-200"
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) closeConfirm();
          }}
        >
          <div
            {...confirmDialogProps}
            className="bg-white rounded-xl shadow-lg w-full max-w-md overflow-hidden flex flex-col max-h-[90vh] focus:outline-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 id={confirmTitleId} className="font-semibold text-slate-900">
                {confirmModal.item?.type === "INCOME" ? "Confirmer la réception" : "Confirmer le paiement"}
              </h3>
              <button onClick={closeConfirm} className="text-slate-500 hover:text-slate-600" aria-label="Fermer">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-2.5 overflow-y-auto">
              <FormField label="Libellé">
                <input
                  type="text"
                  value={confirmModal.label}
                  onChange={(e) => setConfirmModal({ ...confirmModal, label: e.target.value })}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-hidden text-slate-900 font-medium"
                />
              </FormField>
              <div className="grid grid-cols-2 gap-2.5">
                <FormField label="Montant (€)">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={confirmModal.amount}
                    onChange={(e) => setConfirmModal({ ...confirmModal, amount: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-hidden text-slate-900 font-bold"
                  />
                </FormField>
                <FormField label="Date effective">
                  <input
                    type="date"
                    value={confirmModal.paymentDate}
                    onChange={(e) => setConfirmModal({ ...confirmModal, paymentDate: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-hidden text-slate-900"
                  />
                </FormField>
              </div>
              <FormField label="Compte impacté">
                <select
                  value={confirmModal.accountId}
                  onChange={(e) => setConfirmModal({ ...confirmModal, accountId: e.target.value })}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-hidden"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.type})
                    </option>
                  ))}
                </select>
              </FormField>

              {isNotPaid ? (
                <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  À 0 €, l&apos;échéance est marquée <strong>non payée</strong> pour ce mois : elle n&apos;est plus à payer ni en retard, et le solde du compte
                  ne change pas. Pour l&apos;annuler, dépointez-la.
                </p>
              ) : (
                <BeneficiaryAmountSelector
                  people={people}
                  totalAmount={Math.max(0, parsedAmount ?? confirmModal.item?.amount ?? 0)}
                  selectedBeneficiaryAmounts={confirmModal.beneficiaryAmounts}
                  onBeneficiaryAmountsChange={(beneficiaryAmounts) => setConfirmModal({ ...confirmModal, beneficiaryAmounts })}
                />
              )}
              {!isNotPaid && onReviewRequestChange && (
                <ReviewRequestField
                  state={reviewRequest.state}
                  reviewers={reviewers}
                  people={people}
                  wantedPersonId={reviewRequest.wantedPersonId}
                  onChoose={reviewRequest.choose}
                />
              )}

              <ProjectSelector
                projects={projects}
                value={confirmModal.projectId}
                onChange={(e) => setConfirmModal({ ...confirmModal, projectId: e.target.value })}
              />

              <AdvancedOptionsAccordion isOpen={showAdvanced} onToggle={setShowAdvanced}>
                <FormField label="Note / Commentaire">
                  <span className="relative block">
                    <MessageSquare size={14} className="absolute left-3 top-3 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Note optionnelle..."
                      value={confirmModal.comments}
                      onChange={(e) => setConfirmModal({ ...confirmModal, comments: e.target.value })}
                      className="w-full p-2 pl-9 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-hidden text-slate-900 text-sm"
                    />
                  </span>
                </FormField>
              </AdvancedOptionsAccordion>

              <button
                onClick={() => void submitConfirm(parsedAmount ?? 0)}
                disabled={!canSubmit}
                className={`w-full py-3 rounded-lg text-white font-medium shadow-xs flex items-center justify-center gap-2 ${
                  isNotPaid
                    ? "bg-slate-600 hover:opacity-90"
                    : confirmModal.item?.type === "INCOME"
                      ? "bg-emerald-600 hover:opacity-90 disabled:bg-emerald-300 disabled:cursor-not-allowed"
                      : "bg-indigo-600 hover:opacity-90 disabled:bg-indigo-300 disabled:cursor-not-allowed"
                }`}
              >
                {isNotPaid ? (
                  <>
                    <Ban size={20} aria-hidden="true" /> Marquer comme non payée
                  </>
                ) : (
                  <>
                    <Check size={20} aria-hidden="true" /> Valider l&apos;opération
                  </>
                )}
              </button>
              {!canSubmit && (
                <ul className="text-xs text-rose-600 font-medium" aria-live="polite">
                  {inputErrors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              )}
              {!isNotPaid && (
                <button
                  type="button"
                  onClick={() => void submitConfirm(0)}
                  disabled={!canMarkNotPaid}
                  className="w-full py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Ban size={16} aria-hidden="true" /> Non payée ce mois-ci
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <Modal isOpen={uncheckModal.isOpen} onClose={onCloseUncheck} title="Annuler le pointage ?">
        <p className="text-sm text-slate-600 mb-6">Remettre l'opération "{uncheckModal.item?.label}" en attente ?</p>
        <div className="flex gap-2.5">
          <button onClick={onCloseUncheck} className="flex-1 py-2.5 rounded-lg border border-slate-200 text-sm font-medium hover:bg-slate-50">
            Garder
          </button>
          <button
            onClick={async () => {
              if (uncheckModal.item) {
                const result = await onTogglePaid(null, uncheckModal.item.instanceId);
                if (!result.ok) return;
              }
              onCloseUncheck();
            }}
            className="flex-1 py-2.5 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700"
          >
            Oui, annuler
          </button>
        </div>
      </Modal>
    </>
  );
};
