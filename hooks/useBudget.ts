/**
 * @file Hook central de gestion de l'état global des finances (refactorisé)
 * @description Hook orchestrateur qui coordonne l'état budgétaire global avec délégation
 * des responsabilités aux hooks spécialisés. Applique le principe de composition pour
 * une architecture modulaire et maintenable.
 *
 * @architecture
 * **Refactorisation Atomic Design :**
 * - `useBudget` (orchestrateur) : Gestion d'état + coordination
 * - `useBudgetBalances` : affichage optimiste des soldes (les soldes réels sont ajustés par la base)
 * - `useBudgetActions` (actions CRUD) : Opérations DB wrappées
 *
 * **Principes appliqués :**
 * - **SRP (Single Responsibility)** : Chaque hook a une responsabilité unique
 * - **Composition over Inheritance** : Assemblage de hooks spécialisés
 * - **DRY** : Logique factorisée dans des modules réutilisables
 * - **Optimistic Updates** : UI réactive avec mise à jour immédiate
 *
 * **Flux de données :**
 * ```
 * App.tsx → useBudget (état global)
 *             ↓
 *       ┌─────┴──────┐
 *       ↓            ↓
 * useBudgetBalances  useBudgetActions
 * (soldes)           (CRUD)
 * ```
 *
 * @dependencies
 * - hooks/budget/useBudgetBalances : Calcul et affichage optimiste des soldes
 * - hooks/budget/useBudgetActions : Actions CRUD avec reload
 * - services/api : fetchInitialData, apiSetPaidStatus, apiUpdateSettings, etc.
 * - services/supabase : Configuration et vérification
 * - services/logger : Traçage des opérations
 */
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { sanitizeOperationsSorting as sanitizeSorting } from "./sorting/sanitizeOperationsSorting";
import {
  Account,
  ExpenseConfig,
  IncomeConfig,
  CategoryDef,
  Person,
  PaidItemDetails,
  AppSettings,
  Transfer,
  VariableTransaction,
  SavedLabel,
  AccountType,
  PlannedItem,
  AuthorizedUser,
  Project,
  OperationReview,
} from "../types";
import { useBudgetBalances, getPaidItemBalanceDeltas } from "./budget/useBudgetBalances";
import { logger } from "../services/logger";
import { createDefaultAppSettings } from "../constants/settings";
import { useBudgetActions } from "./budget/useBudgetActions";
import { runAction, throwIfApiError, toUserError, type ActionResult, type ReportError } from "./budget/actionResult";
import {
  fetchInitialData,
  apiSetPaidStatus,
  apiUpdateSettings,
  apiUpsertTransfer,
  apiDeleteTransfer,
  apiUpsertVariableTransaction,
  apiDeleteVariableTransaction,
  apiUpsertLabel,
} from "../services/api";
import { isSupabaseConfigured } from "../services/supabase";
import type { BankImportPayload, BankImportSummary } from "../services/bankCsvImport";

/** Nombre d'enregistrements envoyés en parallèle pendant l'import d'un relevé */
const IMPORT_CONCURRENCY = 4;

/**
 * Libellés par défaut suggérés pour les transactions d'épargne.
 * Utilisés si aucun libellé personnalisé n'est défini en base.
 */
const DEFAULT_SAVINGS_LABELS = ["Virement mensuel", "Épargne automatique", "Intérêts", "Retrait", "Apport exceptionnel", "Régularisation"];

/**
 * Libellés par défaut suggérés pour les transactions variables (dépenses courantes).
 * Utilisés si aucun libellé personnalisé n'est défini en base.
 */
const DEFAULT_VARIABLE_LABELS = ["Courses Alimentaires", "Essence / Carburant", "Restaurant", "Pharmacie", "Loisirs", "Shopping"];

