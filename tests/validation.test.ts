import { describe, it, expect } from "vitest";
import {
  getCommonInputErrors,
  getPaymentInputErrors,
  getRuleInputErrors,
  isValidDateKey,
  MAX_LABEL_LENGTH,
  MAX_OPERATION_AMOUNT,
  parseAmountInput,
} from "../services/validation";

describe("parseAmountInput", () => {
  it("arrondit au centime", () => {
    expect(parseAmountInput("12.345")).toBe(12.35);
    expect(parseAmountInput("-4.5")).toBe(-4.5);
    expect(parseAmountInput("12,5")).toBe(12.5);
  });

  it("refuse les saisies non numériques ou infinies", () => {
    expect(parseAmountInput("")).toBeNull();
    expect(parseAmountInput("abc")).toBeNull();
    expect(parseAmountInput("Infinity")).toBeNull();
  });
});

describe("isValidDateKey", () => {
  it("accepte une date réelle au format YYYY-MM-DD", () => {
    expect(isValidDateKey("2026-12-08")).toBe(true);
    expect(isValidDateKey("2028-02-29")).toBe(true);
  });

  it("refuse une date inexistante ou mal formée", () => {
    expect(isValidDateKey("2026-02-30")).toBe(false);
    expect(isValidDateKey("2026-13-01")).toBe(false);
    expect(isValidDateKey("08/12/2026")).toBe(false);
    expect(isValidDateKey("")).toBe(false);
  });
});

describe("getCommonInputErrors", () => {
  it("aucune erreur pour une saisie correcte", () => {
    expect(getCommonInputErrors("Courses", "2026-12-08", 42.5)).toEqual([]);
  });

  it("libellé vide ou trop long", () => {
    expect(getCommonInputErrors("   ", "2026-12-08", 10)).toEqual(["Le libellé est obligatoire"]);
    expect(getCommonInputErrors("x".repeat(MAX_LABEL_LENGTH + 1), "2026-12-08", 10, "Le motif")).toEqual([
      `Le motif ne doit pas dépasser ${MAX_LABEL_LENGTH} caractères`,
    ]);
  });

  it("date invalide et montant au-delà du plafond (en valeur absolue)", () => {
    const errors = getCommonInputErrors("Courses", "2026-02-30", -(MAX_OPERATION_AMOUNT + 1));
    expect(errors).toContain("La date est invalide");
    expect(errors.some((e) => e.startsWith("Le montant ne peut pas dépasser"))).toBe(true);
  });
});

describe("getRuleInputErrors", () => {
  it("exige un libellé et un montant strictement positif, sous le plafond", () => {
    expect(getRuleInputErrors("Loyer", 850)).toEqual([]);
    expect(getRuleInputErrors(" ", null)).toEqual(["Le libellé est obligatoire", "Le montant est obligatoire et doit être positif"]);
    expect(getRuleInputErrors("Loyer", 0)).toHaveLength(1);
    expect(getRuleInputErrors("Loyer", -5)).toHaveLength(1);
    expect(getRuleInputErrors("Loyer", MAX_OPERATION_AMOUNT + 1)).toHaveLength(1);
  });
});

describe("getPaymentInputErrors", () => {
  it("accepte 0 € (non payée), refuse un montant vide ou négatif", () => {
    expect(getPaymentInputErrors("Loyer", "2026-12-05", 0)).toEqual([]);
    expect(getPaymentInputErrors("Loyer", "2026-12-05", 850)).toEqual([]);
    expect(getPaymentInputErrors("Loyer", "2026-12-05", null)).toEqual(["Le montant est obligatoire"]);
    expect(getPaymentInputErrors("Loyer", "2026-12-05", -850)).toEqual(["Le montant ne peut pas être négatif"]);
  });
});
