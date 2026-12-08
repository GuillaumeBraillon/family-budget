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

const ISO_DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;

/**
 * Lit une date `YYYY-MM-DD` (ou un horodatage qui commence ainsi) comme une date LOCALE à minuit.
 *
 * `new Date("2026-03-01")` est interprété en UTC minuit : correct en France, mais la veille au
 * soir dans un fuseau négatif (`getDate()` renvoie alors 28 février). Utiliser cette fonction pour
 * toute date calendaire venant de la base ou d'un champ `<input type="date">`.
 * Renvoie une date invalide (`getTime()` = NaN) si la chaîne ne commence pas par `YYYY-MM-DD`.
 */
export const parseLocalDate = (value: string): Date => {
  const match = ISO_DATE_PREFIX.exec(value);
  if (!match) return new Date(Number.NaN);
  const [, y, m, d] = match;
  return new Date(Number(y), Number(m) - 1, Number(d));
};
