import { useState, useEffect, useRef } from "react";
import { Session } from "@supabase/supabase-js";
import { supabase } from "../services/supabase";
import { logger } from "../services/logger";

/**
 * Hook vérifiant si l'utilisateur connecté est autorisé via la whitelist.
 */
export const useAuthorization = (session: Session | null) => {
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const checkedRef = useRef(false);

  useEffect(() => {
    const checkAuthorization = async () => {
      // Si pas de session, attendre qu'elle arrive (ne pas bloquer avec la ref)
      if (!session?.user?.email) {
        setIsAuthorized(null);
        setLoading(true);
        return;
      }

      // Si on a déjà vérifié cet email, ne pas revérifier (évite les refresh de token)
      if (checkedRef.current) return;

      try {
        setLoading(true);
        const userEmail = session.user.email;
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
          checkedRef.current = true;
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
        checkedRef.current = true;
      } catch (err) {
        const error = err as Error;
        logger.error("Authorization check error:", error);
        setError(error.message || "Érreur lors de la vérification");
        setIsAuthorized(false);
        setLoading(false);
        checkedRef.current = true;
      }
    };

    checkAuthorization();
  }, [session]);

  return { isAuthorized, loading, error };
};
