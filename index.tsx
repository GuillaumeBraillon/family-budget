import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { installStaleChunkReload } from "./services/staleChunkReload";
import { captureViewFromUrl } from "./services/viewDeepLink";
// Police Inter auto-hébergée (aucune requête vers Google Fonts)
import "@fontsource/inter/latin-300.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "./src/index.css";

// Après un déploiement, une vue chargée à la demande depuis un onglet resté ouvert n'existe plus :
// on recharge la page une fois pour prendre la nouvelle version (services/staleChunkReload.ts).
installStaleChunkReload();

// Lien direct vers une vue (`/?vue=a-valider`) : retenu avant la connexion Google, qui ne le conserve pas
captureViewFromUrl();

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);

// Service worker de la PWA (public/sw.js). Enregistré ici plutôt que dans un script inline
// d'index.html, pour que la Content-Security-Policy (vercel.json) puisse interdire tout script inline.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((err) => console.warn("Enregistrement du service worker impossible :", err));
  });
}
