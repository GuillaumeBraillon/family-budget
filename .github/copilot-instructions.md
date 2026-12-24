# Instructions Copilot - Budget Familial

Tu contribues à une application React/TypeScript de gestion budgétaire familiale.
Priorité: fiabilité métier, typage strict, UI cohérente, zéro régression sur les calculs financiers.

## Objectif et périmètre

- Stack: React 19, TypeScript strict, Vite 8, Tailwind 4 (configuration dans `src/index.css`), Supabase (PostgreSQL + Auth Google + RLS), Vitest.
- Prérequis: Node ≥ 22.22.2 ou ≥ 24.15 (jsdom 31 et Vitest 5 ; le build seul fonctionne dès Node 20.19), installation avec `npm install` (conflits de peer dependencies des plugins ESLint résolus par `overrides` dans `package.json`, plus de `--legacy-peer-deps` depuis 2.19.0).
- Application mono-foyer : une seule base Supabase par foyer, réglages dans la ligne `app_settings` `id = 'global'`.
- Version actuelle : voir `package.json` (synchronisée depuis `CHANGELOG.md`).
- Architecture front en Atomic Design + hooks métier.
- Tu dois modifier le minimum nécessaire et préserver les conventions existantes.

## Commandes de dev

- `npm run dev` : serveur Vite
- `npm run build` : build production
- `npm run preview` : preview locale
- `npm run lint` / `npm run lint:fix` : lint
- `npm run tsc` : vérification TypeScript
- `npm run format:check` : vérification Prettier
- `npm run test` : tous les tests Vitest, en une exécution (`npm run test:watch` pour le mode watch)
- `npm run "check commit"` : format + lint fix + tsc + tests (une exécution)
- Avant de considérer une modification terminée : `npm run format:check && npm run tsc && npm run lint && npm run test:coverage && npm run build`

## Source de vérité des données

- Point d'entrée unique côté UI: `hooks/useBudget.ts`, appelé uniquement dans `App.tsx` (chaque appel recharge les 14 tables ; les composants reçoivent les données par props). Les actions sont aussi fournies par `BudgetActionsProvider` : `ConfigurationView` les lit avec `useBudgetActionsContext()` (`contexts/BudgetActionsContext.tsx`).
- Les composants ne doivent pas appeler Supabase directement.
- Accès DB via services seulement (`services/api.ts`, `services/apiCrud.ts`, `services/supabase.ts`).

## Conventions critiques

- Mapping DB obligatoire: `snake_case` -> `camelCase` via `services/apiMappers.ts`.
- TypeScript strict obligatoire (ne pas contourner avec `any`).
- Pas de sous-composant déclaré dans le corps d'un composant React.
- Toujours gérer `loading` et `error` dans les vues.
- Gestion d'erreurs: `useError()` + `showError(...)`; éviter `alert()` et `console.error()` dans les handlers UI.

## Architecture métier (à respecter)

### 1) Configs vs instances mensuelles

- Les règles récurrentes vivent dans `ExpenseConfig` / `IncomeConfig`.
- Les instances de mois sont générées par `hooks/usePlanner.ts`.
- Clé d'instance: `{configId}-YYYY-MM` pour le lien avec `paid_items`.
- Une échéance enregistrée compte dans le mois de sa date de paiement, dans toutes les vues (`services/recurringInstances.ts`). Seule exception : une échéance non payée (0 €) reste dans son mois.
- Jour 29 à 31 : dernier jour des mois plus courts (`clampDayToMonth`).

### 2) Filtres Operations

- Les filtres sont centralisés dans `hooks/filterBar/useFilterBarLogic.tsx` (état de la barre) et `hooks/operations/operationFilters.ts` (`filterPlannedItems`, logique appliquée par `usePlanner`, testée dans `tests/operationFilters.test.ts`).
- Sémantique importante: un filtre "actif mais vide" doit exclure tout résultat (ex: tout décoché).
- Les catégories/sous-catégories proposées doivent être contextualisées au mois courant.

### 3) Exclusions budgétaires

- Exclure des calculs budgétaires:
  - `category === "Virement Interne"`
  - `subCategory === "Intérêts"`
- Référence: `services/financeUtils.ts` (`isBudgetExcluded`).

### 4) Permissions admin vs non-admin

