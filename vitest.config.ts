import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./tests/setupTests.ts",
    include: ["tests/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["hooks/**/*.{ts,tsx}", "services/**/*.ts", "constants/**/*.ts"],
      reporter: ["text-summary", "html"],
      // Seuils sur les modules de calcul critiques (soldes, règles budgétaires, mappers) :
      // une baisse de couverture y fait échouer `npm run test:coverage` et la CI.
      thresholds: {
        "services/financeUtils.ts": { statements: 90, branches: 80, functions: 95, lines: 95 },
        "hooks/budget/useBudgetBalances.ts": { statements: 90, branches: 85, functions: 95, lines: 95 },
        "services/apiMappers.ts": { statements: 75, branches: 70, functions: 50, lines: 85 },
        "services/avatarUtils.ts": { statements: 100, branches: 100, functions: 100, lines: 100 },
      },
    },
  },
});
