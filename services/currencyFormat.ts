/**
 * Formatage des montants en euros, unique pour toute l'application.
 *
 * Avant, `toFixed(2) + " €"` (« 1234.50 € ») et `toLocaleString` (« 1 234,50 € ») coexistaient.
 * `formatCurrency` suit la convention française : virgule décimale, espace insécable fine entre
 * les milliers et espace insécable avant « € ». Le montant est d'abord arrondi au centime
 * (`roundMoney`) puis à la précision demandée, ce qui évite d'afficher « -0,00 € ».
 */
import { roundMoney } from "./financeUtils";

export type CurrencyFormatOptions = {
  /** Nombre de décimales affichées : 2 (défaut) ou 0 pour les vues compactes. */
  decimals?: 0 | 2;
  /**
   * Signe affiché :
   * - `auto` (défaut) : « - » pour un montant négatif seulement ;
   * - `always` : « + » ou « - » (zéro sans signe) ;
   * - `never` : valeur absolue, pour un montant dont le sens est donné à côté (couleur, libellé).
   */
  sign?: "auto" | "always" | "never";
  /** `false` pour n'afficher que le nombre, sans « € » (colonnes dont l'en-tête porte l'unité). */
  symbol?: boolean;
};

const formatters = new Map<string, Intl.NumberFormat>();

const getFormatter = (decimals: 0 | 2, symbol: boolean): Intl.NumberFormat => {
  const key = `${decimals}-${symbol}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat("fr-FR", {
      ...(symbol ? { style: "currency", currency: "EUR" } : {}),
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formatters.set(key, formatter);
  }
  return formatter;
};

/** Formate un montant en euros (« 1 234,50 € »). Une valeur non finie est affichée comme 0. */
export const formatCurrency = (amount: number, options: CurrencyFormatOptions = {}): string => {
  const { decimals = 2, sign = "auto", symbol = true } = options;
  const finite = Number.isFinite(amount) ? amount : 0;
  // Arrondi à la précision affichée ; `+ 0` transforme -0 en 0.
  const rounded = (decimals === 0 ? Math.round(roundMoney(finite)) : roundMoney(finite)) + 0;
  const value = sign === "never" ? Math.abs(rounded) : rounded;
  const text = getFormatter(decimals, symbol).format(Math.abs(value));
  if (value < 0) return `-${text}`;
  if (sign === "always" && value > 0) return `+${text}`;
  return text;
};