- `AdminViewContext` gère le mode "voir comme non-admin". Le statut admin se lit avec `useAdminStatus()` (`isAdmin` effectif, `actualIsAdmin` réel), fourni par `App.tsx` ; ne pas le recalculer depuis `authorizedUsers`.
- Les actions sensibles (édition/réordonnancement) doivent rester réservées aux admins effectifs.
- La base applique aussi ces règles (RLS, migration `20261208173704_secure_rls_whitelist.sql`) : lecture réservée aux utilisateurs approuvés (`is_allowed_user()`), écriture réservée aux admins (`is_admin_user()`). Un non-admin qui tente une écriture reçoit une erreur RLS : masquer l'action dans l'UI reste nécessaire.
- `authorized_users` : un utilisateur ne lit que sa ligne et ne peut créer que sa demande d'accès ; la dernière connexion passe par la RPC `touch_authorized_user_login`. Ne jamais écrire directement dans cette table hors fonctions admin.
- Vérifier l'impact UI dans Accueil/Opérations/Navigation.

### 5) Virements épargne (règle pivot)

- Depuis épargne -> destination compte joint obligatoire.
- Vers épargne -> source compte joint obligatoire.
- Référence: `services/transferRules.ts` (utilisé par `hooks/transfers/useTransferForm.ts`), testé dans `tests/transferRules.test.ts`.
- Appliquée aussi en base depuis 2.17.0 (trigger `trg_transfers_check_savings_pivot`, migration `20261208211040_input_constraints.sql`).
- Saisies : valider montant, date et libellé avec `services/validation.ts` (montant arrondi au centime, ≤ 1 000 000 €).

### 6) Tri manuel

- Operations: tri persistant via `operations_sorting`.
- Comptes (Réglages): tri persistant via `accounts_sorting`.
- Virements (vue Comptes): tri persistant via `transfers_sorting`.
- `sanitizeOperationsSorting` (`hooks/sorting/sanitizeOperationsSorting.ts`) garde ces tableaux synchronisés à la création d'éléments.
- Les interactions DnD doivent respecter le mode de tri manuel et les permissions.

## Fichiers pivots à consulter avant modification

- `types.ts`
- `App.tsx`
- `hooks/useBudget.ts`
- `hooks/usePlanner.ts`
- `hooks/operations/useOperationsData.ts`
- `hooks/filterBar/useFilterBarLogic.tsx`
- `hooks/transfers/useTransferForm.ts`
- `hooks/balances/useBalancesData.ts`
- `hooks/balances/useBalancesRows.ts`
- `services/api.ts`
- `services/apiCrud.ts`
- `services/apiMappers.ts`
- `services/financeUtils.ts`
- `contexts/ErrorContext.tsx`

## Règles de modification

- Préférer des changements ciblés et atomiques.
- Si tu touches une règle de calcul: ajouter/adapter des tests Vitest associés.
- Si tu touches un mapper DB: valider les tests de mapping.
- Si tu touches opérations/filtres: vérifier cas Standard/Extra/Salaire + actif vide.
- Si tu touches balances: vérifier standard vs extra vs pending (les opérations en attente ne comptent pas dans le solde stocké) et exclusions de virements internes.

## Points d'attention récents (2.15 à 2.19)

