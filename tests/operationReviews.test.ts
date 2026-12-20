import { describe, it, expect } from "vitest";
import {
  buildReviewLink,
  buildReviewMailto,
  buildReviewStatusMap,
  getAdminReviewSummary,
  getRequestableItems,
  getReviewerEntries,
  getReviewers,
  isAutoReviewCandidate,
  type Reviewer,
} from "../services/operationReviews";
import type { AuthorizedUser, OperationReview, PaidItemDetails } from "../types";

const nelly: Reviewer = { personId: "p-nelly", reviewSince: "2026-12-01", email: "nelly@x.fr", name: "Nelly B" };

const item = (instanceId: string, overrides: Partial<PaidItemDetails> = {}): PaidItemDetails => ({
  instanceId,
  amount: 40,
  paymentDate: "2026-12-10",
  accountId: "acc-joint",
  label: "Zara",
  category: "Shopping",
  type: "EXPENSE",
  isVariable: true,
  isWaiting: false,
  isExtra: false,
  beneficiaryAmounts: [{ beneficiaryId: "p-nelly", amount: 40 }],
  ...overrides,
});

const review = (instanceId: string, overrides: Partial<OperationReview> = {}): OperationReview => ({
  instanceId,
  personId: "p-nelly",
  status: "PENDING",
  requestedAt: "2026-12-15T10:00:00Z",
  reassigned: false,
  ...overrides,
});

const family = [{ beneficiaryId: "p-family", amount: 40 }];

describe("getReviewers", () => {
  it("garde les comptes approuvés reliés à une personne", () => {
    const users: AuthorizedUser[] = [
      { email: "admin@x.fr", isAllowed: true, isAdmin: true },
      { email: "nelly@x.fr", isAllowed: true, personId: "p-nelly", reviewSince: "2026-12-01", name: "Nelly B" },
      { email: "revoque@x.fr", isAllowed: false, personId: "p-other" },
    ];
    expect(getReviewers(users)).toEqual([nelly]);
  });
});

describe("isAutoReviewCandidate (même règle que la RPC)", () => {
  it("retient une dépense variable de la personne depuis la date de début (Standard ou Extra)", () => {
    expect(isAutoReviewCandidate(item("a"), nelly)).toBe(true);
    expect(isAutoReviewCandidate(item("a", { isExtra: true }), nelly)).toBe(true);
    expect(isAutoReviewCandidate(item("a", { paymentDate: "2026-12-01" }), nelly)).toBe(true);
    // Ventilation partagée : elle fait partie des bénéficiaires
    expect(isAutoReviewCandidate(item("a", { beneficiaryAmounts: [...family, { beneficiaryId: "p-nelly", amount: 10 }] }), nelly)).toBe(true);
  });

  it("écarte les revenus (salaire, remboursement), les échéances récurrentes, l'historique et les autres bénéficiaires", () => {
    expect(isAutoReviewCandidate(item("a", { type: "INCOME", isSalary: true }), nelly)).toBe(false);
    expect(isAutoReviewCandidate(item("a", { type: "INCOME", isRefund: true }), nelly)).toBe(false);
    expect(isAutoReviewCandidate(item("a", { isVariable: false }), nelly)).toBe(false);
    expect(isAutoReviewCandidate(item("a", { amount: 0 }), nelly)).toBe(false);
    expect(isAutoReviewCandidate(item("a", { paymentDate: "2026-11-30" }), nelly)).toBe(false);
    expect(isAutoReviewCandidate(item("a", { beneficiaryAmounts: family }), nelly)).toBe(false);
    expect(isAutoReviewCandidate(item("a"), { ...nelly, reviewSince: undefined })).toBe(false);
  });
});

