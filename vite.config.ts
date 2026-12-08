import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  server: {
    port: 3000,
    // localhost par défaut : le serveur de dev ne doit pas être joignable depuis le réseau.
    // Pour tester sur mobile : `npm run dev:lan` (équivaut à --host).
    host: "localhost",
  },
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Bibliothèques dans des fichiers séparés (P2-1) : elles changent rarement et restent en cache
        // d'une version de l'application à l'autre. Les vues secondaires sont chargées à la demande
        // (React.lazy dans App.tsx).
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react";
          if (id.includes("node_modules/@supabase/")) return "supabase";
          if (id.includes("node_modules/@dnd-kit/")) return "dnd-kit";
          return undefined;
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
