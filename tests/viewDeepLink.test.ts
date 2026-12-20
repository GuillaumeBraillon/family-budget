import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { captureViewFromUrl, clearPendingView, readPendingView } from "../services/viewDeepLink";
import { useAppNavigation } from "../hooks/useAppNavigation";
import { getAllowedViews } from "../constants/navigation";

describe("lien direct vers une vue", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("retient la vue demandée et retire le paramètre de l'adresse (le reste est conservé)", () => {
    window.history.replaceState(null, "", "/?code=abc&vue=a-valider#x");
    captureViewFromUrl();
    expect(readPendingView()).toBe("review");
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe("/?code=abc#x");
    clearPendingView();
    expect(readPendingView()).toBeNull();
  });

  it("ignore une vue inconnue et une adresse sans paramètre", () => {
    window.history.replaceState(null, "", "/?vue=nimporte");
    captureViewFromUrl();
    expect(readPendingView()).toBeNull();
    expect(window.location.search).toBe("");
    captureViewFromUrl();
    expect(readPendingView()).toBeNull();
  });

  it("la navigation ouvre la vue retenue puis l'oublie", () => {
    window.history.replaceState(null, "", "/?vue=a-valider");
    captureViewFromUrl();
    const { result } = renderHook(() => useAppNavigation(vi.fn(), getAllowedViews(false)));
    expect(result.current.currentView).toBe("review");
    expect(readPendingView()).toBeNull();
  });
});
