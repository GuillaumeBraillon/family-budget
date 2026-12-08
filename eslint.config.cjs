/**
 * Configuration ESLint « flat » native (ESLint 10), sans FlatCompat (audit P2-18).
 *
 * - TypeScript / React : règles recommandées de typescript-eslint, eslint-plugin-react,
 *   react-hooks et jsx-a11y (accessibilité) ;
 * - `no-explicit-any` en erreur ;
 * - tests lintés avec des règles assouplies ;
 * - scripts Node (`scripts/**`) en CommonJS.
 *
 * eslint-plugin-react et eslint-plugin-jsx-a11y n'annoncent pas encore ESLint 10 : `fixupPluginRules`
 * adapte leurs règles à l'API actuelle, et `overrides` (package.json) accepte la peer dependency.
 */
const globals = require("globals");
const js = require("@eslint/js");
const { fixupPluginRules } = require("@eslint/compat");
const tsPlugin = require("@typescript-eslint/eslint-plugin");
const react = require("eslint-plugin-react");
const reactHooks = require("eslint-plugin-react-hooks");
const jsxA11y = require("eslint-plugin-jsx-a11y");

const TS_FILES = ["**/*.{ts,tsx}"];

module.exports = [
  {
    ignores: ["**/node_modules", "**/dist", "**/build", "**/.vite", "**/.vercel", "**/coverage", "public/sw.js", "services/database.types.ts"],
  },

  js.configs.recommended,

  // TypeScript (parseur + règles recommandées) sur les fichiers .ts / .tsx
  ...tsPlugin.configs["flat/recommended"].map((config) => ({ ...config, files: TS_FILES })),

  // React, hooks et accessibilité
  {
    files: TS_FILES,
    plugins: {
      react: fixupPluginRules(react),
      "react-hooks": reactHooks,
      "jsx-a11y": fixupPluginRules(jsxA11y),
    },
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: "detect" } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat["jsx-runtime"].rules,
      ...reactHooks.configs.flat.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,

      "react/prop-types": "off",
      "react/no-unescaped-entities": "off",
      "react-hooks/exhaustive-deps": "warn",

      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],

      // autoFocus n'est utilisé que dans des fenêtres ouvertes par l'utilisateur (formulaires en modale),
      // où placer le focus dans la fenêtre est le comportement attendu (hooks/ui/useDialog.ts).
      "jsx-a11y/no-autofocus": "off",
      // Libellé imbriqué un peu plus profondément que le défaut (texte dans un <span> d'un <div>)
      "jsx-a11y/label-has-associated-control": ["error", { assert: "either", depth: 3 }],

      "no-console": ["warn", { allow: ["warn", "error"] }],
      "prefer-const": "warn",
    },
  },

  // Tests : mêmes règles, assouplies pour les doublures et les données de test
  {
    files: ["tests/**/*.{ts,tsx}"],
    languageOptions: { globals: { ...globals.node } },
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
      "no-console": "off",
    },
  },

  // Fichiers de configuration à la racine (Vite, Vitest, Tailwind, PostCSS) : exécutés par Node
  {
    files: ["*.config.{js,cjs,mjs,ts}"],
    languageOptions: { globals: { ...globals.node } },
  },

  // Scripts Node en CommonJS (ex. : scripts/supabase-project.cjs, outil CLI qui écrit dans la console)
  {
    files: ["scripts/**/*.cjs", "eslint.config.cjs"],
    languageOptions: { globals: { ...globals.node }, sourceType: "commonjs" },
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "no-console": "off",
    },
  },
];
