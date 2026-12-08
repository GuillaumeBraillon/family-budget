import { useState, useEffect } from "react";

// Type pour l'événement PWA beforeinstallprompt
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Hook de gestion de l'installation PWA (Progressive Web App).
 *
 * @description
 * Écoute l'événement `beforeinstallprompt` du navigateur et permet de déclencher
 * manuellement l'installation de l'application comme PWA. Gère l'état d'installabilité
 * et fournit une action pour afficher le prompt d'installation.
 *
 * @returns {Object} État et actions PWA
 * @returns {boolean} isInstallable - True si l'app peut être installée
 * @returns {Function} promptInstall - Déclenche le prompt d'installation
 *
 * @example
 * ```tsx
 * const { isInstallable, promptInstall } = usePWAInstall();
 *
 * return (
 *   <>
 *     {isInstallable && (
 *       <button onClick={promptInstall}>
 *         Installer l'application
 *       </button>
 *     )}
 *   </>
 * );
 * ```
 */
export const usePWAInstall = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstallable, setIsInstallable] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      // Empêcher Chrome d'afficher la bannière automatiquement
      e.preventDefault();
      // Stocker l'événement pour le déclencher plus tard
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsInstallable(true);
    };

    // Application installée (via notre bouton ou le menu du navigateur) : masquer le bouton
    const installedHandler = () => {
      setDeferredPrompt(null);
      setIsInstallable(false);
    };

    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", installedHandler);

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installedHandler);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return;

    // Afficher l'invite d'installation
    await deferredPrompt.prompt();

    // Attendre la réponse de l'utilisateur
    await deferredPrompt.userChoice;

    // Un événement beforeinstallprompt ne peut servir qu'une fois : le navigateur
    // en émettra un nouveau si l'installation redevient possible (refus inclus)
    setDeferredPrompt(null);
    setIsInstallable(false);
  };

  return { isInstallable, install };
};
