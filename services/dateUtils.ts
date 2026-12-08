/**
 * Dates calendaires en heure locale.
 *
 * `new Date().toISOString().slice(0, 10)` renvoie la date UTC : en France, entre minuit et
 * 01h00 (02h00 l'été), c'est encore la veille. Une opération saisie le 1er du mois juste après
 * minuit était alors rattachée au mois précédent. Utiliser `toLocalISODate` pour toute date
 * « du jour » destinée à un champ `YYYY-MM-DD`.
 */

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Date locale au format `YYYY-MM-DD` (aujourd'hui par défaut). */
export const toLocalISODate = (date: Date = new Date()): string => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
