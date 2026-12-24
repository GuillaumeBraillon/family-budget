# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Family budget web app (PWA) for one household: recurring expense/income rules, monthly operations checked off against bank statements, account balances, transfers between current and savings accounts, per-beneficiary shares, analytics and project costs. Access is restricted to whitelisted Google accounts, with admin and non-admin users.

React 19 + TypeScript (strict) + Vite + Tailwind, backed by Supabase (Postgres, Google OAuth, RLS), deployed on Vercel. The UI, code comments, CHANGELOG and commit messages are in **French**: keep writing them in French.

`.github/copilot-instructions.md` holds the detailed business rules. Read it before changing financial calculations, filters, permissions or transfers.

`AUDIT.md` tracks what remains to be done (2026-12-23 audit: open findings, points to clarify, items on hold, accepted risks). Code comments, migrations and tests cite the items of the earlier 2026-12-08 audit by id (P0-1…P3-17): the full original report is in `git show c733190:AUDIT_2026-12-08.md`, the list of fixed items with their version in `git show 3c05898:AUDIT_2026-12-08.md`. Check it before touching RLS, balances, the bootstrap SQL or CI.

## Verified stack

Versions as installed on 2026-12-08 (`package.json` / `package-lock.json`).

| Area         | What is used                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI           | React 19.3, react-dom 19.3, Tailwind CSS 4.3 through `@tailwindcss/vite` (theme, scanned sources and v3-compatibility base styles in `src/index.css`; no `tailwind.config.js` or `postcss.config.js`; needs Safari 16.4+, Chrome 111+, Firefox 128+), lucide-react 1.94 icons (former names such as `Loader2`, `Trash2`, `AlertCircle` are still exported as aliases), Inter self-hosted through @fontsource/inter (latin subset, imported in `index.tsx`) |
| Drag & drop  | @dnd-kit/core 6.3, @dnd-kit/sortable 10.0, @dnd-kit/utilities 3.2 (pointer + keyboard sensors)                                                                                                                                                                                                                                                                                                                                                             |
| Dates        | date-fns 4.4 (lightly used; most date code is hand-written)                                                                                                                                                                                                                                                                                                                                                                                                |
| Charts       | Hand-made Tailwind `div` bars, no chart library (`recharts` was removed in 2.17.0)                                                                                                                                                                                                                                                                                                                                                                         |
| Backend      | @supabase/supabase-js 2.120: Postgres, Auth (Google OAuth, PKCE flow), RLS, RPCs, triggers. Supabase Storage is **not** used                                                                                                                                                                                                                                                                                                                               |
| Build        | Vite 8.4 (Rolldown bundler, Lightning CSS minifier), @vitejs/plugin-react 6.3, TypeScript 5.9                                                                                                                                                                                                                                                                                                                                                              |
| Quality      | ESLint 10 (native flat config, typescript-eslint 8.76, eslint-plugin-react 7.37 and jsx-a11y 6.10 through `fixupPluginRules`, react-hooks 7.1 with the React Compiler rules), Prettier 3.8                                                                                                                                                                                                                                                                 |
| Tests        | Vitest 5.1, @vitest/coverage-v8 5.1, jsdom 31, @testing-library/react 16.3 + @testing-library/dom 10, @testing-library/jest-dom 8 (imported as `@testing-library/jest-dom/vitest` in `tests/setupTests.ts`)                                                                                                                                                                                                                                                |
| PWA          | `public/manifest.json` (PNG `any` + `maskable` icons, SVG) + hand-written `public/sw.js`: network-first app shell, cache-first `/assets/`, cross-origin (Supabase) requests never intercepted. Registered in `index.tsx`. Bump `CACHE_NAME` in `sw.js` when the caching logic changes                                                                                                                                                                      |
| Hosting / CI | Vercel (Git integration, `vercel.json` for headers only: CSP, security headers, cache), GitHub Actions `ci.yml` + `release.yml`                                                                                                                                                                                                                                                                                                                            |

## Commands

Requires **Node ≥ 22.22.2** or **≥ 24.15** (jsdom 31 and Vitest 5, for the tests; since 2.27.1). The build alone (Vite 8, ESLint 10) still runs from Node 20.19, which is all Vercel needs. Install with plain `npm install` (since 2.19.0): `eslint-plugin-react` and `eslint-plugin-jsx-a11y` do not declare ESLint 10 yet, and the `overrides` section of `package.json` (`"eslint": "$eslint"`) resolves that. Do not reintroduce `--legacy-peer-deps`; a new peer conflict gets its own `overrides` entry.

