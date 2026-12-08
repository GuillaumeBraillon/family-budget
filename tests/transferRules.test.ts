import { describe, it, expect } from "vitest";
import { getAllowedDestinationAccounts, getAllowedSourceAccounts, getSavingsPivotErrors } from "../services/transferRules";
import { Account, AccountType } from "../types";

const account = (id: string, type: AccountType, isJoint = false): Account => ({ id, name: id, type, ownerId: "p1", currentBalance: 0, isJoint });
const joint = account("joint", AccountType.CHECKING, true);
const perso = account("perso", AccountType.CHECKING);
const livret = account("livret", AccountType.SAVINGS);
const ldds = account("ldds", AccountType.SAVINGS);
const accounts = [joint, perso, livret, ldds];
const names = (list: Account[]) => list.map((a) => a.id);

describe("règle pivot de l'épargne", () => {
  it("accepte joint → épargne, épargne → joint et courant → courant", () => {
    expect(getSavingsPivotErrors(accounts, "joint", "livret")).toEqual([]);
    expect(getSavingsPivotErrors(accounts, "livret", "joint")).toEqual([]);
    expect(getSavingsPivotErrors(accounts, "perso", "joint")).toEqual([]);
  });

  it("refuse épargne → autre compte que le joint", () => {
    const errors = getSavingsPivotErrors(accounts, "livret", "perso");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("depuis un compte d'épargne (livret)");
    expect(errors[0]).toContain("(joint)");
  });

  it("refuse un autre compte que le joint → épargne", () => {
    expect(getSavingsPivotErrors(accounts, "perso", "livret")[0]).toContain("vers un compte d'épargne (livret)");
  });

  it("épargne → épargne viole les deux règles", () => {
    expect(getSavingsPivotErrors(accounts, "livret", "ldds")).toHaveLength(2);
  });

  it("listes proposées : sources limitées au joint si la destination est une épargne", () => {
    expect(names(getAllowedSourceAccounts(accounts, "livret"))).toEqual(["joint"]);
    expect(names(getAllowedSourceAccounts(accounts, "perso"))).toEqual(names(accounts));
    expect(names(getAllowedSourceAccounts(accounts, undefined))).toEqual(names(accounts));
  });

  it("listes proposées : destinations limitées au joint depuis une épargne, aux épargnes en mode intérêts", () => {
    expect(names(getAllowedDestinationAccounts(accounts, "livret", false))).toEqual(["joint"]);
    expect(names(getAllowedDestinationAccounts(accounts, "perso", false))).toEqual(names(accounts));
    expect(names(getAllowedDestinationAccounts(accounts, "joint", true))).toEqual(["livret", "ldds"]);
  });
});
