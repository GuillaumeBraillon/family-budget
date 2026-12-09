import { describe, expect, it } from "vitest";
import { computeBudgetProgress } from "../services/budgetProgress";

describe("computeBudgetProgress", () => {
  it("calcule le pourcentage consommé d'un budget positif", () => {
    expect(computeBudgetProgress(50, 200)).toEqual({ percent: 25, exhausted: false });
    expect(computeBudgetProgress(0, 200)).toEqual({ percent: 0, exhausted: false });
  });

  it("dépasse 100 % quand la consommation excède un budget positif", () => {
    expect(computeBudgetProgress(300, 200)).toEqual({ percent: 150, exhausted: false });
    // Juillet : 875,68 € dépensés sur 116,69 € disponibles → +650 % dépassé.
    expect(Math.round(computeBudgetProgress(875.68, 116.69).percent - 100)).toBe(650);
  });

  it("considère un budget négatif (déficit reporté) comme épuisé, même avec des dépenses", () => {
    // Décembre : 178,19 € dépensés, reste -414,91 € → disponible -236,72 €.
    expect(computeBudgetProgress(178.19, -236.72)).toEqual({ percent: 100, exhausted: true });
    // Novembre : 395,20 € dépensés sur un disponible de -319,71 €.
    expect(computeBudgetProgress(395.2, -319.71)).toEqual({ percent: 100, exhausted: true });
  });

  it("considère un budget négatif comme épuisé même sans dépense", () => {
    expect(computeBudgetProgress(0, -50)).toEqual({ percent: 100, exhausted: true });
  });

  it("considère un budget nul déjà consommé comme épuisé", () => {
    expect(computeBudgetProgress(10, 0)).toEqual({ percent: 100, exhausted: true });
  });

  it("reste à 0 % pour un budget nul sans consommation", () => {
    expect(computeBudgetProgress(0, 0)).toEqual({ percent: 0, exhausted: false });
  });
});
