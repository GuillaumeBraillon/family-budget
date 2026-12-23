import React from "react";
import { LogOut, RefreshCcw, WifiOff } from "lucide-react";

interface AuthorizationErrorViewProps {
  onRetry: () => void;
  onLogout: () => void;
}

/**
 * Vue affichée quand l'autorisation n'a pas pu être vérifiée (hors ligne, serveur injoignable).
 * Ce n'est pas un refus : voir `UnauthorizedView` pour un compte non autorisé.
 */
export const AuthorizationErrorView: React.FC<AuthorizationErrorViewProps> = ({ onRetry, onLogout }) => (
  <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
    <div role="alert" className="bg-white p-8 rounded-xl shadow-lg max-w-md text-center border border-amber-100 animate-in zoom-in duration-300">
      <div className="bg-amber-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 text-amber-600">
        <WifiOff size={40} aria-hidden="true" />
      </div>

      <h1 className="text-2xl font-bold text-slate-900 mb-3">Vérification impossible</h1>
      <p className="text-slate-600 mb-6 leading-relaxed">Votre accès n'a pas pu être vérifié. Contrôlez votre connexion internet, puis réessayez.</p>

      <div className="flex flex-col gap-3">
        <button
          onClick={onRetry}
          className="w-full bg-indigo-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
        >
          <RefreshCcw size={18} aria-hidden="true" />
          Réessayer
        </button>
        <button
          onClick={onLogout}
          className="w-full bg-white text-slate-700 px-6 py-3 rounded-lg font-bold border border-slate-300 hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
        >
          <LogOut size={18} aria-hidden="true" />
          Se déconnecter
        </button>
      </div>
    </div>
  </div>
);
