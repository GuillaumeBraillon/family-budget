/**
 * @file Filtrage des URL d'avatar
 * @description `avatar_url` provient des métadonnées OAuth de l'utilisateur. Seules les images
 * servies en HTTPS par Google (comptes Google, seul fournisseur de connexion) sont affichées :
 * une URL arbitraire pourrait servir de pixel de suivi (IP de l'administrateur qui l'affiche).
 */

const ALLOWED_AVATAR_HOST_SUFFIX = ".googleusercontent.com";

/**
 * Renvoie l'URL si elle pointe vers un avatar Google en HTTPS, sinon `null` (afficher l'icône par défaut).
 */
export const getSafeAvatarUrl = (url: unknown): string | null => {
  if (typeof url !== "string" || url.trim() === "") return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    return parsed.hostname.endsWith(ALLOWED_AVATAR_HOST_SUFFIX) ? parsed.toString() : null;
  } catch {
    return null;
  }
};
