import { describe, expect, it } from "vitest";
import { moveInTransfersOrder } from "../hooks/transfers";

const existing = new Set(["a", "b", "c", "d"]);

describe("ordre manuel des virements", () => {
  it("déplace une ligne et ajoute celles qui n'étaient pas encore classées", () => {
    expect(moveInTransfersOrder(["a", "b"], ["a", "b", "c"], existing, "c", "a")).toEqual(["c", "a", "b"]);
  });

  it("garde les lignes non affichées et retire ce qui n'existe plus", () => {
    expect(moveInTransfersOrder(["d", "supprimé", "a", "a", "b"], ["a", "b"], existing, "b", "a")).toEqual(["d", "b", "a"]);
  });

  it("ne renvoie rien si la ligne est inconnue ou n'a pas bougé", () => {
    expect(moveInTransfersOrder(["a"], ["a"], existing, "a", "x")).toBeNull();
    expect(moveInTransfersOrder(["a"], ["a"], existing, "a", "a")).toBeNull();
  });
});