```bash
npm run dev               # Vite dev server on port 3000, localhost only (vite.config.ts)
npm run dev:lan           # same, reachable from the local network (mobile testing)
npm run build             # production build (lazy views + `codeSplitting` groups react/supabase/dnd-kit; main chunk ~150 kB)
npm run preview           # serve dist/
npm run tsc               # type check (tsc --noEmit)
npm run lint              # eslint, --max-warnings 0, --report-unused-disable-directives (tests/ included, with relaxed rules)
npm run format:check      # prettier (printWidth 160, double quotes)
npm run "check commit"    # format + lint:fix + tsc + `npm run test` (script name contains a space)

npm test                                      # all tests once (`npm run test:watch` for watch mode)
npx vitest run tests/usePlanner.test.ts       # one file
npx vitest run -t "nom du test"               # by test name
npm run test:coverage                         # all tests once + v8 coverage (what CI runs); report in coverage/ (gitignored)
```

`vitest.config.ts` sets per-file coverage thresholds on the critical calculation modules (`services/financeUtils.ts`, `hooks/budget/useBudgetBalances.ts`, `services/apiMappers.ts`, `hooks/transfers/useTransfersData.ts`, `hooks/dashboard/useDashboardData.ts`, `hooks/dashboard/useBeneficiaryData.ts`…; full list in the file): lowering coverage there fails CI.

CI (`.github/workflows/ci.yml`, Node 22, npm cache) runs `npm ci`, then `format:check`, `tsc`, `lint`, `npm run test:coverage` and `npm run build`. Run the same five checks before you consider a change done: `npm run format:check && npm run tsc && npm run lint && npm run test:coverage && npm run build`. Tests live only in `tests/**/*.test.ts(x)` (jsdom, globals, `@testing-library/react`). `vitest.config.ts` merges the Vite config (`mergeConfig`), so the `@/` alias works in tests (`tests/viteAlias.test.ts`).

**CI state:** CI was red from 2026-08-26 to 2.16.1 (2026-12-08), when it was fixed: lockfile resynced, `.prettierignore` added (`package-lock.json`, `supabase/.temp/`, `.claude/`, `dist/`), Node globals for `scripts/**/*.cjs` in `eslint.config.cjs`. Keep it green: after changing dependencies, commit the `package-lock.json` produced by `npm install`, otherwise `npm ci` fails.

Supabase CLI helpers: `npm run supabase:check` verifies that the folder is linked to the project declared under `"supabase"` in package.json. `supabase:link` links it, `supabase:migrations` lists remote migrations, `supabase:push:dry` shows pending migrations and `supabase:push` applies them to the linked production project (`supabase db push --remote`; with CLI 3.x, `db push` without `--remote` targets the local database). `supabase:types` regenerates `services/database.types.ts` from the linked production schema (`supabase gen types typescript --remote`, no Docker needed); run it after every applied migration. They need the `supabase` CLI installed globally; it is not a project dependency. `supabase db dump` needs Docker.

Deployment: pushing to `main` deploys through the Vercel Git integration. Since 2026-12-21, Vercel Deployment Checks hold every production deployment until the GitHub check `Format, types, lint, tests, build` passes: the build starts at once, but a push that fails CI never replaces production. The GitHub release also waits for CI. Since 2.27.2, two GitHub rulesets protect `main`: nobody, admins included, can delete it or force-push to it; the CI check (`Format, types, lint, tests, build`) is required, but repository admins bypass that rule, so direct pushes to `main` still work. `vercel.json` sets a Content-Security-Policy (`script-src 'self'`, `connect-src` limited to `*.supabase.co`, images also from `*.googleusercontent.com`, `frame-ancestors 'none'`), `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, a one-year immutable cache on `/assets/` only and `no-cache` on `/sw.js`. `index.html` has no inline script or style: keep it that way, and add the domain of any new external service to the CSP.

## Environment variables

Names only; values live in `.env` (gitignored, never commit it). Template: `default.env.txt`. Types: `vite-env.d.ts`.

| Name                       | Required | Use                                                                                             |
| -------------------------- | -------- | ----------------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_PROJECT_ID` | yes      | Supabase project ref; the URL is built as `https://<ref>.supabase.co` in `services/supabase.ts` |
| `VITE_SUPABASE_ANON_KEY`   | yes      | Public anon key. It ships in the JS bundle, so it gives no protection by itself                 |
| `VITE_ENABLE_DEBUG_LOGS`   | no       | `true` enables `logger.debug` in production (`services/logger.ts`)                              |

If the two required variables are missing, `isSupabaseConfigured` is false and `App.tsx` shows a setup screen. Never use a `service_role` key in this front-end.

## Folder layout

