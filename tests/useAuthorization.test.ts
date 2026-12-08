import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Session } from "@supabase/supabase-js";

const { rpcMock, fromMock, singleMock, insertMock, updateMock, loggerMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  singleMock: vi.fn(),
  insertMock: vi.fn(),
  updateMock: vi.fn(),
  loggerMock: {
    log: vi.fn(),
    debug: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    group: vi.fn(),
    isDebugEnabled: vi.fn(),
  },
}));

vi.mock("../services/supabase", () => ({
  supabase: {
    rpc: rpcMock,
    from: fromMock,
  },
}));

vi.mock("../services/logger", () => ({
  logger: loggerMock,
}));

import { useAuthorization } from "../hooks/useAuthorization";

const buildSession = (email: string): Session =>
  ({
    access_token: "token",
    refresh_token: "refresh",
    expires_in: 3600,
    token_type: "bearer",
    user: {
      id: "user-1",
      email,
      app_metadata: {},
      user_metadata: { full_name: "Camille Test", avatar_url: "https://lh3.googleusercontent.com/a/avatar" },
      aud: "authenticated",
      created_at: "2026-12-08T00:00:00Z",
    },
  }) as Session;

describe("useAuthorization - whitelist et RLS", () => {
  beforeEach(() => {
    rpcMock.mockReset();
    fromMock.mockReset();
    singleMock.mockReset();
    insertMock.mockReset();
    updateMock.mockReset();
    loggerMock.warn.mockReset();
    loggerMock.error.mockReset();

    // Chaîne supabase.from("authorized_users").select(...).eq(...).single()
    fromMock.mockImplementation(() => ({
      select: () => ({ eq: () => ({ single: singleMock }) }),
      insert: insertMock,
      update: updateMock,
    }));
  });

  it("utilisateur approuvé : autorisé, connexion enregistrée via la RPC, aucun UPDATE direct", async () => {
    singleMock.mockResolvedValue({ data: { email: "membre@test.fr", is_allowed: true }, error: null });
    rpcMock.mockResolvedValue({ data: null, error: null });

    const { result } = renderHook(() => useAuthorization(buildSession("membre@test.fr")));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.isAuthorized).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("touch_authorized_user_login", {
      p_name: "Camille Test",
      p_avatar_url: "https://lh3.googleusercontent.com/a/avatar",
    });
    expect(updateMock).not.toHaveBeenCalled();
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("échec de la RPC de connexion : l'accès reste accordé et l'erreur est journalisée", async () => {
    singleMock.mockResolvedValue({ data: { email: "membre@test.fr", is_allowed: true }, error: null });
    rpcMock.mockResolvedValue({ data: null, error: { message: "permission denied" } });

    const { result } = renderHook(() => useAuthorization(buildSession("membre@test.fr")));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.isAuthorized).toBe(true);
    expect(loggerMock.warn).toHaveBeenCalled();
  });

  it("nouvel utilisateur : demande d'accès créée non approuvée, sans champ admin", async () => {
    singleMock.mockResolvedValue({ data: null, error: { code: "PGRST116", message: "0 rows" } });
    insertMock.mockResolvedValue({ data: null, error: null });

    const { result } = renderHook(() => useAuthorization(buildSession("nouveau@test.fr")));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.isAuthorized).toBe(false);
    expect(insertMock).toHaveBeenCalledTimes(1);
    const inserted = insertMock.mock.calls[0][0] as Record<string, unknown>;
    expect(inserted.email).toBe("nouveau@test.fr");
    expect(inserted.is_allowed).toBe(false);
    expect(inserted).not.toHaveProperty("is_admin");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("utilisateur en attente : non autorisé, aucune écriture", async () => {
    singleMock.mockResolvedValue({ data: { email: "attente@test.fr", is_allowed: false }, error: null });

    const { result } = renderHook(() => useAuthorization(buildSession("attente@test.fr")));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.isAuthorized).toBe(false);
    expect(rpcMock).not.toHaveBeenCalled();
    expect(insertMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });
});
