import { describe, it, expect, vi } from "vitest";
import type React from "react";
import { act, renderHook } from "@testing-library/react";
import { ADMIN_ONLY_VIEWS, VIEW_ORDER, getAllowedViews, isViewAllowed, type ViewState } from "../constants/navigation";
import { useAppNavigation } from "../hooks/useAppNavigation";

describe("vues accessibles (P2-7)", () => {
  it("un admin voit toutes les vues, dans l'ordre", () => {
    expect(getAllowedViews(true)).toEqual(VIEW_ORDER);
  });

  it("un non-admin ne voit ni Comptes, ni Analytics, ni Réglages", () => {
    const views = getAllowedViews(false);
    expect(views).toEqual(["dashboard", "planner", "balances", "review"]);
    for (const view of ADMIN_ONLY_VIEWS) expect(isViewAllowed(view, false)).toBe(false);
  });
});

// Simule un balayage horizontal (x de départ → x d'arrivée) sur un élément sans défilement propre
const swipe = (handlers: ReturnType<typeof useAppNavigation>["touchHandlers"], fromX: number, toX: number) => {
  const target = document.createElement("div");
  const touchEvent = (x: number) => ({ target, currentTarget: target, targetTouches: [{ clientX: x, clientY: 100 }] }) as unknown as React.TouchEvent;
  act(() => handlers.onTouchStart(touchEvent(fromX)));
  act(() => handlers.onTouchMove(touchEvent(toX)));
};

describe("useAppNavigation", () => {
  const render = (allowedViews: ViewState[]) => renderHook(({ views }) => useAppNavigation(vi.fn(), views), { initialProps: { views: allowedViews } });

  it("refuse d'ouvrir une vue interdite", () => {
    const { result } = render(getAllowedViews(false));
    act(() => result.current.setCurrentView("config"));
    expect(result.current.currentView).toBe("dashboard");
    act(() => result.current.navigateToConfig("family"));
    expect(result.current.currentView).toBe("dashboard");
  });

  it("revient à une vue autorisée quand les droits diminuent (mode « voir comme non-admin »)", () => {
    const { result, rerender } = render(getAllowedViews(true));
    act(() => result.current.setCurrentView("analytics"));
    expect(result.current.currentView).toBe("analytics");

    rerender({ views: getAllowedViews(false) });
    expect(result.current.currentView).toBe("dashboard");

    rerender({ views: getAllowedViews(true) });
    expect(result.current.currentView).toBe("analytics");
  });

  it("le balayage ne parcourt que les vues autorisées", () => {
    const { result } = render(getAllowedViews(false));
    act(() => result.current.setCurrentView("review"));

    // Balayage vers la gauche depuis la dernière vue autorisée : pas de vue suivante (Comptes est réservée)
    swipe(result.current.touchHandlers, 300, 100);
    act(() => result.current.touchHandlers.onTouchEnd());
    expect(result.current.currentView).toBe("review");

    // Balayage vers la droite : vue précédente
    swipe(result.current.touchHandlers, 100, 300);
    act(() => result.current.touchHandlers.onTouchEnd());
    expect(result.current.currentView).toBe("balances");
  });
});