```
App.tsx, index.tsx, types.ts      root: gating + view switch, React entry (ErrorBoundary), app-level camelCase types
components/
  features/<View>/                Dashboard, Operations, Balances, Review, Transfers, Analytics, Configuration, Auth (UI labels in constants/navigation.ts: Accueil, Opérations, Soldes, À valider, Comptes, Analyses, Réglages)
    Configuration/components/{molecules,organisms}/   settings screens (people, accounts, categories, labels, rules, projects, users…)
  ui/{atoms,molecules}/           shared Atomic Design components; Modal, Card, Toast, ErrorDisplay… sit at ui/ root
  Layout/                         Header, UserMenu
  ErrorBoundary.tsx
hooks/
  useBudget.ts                    single source of truth (state + actions)
  budget/                         useBudgetActions (CRUD wrappers), useBudgetBalances (balance deltas, optimistic display), actionResult (ActionResult contract)
  ui/                             useDialog (dialog role, focus trap, Escape, focus restore)
  usePlanner.ts                   builds monthly PlannedItem[] from configs
  accounts/ balances/ dashboard/ filterBar/ operations/ sorting/ transactions/ transfers/   domain hooks
  useAuth.ts, useAuthorization.ts, useAppNavigation.ts, usePeriodNavigation.ts, useCsvExport.ts, usePWAInstall.ts…
contexts/                         AdminViewContext (view-as-non-admin toggle + useAdminStatus), BudgetActionsContext (useBudget actions), ErrorContext, PeriodNavigationContext
constants/                        navigation.ts (view order, ADMIN_ONLY_VIEWS, isViewAllowed/getAllowedViews), settings.ts (createDefaultAppSettings)
services/                         supabase client (typed), database.types (generated), supabaseSchema (overrides), dbTypes, api (reads), apiCrud (writes/RPC), apiMappers; pure helpers: financeUtils (incl. money), dateUtils, validation, transferRules, avatarUtils, changelogParser, logger, errorFormatter
tests/                            Vitest suites (logic only, no component tests)
supabase/                         config.toml (local stack), migrations/ (starts with the 2.27.1 baseline), archive/migrations/ (the 11 migrations it replaced, no longer run)
startup/                          database_complete.sql (bootstrap) + deployment guides
scripts/supabase-project.cjs      linked-project check used by the supabase:* scripts
docs/VERSION_MANAGEMENT.md        versioning notes (partly outdated, see the audit)
```

## Architecture

The app has no router. `App.tsx` gates rendering in this order: env configured (`isSupabaseConfigured`) → auth (`useAuth`) → whitelist (`useAuthorization`) → data loading/error (`useBudget`). Since 2.18.0 the gates live in `AppContent` and everything after them in `AuthorizedApp`, which is mounted only when `isAuthorized === true`: `useBudget()` (and `fetchInitialData`) never runs before the whitelist check, and a change of account remounts it. `AuthorizedApp` then switches on `currentView` from `useAppNavigation(setActiveTab, allowedViews)`. Every view except the Dashboard is loaded with `React.lazy` inside `Suspense`, and each view sits in its own `ErrorBoundary` (`key={currentView}`, `onReset` returns to the Dashboard): a crashing view shows the error as a modal instead of taking down the app. `index.tsx` keeps a root `ErrorBoundary`. Feature views live in `components/features/<View>/`. Shared UI follows Atomic Design in `components/ui/{atoms,molecules}`. Configuration screens use their own `molecules/organisms` split.

### Data flow (strict layering)

```
Supabase ← services/supabase.ts
   ↑
services/api.ts (fetchInitialData + re-exports)  /  services/apiCrud.ts (writes, RPC)
   ↑  services/apiMappers.ts: snake_case dbTypes.ts ↔ camelCase types.ts
hooks/useBudget.ts  ← single source of truth, exposes state + `actions.*`
   ├─ hooks/budget/useBudgetActions.ts   (CRUD wrappers that reload)
   └─ hooks/budget/useBudgetBalances.ts  (pure balance deltas + optimistic display, no writes)
   ↑
App.tsx → views receive data as props, actions as props or from BudgetActionsContext → feature hooks (hooks/<domain>/) derive view state
```

