import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.ts";

// Reprend la configuration Vite (plugin React, alias `@`) pour que les tests résolvent les imports
// comme l'application.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: "./tests/setupTests.ts",
      include: ["tests/**/*.test.{ts,tsx}"],
      coverage: {
        provider: "v8",
        include: ["hooks/**/*.{ts,tsx}", "services/**/*.ts", "constants/**/*.ts"],
        // Fichier généré par `npm run supabase:types` (types seulement)
        exclude: ["services/database.types.ts"],
        reporter: ["text-summary", "html"],
        // Seuils sur les modules de calcul critiques (soldes, règles budgétaires, filtres, mappers) :
        // une baisse de couverture y fait échouer `npm run test:coverage` et la CI.
        thresholds: {
          "services/financeUtils.ts": { statements: 90, branches: 80, functions: 95, lines: 95 },
          "hooks/budget/useBudgetBalances.ts": { statements: 90, branches: 85, functions: 95, lines: 95 },
          "services/apiMappers.ts": { statements: 90, branches: 85, functions: 90, lines: 95 },
          "services/avatarUtils.ts": { statements: 100, branches: 100, functions: 100, lines: 100 },
          "services/transferRules.ts": { statements: 100, branches: 90, functions: 100, lines: 100 },
          "services/dateUtils.ts": { statements: 100, branches: 100, functions: 100, lines: 100 },
          "hooks/operations/operationFilters.ts": { statements: 90, branches: 75, functions: 85, lines: 90 },
          "hooks/sorting/sanitizeOperationsSorting.ts": { statements: 100, branches: 100, functions: 100, lines: 100 },
          "hooks/transfers/useTransfersData.ts": { statements: 90, branches: 90, functions: 90, lines: 95 },
          "hooks/dashboard/useDashboardData.ts": { statements: 85, branches: 80, functions: 85, lines: 85 },
          "hooks/dashboard/useBeneficiaryData.ts": { statements: 90, branches: 75, functions: 95, lines: 95 },
          "hooks/accounts/useAccountBalancesAtDate.ts": { statements: 85, branches: 95, functions: 70, lines: 90 },
        },
      },
    },
  })
);
