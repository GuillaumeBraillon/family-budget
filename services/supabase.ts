import { createClient, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabaseSchema";

/**
 * Récupère la configuration Supabase.
 * Priorité 1 : Variables d'environnement .env (build time)
 * Note: Le support localStorage a été supprimé pour des raisons de sécurité et de cohérence.
 */
export const getSupabaseConfig = () => {
  // Variables d'environnement Vite (build time)
  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID?.trim() || "";
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || "";

  // Construction standard de l'URL Supabase
  const url = projectId ? `https://${projectId}.supabase.co` : "";

  const isFromEnv = !!projectId && !!key;

  return { url, key, projectId, isFromEnv };
};

/**
 * Instance initiale du client Supabase.
 */
const config = getSupabaseConfig();
// Flux OAuth PKCE : au retour de Google, l'URL ne contient qu'un code à usage unique (échangé
// contre la session par supabase-js, puis retiré de l'URL), et non les jetons eux-mêmes.
export const supabase: SupabaseClient<Database> = createClient<Database>(config.url || "https://placeholder.supabase.co", config.key || "placeholder", {
  auth: { flowType: "pkce" },
});

/**
 * Nettoie uniquement le token d'authentification OAuth (session expirée).
 */
export const clearAuthSession = () => {
  const { projectId } = getSupabaseConfig();
  if (projectId) {
    const authTokenKey = `sb-${projectId}-auth-token`;
    localStorage.removeItem(authTokenKey);
  }
};

/**
 * Vérifie si les variables d'environnement Supabase sont configurées dans .env
 */
export const isSupabaseConfigured = () => {
  const { url, key } = getSupabaseConfig();
  return url.length > 10 && key.length > 10 && url.startsWith("http");
};