- Components never call Supabase, `services/api.ts` or `services/apiCrud.ts` directly (pure helpers such as `financeUtils`, `validation`, `avatarUtils` and `logger` are fine). Everything goes through `useBudget().actions`, which mutates and then calls `loadData(true)` (a silent full reload of every table).
- **Action contract (2.19.0):** `useBudget(reportError)` receives `showError` from `App.tsx`. Every action is stable (`useCallback`/`useMemo`), never throws and returns `ActionResult<T>` (`{ ok: true, data } | { ok: false, error }`, `hooks/budget/actionResult.ts`). On failure it has already reported the error through `reportError` with a French context and a readable message (`toUserError` → `formatDatabaseError`). Callers check `result.ok` (close a form only on success) and must not wrap actions in `try/catch` + `showError` again. The full-screen error appears only when the initial load fails; a failed silent reload is reported in the error modal. New actions use `runAction` / `throwIfApiError`.
- Only `App.tsx` calls `useBudget()`. Each call holds its own copy of the state and fetches all 14 tables on mount, so a component that needs data gets it through props, and one that needs the admin status uses `useAdminStatus()`. `App.tsx` also provides `actions` through `BudgetActionsProvider` (`contexts/BudgetActionsContext.tsx`, 2.27.1): `ConfigurationView` reads them with `useBudgetActionsContext()` instead of ~23 `on…` props, and passes them on to its organisms. The actions are stable, so the context never re-renders its readers. The other views still receive their actions as props; prefer the context for new action-heavy screens.
- **Account balances are stored values, adjusted by the database.** Since 2.16.0 (migration `20261208180207_atomic_account_balances.sql`), AFTER triggers on `paid_items` and `transfers` adjust `accounts.current_balance` in the same transaction as the write, from the OLD/NEW rows: EXPENSE subtracts, INCOME adds, a transfer debits the source and credits the destination. Since 2.27.5 (migration `20261223110000_balance_rules_pending_interest.sql`), the stored balance is the real one: a pending item (`is_waiting`) has no effect until it becomes real, and an interest/adjustment transfer (`is_interest`) only credits its destination (`source_account_id` stays filled for the pivot rule). The client mirror of these rules is `services/balanceImpact.ts`; keep both identical. A cascade delete from an account or person does not touch other balances. The client never writes a balance: `useBudgetBalances` only computes deltas for the optimistic display (`setPaidStatus`) and re-reads accounts afterwards; other money mutations reload. `authenticated` has no `UPDATE` on `accounts.current_balance` (column privileges); `apiUpsertAccount` updates the other columns and sends the balance only when inserting a new account. A manual correction goes through the admin-only RPC `set_account_balance` (`apiSetAccountBalance`, Balances view). A new table that moves money needs its own trigger, not client code. Applied to production on 2026-12-08 and verified.
- Forms submit through `usePendingAction` (`hooks/ui/usePendingAction.ts`): it ignores a second click, exposes `isPending` for the button, and `run` resolves to `true` only on success, which is when the form closes. An id for a new money movement is fixed when the form opens (`draftId`), so a retry updates the same row.
- `apiUpdateSettings` / `actions.updateSettings` take only the settings that change (`Partial<AppSettings>`), never the whole row. They run an `UPDATE`, because `period_type` is `NOT NULL` without a default and a partial upsert would fail.
- An optional field that can be cleared must be sent as `null` (`value || null`), never `undefined`: `JSON.stringify` drops `undefined` and the upsert keeps the old value.
- Snake/camel conversion happens only in `apiMappers.ts`. A new DB column needs changes in `dbTypes.ts`, `apiMappers.ts` and `types.ts`, plus mapper tests (`tests/apiMappers.test.ts`). The client is typed (`createClient<Database>`) with the generated `services/database.types.ts`; `dbTypes.ts` derives each `Db*` type from it (`Tables<"…">`, `Pick`/`Omit` matching the `select()` column list), so a wrong column or function name fails `tsc`. Never edit `database.types.ts` by hand: regenerate it (`npm run supabase:types`) and put corrections for generator limits (nullable RPC arguments, functions not yet deployed) in `services/supabaseSchema.ts`. Payloads passed as `Json` must be object type literals, not interfaces.
- Marking an item as paid uses the RPC `upsert_paid_item_atomic`, called in `apiCrud.ts`.
- `paid_items` and `transfers` are read with `fetchAllRows` (offset pagination by 1000). `loadData` applies only the response of the latest call (`loadSeqRef`): an older reload that resolves last is ignored.
- Categories are saved through the RPC `upsert_category_with_sub_categories` (one transaction per category: kept sub-categories are upserted, missing ones deleted, empty list included). Operations and rules store category **names**: since 2.27.5 the RPC also carries a rename over to `paid_items`, `expense_configs` and `income_configs`, and refuses to rename onto another category of the same type or to rename the reserved names « Virement Interne » and « Intérêts ».
- `sanitizeOperationsSorting` (pure function in `hooks/sorting/sanitizeOperationsSorting.ts`) keeps the manual-sort array `settings.operations_sorting` in sync whenever items are created. `accounts_sorting` holds the order of accounts (Configuration), `transfers_sorting` (2.27.12) the order of the Transfers view, moved by `moveInTransfersOrder` (`hooks/transfers/useTransfersSorting.ts`).

### Domain model