/**
 * Hook central orchestrateur de l'état budgétaire global.
 *
 * @description
 * **REFACTORISATION CLEAN CODE :**
 * Ce hook a été refactorisé pour appliquer les principes SOLID :
 * - Logique des soldes → `useBudgetBalances`
 * - Actions CRUD → `useBudgetActions`
 * - Orchestration d'état → `useBudget` (ce hook)
 *
 * **Responsabilités :**
 * - Chargement initial des données depuis Supabase
 * - Gestion de l'état global centralisé
 * - Coordination des hooks spécialisés
 * - Actions spécifiques (setPaidStatus, moveItem, updateSettings)
 * - Détection de base vide (première utilisation)
 *
 * **Architecture :**
 * ```
 * useBudget (200L)
 *   ├─ État : budgetData (comptes, configs, catégories, etc.)
 *   ├─ Chargement : loadData + fetchInitialData
 *   ├─ Délégation : useBudgetBalances + useBudgetActions
 *   └─ Actions spécifiques : setPaidStatus, moveItem, transfers, variables
 * ```
 *
 * @returns {Object} État budgétaire et actions
 * @returns {Account[]} accounts - Liste des comptes bancaires
 * @returns {ExpenseConfig[]} configs - Modèles de dépenses récurrentes
 * @returns {IncomeConfig[]} incomeConfigs - Modèles de revenus récurrents
 * @returns {CategoryDef[]} categories - Définitions des catégories
 * @returns {Person[]} people - Liste des bénéficiaires/membres
 * @returns {Record<string, PaidItemDetails>} paidItems - Pointages mensuels
 * @returns {AppSettings} settings - Paramètres globaux (budgets, périodes)
 * @returns {Transfer[]} transfers - Virements internes
 * @returns {VariableTransaction[]} variableTransactions - Transactions variables
 * @returns {SavedLabel[]} savedLabels - Libellés sauvegardés
 * @returns {AuthorizedUser[]} authorizedUsers - Whitelist utilisateurs
 * @returns {boolean} loading - Indicateur de chargement
 * @returns {string | null} error - Message d'erreur utilisateur
 * @returns {boolean} isDbEmpty - Base vide (première utilisation)
 * @returns {Object} actions - Toutes les actions disponibles
 *
 * @example
 * ```tsx
 * const { showError } = useError();
 * const { accounts, configs, loading, actions } = useBudget(showError);
 *
 * // Chaque action renvoie { ok, data } ou { ok: false, error } (erreur déjà affichée)
 * const result = await actions.upsertConfig(config);
 * if (!result.ok) return;
 *
 * // Actions spécifiques (logique complexe)
 * await actions.setPaidStatus(details, instanceId);
 * await actions.moveItem(item, position);
 * ```
 */
