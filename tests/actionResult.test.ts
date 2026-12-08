import { describe, it, expect, vi } from "vitest";
import { runAction, throwIfApiError, toUserError } from "../hooks/budget/actionResult";

describe("toUserError", () => {
  it("traduit un message PostgREST connu", () => {
    const err = toUserError({ message: 'update or delete on table "accounts" violates foreign key constraint "transfers_source_account_id_fkey"' });
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toMatch(/compte/i);
  });

  it("garde un message inconnu et accepte chaînes et Error", () => {
    expect(toUserError("réseau coupé").message).toBe("réseau coupé");
    expect(toUserError(new Error("boum")).message).toBe("boum");
    expect(toUserError(null).message).toBe("Erreur inconnue");
    expect(toUserError({ code: 42 }).message).toBe("Erreur inconnue");
  });
});

describe("throwIfApiError", () => {
  it("renvoie la réponse sans erreur et lève sinon", () => {
    const ok = { data: 1, error: null };
    expect(throwIfApiError(ok)).toBe(ok);
    expect(() => throwIfApiError({ error: { message: "refus" } })).toThrow("refus");
  });
});

describe("runAction", () => {
  it("renvoie { ok: true, data } sans rien signaler", async () => {
    const report = vi.fn();
    await expect(runAction("Contexte", report, async () => 42)).resolves.toEqual({ ok: true, data: 42 });
    expect(report).not.toHaveBeenCalled();
  });

  it("ne lève jamais : signale l'erreur avec son contexte et appelle onError avant", async () => {
    const calls: string[] = [];
    const report = vi.fn(() => calls.push("report"));
    const onError = vi.fn(() => calls.push("rollback"));

    const result = await runAction(
      "Suppression d'un compte",
      report,
      async () => {
        throw { message: "permission denied for table accounts" };
      },
      onError
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toBe("permission denied for table accounts");
    expect(report).toHaveBeenCalledWith(expect.any(Error), "Suppression d'un compte");
    expect(calls).toEqual(["rollback", "report"]);
  });
});