- **Configs vs instances**: `ExpenseConfig` / `IncomeConfig` are recurring rules. `hooks/usePlanner.ts` builds the month's `PlannedItem[]` from them, plus `VariableTransaction`s and `PaidItemDetails`. An instance id is `{configId}-YYYY-MM`, and that key links it to `paid_items`. Periods within a month depend on `settings.period_type`. Since 2.27.3, a recorded instance counts in the month of its **payment date** in every view (Operations, dashboard, budgets, annual analyses), like the balances: `getPaidItemMonthKey` / `groupRecurringPaymentsByMonth` in `services/recurringInstances.ts`. The only exception is an instance marked “not paid” (amount 0), which stays in its due month. A rule set on day 29–31 falls on the last day of shorter months (`clampDayToMonth`). A recorded instance keeps the account and category saved with the payment, not those of the rule, and the annual analyses start from the payments, so a deleted rule keeps its history. Rule start/end months go through `isConfigActiveInMonth` (same file).
- **Budget exclusions**: internal transfers (`category === "Virement Interne"`) and `subCategory === "Intérêts"` are excluded through `isBudgetExcluded` in `services/financeUtils.ts`. The same file holds the extra/standard split and the beneficiary-share helpers (`resolveBeneficiaryAmounts`, `getBeneficiaryStandardShare`, …). Reuse them instead of recomputing.
- **Flags**: `isExtra` (outside the budget), `isSalary` (excluded from analytics; also exists on variable transactions), `isRefund`.
- **Savings pivot rule** (`services/transferRules.ts`, used by `hooks/transfers/useTransferForm.ts`): a transfer from a savings account must go to the joint account, and a transfer into savings must come from the joint account. It is enforced in the client and, since 2.17.0, by the BEFORE trigger `trg_transfers_check_savings_pivot` (skipped when an UPDATE keeps both accounts, so legacy non-compliant transfers can still be renamed).
- **Filters** (`hooks/filterBar/useFilterBarLogic.tsx` for the UI state, `hooks/operations/operationFilters.ts` `filterPlannedItems` for the logic, called by `usePlanner`): a filter that is active but empty (everything unchecked) excludes **all** results. Category options are limited to the current month.
- **Bank CSV import** (2.20.0): `services/bankCsvImport.ts` (pure: parsing, matching against paid items / transfers / unpaid recurring instances, deterministic `imp_…` ids, suggestions), `hooks/operations/useBankCsvImport.ts` (preview state), `BankCsvImportModal` in Operations, and the bulk action `importBankOperations` (one sorting write, one reload, partial failures reported).
- **Projects**: `projects` table, `paid_items.project_id`; managed in Configuration (`ProjectManager`), costs shown in Analytics (`ProjectsCostCard`).
- **Operation reviews** (2.25.0, migrations `20261220120000_operation_reviews.sql` and `20261220150000_operation_review_answers.sql`): `authorized_users.person_id` links an account to a person, and `review_since` is the date from which that person's variable expenses are submitted automatically. An admin can also submit any paid item (a `PENDING` row in `operation_reviews`). The person answers only through the SECURITY DEFINER RPC `answer_operation_review`: « Pour moi » needs no comment, « Pas pour moi » needs a comment and may name a person (`suggested_person_id`, nothing is changed automatically). « Pour moi » on someone else's item replaces its beneficiary shares with that person. The admin handles « Pas pour moi » with `reassign_paid_item`. The pure logic is in `services/operationReviews.ts` (`isAutoReviewCandidate` must match the RPC). The view is `components/features/Review/` (`review`, open to non-admins), with the deep link `/?vue=a-valider` (`services/viewDeepLink.ts`). Both migrations are applied to production (2026-12-20) and the types regenerated; `services/supabaseSchema.ts` only makes `p_comment` and `p_suggested_person_id` of `answer_operation_review` nullable.
- **Admin vs non-admin**: a user is admin when their `authorized_users` row has `isAdmin`. `App.tsx` computes it once (`currentUserIsAdmin`) and provides it through `AdminStatusProvider`; components read `useAdminStatus()`, which returns `actualIsAdmin` (real rights) and `isAdmin` (false in the "view as non-admin" mode of `AdminViewContext`). Editing must check `isAdmin`; drag-and-drop reordering in Operations uses `actualIsAdmin`. Transfers, Analytics and Configuration are admin-only views (`ADMIN_ONLY_VIEWS` in `constants/navigation.ts`): the header, swipe navigation and `currentView` all go through `isViewAllowed`/`getAllowedViews`, and a non-admin who lands on a forbidden view (rights downgraded, "view as non-admin" toggled) falls back to the first allowed view.
- Shared contexts: `ErrorContext` (`useError().showError(err, "contexte")` in handlers; no `alert`/`console.error`), `PeriodNavigationContext` (mounted in `AuthorizedApp` once the settings are loaded, because the initial period depends on `period_type` / `period_value` through `services/monthPeriods.ts`; the month, scope and week stay the same across views).
- The tags system was removed. Do not reintroduce it.

