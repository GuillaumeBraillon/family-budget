/**
 * Contrat commun des actions exposées par `useBudget().actions` (audit P2-5).
 *
 * Une action ne lève jamais d'exception. En cas d'échec, elle signale elle-même l'erreur
 * (modale d'erreur via `useError().showError`, avec un contexte lisible) puis renvoie
 * `{ ok: false, error }` ; en cas de succès, `{ ok: true, data }`. Un composant n'a donc ni
 * `try/catch` ni message à afficher : il teste `ok` seulement s'il doit réagir à l'échec
 * (par exemple garder un formulaire ouvert).
 *
 * L'écran d'erreur plein écran est réservé à l'échec du chargement initial (P2-4).
 */
import { formatDatabaseError } from "../../services/errorFormatter";

export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: Error };

/** Affiche une erreur d'action à l'utilisateur (`showError` du contexte d'erreurs). */
export type ReportError = (error: Error, context: string) => void;

const rawMessageOf = (err: unknown): string => {
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err && typeof err.message === "string") return err.message;
  return "";
};

/** Convertit une erreur quelconque (PostgREST, réseau, validation) en `Error` au message lisible. */
export const toUserError = (err: unknown): Error => {
  const raw = rawMessageOf(err);
  const error = new Error(raw ? formatDatabaseError(raw) : "Erreur inconnue");
  if (err instanceof Error && err.stack) error.stack = err.stack;
  return error;
};

/** Lève l'erreur d'une réponse `{ error }` des services, sinon renvoie la réponse telle quelle. */
export const throwIfApiError = <R extends { error?: unknown }>(response: R): R => {
  if (response.error) throw toUserError(response.error);
  return response;
};

/**
 * Exécute une action : renvoie `{ ok: true, data }` ou, si elle échoue, signale l'erreur
 * (`report`) et renvoie `{ ok: false, error }`. `onError` s'exécute avant le signalement
 * (rollback d'une mise à jour optimiste, par exemple).
 */
export const runAction = async <T>(context: string, report: ReportError, run: () => Promise<T>, onError?: () => void): Promise<ActionResult<T>> => {
  try {
    return { ok: true, data: await run() };
  } catch (err) {
    const error = toUserError(err);
    onError?.();
    report(error, context);
    return { ok: false, error };
  }
};
