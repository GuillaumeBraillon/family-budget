/**
 * @file Hook des actions CRUD avec gestion automatique du rechargement
 * @description Centralise toutes les actions de création/modification/suppression des entités
 * budgétaires avec un pattern HOF (Higher-Order Function) pour le rechargement automatique
 * des données après chaque mutation.
 *
 * @architecture
 * **Principes appliqués :**
 * - **Composition fonctionnelle** : `wrap` comme HOF
 * - **DRY (Don't Repeat Yourself)** : Logique de reload factorisée
 * - **Contrat d'erreur unique** (`actionResult.ts`) : jamais d'exception, erreur signalée puis
 *   renvoyée sous la forme `{ ok: false, error }`
 *
 * **Pattern wrapper :**
 * ```
 * API Function → wrap → Decorated Function
 *    ↓              ↓            ↓
 * apiUpsertConfig → [erreur ? signalée : reload] → upsertConfig (exposé, renvoie ActionResult)
 * ```
 *
 * @dependencies
 * - services/api : Toutes les fonctions CRUD Supabase
 * - hooks/budget/actionResult : contrat `ActionResult` et formatage des erreurs
 */
import { useMemo } from "react";
import { runAction, throwIfApiError, type ActionResult, type ReportError } from "./actionResult";
import {
  apiToggleUserAuthorization,
  apiUpdateUserNotes,
  apiDeleteAuthorizedUser,
  apiUpsertConfig,
  apiDeleteConfig,
  apiUpsertIncome,
  apiDeleteIncome,
  apiUpsertCategory,
  apiDeleteCategory,
  apiUpsertPerson,
  apiDeletePerson,
  apiUpsertAccount,
  apiSetAccountBalance,
  apiDeleteAccount,
  apiUpsertLabel,
  apiDeleteLabel,
  apiImportLabels,
  apiImportVirLabels,
  apiUpsertProject,
  apiDeleteProject,
  apiUpdateUserReviewSettings,
  apiRequestOperationReviews,
  apiCancelOperationReview,
  apiAnswerOperationReview,
  apiReassignPaidItem,
  apiResolveOperationReview,
  apiConfirmOperationReview,
} from "../../services/api";

/**
 * Hook des actions CRUD avec rechargement automatique.
 *
 * @description
 * Chaque fonction API est enveloppée par `wrap` : appel, vérification de `error`, rechargement
 * silencieux des données après succès. En cas d'échec, l'erreur est signalée par `reportError`
 * (modale d'erreur) avec le contexte donné, et l'action renvoie `{ ok: false, error }` sans lever
 * d'exception. En cas de succès, elle renvoie `{ ok: true, data }`, où `data` est la réponse
 * de l'API (par exemple `{ count }` pour les imports de libellés).
 *
 * Les actions sont stables d'un rendu à l'autre (P2-3) tant que `loadData` et `reportError` le
 * sont : `useBudget` passe des fonctions mémoïsées.
 *
 * @param loadData - Rechargement des données (appelé en mode silencieux après chaque succès)
 * @param reportError - Affichage d'une erreur d'action (modale)
 *
 * @example
 * ```tsx
 * const result = await actions.deletePerson("p1");
 * if (!result.ok) return; // l'erreur a déjà été affichée
 * ```
 */
export const useBudgetActions = (loadData: (silent?: boolean) => Promise<void>, reportError: ReportError) =>
  useMemo(() => {
    const wrap =
      <Args extends unknown[], R extends { error?: unknown }>(apiFunction: (...args: Args) => Promise<R>, context: string) =>
      (...args: Args): Promise<ActionResult<R>> =>
        runAction(context, reportError, async () => {
          const response = throwIfApiError(await apiFunction(...args));
          await loadData(true);
          return response;
        });

    return {
      // Utilisateurs autorisés
      toggleUserAuthorization: wrap(apiToggleUserAuthorization, "Autorisation d'un utilisateur"),
      updateUserNotes: wrap(apiUpdateUserNotes, "Notes d'un utilisateur"),
      deleteAuthorizedUser: wrap(apiDeleteAuthorizedUser, "Suppression d'un utilisateur"),

      // Dépenses récurrentes
      upsertConfig: wrap(apiUpsertConfig, "Enregistrement d'une dépense récurrente"),
      deleteConfig: wrap(apiDeleteConfig, "Suppression d'une dépense récurrente"),

      // Revenus récurrents
      upsertIncome: wrap(apiUpsertIncome, "Enregistrement d'un revenu récurrent"),
      deleteIncome: wrap(apiDeleteIncome, "Suppression d'un revenu récurrent"),

      // Catégories
      upsertCategory: wrap(apiUpsertCategory, "Enregistrement des catégories"),
      deleteCategory: wrap(apiDeleteCategory, "Suppression d'une catégorie"),

      // Personnes
      upsertPerson: wrap(apiUpsertPerson, "Enregistrement d'une personne"),
      deletePerson: wrap(apiDeletePerson, "Suppression d'une personne"),

      // Comptes (le solde n'est écrit qu'à la création ; régularisation par RPC réservée aux admins)
      upsertAccount: wrap(apiUpsertAccount, "Enregistrement d'un compte"),
      setAccountBalance: wrap(apiSetAccountBalance, "Régularisation d'un solde"),
      deleteAccount: wrap(apiDeleteAccount, "Suppression d'un compte"),

      // Libellés
      upsertLabel: wrap(apiUpsertLabel, "Enregistrement d'un libellé"),
      deleteLabel: wrap(apiDeleteLabel, "Suppression d'un libellé"),
      importLabels: wrap(apiImportLabels, "Import des libellés CB"),
      importVirLabels: wrap(apiImportVirLabels, "Import des libellés VIR"),

      // Projets
      upsertProject: wrap(apiUpsertProject, "Enregistrement d'un projet"),
      deleteProject: wrap(apiDeleteProject, "Suppression d'un projet"),

      // Validation des opérations par la personne concernée
      updateUserReviewSettings: wrap(apiUpdateUserReviewSettings, "Validation des opérations d'un utilisateur"),
      requestOperationReviews: wrap(apiRequestOperationReviews, "Demande de validation"),
      cancelOperationReview: wrap(apiCancelOperationReview, "Retrait d'une demande de validation"),
      answerOperationReview: wrap(apiAnswerOperationReview, "Réponse à une validation"),
      reassignPaidItem: wrap(apiReassignPaidItem, "Réaffectation d'une opération"),
      resolveOperationReview: wrap(apiResolveOperationReview, "Réponse traitée"),
      confirmOperationReview: wrap(apiConfirmOperationReview, "Retrait d'une opération à valider"),
    };
  }, [loadData, reportError]);
