import React, { useState } from "react";
import { X, Check, MessageSquare } from "lucide-react";
import { Modal } from "../../../ui/Modal";
import { FormField } from "../../../ui/atoms/FormField";
import { Account, PaidItemDetails, PlannedItem, Person, BeneficiaryAmount, Project } from "../../../../types";
import { AdvancedOptionsAccordion } from "../../../ui/molecules/AdvancedOptionsAccordion";
import { BeneficiaryAmountSelector } from "../../../ui/molecules/BeneficiaryAmountSelector";
import { ProjectSelector } from "../../../ui/molecules/SmartSelectors";
import type { ActionResult } from "../../../../hooks/budget/actionResult";
import { useDialog } from "../../../../hooks/ui/useDialog";

type ConfirmModalState = {
  isOpen: boolean;
  item: PlannedItem | null;
  amount: number;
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
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const validBeneficiaryAmounts = confirmModal.beneficiaryAmounts.filter(
    (beneficiaryAmount) => beneficiaryAmount.beneficiaryId?.trim() && Number.isFinite(beneficiaryAmount.amount) && beneficiaryAmount.amount > 0
  );
  const hasValidBeneficiaryAllocation = validBeneficiaryAmounts.length > 0;
  const { titleId: confirmTitleId, dialogProps: confirmDialogProps } = useDialog(confirmModal.isOpen, onCloseConfirm);

  return (
    <>
      {confirmModal.isOpen && (
        <div
          role="presentation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-200"
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) onCloseConfirm();
          }}
        >
          <div {...confirmDialogProps} className="bg-white rounded-xl shadow-lg w-full max-w-md overflow-hidden flex flex-col max-h-[90vh] focus:outline-none">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 id={confirmTitleId} className="font-semibold text-slate-900">
                {confirmModal.item?.type === "INCOME" ? "Confirmer la réception" : "Confirmer le paiement"}
              </h3>
              <button onClick={onCloseConfirm} className="text-slate-500 hover:text-slate-600" aria-label="Fermer">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-2.5 overflow-y-auto">
              <FormField label="Libellé">
                <input
                  type="text"
                  value={confirmModal.label}
                  onChange={(e) => setConfirmModal({ ...confirmModal, label: e.target.value })}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-slate-900 font-medium"
                />
              </FormField>
              <div className="grid grid-cols-2 gap-2.5">
                <FormField label="Montant (€)">
                  <input
                    type="number"
                    step="0.01"
                    value={confirmModal.amount}
                    onChange={(e) => setConfirmModal({ ...confirmModal, amount: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-slate-900 font-bold"
                  />
                </FormField>
                <FormField label="Date effective">
                  <input
                    type="date"
                    value={confirmModal.paymentDate}
                    onChange={(e) => setConfirmModal({ ...confirmModal, paymentDate: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-slate-900"
                  />
                </FormField>
              </div>
              <FormField label="Compte impacté">
                <select
                  value={confirmModal.accountId}
                  onChange={(e) => setConfirmModal({ ...confirmModal, accountId: e.target.value })}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.type})
                    </option>
                  ))}
                </select>
              </FormField>

              <BeneficiaryAmountSelector
                people={people}
                totalAmount={Math.abs(confirmModal.amount)}
                selectedBeneficiaryAmounts={confirmModal.beneficiaryAmounts}
                onBeneficiaryAmountsChange={(beneficiaryAmounts) => setConfirmModal({ ...confirmModal, beneficiaryAmounts })}
              />

              <ProjectSelector
                projects={projects}
                value={confirmModal.projectId}
                onChange={(e) => setConfirmModal({ ...confirmModal, projectId: e.target.value })}
              />

              <AdvancedOptionsAccordion isOpen={showAdvanced} onToggle={setShowAdvanced}>
                <FormField label="Note / Commentaire">
                  <div className="relative">
                    <MessageSquare size={14} className="absolute left-3 top-3 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Note optionnelle..."
                      value={confirmModal.comments}
                      onChange={(e) => setConfirmModal({ ...confirmModal, comments: e.target.value })}
                      className="w-full p-2 pl-9 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-slate-900 text-sm"
                    />
                  </div>
                </FormField>
              </AdvancedOptionsAccordion>

              <button
                onClick={async () => {
                  if (!hasValidBeneficiaryAllocation) {
                    return;
                  }

                  // L'action affiche elle-même l'erreur ; la modale reste ouverte en cas d'échec
                  if (confirmModal.item) {
                    const result = await onTogglePaid(
                      {
                        ...confirmModal.item,
                        amount: confirmModal.amount,
                        paymentDate: confirmModal.paymentDate,
                        accountId: confirmModal.accountId,
                        beneficiaryId: validBeneficiaryAmounts[0]?.beneficiaryId || confirmModal.item.beneficiaryId,
                        beneficiaryAmounts: validBeneficiaryAmounts,
                        label: confirmModal.label,
                        comments: confirmModal.comments.trim() || undefined,
                        isWaiting: false,
                        isVariable: false,
                        projectId: confirmModal.projectId || undefined,
                      } as PaidItemDetails,
                      confirmModal.item.instanceId
                    );
                    if (!result.ok) return;
                  }
                  onCloseConfirm();
                }}
                disabled={!hasValidBeneficiaryAllocation}
                className={`w-full py-3 rounded-lg text-white font-medium shadow-sm flex items-center justify-center gap-2 ${
                  confirmModal.item?.type === "INCOME"
                    ? "bg-emerald-600 hover:opacity-90 disabled:bg-emerald-300 disabled:cursor-not-allowed"
                    : "bg-indigo-600 hover:opacity-90 disabled:bg-indigo-300 disabled:cursor-not-allowed"
                }`}
              >
                <Check size={20} /> Valider l'opération
              </button>
              {!hasValidBeneficiaryAllocation && (
                <p className="text-xs text-rose-600 font-medium">Ajoutez au moins un bénéficiaire valide pour valider l'opération.</p>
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
