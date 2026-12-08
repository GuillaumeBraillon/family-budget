import React, { createContext, useContext, useState } from "react";

type AdminViewContextType = {
  viewAsNonAdmin: boolean;
  setViewAsNonAdmin: (v: boolean) => void;
  toggleViewAsNonAdmin: () => void;
};

const AdminViewContext = createContext<AdminViewContextType | undefined>(undefined);

export const AdminViewProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [viewAsNonAdmin, setViewAsNonAdmin] = useState(false);

  const toggleViewAsNonAdmin = () => setViewAsNonAdmin((v) => !v);

  return <AdminViewContext.Provider value={{ viewAsNonAdmin, setViewAsNonAdmin, toggleViewAsNonAdmin }}>{children}</AdminViewContext.Provider>;
};

export const useAdminView = () => {
  const ctx = useContext(AdminViewContext);
  if (!ctx) throw new Error("useAdminView must be used within AdminViewProvider");
  return ctx;
};

/**
 * Statut admin de l'utilisateur connecté, calculé une seule fois dans App.tsx
 * (ligne `authorized_users` de l'email de session). Évite que chaque composant
 * appelle `useBudget()` pour relire `authorizedUsers` : chaque appel créait une
 * copie d'état et relançait le chargement complet des 13 tables.
 */
const ActualAdminContext = createContext<boolean | undefined>(undefined);

export const AdminStatusProvider: React.FC<{ isActualAdmin: boolean; children: React.ReactNode }> = ({ isActualAdmin, children }) => (
  <ActualAdminContext.Provider value={isActualAdmin}>{children}</ActualAdminContext.Provider>
);

/**
 * `actualIsAdmin` : droits réels (ex. glisser-déposer).
 * `isAdmin` : statut effectif, faux en mode « voir comme non-admin ».
 */
export const useAdminStatus = () => {
  const actualIsAdmin = useContext(ActualAdminContext);
  const { viewAsNonAdmin } = useAdminView();
  if (actualIsAdmin === undefined) throw new Error("useAdminStatus must be used within AdminStatusProvider");
  return { actualIsAdmin, isAdmin: actualIsAdmin && !viewAsNonAdmin };
};

export default AdminViewContext;
