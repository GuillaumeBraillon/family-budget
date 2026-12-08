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
  resolve: {
    alias: {
      "@": path.resolve("."),
    },
  },
});
