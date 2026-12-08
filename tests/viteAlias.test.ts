import { describe, it, expect } from "vitest";
import { toLocalISODate } from "@/services/dateUtils";

// La configuration Vitest reprend celle de Vite : l'alias `@` (racine du projet) est résolu.
describe("alias @ dans les tests", () => {
  it("résout un import @/services", () => {
    expect(toLocalISODate(new Date(2026, 11, 8))).toBe("2026-12-08");
  });
});
