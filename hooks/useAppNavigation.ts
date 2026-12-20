import React, { useState, useEffect, useCallback } from "react";
import { ViewState } from "../constants/navigation";
import { clearPendingView, readPendingView } from "../services/viewDeepLink";
import { ConfigTab } from "./useConfigurationUI";
import { OperationFilters } from "../types";

interface TouchPos {
  x: number;
  y: number;
}

/**
 * Hook centralisant la navigation et la gestion des gestes (swipe) de l'application.
 *
 * @param setActiveTab - Onglet de la vue Réglages à ouvrir (navigateToConfig)
 * @param allowedViews - Vues accessibles, dans l'ordre (`getAllowedViews`, statut admin effectif).
 *   La vue courante est toujours l'une d'elles : une vue demandée mais interdite (passage en
 *   « voir comme non-admin », droits retirés) affiche la première vue autorisée, et le balayage
 *   ne parcourt que ces vues (P2-7).
 */
export const useAppNavigation = (setActiveTab: (tab: ConfigTab) => void, allowedViews: readonly ViewState[]) => {
  // Vue demandée par un lien direct (`/?vue=a-valider`), sinon le tableau de bord
  const [requestedView, setRequestedView] = useState<ViewState>(() => readPendingView() ?? "dashboard");
  useEffect(() => clearPendingView(), []);
  const currentView: ViewState = allowedViews.includes(requestedView) ? requestedView : (allowedViews[0] ?? "dashboard");

  const setCurrentView = useCallback(
    (view: ViewState) => {
      if (allowedViews.includes(view)) setRequestedView(view);
    },
    [allowedViews]
  );
  const [plannerContext, setPlannerContext] = useState<{
    date: Date;
    weekNumber?: number;
    filters?: Partial<OperationFilters>;
  } | null>(null);

  // --- LOGIQUE SWIPE ---
  const [touchStart, setTouchStart] = useState<TouchPos | null>(null);
  const [touchEnd, setTouchEnd] = useState<TouchPos | null>(null);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    setTouchEnd(null);
    const target = e.target as HTMLElement;
    let isScrollable = false;
    let el = target;

    // Détecter si on swipe sur un élément qui a son propre scroll horizontal
    while (el && el !== e.currentTarget && el !== document.body) {
      if (el.scrollWidth > el.clientWidth) {
        const style = window.getComputedStyle(el);
        if (["auto", "scroll"].includes(style.overflowX) || ["auto", "scroll"].includes(style.overflow)) {
          isScrollable = true;
          break;
        }
      }
      el = el.parentElement as HTMLElement;
    }

    const touch = e.targetTouches[0];
    if (!isScrollable && touch) {
      setTouchStart({ x: touch.clientX, y: touch.clientY });
    } else {
      setTouchStart(null);
    }
  }, []);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    const touch = e.targetTouches[0];
    if (touch) setTouchEnd({ x: touch.clientX, y: touch.clientY });
  }, []);

  const onTouchEnd = useCallback(() => {
    if (!touchStart || !touchEnd) return;

    const xDist = touchStart.x - touchEnd.x;
    const yDist = touchStart.y - touchEnd.y;

    // Ignorer si le swipe est plus vertical que horizontal
    if (Math.abs(yDist) > Math.abs(xDist)) return;

    const minSwipeDistance = 50;
    const isLeftSwipe = xDist > minSwipeDistance;
    const isRightSwipe = xDist < -minSwipeDistance;

    if (isLeftSwipe || isRightSwipe) {
      const currentIndex = allowedViews.indexOf(currentView);
      const nextView = isLeftSwipe ? allowedViews[currentIndex + 1] : currentIndex > 0 ? allowedViews[currentIndex - 1] : undefined;
      if (nextView) {
        setCurrentView(nextView);
      }
    }
  }, [touchStart, touchEnd, currentView, allowedViews, setCurrentView]);

  // --- NAVIGATION HELPERS ---

  const navigateToConfig = useCallback(
    (tab: ConfigTab) => {
      setActiveTab(tab);
      setCurrentView("config");
    },
    [setActiveTab, setCurrentView]
  );

  const navigateToPlannerWithContext = useCallback(
    (date: Date, filters?: Partial<OperationFilters>, weekNumber?: number) => {
      setPlannerContext({ date, filters, weekNumber });
      setCurrentView("planner");
    },
    [setCurrentView]
  );

  // Effacer le contexte de navigation quand on quitte Operations
  useEffect(() => {
    if (currentView !== "planner" && plannerContext !== null) {
      const timer = setTimeout(() => setPlannerContext(null), 0);
      return () => clearTimeout(timer);
    }
  }, [currentView, plannerContext]);

  return {
    currentView,
    setCurrentView,
    plannerContext,
    setPlannerContext,
    navigateToConfig,
    navigateToPlannerWithContext,
    touchHandlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
    },
  };
};