- Suppression complète du système de tags (ne pas réintroduire de types ou logique tags).
- RPC de référence pour pointage: `upsert_paid_item_atomic`. Régularisation manuelle d'un solde : RPC `set_account_balance` (admins).
- `isSalary` existe aussi sur les transactions variables.
- Projets : table `projects`, `paid_items.project_id`, gestion dans Réglages > Projets, coûts dans la vue Analyses (`ProjectsCostCard`). Un projet archivé reste visible dans l'historique.
- Libellés sauvegardés : `saved_labels.is_extra` / `is_refund` mémorisent les toggles Extra/Remboursement.
- Catégorie facultative sur une opération (stockée vide) depuis 2.14.3.
- Sécurité RLS (2.15.0) : toute nouvelle table doit activer RLS et recevoir les policies lecture `is_allowed_user()` / écriture `is_admin_user()`, dans la migration et dans `startup/database_complete.sql`.
- Intégrité (2.18.0) : aucune cascade de l'historique vers `people`/`accounts` (clés en `ON DELETE RESTRICT`) ; montants arrondis avec `roundMoney` avant écriture ; date du jour via `toLocalISODate()` ; types Supabase générés (`npm run supabase:types`), jamais modifiés à la main.
- Soldes stockés (2.16.0) : `accounts.current_balance` est ajusté par des triggers SQL sur `paid_items` et `transfers`, dans la même transaction que l'opération (migration `20261208180207_atomic_account_balances.sql`). Le client n'écrit jamais de solde : `useBudgetBalances` ne sert qu'à l'affichage optimiste (fonctions pures `getPaidItemBalanceDeltas` / `getTransferBalanceDeltas`, testées). Le rôle `authenticated` n'a pas le droit UPDATE sur `current_balance` ; `apiUpsertAccount` ne l'envoie qu'à la création. Toujours vérifier `error` après chaque appel Supabase.
- Solde stocké = solde réel (2.27.5) : une opération « en attente » (`is_waiting`) ne le modifie pas avant de passer à « réel » ; un virement d'intérêts ou d'ajustement (`is_interest`) crédite la destination sans débiter la source. Règle commune aux triggers SQL et à `services/balanceImpact.ts` (utilisé par `useBudgetBalances`, `getAccountBalancesAtDate` et `getAccountRunningBalances`).
- Renommage d'une catégorie ou sous-catégorie (2.27.5) : la RPC `upsert_category_with_sub_categories` reporte le nouveau nom sur les opérations et les règles, qui stockent des noms.
- Dates : `toLocalISODate()` pour la date du jour, `parseLocalDate("YYYY-MM-DD")` pour lire une date calendaire (`services/dateUtils.ts`). Jamais `toISOString().slice(0, 10)` (date UTC, veille en France après minuit) ni `new Date("YYYY-MM-DD")` (minuit UTC).
- Montants affichés : `formatCurrency` (`services/currencyFormat.ts`), jamais `toFixed(2) + " €"`.
- Actions de `useBudget` (2.19.0) : aucune ne lève d'exception. En cas d'échec, l'action affiche elle-même l'erreur (modale, `showError`) et renvoie `{ ok: false, error }` ; sinon `{ ok: true, data }` (`hooks/budget/actionResult.ts`). Un composant teste `ok` seulement pour réagir (garder un formulaire ouvert), sans `try/catch` ni second message.
- Vues réservées aux admins : `ADMIN_ONLY_VIEWS` / `getAllowedViews` (`constants/navigation.ts`), utilisées par le header, le balayage et `App.tsx`.
- Fenêtres modales : `Modal` ou `useDialog` (`hooks/ui/useDialog.ts`) pour le rôle dialog, Échap et le focus. Boutons-icônes : `aria-label` en français obligatoire (lint jsx-a11y).
- Audit de référence : `AUDIT.md` (reste à faire, points en veille, risques acceptés ; rapport complet du 2026-12-08 : `git show c733190:AUDIT_2026-12-08.md`, points corrigés P0 à P3 avec leur version : `git show 3c05898:AUDIT_2026-12-08.md`).

## Modifications de base de données

- Ajouter une migration horodatée dans `supabase/migrations/`.
- Reporter le changement dans `startup/database_complete.sql` (script de bootstrap, doit rester complet).
- Ajouter colonne : `services/dbTypes.ts` + `services/apiMappers.ts` + `types.ts` + tests `tests/apiMappers.test.ts`.
- Mentionner la migration dans l'entrée du `CHANGELOG.md`.

## Documentation à lier (ne pas dupliquer)

- Changelog: [CHANGELOG.md](../CHANGELOG.md)
- README produit/architecture: [README.md](../README.md)
- Versioning: [docs/VERSION_MANAGEMENT.md](../docs/VERSION_MANAGEMENT.md)
- Setup DB: [startup/README.md](../startup/README.md)
- Audit technique: [AUDIT.md](../AUDIT.md)
- Script SQL global: [startup/database_complete.sql](../startup/database_complete.sql)

## Anti-patterns interdits

- Appel direct Supabase depuis un composant.
- Conversion `snake_case/camelCase` faite hors mappers.
- Contournement du typage strict avec casts non justifiés.
- Régression des permissions admin/non-admin.
- Assouplissement des policies RLS (`USING (true)`, droits pour `anon`) ou usage d'une clé `service_role` côté client.
- Ignorer le champ `error` d'une réponse Supabase.
- Écrire `accounts.current_balance` depuis le client (upsert de la ligne entière d'un compte, calcul de solde persisté côté navigateur).
- Régression sur les règles métiers de budget (extra, salaires, virements internes, pivot épargne).
