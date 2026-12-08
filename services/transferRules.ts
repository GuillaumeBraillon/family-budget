/**
 * @file Règle pivot de l'épargne pour les virements
 *
 * - Un virement depuis un compte ÉPARGNE doit aller vers le compte joint.
 * - Un virement vers un compte ÉPARGNE doit provenir du compte joint.
 * - En mode intérêts/ajustement, la destination est forcément un compte ÉPARGNE.
 *
 * La même règle est appliquée par la base (trigger `trg_transfers_check_savings_pivot`,
 * migration 20261208211040_input_constraints.sql) : ce module donne les listes de comptes
 * proposées et les messages clairs côté formulaire.
 */
import { Account, AccountType } from "../types";

/** Comptes sources proposés selon la destination choisie. */
export const getAllowedSourceAccounts = (accounts: Account[], destinationAccountId: string | undefined): Account[] => {
  const destination = accounts.find((a) => a.id === destinationAccountId);
  if (destination?.type === AccountType.SAVINGS) return accounts.filter((a) => a.isJoint);
  return accounts;
};

/** Comptes de destination proposés selon la source et le mode intérêts. */
export const getAllowedDestinationAccounts = (accounts: Account[], sourceAccountId: string | undefined, isInterest: boolean): Account[] => {
  if (isInterest) return accounts.filter((a) => a.type === AccountType.SAVINGS);
  const source = accounts.find((a) => a.id === sourceAccountId);
  if (source?.type === AccountType.SAVINGS) return accounts.filter((a) => a.isJoint);
  return accounts;
};

/** Messages d'erreur de la règle pivot (vide si le virement est conforme). */
export const getSavingsPivotErrors = (accounts: Account[], sourceAccountId: string | undefined, destinationAccountId: string | undefined): string[] => {
  const errors: string[] = [];
  const source = accounts.find((a) => a.id === sourceAccountId);
  const destination = accounts.find((a) => a.id === destinationAccountId);
  const joint = accounts.find((a) => a.isJoint);
  const jointSuffix = joint ? ` (${joint.name})` : "";

  if (source?.type === AccountType.SAVINGS && !destination?.isJoint) {
    errors.push(`Les virements depuis un compte d'épargne (${source.name}) doivent OBLIGATOIREMENT aller vers le compte joint${jointSuffix}.`);
  }

  if (destination?.type === AccountType.SAVINGS && !source?.isJoint) {
    errors.push(`Les virements vers un compte d'épargne (${destination.name}) doivent OBLIGATOIREMENT provenir du compte joint${jointSuffix}.`);
  }

  return errors;
};
