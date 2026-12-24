import { readFileSync } from "fs";
import path from "path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * `CHANGELOG.md?raw` ne contient que la section de la version la plus récente, la seule affichée par
 * l'application (services/changelogParser.ts). Le journal complet dépasse 250 kB et grossit à chaque
 * version (audit du 2026-12-23, M7).
 */
const latestChangelogOnly = (): Plugin => ({
  name: "latest-changelog-only",
  enforce: "pre",
  load(id) {
    if (!id.endsWith("/CHANGELOG.md?raw")) return null;
    const file = id.slice(0, -"?raw".length);
    this.addWatchFile(file);
    const [, latest = ""] = readFileSync(file, "utf-8").split(/^(?=## \[\d)/m);
    return { code: `export default ${JSON.stringify(latest)};`, moduleType: "js" };
  },
});

export default defineConfig({
  server: {
    port: 3000,
    // localhost par défaut : le serveur de dev ne doit pas être joignable depuis le réseau.
    // Pour tester sur mobile : `npm run dev:lan` (équivaut à --host).
    host: "localhost",
  },
  plugins: [latestChangelogOnly(), react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        // Bibliothèques dans des fichiers séparés (P2-1) : elles changent rarement et restent en cache
        // d'une version de l'application à l'autre. Les vues secondaires sont chargées à la demande
        // (React.lazy dans App.tsx).
        // Un groupe embarque aussi les dépendances de ses modules : la priorité la plus haute range
        // React (dont `react/jsx-runtime`) dans `react` avant que dnd-kit ne l'entraîne dans son
        // fichier, ce qui ferait charger dnd-kit dès la première page.
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
            { name: "supabase", test: /node_modules[\\/]@supabase[\\/]/, priority: 20 },
            { name: "dnd-kit", test: /node_modules[\\/]@dnd-kit[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve("."),
    },
  },
});
