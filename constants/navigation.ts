import { LayoutDashboard, CalendarCheck, Calculator, ArrowRightLeft, Settings } from "lucide-react";

export const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "planner", label: "Opérations", icon: CalendarCheck },
  { id: "balances", label: "Soldes", icon: Calculator },
  { id: "transfers", label: "Comptes", icon: ArrowRightLeft },
  { id: "analytics", label: "Analytics", icon: Calculator },
  { id: "config", label: "Réglages", icon: Settings },
] as const;

export type ViewState = (typeof NAV_ITEMS)[number]["id"];

export const VIEW_ORDER: ViewState[] = NAV_ITEMS.map((item) => item.id) as ViewState[];

/**
 * Vues réservées aux administrateurs (statut effectif : faux en mode « voir comme non-admin »).
 * Source unique pour le header, la navigation par balayage et le rendu de `App.tsx` (audit P2-7).
 * La base reste la vraie protection : un non-admin ne peut rien écrire (RLS).
 */
export const ADMIN_ONLY_VIEWS: ReadonlySet<ViewState> = new Set<ViewState>(["transfers", "analytics", "config"]);

/** Indique si une vue est accessible avec ce statut admin. */
export const isViewAllowed = (view: ViewState, isAdmin: boolean): boolean => isAdmin || !ADMIN_ONLY_VIEWS.has(view);

/** Vues accessibles, dans l'ordre de navigation. */
export const getAllowedViews = (isAdmin: boolean): ViewState[] => VIEW_ORDER.filter((view) => isViewAllowed(view, isAdmin));
