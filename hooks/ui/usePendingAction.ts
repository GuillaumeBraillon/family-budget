import { useCallback, useRef, useState } from "react";
import type { ActionResult } from "../budget/actionResult";

/**
 * Envoi d'un formulaire vers une action de `useBudget`.
 *
 * - `run` ignore un second appel tant que le premier n'est pas terminé (double clic) ;
 * - `run` renvoie `true` si l'enregistrement a réussi : le formulaire ne se ferme que dans ce cas,
 *   l'action ayant déjà affiché l'erreur dans le cas contraire ;
 * - `isPending` sert à désactiver le bouton.
 */
export const usePendingAction = () => {
  const pendingRef = useRef(false);
  const [isPending, setIsPending] = useState(false);

  const run = useCallback(async (action: () => Promise<ActionResult<unknown>>): Promise<boolean> => {
    if (pendingRef.current) return false;
    pendingRef.current = true;
    setIsPending(true);
    try {
      return (await action()).ok;
    } finally {
      pendingRef.current = false;
      setIsPending(false);
    }
  }, []);

  return { isPending, run };
};
