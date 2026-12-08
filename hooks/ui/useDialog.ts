/**
 * Comportement accessible des fenêtres modales (audit P2-13).
 *
 * - `role="dialog"` (ou `alertdialog`), `aria-modal` et `aria-labelledby` vers le titre ;
 * - à l'ouverture, le focus va dans la fenêtre (le champ `autoFocus` s'il y en a un, sinon le
 *   premier élément focusable) ; à la fermeture, il revient à l'élément qui l'avait ;
 * - Tab / Maj+Tab restent dans la fenêtre ;
 * - Échap ferme la fenêtre (si `onClose` est fourni).
 *
 * Les fenêtres peuvent s'empiler (confirmation au-dessus d'un formulaire, modale d'erreur au-dessus
 * de tout) : seule la plus récente réagit au clavier.
 */
import { useEffect, useId, useRef } from "react";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/** Fenêtres ouvertes, de la plus ancienne à la plus récente. */
const openDialogs: symbol[] = [];

export const getFocusableElements = (container: HTMLElement): HTMLElement[] =>
  Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getAttribute("aria-hidden") !== "true");

export const useDialog = <T extends HTMLElement = HTMLDivElement>(isOpen: boolean, onClose?: () => void, role: "dialog" | "alertdialog" = "dialog") => {
  const ref = useRef<T>(null);
  const titleId = useId();

  // Dernière version de onClose, sans relancer l'effet (souvent une fonction recréée à chaque rendu)
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const id = Symbol("dialog");
    openDialogs.push(id);
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const container = ref.current;
    if (container && !container.contains(document.activeElement)) {
      (getFocusableElements(container)[0] ?? container).focus();
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (openDialogs.at(-1) !== id) return;
      const dialog = ref.current;
      if (!dialog) return;

      if (event.key === "Escape") {
        if (!onCloseRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const focusables = getFocusableElements(dialog);
      const first = focusables[0];
      const last = focusables.at(-1);
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const index = openDialogs.indexOf(id);
      if (index !== -1) openDialogs.splice(index, 1);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [isOpen]);

  return {
    titleId,
    dialogProps: { ref, role, "aria-modal": true, "aria-labelledby": titleId, tabIndex: -1 } as const,
  };
};
