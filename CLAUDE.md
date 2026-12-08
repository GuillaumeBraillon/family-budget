# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Family budget web app (PWA): React 19 + TypeScript (strict) + Vite + Tailwind, backed by Supabase (Postgres, Google OAuth, RLS), deployed on Vercel. The UI, code comments, CHANGELOG and commit messages are in **French**: keep writing them in French.

`.github/copilot-instructions.md` holds the detailed business rules. Read it before changing financial calculations, filters, permissions or transfers. Its "version actuelle" line is out of date; `package.json` has the current version.

## Commands

```bash
npm run dev               # Vite dev server on port 3000 (vite.config.ts), not 5173 as README says
npm run build             # production build
npm run tsc               # type check (tsc --noEmit)
npm run lint              # eslint, --max-warnings 0 (tests/ are ignored by eslint)
npm run format:check      # prettier (printWidth 160, double quotes)
npm run "check commit"    # format + lint:fix + tsc + tests (script name contains a space)

npx vitest run                                # all tests once (`npm test` starts watch mode)
npx vitest run tests/usePlanner.test.ts       # one file
npx vitest run -t "nom du test"               # by test name
```

CI (`.github/workflows/ci.yml`) runs `format:check`, `tsc`, `lint` and `test`. Run all four before you consider a change done. Tests live only in `tests/**/*.test.ts(x)` (jsdom, globals, `@testing-library/react`).

Supabase CLI helpers: `npm run supabase:check` verifies that the folder is linked to the project declared under `"supabase"` in package.json. `supabase:link` links it, and `supabase:migrations` lists remote migrations.

## Architecture

The app has no router. `App.tsx` gates rendering in this order: env configured (`isSupabaseConfigured`) → auth (`useAuth`) → whitelist (`useAuthorization`) → data (`useBudget`). It then switches on `currentView` from `useAppNavigation`. Feature views live in `components/features/<View>/`. Shared UI follows Atomic Design in `components/ui/{atoms,molecules}`. Configuration screens use their own `molecules/organisms` split.

### Data flow (strict layering)

```
Supabase ← services/supabase.ts
   ↑
services/api.ts (fetchInitialData + re-exports)  /  services/apiCrud.ts (writes, RPC)
   ↑  services/apiMappers.ts: snake_case dbTypes.ts ↔ camelCase types.ts
hooks/useBudget.ts  ← single source of truth, exposes state + `actions.*`
   ├─ hooks/budget/useBudgetActions.ts   (CRUD wrappers that reload)
   └─ hooks/budget/useBudgetBalances.ts  (account balance adjustments)
   ↑
App.tsx → views receive data/actions as props → feature hooks (hooks/<domain>/) derive view state
```

- Components never call Supabase or `services/*` directly. Everything goes through `useBudget().actions`, which mutates and then calls `loadData(true)` (a silent full reload).
- **Account balances are stored values, not computed ones.** Every mutation that affects money first calls a `balanceHandlers.*` method to adjust `accounts.balance`, comparing the old item with the new one: paying an item, editing or deleting a variable transaction, a transfer. Any new mutation path must do the same, or balances will drift.
- Snake/camel conversion happens only in `apiMappers.ts`. A new DB column needs changes in `dbTypes.ts`, `apiMappers.ts` and `types.ts`, plus mapper tests (`tests/apiMappers.test.ts`).
- Marking an item as paid uses the RPC `upsert_paid_item_atomic`, called in `apiCrud.ts`.
- `sanitizeOperationsSorting` keeps the manual-sort arrays `settings.operations_sorting` / `accounts_sorting` in sync whenever items are created.

### Domain model

- **Configs vs instances**: `ExpenseConfig` / `IncomeConfig` are recurring rules. `hooks/usePlanner.ts` builds the month's `PlannedItem[]` from them, plus `VariableTransaction`s and `PaidItemDetails`. An instance id is `{configId}-YYYY-MM`, and that key links it to `paid_items`. Periods within a month depend on `settings.period_type`.
- **Budget exclusions**: internal transfers (`category === "Virement Interne"`) and `subCategory === "Intérêts"` are excluded through `isBudgetExcluded` in `services/financeUtils.ts`. The same file holds the extra/standard split and the beneficiary-share helpers (`resolveBeneficiaryAmounts`, `getBeneficiaryStandardShare`, …). Reuse them instead of recomputing.
- **Flags**: `isExtra` (outside the budget), `isSalary` (excluded from analytics; also exists on variable transactions), `isRefund`.
- **Savings pivot rule** (`hooks/transfers/useTransferForm.ts`): a transfer from a savings account must go to the joint account, and a transfer into savings must come from the joint account.
- **Filters** (`hooks/filterBar/useFilterBarLogic.tsx`, `hooks/operations/*`): a filter that is active but empty (everything unchecked) excludes **all** results. Category options are limited to the current month.
- **Admin vs non-admin**: a user is admin when their `authorized_users` row has `isAdmin`. `AdminViewContext` adds a "view as non-admin" mode. Editing and drag-and-drop reordering must check the effective admin status.
- Shared contexts: `ErrorContext` (`useError().showError(err, "contexte")` in handlers; no `alert`/`console.error`), `PeriodNavigationContext` (the month, scope and week stay the same across views).
- The tags system was removed. Do not reintroduce it.

### Conventions

- No `any` and no unjustified casts. Do not declare sub-components inside a component body. Views must handle `loading` and `error`.
- If you change a calculation rule, add or update Vitest tests. If you touch operations or filters, check the Standard, Extra and Salary cases and the active-but-empty case.

## Database changes

Do both of the following:

1. Add a timestamped migration in `supabase/migrations/`.
2. Update `startup/database_complete.sql`. It is the bootstrap script for new installations and must stay complete on its own.

Mention the migration in the CHANGELOG entry.

## Versioning / release

- Add a new `## [X.Y.Z] - YYYY-MM-DD` entry at the top of `CHANGELOG.md`, in French and in Keep a Changelog format with emoji section headings, as in the existing entries.
- A local, untracked `.git/hooks/pre-commit` copies the top CHANGELOG version into `package.json`. If the hook is missing, bump `package.json` by hand.
- When a push to `main` carries a new version, `.github/workflows/release.yml` tags `vX.Y.Z` and publishes a GitHub release. The release notes come from that version's CHANGELOG section.
- The Settings screen shows the version, read from `package.json` (`VersionInfoCard`), and the changelog, parsed by `services/changelogParser.ts`.
