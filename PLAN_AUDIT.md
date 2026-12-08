# Plan — Audit Family Budget + mise à jour CLAUDE.md / README.md

## Context

L'utilisateur demande un audit technique complet (10 axes) de l'app Family Budget (React 19 + Supabase), puis une mise à jour de `CLAUDE.md` et `README.md`, et un rapport `AUDIT_<date>.md`. Seuls ces 3 fichiers peuvent être créés/modifiés : aucun code applicatif, aucun `npm audit fix`, aucune correction de lint/tests. Aucun secret ne doit apparaître (seulement leur emplacement).

L'exploration (lecture seule) est faite. Les constats ci-dessous sont vérifiés dans le code. Il reste à lancer `npm run build`, à confirmer la date, puis à rédiger les 3 fichiers.

## Résultats des commandes (2026-12-08)

| Commande        | Résultat                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tsc --noEmit`  | OK                                                                                                                                                |
| `npm run lint`  | ÉCHEC : 11 erreurs, 3 warnings (`scripts/supabase-project.cjs` sans globals Node ; `X` inutilisé `VariableTransactionForm.tsx:23`)                |
| `format:check`  | ÉCHEC : `ProjectsCostCard.tsx`, `tests/usePlanner.test.ts`, `package-lock.json` (+ `supabase/.temp` en local) ; pas de `.prettierignore`          |
| `vitest run`    | ÉCHEC : 2/140 (`tests/apiCrud.test.ts:240,353` attendent « catégorie est obligatoire », retiré par c010c03)                                       |
| `npm audit`     | 23 vulnérabilités (2 critical, 14 high, 5 moderate, 2 low), outillage dev (vite 7.3.1, vitest, cross-spawn…)                                      |
| `npm outdated`  | supabase-js 2.97→2.120, @testing-library/react 14 (React 18 only), vite 7.3.1 vulnérable                                                          |
| CI GitHub       | rouge sur `main` depuis 2026-08-26 (`npm ci` : lockfile sans `caniuse-lite`, version lockfile 2.10.15 ≠ 2.14.3) ; `release.yml` publie quand même |
| `npm run build` | à lancer à l'exécution (écrit `dist/`, ignoré par git) ; noter taille des chunks                                                                  |

## Classement des constats (pour AUDIT)

**🔴 P0**

1. RLS « Enable all for authenticated users » sur les 13 tables (`startup/database_complete.sql:254-291`) : n'importe quel compte Google connecté lit/écrit tout ; whitelist uniquement côté React (`useAuthorization.ts:34`, `App.tsx:116`). Reco : fonction `is_allowed_user()` SECURITY DEFINER + `search_path=''` dans toutes les policies. Effort M.
2. Auto-promotion admin : policy FOR ALL sur `authorized_users` → un utilisateur en attente peut se passer `is_allowed/is_admin=true`, supprimer l'admin. Reco : INSERT de sa propre ligne en `is_allowed=false` seulement, UPDATE/DELETE admin seulement. Effort M.
3. Soldes en read-modify-write côté client (`useBudgetBalances.ts:126-138` → `apiUpsertAccount` réécrit toute la ligne, `apiCrud.ts:176-185`) : courses entre 2 utilisateurs/onglets/double-clic, écrasement d'un renommage. Effort M.
4. Solde ajusté AVANT l'opération, sans transaction, erreurs ignorées (`useBudget.ts:383→386`, `514→517`, `502-507` ; `res.error` non vérifié ; `adjustAccountBalance` ignore le résultat) → dérive des soldes stockés. Reco : RPC atomiques (`upsert_transfer_atomic`, intégrer le delta dans `upsert_paid_item_atomic`). Effort L.

**🟠 P1** (ordre d'impact)

1. CI rouge depuis 3 mois + release non conditionnée à la CI + build absent de la CI + Node 20 EOL (`ci.yml:17-27`, `release.yml`). S.
2. Données chargées avant la vérification de la whitelist (`useBudget.ts:229-244`, commentaire faux `App.tsx:39`) ; `authorized_users` (emails, notes) chargé pour tous (`api.ts:102-105`). S/M.
3. Script bootstrap cassé/désynchronisé : type `transaction_type` jamais créé, colonnes `people.display_order`, `transfers.is_interest`, `authorized_users.is_admin`, `saved_labels.is_extra/is_refund` absentes, fonction `suggest_category_from_label` absente ; migration de base vide (`20260830113931_remote_schema.sql` = 0 octet). M.
4. Sous-catégories : delete puis insert non atomique, erreur du delete ignorée, liste vide = suppressions ignorées (`apiCrud.ts:211-224`). S.
5. Inscription email/mot de passe activée sans confirmation dans `supabase/config.toml:176,222,227` (local ; état prod inconnu, à vérifier) + pré-approbation d'emails → prise de compte. S.
6. Montants en flottants JS, `numeric` non borné, pas de helper centimes (`useBudgetBalances.ts:129`, `database_complete.sql:32`). M.
7. Date « aujourd'hui » en UTC via `toISOString().split("T")[0]` (`OperationsView.tsx:238`, `TransfersView.tsx:200`, `usePlannerUI.ts:90,128`, `useCsvExport.ts:99`, `ProjectsCostCard.tsx:53`). S.
8. Rechargement complet (12 tables + pagination) après chaque mutation, sans garde d'ordre → snapshot ancien peut gagner (`useBudgetActions.ts:133`, `useBudget.ts:192-225`). M.
9. Types Supabase écrits à la main, client non typé (`supabase.ts:25`, `dbTypes.ts`) ; dérive déjà présente (`DbTransfer.source_account_id` nullable vs NOT NULL). M.
10. Vulnérabilités outillage + `server.host: "0.0.0.0"` (`vite.config.ts`) expose le dev server vulnérable au réseau local. S.
11. Tests absents sur la logique la plus critique : `useBudgetBalances`, règle pivot épargne `useTransferForm.ts:150-178`, filtre actif-vide `useFilterBarLogic`, `sanitizeOperationsSorting`. M.

**🟡 P2** : statut d'attente vs impact solde (commentaires `useBudgetBalances.ts:13-17` contredisent `:174-184`, à confirmer) ; navigation par swipe vers vues admin (`useAppNavigation.ts:71-76`, `App.tsx:239-292`) ; injection de formules CSV (`useCsvExport.ts:56-65`) ; pas de `vercel.json`/CSP/headers + conseil de cache 1 an dangereux dans `deploy_vercel.md:146-155` ; anon key historique dans un dépôt public (rotation optionnelle) ; chargement intégral sans plage de dates + waterfall `paid_item_beneficiaries` (`api.ts:149-157`) ; identités d'actions instables / `settingsWithLabels` recréé (`useBudget.ts:555,571`) ; aucun lazy loading ; ErrorBoundary unique + erreur de mutation qui remplace toute l'UI (`App.tsx:131`) ; contrat d'erreur incohérent ; `new Date("YYYY-MM-DD")` ; formatage monétaire hétérogène (102 `toFixed`) ; Modal non accessible (`Modal.tsx:19-33`) ; boutons-icônes sans `aria-label` (~18) ; contraste `text-slate-400` (84) ; @testing-library/react 14 + `--legacy-peer-deps` ; `check commit` en mode watch ; vitest sans alias `@` ni coverage ; ESLint en FlatCompat, react-hooks v7 règles compiler.

**🟢 P3** : `tsconfig` (noUncheckedIndexedAccess, leftovers decorators, `allowJs`) ; `any`/`as unknown as` résiduels ; duplication (`roundTo0` ×4, `useAccountsSorting`/`useManualSorting`, `apiImportLabels`/`apiImportVirLabels`, AppSettings par défaut ×3, `SortOrder` ×3) ; prop drilling (`ConfigurationView` ~35 props) ; Recharts importé seulement par `AnnualExpensesCard` jamais rendu ; `@vitest/ui` manquant ; Supabase CLI global non documenté ; importmap esm.sh et `metadata.json` (AI Studio) ; manifest PWA (icônes SVG, PNG inutilisés), SW stub ; PKCE ; autorisation jamais re-vérifiée (`checkedRef`) ; `avatar_url` affiché à l'admin ; capture d'écran publique avec données réelles partiellement lisibles ; Google Fonts tiers ; policies `auth.role()` non encapsulées ; index manquants `saved_labels` ; `CREATE POLICY` non idempotent ; `PointerSensor` sans contrainte (`AccountManager.tsx:104`) ; regex de `release.yml:32`.

**Écarts stack déclarée ↔ réalité** : Storage non utilisé ; GitHub Actions bien configuré (mais rouge) ; Recharts installé mais non rendu (vérifier à l'exécution comment sont dessinés les graphiques) ; non listés : date-fns, Prettier, Vitest + Testing Library + jsdom, typescript-eslint, Supabase CLI ; versions : React 19.2, TS 5.9, Vite 7.3, Tailwind 3.4, supabase-js 2.97, lucide 0.575, dnd-kit core 6.3 / sortable 10.

**Notes proposées** : Sécurité 2, TypeScript 7, Architecture 6, Performance 5, Fiabilité 4, UX/a11y 5, Tests 4, CI/CD 3, Dépendances 5, Documentation 5 → global ≈ 4,5/10 (affiner après build).

## Étapes d'exécution

1. `date +%Y-%m-%d` ; `npm run build` (relever le résultat et la taille des chunks, sans corriger) ; vérifier comment les graphiques sont rendus (grep `svg`/composants de `AnalyticsView`/`DashboardView`).
2. **`CLAUDE.md`** : garder l'anglais et toutes les sections exactes actuelles. Ajouter :
   - présentation + stack vérifiée avec versions ;
   - arborescence des dossiers (`components/features/*` dont Analytics/Auth, `hooks/<domaine>`, `services`, `contexts`, `constants`, `tests`, `supabase`, `startup`, `scripts`) ;
   - variables d'env (noms seulement) : `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_ANON_KEY`, `VITE_ENABLE_DEBUG_LOGS` ;
   - modèle de données : 13 tables, mono-tenant, ligne unique `app_settings`, RPC, état réel de la RLS (rôle seulement) ;
   - pièges : Node ≥ 20.19, `npm install --legacy-peer-deps`, CI rouge, `npm test`/`check commit` en watch, bootstrap SQL désynchronisé et migration de base vide, ordre solde→opération non atomique, dates UTC, `supabase` CLI global ;
   - « à ne pas faire » : ne jamais utiliser `service_role` côté client, ne pas se fier aux contrôles admin côté client, ne pas commiter `.env`, ne pas réintroduire les tags, ne pas pousser de tags à la main (supprime la release).
3. **`README.md`** (français, ton conservé, sections « AI Readiness Score » et « Historique de conception » intactes) :
   - 12→13 tables ;
   - arbre Atomic Design corrigé (pas de `ui/organisms`) ;
   - vues Analytics + Projets + export CSV + budget variable famille + mode « voir comme non-admin » ;
   - retirer Storage ; GitHub Actions « configuré » ; ajouter Prettier/Vitest/date-fns ;
   - prérequis Node ≥ 20.19 et `--legacy-peer-deps` ;
   - tableau des scripts npm, section Tests réelle ;
   - `VITE_ENABLE_DEBUG_LOGS` ;
   - section Google OAuth (redirect = origine de l'app, pas de `/auth/callback`) ;
   - arbres hooks/services à jour ; incohérence « 7 handlers » ;
   - avertissement RLS renvoyant à l'audit.
4. **`AUDIT_<date>.md`** : structure exacte demandée. Chaque point a Titre / Constat (fichier:ligne) / Impact / Recommandation (extrait SQL/TS pour P0) / Effort. Ajouter : section écarts doc ↔ code (README, CLAUDE.md, copilot-instructions, VERSION_MANAGEMENT, startup/\*.md, signalés sans modifier ces fichiers), section modifications effectuées, checklist cochable finale. Signaler les incertitudes : config Auth de prod, fonctions SQL hors dépôt, règle d'impact des opérations en attente.
5. Message final : nombre de points par priorité, 3 actions urgentes (RLS whitelist + verrouillage `authorized_users`, soldes atomiques côté serveur, remettre la CI au vert et la rendre bloquante pour la release), fichiers créés/modifiés.

## Vérification

- `git status` : seuls `CLAUDE.md`, `README.md`, `AUDIT_<date>.md` modifiés/créés (`dist/` ignoré).
- `npx prettier --check CLAUDE.md README.md AUDIT_*.md` (pas d'écriture).
- grep des 3 fichiers pour s'assurer qu'aucune valeur de clé, JWT ou ref de projet n'y figure.
- Relire chaque référence fichier:ligne citée dans l'audit pour les P0/P1.