### Supabase data model and RLS

- 14 tables in `public`: `people`, `accounts`, `categories`, `sub_categories`, `authorized_users`, `app_settings`, `saved_labels`, `expense_configs`, `income_configs`, `paid_items`, `paid_item_beneficiaries`, `transfers`, `projects`, `operation_reviews` (2.25.0). Ids are `text`. Amounts are `numeric(12,2)` since 2.19.0 (migration `20261208230000_money_two_decimals.sql`, which aborts without changing anything if a value has more than two decimals; applied to production on 2026-12-08, types regenerated, unchanged). Since 2.17.0 (migration `20261208211040_input_constraints.sql`), `NOT VALID` CHECK constraints bound `paid_items.amount` (> 0, ≤ 1,000,000; since 2.21.0, migration `20261209100000_recurring_not_paid.sql`, 0 is allowed for a recurring instance only: “not paid this month”, no beneficiary shares, see `isRecurringNotPaid` in `financeUtils.ts`), `transfers.amount` (≤ 1,000,000) and both labels (trimmed length 1–500); existing rows were not re-checked. Applied to production on 2026-12-08.
- Single-tenant: no household or user column. Settings are one `app_settings` row with `id = 'global'`. `accounts.owner_id` points to `people`, not to `auth.users`.
- Foreign keys towards `people` and `accounts` are `ON DELETE RESTRICT` since 2.18.0 (migration `20261208213138_data_integrity.sql`): a person or account still used by a paid item, transfer, beneficiary share or rule cannot be deleted (error 23503, explained by `services/errorFormatter.ts`). Only history-free links cascade or `SET NULL`: shares of a deleted paid item, sub-categories of a deleted category, saved labels, a paid item's project. There is no archiving for accounts or people yet. Applied to production on 2026-12-08, types regenerated.
- RPC: `upsert_paid_item_atomic` (SECURITY INVOKER, `search_path = public`, so RLS applies: admins only) and `set_account_balance(p_account_id, p_balance)` (SECURITY DEFINER, checks `is_admin_user()`). Balance triggers: `trg_paid_items_sync_account_balance`, `trg_transfers_sync_account_balance`, through the internal `apply_account_balance_delta` (not executable by API roles). Authorization helpers: `is_allowed_user()`, `is_admin_user()` and `touch_authorized_user_login(p_name, p_avatar_url)` (SECURITY DEFINER, empty `search_path`). Input trigger: `trg_transfers_check_savings_pivot` → `transfers_check_savings_pivot()` (BEFORE INSERT OR UPDATE on `transfers`, raises SQLSTATE 23514, not executable by API roles). `upsert_category_with_sub_categories(p_id, p_name, p_type, p_sub_categories jsonb)` and `suggest_category_from_label(p_label_name)` (used by `hooks/useCategoryAutoSuggest.ts`) are SECURITY INVOKER with an empty `search_path`. Production also has `sync_user_on_login()` (SECURITY DEFINER, `search_path = ''`, not executable by API roles), fired by the trigger `on_auth_user_login` on `auth.users` at each sign-in: it upserts the user's `authorized_users` row (new rows are not approved). It duplicates `useAuthorization` + `touch_authorized_user_login`; it is in the baseline migration but not in the bootstrap. Default privileges for `postgres` in `public` no longer grant anything to `anon`, but PostgreSQL still grants `EXECUTE` on new functions to `PUBLIC`: every new function must be followed by `REVOKE ALL ... FROM PUBLIC, anon` and `GRANT EXECUTE ... TO authenticated`.
- **RLS (since 2.15.0, migration `supabase/archive/migrations/20261208173704_secure_rls_whitelist.sql`):**
  - the 13 business tables: `SELECT` for approved users (`(SELECT public.is_allowed_user())`), `INSERT`/`UPDATE`/`DELETE` for approved admins (`(SELECT public.is_admin_user())`);
  - `authorized_users`: a user reads only their own row and may insert only their own pending request (`is_allowed = false`, `is_admin = false`); admins read all rows and are the only ones who update or delete;
  - `anon` has no grant on tables or functions;
  - `authenticated` has only `SELECT`/`INSERT`/`UPDATE`/`DELETE` on tables, also by default on tables created later (2.27.12, migration `20261224100000_authenticated_table_privileges.sql`): never `GRANT ALL ... TO authenticated`;
  - `authenticated` has column-level `UPDATE` on `accounts`, every column except `current_balance` (a column added to `accounts` later needs its own `GRANT UPDATE (col)`);
  - the helpers match `auth.jwt() ->> 'email'` (lower-cased) against `authorized_users`.

  So a non-admin is read-only at the database level: any write from a non-admin session fails with an RLS error. Keep hiding write actions in the UI, and give every new table the same four policies (migration + `database_complete.sql`). It was applied to production on 2026-12-08 and verified (anonymous requests get `401 permission denied` on all 13 tables).

