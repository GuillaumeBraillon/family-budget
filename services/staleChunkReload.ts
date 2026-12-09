/**
 * Rechargement automatique après un déploiement.
 *
 * Les vues sont chargées à la demande (`React.lazy`) depuis des fichiers `/assets/` dont le nom
 * contient un hash. Un onglet (ou la PWA) ouvert avant un déploiement garde l'ancien `index-….js`,
 * qui demande des fichiers supprimés par le déploiement : « Failed to fetch dynamically imported
 * module ». Vite signale cet échec par l'événement `vite:preloadError` ; on recharge alors la page
 * pour récupérer la nouvelle version.
 *
 * Garde-fou : un seul rechargement par fenêtre de `RELOAD_GUARD_MS`. Si le fichier manque encore
 * juste après (vrai problème de déploiement, réseau coupé), l'erreur suit son cours normal
 * (ErrorBoundary de la vue) au lieu de recharger en boucle.
 */

export const RELOAD_GUARD_KEY = "budget:stale-chunk-reload-at";
export const RELOAD_GUARD_MS = 10_000;

interface ReloadDeps {
  storage: Pick<Storage, "getItem" | "setItem">;
  reload: () => void;
  now: () => number;
}

/**
 * Recharge la page si aucun rechargement de ce type n'a eu lieu récemment.
 * @returns vrai si un rechargement a été lancé
 */
export const reloadOnceForStaleChunk = ({ storage, reload, now }: ReloadDeps): boolean => {
  try {
    const last = Number(storage.getItem(RELOAD_GUARD_KEY) ?? 0);
    if (Number.isFinite(last) && now() - last < RELOAD_GUARD_MS) return false;
    storage.setItem(RELOAD_GUARD_KEY, String(now()));
  } catch {
    // sessionStorage indisponible (navigation privée stricte) : pas de garde-fou, donc pas de rechargement
    return false;
  }
  reload();
  return true;
};

/** Branche le rechargement sur l'événement `vite:preloadError` (appelé une fois dans `index.tsx`) */
export const installStaleChunkReload = (): void => {
  window.addEventListener("vite:preloadError", () => {
    reloadOnceForStaleChunk({ storage: window.sessionStorage, reload: () => window.location.reload(), now: Date.now });
  });
};
