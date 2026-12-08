import { describe, it, expect } from "vitest";
import { roundMoney, splitMoneyEvenly, sumMoney, toCents } from "../services/financeUtils";

describe("montants au centime", () => {
  it("toCents arrondit au plus proche, demi-centime en s'éloignant de zéro", () => {
    expect(toCents(1.005)).toBe(101);
    expect(toCents(-1.005)).toBe(-101);
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(toCents(Number.NaN)).toBe(0);
  });

  it("roundMoney", () => {
    expect(roundMoney(12.345)).toBe(12.35);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(-2.675)).toBe(-2.68);
  });

  it("sumMoney additionne sans erreur de flottant", () => {
    expect(sumMoney([0.1, 0.2, 0.3])).toBe(0.6);
    expect(sumMoney([])).toBe(0);
  });

  it("splitMoneyEvenly ne perd aucun centime", () => {
    expect(splitMoneyEvenly(100, 3)).toEqual([33.34, 33.33, 33.33]);
    expect(sumMoney(splitMoneyEvenly(100, 3))).toBe(100);
    expect(splitMoneyEvenly(10, 4)).toEqual([2.5, 2.5, 2.5, 2.5]);
    expect(splitMoneyEvenly(-0.05, 2)).toEqual([-0.03, -0.02]);
    expect(splitMoneyEvenly(10, 0)).toEqual([]);
  });
});
