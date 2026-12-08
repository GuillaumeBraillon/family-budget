/**
 * @file Validation des saisies des formulaires d'opérations et de virements
 * @description Règles reprises côté base (contraintes CHECK et trigger de la migration
 * 20261208211040_input_constraints.sql) : le client donne un message clair, la base garantit.
 */

import { roundMoney } from "./financeUtils";

/** Montant maximal d'une opération ou d'un virement (garde-fou contre les fautes de frappe) */
export const MAX_OPERATION_AMOUNT = 1_000_000;

/** Longueur maximale d'un libellé saisi */
export const MAX_LABEL_LENGTH = 200;

/**
 * Convertit un montant saisi en nombre arrondi au centime.
 * @returns `null` si la saisie n'est pas un nombre fini (vide, texte, Infinity…)
 */
export const parseAmountInput = (value: string): number | null => {
  const parsed = parseFloat(value);
  if (!Number.isFinite(parsed)) return null;
  return roundMoney(parsed);
};

/** Vrai pour une date `YYYY-MM-DD` qui existe dans le calendrier (refuse 2026-02-30) */
export const isValidDateKey = (value: string): boolean => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const formatMaxAmount = () => MAX_OPERATION_AMOUNT.toLocaleString("fr-FR");

/**
 * Erreurs communes : libellé, date, montant (valeur absolue, strictement positive, bornée).
 * @param label - Libellé saisi
 * @param date - Date `YYYY-MM-DD`
 * @param amount - Montant déjà converti par `parseAmountInput`
 * @param labelName - Nom du champ libellé dans les messages (« Le libellé », « Le motif »)
 */
export const getCommonInputErrors = (label: string, date: string, amount: number | null, labelName = "Le libellé"): string[] => {
  const errors: string[] = [];
  const trimmedLabel = label.trim();
  if (!trimmedLabel) errors.push(`${labelName} est obligatoire`);
  else if (trimmedLabel.length > MAX_LABEL_LENGTH) errors.push(`${labelName} ne doit pas dépasser ${MAX_LABEL_LENGTH} caractères`);
  if (!isValidDateKey(date)) errors.push("La date est invalide");
  if (amount !== null && Math.abs(amount) > MAX_OPERATION_AMOUNT) errors.push(`Le montant ne peut pas dépasser ${formatMaxAmount()} €`);
  return errors;
};