export const useBudget = (reportError: ReportError) => {
  // Signalement des erreurs d'action (modale). Lu via une ref : les actions restent stables même si
  // l'appelant passe une nouvelle fonction à chaque rendu.
  const reportErrorRef = useRef(reportError);
  useEffect(() => {
    reportErrorRef.current = reportError;
  }, [reportError]);
  const report = useCallback<ReportError>((error, context) => reportErrorRef.current(error, context), []);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDbEmpty, setIsDbEmpty] = useState(false);

  const [budgetData, setBudgetData] = useState({
    accounts: [] as Account[],
    configs: [] as ExpenseConfig[],
    incomeConfigs: [] as IncomeConfig[],
    categories: [] as CategoryDef[],
    people: [] as Person[],
    paidItems: {} as Record<string, PaidItemDetails>,
    settings: createDefaultAppSettings(),
    transfers: [] as Transfer[],
    variableTransactions: [] as VariableTransaction[],
    savedLabels: [] as SavedLabel[],
    authorizedUsers: [] as AuthorizedUser[],
    projects: [] as Project[],
    operationReviews: [] as OperationReview[],
  });

  // Ref pour accéder aux données actuelles dans les fonctions async sans stale closures
  const budgetDataRef = useRef(budgetData);
  useEffect(() => {
    budgetDataRef.current = budgetData;
  }, [budgetData]);

  // --- CHARGEMENT INITIAL DES DONNÉES ---

  /**
   * Charge toutes les données budgétaires depuis Supabase.
   *
   * @description
   * Fonction centrale de récupération des données. Exécute un appel parallèle via `fetchInitialData`
   * pour charger tous les types d'entités (comptes, opérations, catégories, etc.).
   *
   * **Comportement :**
   * - Mode normal (`silent=false`) : Affiche le loader pendant le chargement
   * - Mode silencieux (`silent=true`) : Recharge en arrière-plan sans loader (utilisé après mutations)
   * - Détecte une base vide si aucune personne ni compte (première utilisation)
   * - Gestion centralisée des erreurs avec messages utilisateur
   * - Seule la réponse du dernier appel est appliquée : si deux rechargements se chevauchent
   *   (deux mutations rapprochées), un instantané plus ancien n'écrase jamais le plus récent
   *
   * @param {boolean} [silent=false] - Si true, ne modifie pas l'état `isLoading` (rechargement discret)
   *
   * @example
   * ```tsx
   * // Rechargement complet avec loader
   * await loadData();
   *
   * // Rechargement silencieux après mutation
   * await loadData(true);
   * ```
   */
  const loadSeqRef = useRef(0);
  const loadData = useCallback(
    async (silent = false) => {
      if (!isSupabaseConfigured()) {
        setIsLoading(false);
        return;
      }

      const seq = ++loadSeqRef.current;
      try {
        if (!silent) setIsLoading(true);
        setErrorMessage(null);
        const res = await fetchInitialData();
        // Un rechargement plus récent a été lancé entre-temps : sa réponse fait foi.
        if (seq !== loadSeqRef.current) return;

        setIsDbEmpty(res.people.length === 0 && res.accounts.length === 0);

        setBudgetData({
          accounts: res.accounts,
          configs: res.configs,
          incomeConfigs: res.incomeConfigs,
          categories: res.categories,
          people: res.people,
          paidItems: res.paidItems,
          settings: res.settings,
          transfers: res.transfers,
          variableTransactions: res.variableTransactions,
          savedLabels: res.savedLabels,
          authorizedUsers: res.authorizedUsers ?? [],
          projects: res.projects ?? [],
          operationReviews: res.operationReviews ?? [],
        });
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        const error = toUserError(err);
        // Écran d'erreur global seulement pour le chargement initial (avec loader) ; un rechargement
        // silencieux après une mutation qui échoue est signalé sans remplacer l'interface (P2-4).
        if (silent) report(error, "Rechargement des données");
        else setErrorMessage(error.message || "Erreur lors du chargement des données");
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [report]
  );

  // Chargement initial, une seule fois (StrictMode monte deux fois les effets en développement)
  const loadDataCalledRef = useRef(false);
  useEffect(() => {
    if (loadDataCalledRef.current) return;
    loadDataCalledRef.current = true;
    // Synchronisation avec un système externe (Supabase) : c'est le rôle d'un effet. loadData met à
    // jour l'état ; sans Supabase configuré, il le fait de façon synchrone (fin du chargement).
    void loadData();
  }, [loadData]);

  // --- HOOKS SPÉCIALISÉS (DÉLÉGATION DE RESPONSABILITÉS) ---

  // Affichage optimiste des soldes (la base ajuste les soldes réels via des triggers)
  const { applyOptimisticDeltas, refreshAccountBalances } = useBudgetBalances(setBudgetData);

  // Actions CRUD : erreur signalée puis renvoyée, rechargement silencieux après succès
  const crudActions = useBudgetActions(loadData, report);

  // Nettoyage du tri manuel avant écriture (hooks/sorting/sanitizeOperationsSorting.ts)
  const sanitizeOperationsSorting = useCallback((sorting: string[]): string[] => {
    const { configs, incomeConfigs } = budgetDataRef.current;
    return sanitizeSorting(sorting, new Set<string>([...configs.map((c) => c.id), ...incomeConfigs.map((i) => i.id)]));
  }, []);

  // --- ACTIONS SPÉCIFIQUES (NON DÉLÉGUÉES) ---
  // Toutes suivent le contrat de hooks/budget/actionResult.ts : jamais d'exception, erreur signalée
  // (modale) et renvoyée sous la forme `{ ok: false, error }`. Elles sont stables (useCallback) :
  // l'état courant est lu via `budgetDataRef`.

  /**
   * Écriture secondaire (tri, libellé enregistré) faite après l'opération principale. Celle-ci est déjà
   * en base : un échec est signalé à part et ne la fait pas passer pour non enregistrée (audit M3).
   * @returns `true` si l'écriture a réussi
   */
  const runSecondaryWrite = useCallback(
    async (context: string, run: () => Promise<void>): Promise<boolean> => (await runAction(`Opération enregistrée. ${context}`, report, run)).ok,
    [report]
  );

  /**
   * Enregistre les paramètres modifiés (et eux seuls) après une mise à jour optimiste ; en cas d'échec, recharge les
   * données (retour à l'état de la base) et signale l'erreur.
   */
  const persistSettingsOptimistically = useCallback(
    (changes: Partial<AppSettings>, context: string): Promise<ActionResult> => {
      setBudgetData((prev) => ({ ...prev, settings: { ...prev.settings, ...changes } }));
      return runAction(
        context,
        report,
        async () => {
          throwIfApiError(await apiUpdateSettings(changes));
        },
        () => void loadData(true)
      );
    },
    [loadData, report]
  );

  /** Met à jour le tri manuel des opérations (ordre complet des instance_ids). */
  const updateOperationsSorting = useCallback(
    (newSorting: string[]) => persistSettingsOptimistically({ operations_sorting: sanitizeOperationsSorting(newSorting) }, "Mise à jour du tri des opérations"),
    [persistSettingsOptimistically, sanitizeOperationsSorting]
  );

  /** Met à jour le tri manuel des comptes (Configuration > Comptes). */
  const updateAccountsSorting = useCallback(
    (newSorting: string[]) => persistSettingsOptimistically({ accounts_sorting: newSorting }, "Mise à jour du tri des comptes"),
    [persistSettingsOptimistically]
  );

  /** Met à jour le tri manuel de la vue Comptes (virements et opérations directes sur épargne). */
  const updateTransfersSorting = useCallback(
    (newSorting: string[]) => persistSettingsOptimistically({ transfers_sorting: newSorting }, "Mise à jour du tri des virements"),
    [persistSettingsOptimistically]
  );

  /** Enregistre des paramètres globaux (budgets, période…) : ne passer que ceux qui changent. */
  const updateSettings = useCallback(
    (changes: Partial<AppSettings>) => persistSettingsOptimistically(changes, "Mise à jour des paramètres"),
    [persistSettingsOptimistically]
  );

  /**
   * Pointe ou dépointe une opération récurrente pour un mois donné.
   *
   * @description
   * Le solde du compte est ajusté par la base (trigger sur paid_items), dans la même transaction.
   *
   * **Workflow :**
   * 1. Mise à jour optimiste de l'UI (pointage et solde affiché, rien n'est écrit)
   * 2. Persistance en base via API (RPC atomique ; le trigger ajuste le solde)
   * 3. En cas d'échec : rechargement (retour à l'état de la base), erreur signalée, `{ ok: false }`
   * 4. Tri manuel : un échec est signalé à part, le pointage reste acquis
   * 5. Relecture des soldes réels en base
   *
   * Impact sur le solde : `services/balanceImpact.ts`, comme les triggers de la base.
   *
   * @param details - Détails du pointage (null pour dépointer)
   * @param instanceId - Identifiant de l'instance mensuelle (format : "configId-YYYY-MM")
   */
  const setPaidStatus = useCallback(
    async (details: PaidItemDetails | null, instanceId: string): Promise<ActionResult> => {
      const oldItem = budgetDataRef.current.paidItems[instanceId];
      const previousSorting = budgetDataRef.current.settings.operations_sorting || [];

      // Un nouveau pointage est ajouté en tête du tri manuel
      let newSorting = previousSorting;
      if (details && !oldItem && !newSorting.includes(instanceId)) {
        newSorting = [instanceId, ...newSorting];
      }
      newSorting = sanitizeOperationsSorting(newSorting);

      // 1. Mise à jour optimiste de l'UI (pointage + solde affiché, rien n'est écrit ici)
      setBudgetData((prev) => {
        const nextPaid = { ...prev.paidItems };
        if (!details) delete nextPaid[instanceId];
        else nextPaid[instanceId] = details;
        return { ...prev, paidItems: nextPaid, settings: { ...prev.settings, operations_sorting: newSorting } };
      });
      applyOptimisticDeltas(getPaidItemBalanceDeltas(oldItem, details));

      // 2. Appels API : la base ajuste le solde du compte dans la même transaction (trigger)
      const result = await runAction(
        details ? "Pointage d'une opération" : "Annulation d'un pointage",
        report,
        async () => {
          throwIfApiError(await apiSetPaidStatus(details, instanceId));
        },
        () => void loadData(true)
      );
      if (!result.ok) return result;

      // 4. Tri manuel ; en cas d'échec, rechargement complet (le tri affiché n'est pas celui de la base)
      if (newSorting.join() !== previousSorting.join()) {
        const sorted = await runSecondaryWrite("Mise à jour du tri", async () => {
          throwIfApiError(await apiUpdateSettings({ operations_sorting: newSorting }));
        });
        if (!sorted) {
          await loadData(true);
          return result;
        }
      }

      // 5. Soldes réels relus en base. Le pointage est déjà enregistré : un échec ici n'est pas bloquant
      try {
        await refreshAccountBalances();
      } catch (err) {
        logger.warn("Relecture des soldes impossible après pointage", err);
      }
      return result;
    },
    [applyOptimisticDeltas, loadData, refreshAccountBalances, report, runSecondaryWrite, sanitizeOperationsSorting]
  );

  /**
   * Déplace une opération dans l'ordre d'affichage manuel.
   * Persiste des instanceId (par mois) pour éviter les collisions inter-mois
   * sur les opérations récurrentes.
   */
  const moveItem = useCallback(
    async (item: PlannedItem, targetId: string): Promise<ActionResult> => {
      const newSorting = sanitizeOperationsSorting(budgetDataRef.current.settings.operations_sorting || []);

      const movingInstanceId = item.instanceId;
      const targetInstanceId = targetId;

      if (!newSorting.includes(movingInstanceId)) newSorting.push(movingInstanceId);
      if (!newSorting.includes(targetInstanceId)) newSorting.push(targetInstanceId);

      const oldIndex = newSorting.indexOf(movingInstanceId);
      if (oldIndex === -1) return { ok: true, data: undefined };

      // Capturer l'index original du target AVANT suppression pour détecter la direction
      const originalTargetIndex = newSorting.indexOf(targetInstanceId);
      const movingDown = originalTargetIndex > oldIndex;

      newSorting.splice(oldIndex, 1);

      // Re-chercher le target dans le tableau modifié (l'index a peut-être décalé)
      const targetIndex = newSorting.indexOf(targetInstanceId);
      if (targetIndex === -1) {
        newSorting.push(movingInstanceId);
      } else if (movingDown) {
        // Déplacement vers le bas : insérer APRÈS le target
        // (dnd-kit sémantique : l'item prend la place juste après l'item survolé)
        newSorting.splice(targetIndex + 1, 0, movingInstanceId);
      } else {
        // Déplacement vers le haut : insérer AVANT le target
        newSorting.splice(targetIndex, 0, movingInstanceId);
      }

      return updateOperationsSorting(newSorting);
    },
    [sanitizeOperationsSorting, updateOperationsSorting]
  );

  /**
   * Répercute les toggles "Extra" / "Remboursement" d'une transaction variable
   * sur le libellé sauvegardé correspondant (si existant), pour pré-remplir
   * automatiquement les prochaines saisies avec le même libellé.
   */
  const syncSavedLabelToggles = useCallback(async (tx: VariableTransaction) => {
    const trimmedLabel = tx.label.trim().toLowerCase();
    if (!trimmedLabel) return;

    // Le libellé est saisi avant conversion isRefund → INCOME, donc le remboursement reste côté "Dépenses"
    const formIsExpense = tx.isRefund ? true : tx.type === "EXPENSE";

    const matchingLabel = budgetDataRef.current.savedLabels.find(
      (l) => l.type === AccountType.CHECKING && l.isExpense === formIsExpense && l.name.trim().toLowerCase() === trimmedLabel
    );

    if (!matchingLabel) return;
    if (!!matchingLabel.isExtra === !!tx.isExtra && !!matchingLabel.isRefund === !!tx.isRefund) return;

    throwIfApiError(await apiUpsertLabel({ ...matchingLabel, isExtra: !!tx.isExtra, isRefund: !!tx.isRefund }));
  }, []);

  // Soldes : ajustés par la base (triggers sur paid_items / transfers) dans la même transaction
  // que l'opération. Ces actions n'écrivent donc aucun solde et rechargent les données après succès.
  const upsertVariableTransaction = useCallback(
    (tx: VariableTransaction): Promise<ActionResult> =>
      runAction("Enregistrement d'une transaction", report, async () => {
        const isNew = !budgetDataRef.current.variableTransactions.some((t) => t.id === tx.id);

        throwIfApiError(await apiUpsertVariableTransaction(tx));

        // Une nouvelle transaction est ajoutée en tête du tri manuel
        if (isNew) {
          const normalizedSorting = sanitizeOperationsSorting(budgetDataRef.current.settings.operations_sorting || []);
          if (!normalizedSorting.includes(tx.id)) {
            await runSecondaryWrite("Mise à jour du tri", async () => {
              throwIfApiError(await apiUpdateSettings({ operations_sorting: [tx.id, ...normalizedSorting] }));
            });
          }
        }

        // Synchronisation du libellé sauvegardé (isExtra/isRefund) pour pré-remplir les prochaines saisies
        await runSecondaryWrite("Mise à jour du libellé enregistré", () => syncSavedLabelToggles(tx));

        await loadData(true);
      }),
    [loadData, report, runSecondaryWrite, sanitizeOperationsSorting, syncSavedLabelToggles]
  );

  const deleteVariableTransaction = useCallback(
    (id: string): Promise<ActionResult> =>
      runAction("Suppression d'une transaction", report, async () => {
        throwIfApiError(await apiDeleteVariableTransaction(id));
        await loadData(true);
      }),
    [loadData, report]
  );

  const upsertTransfer = useCallback(
    (t: Transfer): Promise<ActionResult> =>
      runAction("Enregistrement d'un virement", report, async () => {
        throwIfApiError(await apiUpsertTransfer(t));
        await loadData(true);
      }),
    [loadData, report]
  );

  const deleteTransfer = useCallback(
    (id: string): Promise<ActionResult> =>
      runAction("Suppression d'un virement", report, async () => {
        throwIfApiError(await apiDeleteTransfer(id));
        await loadData(true);
      }),
    [loadData, report]
  );

  /**
   * Importe les opérations d'un relevé bancaire (services/bankCsvImport.ts) : nouvelles opérations
   * variables et pointage des échéances récurrentes reconnues. Les soldes sont ajustés par la base.
   *
   * Chaque opération est enregistrée séparément : celles qui échouent n'empêchent pas les autres.
   * Le tri manuel est écrit une seule fois (nouvelles opérations en tête : échéances pointées puis
   * opérations variables, chacune dans l'ordre du relevé)
   * et les données sont rechargées une seule fois. Si toutes échouent : `{ ok: false }` ; si une
   * partie échoue : l'erreur est signalée et `{ ok: true, data: { imported, failed } }`.
   */
  const importBankOperations = useCallback(
    (payload: BankImportPayload): Promise<ActionResult<BankImportSummary>> =>
      runAction("Import d'un relevé bancaire", report, async () => {
        const tasks = [
          ...payload.recurring.map((details) => ({ id: details.instanceId, label: details.label, run: () => apiSetPaidStatus(details, details.instanceId) })),
          ...payload.variables.map((tx) => ({ id: tx.id, label: tx.label, run: () => apiUpsertVariableTransaction(tx) })),
        ];
        const importedIds = new Set<string>();
        const failures: string[] = [];

        for (let start = 0; start < tasks.length; start += IMPORT_CONCURRENCY) {
          await Promise.all(
            tasks.slice(start, start + IMPORT_CONCURRENCY).map(async (task) => {
              try {
                throwIfApiError(await task.run());
                importedIds.add(task.id);
              } catch (err) {
                failures.push(`${task.label} : ${toUserError(err).message}`);
              }
            })
          );
        }

        if (importedIds.size === 0 && failures.length > 0) {
          throw new Error(`Aucune opération importée. ${failures.slice(0, 3).join(" ; ")}`);
        }

        try {
          // Nouvelles opérations en tête du tri manuel
          const previousSorting = sanitizeOperationsSorting(budgetDataRef.current.settings.operations_sorting || []);
          const newIds = tasks.map((task) => task.id).filter((id) => importedIds.has(id) && !previousSorting.includes(id));
          if (newIds.length > 0) {
            throwIfApiError(await apiUpdateSettings({ operations_sorting: [...newIds, ...previousSorting] }));
          }
        } catch (err) {
          // Les opérations sont enregistrées : un tri non mis à jour n'est pas bloquant
          report(toUserError(err), "Mise à jour du tri après import");
        }

        if (failures.length > 0) {
          const more = failures.length > 3 ? ` (et ${failures.length - 3} autre${failures.length - 3 > 1 ? "s" : ""})` : "";
          report(
            new Error(
              `${failures.length} opération${failures.length > 1 ? "s n'ont" : " n'a"} pas pu être importée${failures.length > 1 ? "s" : ""} : ${failures.slice(0, 3).join(" ; ")}${more}`
            ),
            "Import d'un relevé bancaire"
          );
        }

        await loadData(true);
        return { imported: importedIds.size, failed: failures.length };
      }),
    [loadData, report, sanitizeOperationsSorting]
  );

  // --- GÉNÉRATION DES SUGGESTIONS DE LIBELLÉS ---

  // Mémoïsé : un nouvel objet à chaque rendu invaliderait tous les useMemo qui dépendent de `settings`
  const settingsWithLabels = useMemo(() => {
    const savingsSuggestions = budgetData.savedLabels.filter((l) => l.type === AccountType.SAVINGS).map((l) => l.name);
    const variableSuggestions = budgetData.savedLabels.filter((l) => l.type === AccountType.CHECKING).map((l) => l.name);
    return {
      ...budgetData.settings,
      savings_labels: savingsSuggestions.length > 0 ? savingsSuggestions : DEFAULT_SAVINGS_LABELS,
      variable_labels: variableSuggestions.length > 0 ? variableSuggestions : DEFAULT_VARIABLE_LABELS,
    };
  }, [budgetData.settings, budgetData.savedLabels]);

  // --- EXPOSITION DE L'API PUBLIQUE ---

  const actions = useMemo(
    () => ({
      // Actions de chargement
      loadData,

      // Actions spécifiques (logique complexe)
      setPaidStatus,
      moveItem,
      updateSettings,
      updateAccountsSorting,
      updateTransfersSorting,
      upsertTransfer,
      deleteTransfer,
      upsertVariableTransaction,
      deleteVariableTransaction,
      importBankOperations,

      // Actions CRUD déléguées (pattern HOF)
      ...crudActions,
    }),
    [
      loadData,
      setPaidStatus,
      moveItem,
      updateSettings,
      updateAccountsSorting,
      updateTransfersSorting,
      upsertTransfer,
      deleteTransfer,
      upsertVariableTransaction,
      deleteVariableTransaction,
      importBankOperations,
      crudActions,
    ]
  );

  return {
    ...budgetData,
    settings: settingsWithLabels,
    loading: isLoading,
    error: errorMessage,
    isDbEmpty,
    actions,
  };
};

/** Actions exposées par `useBudget` (toutes renvoient un `ActionResult`, voir hooks/budget/actionResult.ts). */
export type BudgetActions = ReturnType<typeof useBudget>["actions"];