- New users: on first Google login, `useAuthorization` inserts `{ email, is_allowed: false }` into `authorized_users`; an admin approves them in Configuration > Users. Last login is recorded through the RPC `touch_authorized_user_login`, never by a direct `UPDATE`. `useAuthorization` re-reads the user's row when the tab becomes visible or focused, at most every 5 minutes (`AUTHORIZATION_REVALIDATE_INTERVAL_MS`): `PGRST116` (no row) revokes access, any other error keeps the current state. If the first check fails for a network or server reason, `isAuthorized` stays `null` with an `error`, and `AuthorizationErrorView` offers a retry (2.27.4); only a real refusal shows `UnauthorizedView`. OAuth uses the PKCE flow (`services/supabase.ts`); the redirect URL is the app origin. The admin role cannot be granted from the UI: set `is_admin = true` in SQL. At least one row must have `is_allowed` and `is_admin`, otherwise nobody can write.

### Conventions

- No `any` and no unjustified casts. Do not declare sub-components inside a component body. Views must handle `loading` and `error`.
- `tsconfig.json` enables `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` and `noImplicitOverride`. Indexed reads are `T | undefined`: use `map[k] ??= init`, a local variable plus a guard, `.at(-1)` or destructuring defaults rather than `!`. Prefix an unused callback parameter with `_`.
- If you change a calculation rule, add or update Vitest tests. If you touch operations or filters, check the Standard, Extra and Salary cases and the active-but-empty case.
- Files: components in PascalCase `.tsx`, hooks `useXxx.ts` grouped by domain under `hooks/<domain>/` (most domains have an `index.ts` barrel), services in camelCase. Components are almost all `React.FC<XxxProps>` with a named export.
- Accessibility (`eslint-plugin-jsx-a11y`, enforced by lint): dialogs use `Modal`/`ConfirmModal` or `useDialog` (`hooks/ui/useDialog.ts`), never a bare overlay `div`; icon-only buttons need an `aria-label`; a clickable non-button element needs a role, `tabIndex` and `onKeyDown={onActivationKey(...)}` (`components/ui/keyboard.ts`); purely visual overlays and wrappers get `role="presentation"`; form labels use `htmlFor`/`id` or wrap their control (`TextInput`, `AmountInput`, `SelectInput` and `SearchableTextInput` link theirs with `useId`; `FormField` wraps exactly one control); an action must never be visible on hover only; a temporary confirmation message uses `Toast` (`role="status"`). Body text is at least `text-slate-500` (contrast).
- Styling: Tailwind utility classes only; icons from `lucide-react`. Prettier: printWidth 160, double quotes. Never put two utilities that set the same property on one element (e.g. `Card`'s default `shadow-xs` plus `shadow-xl` passed in `className`, or a base `text-slate-500` plus a conditional `text-indigo-600`): the winner depends on the order of the generated CSS, which Tailwind 4 changed. Drop the losing class or don't use the wrapper. Since 2.27.2 no caller class loses that way; the overrides that remain (`text-sm` on `CardTitle`, `border-b-0` on `CardHeader`, `p-6`/`p-8` on `CardContent`, `transition-opacity` on `ClickableAmount`) win today because of where Tailwind 4 sorts them. For a state-dependent style, put each variant in its own branch (`cond ? "bg-x text-y" : "bg-z text-w"`), never a base class plus a conditional override; to beat a wrapper default, use the important modifier (`bg-amber-50/50!`). Children of `space-y-*` / `divide-y` should not carry their own vertical margins or borders (Tailwind 4 applies them to the previous sibling, with zero specificity).
- Errors: `useBudget` actions report their own errors (see the action contract above); other async handlers use `try/catch` + `useError().showError(err, "contexte")`. Logging goes through `services/logger.ts`, not `console.*` (ESLint only allows `console.warn`/`console.error`).
- Persisted UI preferences (filters, sort mode, search) live in `localStorage`; business data never does.

## Known pitfalls

- **Dates:** `new Date().toISOString().slice(0, 10)` returns the UTC date, which is yesterday in France between midnight and 01:00/02:00. Use `toLocalISODate()` (`services/dateUtils.ts`) for any "today" or cutoff date. `new Date("YYYY-MM-DD")` parses as UTC midnight: read date keys with `parseLocalDate()` (same file), which returns local midnight.
- **Money:** amounts are JS floats. Round with `roundMoney` / sum with `sumMoney` / split with `splitMoneyEvenly` (`services/financeUtils.ts`); `apiCrud.ts` rounds every amount it writes. Display amounts with `formatCurrency(amount, { decimals, sign, symbol })` (`services/currencyFormat.ts`, `fr-FR`, narrow no-break space as thousands separator, never `-0`), not `toFixed(2) + " €"`; `toFixed` remains only for percentages, input values and the CSV number format. Parse and validate form input with `services/validation.ts` (`parseAmountInput` rounds to cents, `getCommonInputErrors`, `isValidDateKey`); its limits (1,000,000 €, 200-char labels) are stricter than the database constraints.
- **Bootstrap SQL:** since 2.18.0, sections 0–2 of `startup/database_complete.sql` are rebuilt from the production schema dump and the script is tested on PostgreSQL 17 (fresh install, run twice). Since 2.27.1, `supabase/migrations/` starts with the baseline `20261221120000_baseline.sql`: a `pg_dump` of the production `public` schema, put in dependency order with explicit grants, and checked object by object against production on 2026-12-21 (columns, constraints, indexes, policies, function bodies, triggers, ACLs, comments). It replaces the 11 earlier migrations (the first one was empty), now in `supabase/archive/migrations/`: the CLI does not read that folder, and code comments still cite those files by name. Production has the baseline marked as applied (`supabase migration repair`), never run. Both the migrations and the bootstrap now rebuild the schema; keep both in sync for every DB change.
- Releases: pushing a `vX.Y.Z` tag yourself makes `release.yml` skip the release. Let the workflow create tags. The workflow also skips any push whose version already has a tag: once a version is released (check `gh release list` or `git tag`), new commits need a new CHANGELOG entry and version, or they get no release (2.27.2 exists because Tailwind 4 and the baseline migration landed after the 2.27.1 release).
- The GitHub repository is public. The production Supabase project ref is in `package.json`. Never commit keys, `.env`, or screenshots with real data.

## Do not

- Do not call Supabase or `services/*` from components.
- Do not write `accounts.current_balance` from the client (no full-row account upsert, no client-side balance arithmetic persisted), and do not ignore the `error` of any Supabase request.
- Do not use or add a `service_role` key, and do not treat client-side admin/whitelist checks as the only protection: every rule must also exist in RLS.
- Do not loosen RLS (no `USING (true)`, no `auth.role() = 'authenticated'` policies, no grants to `anon`), and do not write to `authorized_users` from the client outside the admin functions in `apiCrud.ts`.
- Do not convert snake_case/camelCase outside `apiMappers.ts`.
- Do not edit `services/database.types.ts` by hand, and do not add `ON DELETE CASCADE` from history tables (`paid_items`, `transfers`, `paid_item_beneficiaries`, rules) towards `people` or `accounts`.
- Do not reintroduce the tags system.
- Do not commit `.env`, `supabase/.temp/` or `dist/`.
- Do not push version tags by hand, and do not bump `package.json` without a matching CHANGELOG entry.
- Do not run `npm audit fix --force` or major upgrades (TypeScript 7) as a side effect of another change.

## Database changes

Do both of the following:

1. Add a timestamped migration in `supabase/migrations/`.
2. Update `startup/database_complete.sql`. It is the bootstrap script for new installations and must stay complete and re-runnable on its own.
3. If the client uses the change before the types are regenerated, declare it in `services/supabaseSchema.ts`; after the user has applied the migration, run `npm run supabase:types` and drop overrides that became redundant.

Test SQL on a throwaway local PostgreSQL 17 with stubbed `anon`/`authenticated`/`service_role` roles and `auth.jwt()`/`auth.uid()` (Docker is not available for `supabase start`). Mention the migration in the CHANGELOG entry, and say whether it must be applied before the deploy.

## Versioning / release

- Add a new `## [X.Y.Z] - YYYY-MM-DD` entry at the top of `CHANGELOG.md`, in French and in Keep a Changelog format with emoji section headings, as in the existing entries.
- A local, untracked `.git/hooks/pre-commit` copies the top CHANGELOG version into `package.json`. If the hook is missing, bump `package.json` by hand.
- When a push to `main` carries a new version, `.github/workflows/release.yml` tags `vX.Y.Z` and publishes a GitHub release. The release notes come from that version's CHANGELOG section. It runs through `workflow_run` after the `CI` workflow and only if CI succeeded on a push to `main`, tagging the exact commit CI validated; a red CI publishes nothing (fix it and push again, the release follows).
- The Settings screen shows the version, read from `package.json` (`VersionInfoCard`), and the notes of the latest version, parsed by `services/changelogParser.ts`. The Vite plugin `latestChangelogOnly` (`vite.config.ts`) reduces `CHANGELOG.md?raw` to that section, so the full changelog never ships.
