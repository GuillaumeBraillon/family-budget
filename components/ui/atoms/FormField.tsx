/**
 * @file Wrapper de champ de formulaire réutilisable
 * @description Composant générique pour afficher un label + input avec style cohérent.
 * Élimine la duplication du composant FormField défini localement dans PlannerModals.
 *
 * @design
 * - Label uppercase, small, medium weight, slate-500
 * - Espacement vertical minimal (space-y-1)
 * - Le `<label>` entoure le champ, ce qui les relie : un seul champ de saisie par FormField
 *
 * @usage
 * ```tsx
 * <FormField label="Libellé">
 *   <input type="text" ... />
 * </FormField>
 *
 * <FormField label="Compte">
 *   <select ...>...</select>
 * </FormField>
 * ```
 */
import React, { ReactNode } from "react";

interface FormFieldProps {
  label: string;
  children: ReactNode;
  className?: string;
  required?: boolean;
}

/**
 * Wrapper générique pour champ de formulaire avec label.
 *
 * @description
 * Composant simple mais essentiel pour maintenir la cohérence visuelle
 * des formulaires. Fournit un label standardisé au-dessus de n'importe
 * quel champ unique (text, number, select).
 *
 * **Pattern de réutilisation :**
 * - Actuellement défini localement dans PlannerModals
 * - Peut être utilisé dans tous les formulaires
 * - Remplace les `<div><label>...</label>{children}</div>` répétés
 *
 * **Design System :**
 * - Label : `text-xs font-medium text-slate-500 uppercase`
 * - Container : `space-y-1` (espacement minimal 4px)
 * - Support required indicator optionnel
 *
 * @param {string} label - Texte du label (sera uppercase)
 * @param {ReactNode} children - Un seul champ de saisie
 * @param {string} [className] - Classes CSS additionnelles pour le container
 * @param {boolean} [required] - Si true, affiche un astérisque rouge
 *
 * @example
 * ```tsx
 * // Input texte simple
 * <FormField label="Libellé" required>
 *   <input type="text" value={label} onChange={...} />
 * </FormField>
 *
 * // Select
 * <FormField label="Compte">
 *   <select value={accountId} onChange={...}>
 *     <option value="1">Compte courant</option>
 *   </select>
 * </FormField>
 * ```
 */
export const FormField: React.FC<FormFieldProps> = ({ label, children, className = "", required = false }) => {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="text-xs font-medium text-slate-500 uppercase block">
        {label}
        {required && <span className="text-rose-500 ml-0.5">*</span>}
      </span>
      {children}
    </label>
  );
};
