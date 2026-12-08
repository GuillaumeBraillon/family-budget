import { describe, it, expect } from "vitest";
import { formatCurrency } from "../services/currencyFormat";

// Intl fr-FR : espace fine insécable (U+202F) entre les milliers, insécable (U+00A0) avant €.
const N = " ";
const S = " ";

describe("formatCurrency", () => {
  it("formate en euros à la française avec 2 décimales", () => {
    expect(formatCurrency(1234.5)).toBe(`1${N}234,50${S}€`);
    expect(formatCurrency(0)).toBe(`0,00${S}€`);
    expect(formatCurrency(1234567.891)).toBe(`1${N}234${N}567,89${S}€`);
  });

  it("affiche les négatifs avec un tiret et sans -0", () => {
    expect(formatCurrency(-42.1)).toBe(`-42,10${S}€`);
    expect(formatCurrency(-0)).toBe(`0,00${S}€`);
    expect(formatCurrency(-0.004)).toBe(`0,00${S}€`);
  });

  it("arrondit au centime sans erreur de flottant", () => {
    expect(formatCurrency(1.005)).toBe(`1,01${S}€`);
    expect(formatCurrency(0.1 + 0.2)).toBe(`0,30${S}€`);
  });

  it("supporte 0 décimale", () => {
    expect(formatCurrency(1234.5, { decimals: 0 })).toBe(`1${N}235${S}€`);
    expect(formatCurrency(-0.4, { decimals: 0 })).toBe(`0${S}€`);
  });

  it("gère le signe forcé ou masqué", () => {
    expect(formatCurrency(12, { sign: "always" })).toBe(`+12,00${S}€`);
    expect(formatCurrency(-12, { sign: "always" })).toBe(`-12,00${S}€`);
    expect(formatCurrency(0, { sign: "always" })).toBe(`0,00${S}€`);
    expect(formatCurrency(-12, { sign: "never" })).toBe(`12,00${S}€`);
  });

  it("peut omettre le symbole", () => {
    expect(formatCurrency(1234.5, { symbol: false })).toBe(`1${N}234,50`);
    expect(formatCurrency(-3, { symbol: false, decimals: 0 })).toBe("-3");
  });

  it("affiche 0 pour une valeur non finie", () => {
    expect(formatCurrency(Number.NaN)).toBe(`0,00${S}€`);
    expect(formatCurrency(Number.POSITIVE_INFINITY)).toBe(`0,00${S}€`);
  });
});
