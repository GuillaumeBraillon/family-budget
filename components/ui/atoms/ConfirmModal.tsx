import React from "react";
import { AlertCircle } from "lucide-react";
import { useDialog } from "../../../hooks/ui/useDialog";

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: React.ReactNode;
  /** Texte du bouton de confirmation (« Supprimer » par défaut) */
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({ isOpen, title, message, confirmLabel = "Supprimer", onConfirm, onCancel }) => {
  // Échap = Annuler ; le focus va d'abord sur « Annuler » (premier bouton), pas sur « Supprimer »
  const { titleId, dialogProps } = useDialog(isOpen, onCancel, "alertdialog");
  if (!isOpen) return null;
  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-200"
      onClick={(e) => e.stopPropagation()}
    >
      <div {...dialogProps} className="bg-white rounded-xl shadow-lg max-w-sm w-full overflow-hidden focus:outline-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center gap-3 text-red-600">
          <AlertCircle size={24} aria-hidden="true" />
          <h3 id={titleId} className="font-semibold text-slate-900">
            {title}
          </h3>
        </div>
        <div className="p-6">
          <div className="text-slate-600 mb-6 text-sm">{message}</div>
          <div className="flex gap-3 justify-end">
            <button onClick={onCancel} className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-50 text-sm">
              Annuler
            </button>
            <button onClick={onConfirm} className="px-4 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 shadow-xs text-sm">
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
