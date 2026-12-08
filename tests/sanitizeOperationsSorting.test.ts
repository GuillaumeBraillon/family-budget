import { describe, it, expect } from "vitest";
import { sanitizeOperationsSorting } from "../hooks/sorting/sanitizeOperationsSorting";

describe("sanitizeOperationsSorting", () => {
  it("retire les anciens IDs de règle récurrente, garde les instances mensuelles et les variables", () => {
    expect(sanitizeOperationsSorting(["c2", "c2-2026-06", "var_1", "c3"], new Set(["c2", "c3"]))).toEqual(["c2-2026-06", "var_1"]);
  });

  it("déduplique en gardant la première position", () => {
    expect(sanitizeOperationsSorting(["a", "b", "a", "c", "b"], new Set())).toEqual(["a", "b", "c"]);
  });

  it("liste vide", () => {
    expect(sanitizeOperationsSorting([], new Set(["c1"]))).toEqual([]);
  });
});
