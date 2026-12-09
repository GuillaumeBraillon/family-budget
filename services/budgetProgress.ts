/**
 * Progression d'une consommation par rapport à un budget (barre `BudgetProgressBar`).
 *
 * Le budget peut être nul ou négatif : c'est le cas d'un budget personnel ou familial
 * dont le report du mois précédent est un déficit (ex. disponible = -236,72 €). Le budget
 * est alors déjà épuisé, quelle que soit la dépense du mois : la barre doit être pleine
 * et en dépassement, pas à 0 %. Aucun pourcentage n'est calculé dans ce cas : il faudrait
 * le rapporter à une autre base que le disponible, et il ne serait plus comparable à celui
 * des autres mois.
 */
export interface BudgetProgress {
  /** Pourcentage consommé (consommé / budget × 100). 100 quand le budget est épuisé. */
  percent: number;
  /** Budget nul ou négatif déjà entamé : tout est en dépassement, aucun pourcentage n'a de sens. */
  exhausted: boolean;
}

export const computeBudgetProgress = (consumed: number, budget: number): BudgetProgress => {
  if (budget > 0) return { percent: (consumed / budget) * 100, exhausted: false };
  // Budget négatif (déficit reporté) ou budget nul déjà consommé.
  const exhausted = budget < 0 || consumed > 0;
  return { percent: exhausted ? 100 : 0, exhausted };
};
