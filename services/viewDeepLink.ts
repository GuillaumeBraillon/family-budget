/**
 * @file Lien direct vers une vue (`/?vue=a-valider`)
 * @description La connexion Google renvoie vers l'origine de l'application, sans le paramètre de
 * la page demandée. Au démarrage, `captureViewFromUrl` retient donc la vue demandée dans le
 * sessionStorage de l'onglet (et retire le paramètre de l'adresse) ; une fois l'utilisateur
 * connecté et approuvé, la navigation l'ouvre (`readPendingView`) puis l'oublie (`clearPendingView`).
 */
import { VIEW_ORDER, VIEW_URL_SLUGS, type ViewState } from "../constants/navigation";

const URL_PARAM = "vue";
const STORAGE_KEY = "family-budget:pending-view";

const isViewState = (value: string | null): value is ViewState => !!value && VIEW_ORDER.some((view) => view === value);

/** Retient la vue demandée par l'adresse et retire le paramètre (à appeler une fois au démarrage) */
export const captureViewFromUrl = (win: Window = window): void => {
  try {
    const url = new URL(win.location.href);
    const slug = url.searchParams.get(URL_PARAM);
    if (slug === null) return;
    const view = VIEW_URL_SLUGS[slug];
    if (view) win.sessionStorage.setItem(STORAGE_KEY, view);
    url.searchParams.delete(URL_PARAM);
    win.history.replaceState(win.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // sessionStorage indisponible (navigation privée stricte) : le lien ouvre simplement l'accueil
  }
};

/** Vue demandée par un lien direct, si elle existe */
export const readPendingView = (win: Window = window): ViewState | null => {
  try {
    const view = win.sessionStorage.getItem(STORAGE_KEY);
    return isViewState(view) ? view : null;
  } catch {
    return null;
  }
};

export const clearPendingView = (win: Window = window): void => {
  try {
    win.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // rien à oublier
  }
};
