import type React from "react";

/**
 * Gestionnaire `onKeyDown` pour un élément non natif utilisé comme bouton (`role="button"`,
 * `role="checkbox"`…) : Entrée et Espace l'activent, comme un vrai bouton (audit P2-14).
 */
export const onActivationKey =
  (activate: () => void) =>
  (event: React.KeyboardEvent): void => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    activate();
  };
