import { useState, useEffect, useRef, useCallback } from "react";
import { Session } from "@supabase/supabase-js";
import { supabase } from "../services/supabase";
import { logger } from "../services/logger";

/** Délai minimal entre deux revérifications de l'autorisation au retour sur l'application */
export const AUTHORIZATION_REVALIDATE_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Hook vérifiant si l'utilisateur connecté est autorisé via la whitelist.
 *
 * - Vérification complète à la connexion, et de nouveau si l'utilisateur change (autre compte
 *   dans le même onglet).
 * - Revérification légère (lecture de `is_allowed`) au retour sur l'application, au plus toutes
 *   les 5 minutes : un accès révoqué par un admin est coupé sans attendre un rechargement.
 *   La RLS refuse de toute façon les données à un utilisateur révoqué.
 */
export const useAuthorization = (session: Session | null) => {
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  // Vérification impossible (réseau, serveur) : à distinguer d'un refus (`isAuthorized === false`)
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const retry = useCallback(() => setRetryCount((count) => count + 1), []);
  // Email déjà vérifié (évite de revérifier à chaque rafraîchissement du jeton) et date de la vérification
  const checkedEmailRef = useRef<string | null>(null);
  const lastCheckRef = useRef(0);

  useEffect(() => {
    const markChecked = (email: string) => {
      checkedEmailRef.current = email;
      lastCheckRef.current = Date.now();
    };

    const checkAuthorization = async () => {
      // Si pas de session, attendre qu'elle arrive (ne pas bloquer avec la ref)
      if (!session?.user?.email) {
        checkedEmailRef.current = null;
        setIsAuthorized(null);
        setLoading(true);
        return;
      }

      // Si on a déjà vérifié cet email, ne pas revérifier (évite les refresh de token)
      if (checkedEmailRef.current === session.user.email) return;

      const userEmail = session.user.email;
      try {
        setLoading(true);
        setError(null);
        const userName = session.user.user_metadata?.full_name || session.user.user_metadata?.name;
        const avatarUrl = session.user.user_metadata?.avatar_url || session.user.user_metadata?.picture;

        // Vérifier si l'utilisateur existe déjà
        const { data, error: dbError } = await supabase.from("authorized_users").select("email, is_allowed").eq("email", userEmail).single();

        if (dbError && dbError.code !== "PGRST116") {
          // PGRST116 = Aucun résultat (email non trouvé)
          throw dbError;
        }

        // Si l'utilisateur n'existe pas, créer sa demande d'accès (is_allowed = false).
        // La RLS n'autorise que sa propre ligne, non approuvée et non admin.
        if (!data) {
          const { error: insertError } = await supabase.from("authorized_users").insert({
            email: userEmail,
            name: userName,
            avatar_url: avatarUrl,
            is_allowed: false,
            added_at: new Date().toISOString(),
          });

          // Une demande déjà existante (23505) n'est pas une erreur bloquante
          if (insertError && insertError.code !== "23505") {
            logger.warn("Demande d'accès non enregistrée :", insertError.message);
          }

          setIsAuthorized(false);
          setLoading(false);
          markChecked(userEmail);
          return;
        }

        // Vérifier si l'utilisateur est autorisé
        const authorized = data.is_allowed === true;

        setIsAuthorized(authorized);

        // Mettre à jour last_login_at et les infos si autorisé.
        // Passe par une RPC : la RLS réserve l'UPDATE de authorized_users aux admins,
        // et la RPC ne modifie que last_login_at / name / avatar_url de l'utilisateur courant.
        if (authorized) {
          const { error: touchError } = await supabase.rpc("touch_authorized_user_login", {
            p_name: userName ?? null,
            p_avatar_url: avatarUrl ?? null,
          });

          // Non bloquant : l'accès est accordé même si la date de connexion n'est pas enregistrée
          if (touchError) {
            logger.warn("Mise à jour de la dernière connexion impossible :", touchError.message);
          }
        }

        setLoading(false);
        markChecked(userEmail);
      } catch (err) {
        const error = err as Error;
        logger.error("Authorization check error:", error);
        // L'accès reste fermé (null), sans marquer l'email comme vérifié : `retry` ou un
        // rafraîchissement de la session relance la vérification.
        setError(error.message || "Erreur lors de la vérification");
        setIsAuthorized(null);
        setLoading(false);
      }
    };

    checkAuthorization();
  }, [session, retryCount]);

  // Revérification au retour sur l'application (onglet de nouveau visible ou fenêtre active)
  const sessionEmail = session?.user?.email;
  useEffect(() => {
    if (!sessionEmail) return;

    const revalidate = async () => {
      if (document.visibilityState !== "visible") return;
      if (checkedEmailRef.current !== sessionEmail) return; // vérification initiale pas encore faite
      if (Date.now() - lastCheckRef.current < AUTHORIZATION_REVALIDATE_INTERVAL_MS) return;
      lastCheckRef.current = Date.now();

      const { data, error: dbError } = await supabase.from("authorized_users").select("email, is_allowed").eq("email", sessionEmail).single();

      // PGRST116 : la ligne a été supprimée, l'accès est retiré. Autre erreur (réseau…) : état inchangé
      if (dbError && dbError.code !== "PGRST116") {
        logger.warn("Revérification de l'autorisation impossible :", dbError.message);
        return;
      }
      setIsAuthorized(data?.is_allowed === true);
    };

    document.addEventListener("visibilitychange", revalidate);
    window.addEventListener("focus", revalidate);
    return () => {
      document.removeEventListener("visibilitychange", revalidate);
      window.removeEventListener("focus", revalidate);
    };
  }, [sessionEmail]);

  return { isAuthorized, loading, error, retry };
};