describe("getReviewerEntries", () => {
  const paidItems = {
    auto: item("auto", { paymentDate: "2026-12-12" }),
    requested: item("requested", { paymentDate: "2026-12-14", beneficiaryAmounts: family }),
    answeredOld: item("answeredOld", { paymentDate: "2026-12-02" }),
    answeredNew: item("answeredNew", { paymentDate: "2026-12-03" }),
    otherPerson: item("otherPerson", { beneficiaryAmounts: family }),
    notMine: item("notMine", { beneficiaryAmounts: family }),
  };
  const reviews = [
    review("requested"),
    review("answeredOld", { status: "MINE", comment: "pull", answeredAt: "2026-12-16T10:00:00Z" }),
    review("answeredNew", { status: "NOT_MINE", comment: "pour Léa", answeredAt: "2026-12-18T10:00:00Z" }),
    review("otherPerson", { personId: "p-other" }),
    review("orphan"),
  ];

  it("réunit opérations automatiques et demandées, les plus récentes d'abord ; ignore celles d'une autre personne", () => {
    const { pending, answered } = getReviewerEntries(paidItems, reviews, nelly);
    expect(pending.map((e) => e.item.instanceId)).toEqual(["requested", "auto"]);
    expect(pending[1]?.review).toBeUndefined();
    expect(answered.map((e) => e.item.instanceId)).toEqual(["answeredNew", "answeredOld"]);
  });

  it("vue admin : « Pas pour moi » non traité à traiter, le reste en réponses récentes", () => {
    const summary = getAdminReviewSummary(paidItems, reviews, nelly);
    expect(summary.toHandle.map((e) => e.item.instanceId)).toEqual(["answeredNew"]);
    expect(summary.recent.map((e) => e.item.instanceId)).toEqual(["answeredOld"]);
    expect(summary.pending).toHaveLength(2);

    const resolved = reviews.map((r) => (r.instanceId === "answeredNew" ? { ...r, resolvedAt: "2026-12-19T10:00:00Z" } : r));
    const after = getAdminReviewSummary(paidItems, resolved, nelly);
    expect(after.toHandle).toEqual([]);
    expect(after.recent.map((e) => e.item.instanceId)).toEqual(["answeredNew", "answeredOld"]);
  });

  it("badges : état de chaque opération concernée", () => {
    const statuses = buildReviewStatusMap(paidItems, reviews, [nelly]);
    expect(statuses.get("auto")).toEqual({ status: "PENDING", comment: undefined, personId: "p-nelly" });
    expect(statuses.get("answeredNew")).toMatchObject({ status: "NOT_MINE", comment: "pour Léa" });
    expect(statuses.has("notMine")).toBe(false);
    expect(statuses.has("otherPerson")).toBe(false);
  });
});

describe("getRequestableItems", () => {
  const paidItems = {
    pharmacie: item("pharmacie", { label: "Pharmacie Centrale", category: "Santé", beneficiaryAmounts: family }),
    courses: item("courses", { label: "Carrefour", category: "Alimentation", paymentDate: "2026-12-20", beneficiaryAmounts: family }),
    dejaDemandee: item("dejaDemandee", { beneficiaryAmounts: family }),
    sienne: item("sienne"),
    autreMois: item("autreMois", { paymentDate: "2026-11-28", beneficiaryAmounts: family }),
    nonPayee: item("nonPayee", { amount: 0, isVariable: false, beneficiaryAmounts: [] }),
    salaire: item("salaire", { type: "INCOME", isSalary: true, label: "Salaire", beneficiaryAmounts: family }),
  };
  const range = { from: "2026-12-01", to: "2026-12-31" };

  it("propose les opérations du mois sans validation, hors siennes (déjà automatiques) et hors 0 €", () => {
    const ids = getRequestableItems(paidItems, [review("dejaDemandee")], nelly, range).map((i) => i.instanceId);
    expect(ids).toEqual(["courses", "pharmacie", "salaire"]);
  });

  it("filtre sur le libellé ou la catégorie, sans tenir compte des accents", () => {
    expect(getRequestableItems(paidItems, [], nelly, { ...range, query: "sante" }).map((i) => i.instanceId)).toEqual(["pharmacie"]);
    expect(getRequestableItems(paidItems, [], nelly, { ...range, query: "CARREF" }).map((i) => i.instanceId)).toEqual(["courses"]);
  });

  it("une opération de la personne d'avant la date de début peut être demandée", () => {
    const old = { old: item("old", { paymentDate: "2026-11-15" }) };
    expect(getRequestableItems(old, [], nelly, { from: "2026-11-01", to: "2026-11-30" }).map((i) => i.instanceId)).toEqual(["old"]);
  });
});

describe("lien et e-mail", () => {
  it("construit le lien direct vers la vue", () => {
    expect(buildReviewLink("https://budget.example.fr")).toBe("https://budget.example.fr/?vue=a-valider");
    expect(buildReviewLink("https://budget.example.fr/")).toBe("https://budget.example.fr/?vue=a-valider");
  });

  it("prépare un e-mail avec le prénom, le nombre d'opérations et le lien", () => {
    const mailto = buildReviewMailto(nelly, 3, "https://budget.example.fr/?vue=a-valider");
    expect(mailto.startsWith("mailto:nelly%40x.fr?subject=")).toBe(true);
    const params = new URLSearchParams(mailto.slice(mailto.indexOf("?") + 1));
    expect(params.get("subject")).toBe("3 opérations à valider");
    expect(params.get("body")).toContain("Bonjour Nelly,");
    expect(params.get("body")).toContain("https://budget.example.fr/?vue=a-valider");
    expect(new URLSearchParams(buildReviewMailto({ ...nelly, name: undefined }, 1, "l").split("?")[1]).get("subject")).toBe("Une opération à valider");
  });
});
