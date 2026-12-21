import React from "react";
import { X } from "lucide-react";
import { useDialog } from "../../hooks/ui/useDialog";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}

/**
 * Molécule de modale standardisée pour toute l'application.
 * Accessible (P2-13) : rôle dialog, titre annoncé, Échap pour fermer, focus piégé puis restitué.
 */
export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children, footer, maxWidth = "max-w-md" }) => {
  const { titleId, dialogProps } = useDialog(isOpen, onClose);
  if (!isOpen) return null;

  return (
    // Clic sur le fond (et seulement sur le fond) : fermeture. Aucun clic dans la modale ne remonte
    // aux composants parents (la modale peut être rendue dans une ligne cliquable).
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-200"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div {...dialogProps} className={`bg-white rounded-xl shadow-lg w-full ${maxWidth} overflow-hidden flex flex-col max-h-[90vh] focus:outline-hidden`}>
        <div className="px-3 py-3 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <h3 id={titleId} className="font-semibold text-slate-900">
            {title}
          </h3>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-700 transition-colors" aria-label="Fermer">
            <X size={20} />
          </button>
        </div>

        <div className="p-3 overflow-y-auto">{children}</div>

        {footer && <div className="p-2 border-t border-slate-100 bg-slate-50">{footer}</div>}
      </div>
    </div>
  );
};
