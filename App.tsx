import React, { Suspense, lazy } from "react";
import type { Session } from "@supabase/supabase-js";
import { Loader2, AlertCircle } from "lucide-react";
import { useBudget } from "./hooks/useBudget";
import { useAuth } from "./hooks/useAuth";
import { useAuthorization } from "./hooks/useAuthorization";
import { useConfigurationUI } from "./hooks/useConfigurationUI";
import { useAppNavigation } from "./hooks/useAppNavigation";
import { useAutoImport } from "./hooks/useAutoImport";
import { ErrorProvider, useError } from "./contexts/ErrorContext";
import { AdminStatusProvider, AdminViewProvider, useAdminView } from "./contexts/AdminViewContext";
import { PeriodNavigationProvider } from "./contexts/PeriodNavigationContext";
import { ErrorModal } from "./components/ui/ErrorModal";
import { Toast } from "./components/ui/Toast";
import { Header } from "./components/Layout/Header";
import { DashboardView } from "./components/features/Dashboard/DashboardView";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LoginView } from "./components/features/Auth/LoginView";
import { UnauthorizedView } from "./components/features/Auth/UnauthorizedView";
import { WelcomeEmptyState } from "./components/features/Dashboard/components/WelcomeEmptyState";
import { isSupabaseConfigured } from "./services/supabase";
import { NAV_ITEMS, getAllowedViews, type ViewState } from "./constants/navigation";
import { buildReviewStatusMap, getReviewers } from "./services/operationReviews";

// Vues chargées à la demande (P2-1) : seul le tableau de bord, vue d'accueil, est dans le bundle
// principal. Les autres sont téléchargées à la première ouverture.
const OperationsView = lazy(() => import("./components/features/Operations/OperationsView").then((m) => ({ default: m.OperationsView })));
const BalancesView = lazy(() => import("./components/features/Balances/BalancesView").then((m) => ({ default: m.BalancesView })));
const TransfersView = lazy(() => import("./components/features/Transfers/TransfersView").then((m) => ({ default: m.TransfersView })));
const AnalyticsView = lazy(() => import("./components/features/Analytics/AnalyticsView").then((m) => ({ default: m.AnalyticsView })));
const ReviewView = lazy(() => import("./components/features/Review/ReviewView").then((m) => ({ default: m.ReviewView })));
const ConfigurationView = lazy(() => import("./components/features/Configuration/ConfigurationView").then((m) => ({ default: m.ConfigurationView })));

const VIEW_LABELS = Object.fromEntries(NAV_ITEMS.map((item) => [item.id, item.label])) as Record<ViewState, string>;

const ViewLoader: React.FC = () => (
  <div className="flex items-center justify-center py-16 text-slate-500" role="status">
    <Loader2 size={32} className="animate-spin text-indigo-600" aria-hidden="true" />
    <span className="sr-only">Chargement de la vue…</span>
  </div>
);

const AppContent: React.FC = () => {
  // 1. Authentification
  const { session, loading: authLoading, signInWithGoogle, signOut, error: authError } = useAuth();

  // 2. Autorisation (whitelist)
  const { isAuthorized, loading: authzLoading } = useAuthorization(session);

  // --- RENDU CONDITIONNEL ---

  // 1. Setup Supabase manquant (Configuration par variable d'environnement uniquement)
  if (!isSupabaseConfigured()) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-500 gap-4 p-4 text-center">
        <div className="bg-rose-100 p-4 rounded-full text-rose-600 mb-2">
          <AlertCircle size={48} />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Application non configurée</h1>
        <p className="max-w-md">
          Les variables d'environnement Supabase sont manquantes. <br />
          Veuillez configurer <code>VITE_SUPABASE_PROJECT_ID</code> et <code>VITE_SUPABASE_ANON_KEY</code> dans votre fichier <code>.env</code>.
        </p>
      </div>
    );
  }

  // 2. Chargement de l'Auth
  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-500 gap-4">
        <Loader2 size={48} className="animate-spin text-indigo-600" />
        <p className="text-sm font-medium animate-pulse">Vérification de l'identité...</p>
      </div>
    );
  }

  // 3. Non connecté -> Login Screen
  if (!session) {
    return <LoginView onLogin={signInWithGoogle} loading={authLoading} error={authError} />;
  }

  // 4. Vérification autorisation (whitelist)
  if (authzLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-500 gap-4">
        <Loader2 size={48} className="animate-spin text-indigo-600" />
        <p className="text-sm font-medium animate-pulse">Vérification des autorisations...</p>
      </div>
    );
  }

  // 5. Non autorisé -> Accès refusé
  if (isAuthorized === false) {
    return <UnauthorizedView userEmail={session.user.email} onLogout={signOut} />;
  }

  // 5 bis. Autorisation pas encore établie (état transitoire)
  if (isAuthorized !== true) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-500 gap-4">
        <Loader2 size={48} className="animate-spin text-indigo-600" />
        <p className="text-sm font-medium animate-pulse">Vérification des autorisations...</p>
      </div>
    );
  }

  // 6. Les données métier ne sont chargées qu'à partir d'ici : AuthorizedApp (et donc useBudget)
  // n'est monté qu'une fois l'utilisateur connecté ET approuvé. Un changement de compte le
  // démonte puis le remonte, ce qui recharge les données du nouvel utilisateur.
  return <AuthorizedApp session={session} signOut={signOut} />;
};

type AuthorizedAppProps = {
  session: Session;
  signOut: () => Promise<void> | void;
};

/** Application principale, rendue uniquement pour un utilisateur connecté et approuvé. */
const AuthorizedApp: React.FC<AuthorizedAppProps> = ({ session, signOut }) => {
  const { showError, currentError, clearError } = useError();
  const { activeTab, setActiveTab } = useConfigurationUI();

  // Données Budget : ce composant n'est rendu qu'après authentification ET autorisation.
  // Les erreurs des actions s'affichent dans la modale d'erreur (showError) ; l'écran d'erreur
  // global ci-dessous est réservé à l'échec du chargement initial (P2-4).
  const {
    accounts,
    configs,
    incomeConfigs,
    categories,
    people,
    paidItems,
    settings,
    transfers,
    variableTransactions,
    savedLabels,
    authorizedUsers,
    projects,
    operationReviews,
    loading: budgetLoading,
    error: budgetError,
    isDbEmpty,
    actions,
  } = useBudget(showError);

  const currentUserIsAdmin = React.useMemo(() => {
    try {
      const email = session?.user?.email;
      if (!email) return false;
      return !!authorizedUsers.find((u) => u.email === email && !!u.isAdmin);
    } catch {
      return false;
    }
  }, [authorizedUsers, session]);

  // État de validation des opérations (badges de la liste des opérations)
  const reviewers = React.useMemo(() => getReviewers(authorizedUsers), [authorizedUsers]);
  const reviewStatuses = React.useMemo(() => buildReviewStatusMap(paidItems, operationReviews, reviewers), [paidItems, operationReviews, reviewers]);

  // Vues accessibles selon le statut admin EFFECTIF (faux en mode « voir comme non-admin ») :
  // même liste pour le header, le balayage et le rendu ci-dessous (P2-7).
  const { viewAsNonAdmin } = useAdminView();
  const allowedViews = React.useMemo(() => getAllowedViews(currentUserIsAdmin && !viewAsNonAdmin), [currentUserIsAdmin, viewAsNonAdmin]);

  // Navigation (vue courante toujours parmi les vues accessibles) et imports automatiques
  const { currentView, setCurrentView, plannerContext, navigateToConfig, navigateToPlannerWithContext, touchHandlers } = useAppNavigation(
    setActiveTab,
    allowedViews
  );
  const { setPendingLabelImports, autoImportToast, setAutoImportToast } = useAutoImport(currentView, actions);
  const goToDashboard = React.useCallback(() => setCurrentView("dashboard"), [setCurrentView]);

  // --- RENDU CONDITIONNEL ---

  // 6. Chargement des données métier (après auth + autorisation)
  if (budgetLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-500 gap-4">
        <Loader2 size={48} className="animate-spin text-indigo-600" />
        <p className="text-sm font-medium animate-pulse">Chargement de vos finances...</p>
      </div>
    );
  }

  // 7. Erreur Globale Données
  if (budgetError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-8 rounded-xl shadow-lg max-w-md text-center border border-rose-100">
          <div className="bg-rose-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-rose-500">
            <AlertCircle size={32} />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Une erreur est survenue</h2>
          <p className="text-slate-500 mb-6">{budgetError}</p>
          <button onClick={() => actions.loadData()} className="bg-slate-900 text-white px-6 py-2 rounded-lg font-bold hover:bg-slate-800 transition-colors">
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  // 6. Application Principale
  if (isDbEmpty && currentView !== "config") {
    return (
      <AdminStatusProvider isActualAdmin={currentUserIsAdmin}>
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
          <Header
            currentView={currentView}
            onViewChange={setCurrentView}
            onLogout={signOut}
            userEmail={session.user.email}
            session={session}
            isAdmin={currentUserIsAdmin}
          />
          <main className="w-full min-w-0 max-w-full mx-auto animate-in fade-in duration-500 flex flex-col gap-1.5 md:gap-2 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0 overflow-x-hidden">
            <WelcomeEmptyState onStartConfig={() => navigateToConfig("family")} />
          </main>
        </div>
      </AdminStatusProvider>
    );
  }

  return (
    <AdminStatusProvider isActualAdmin={currentUserIsAdmin}>
      <div className="min-h-screen bg-slate-50 font-sans text-slate-900" {...touchHandlers}>
        <Header
          currentView={currentView}
          onViewChange={setCurrentView}
          onLogout={signOut}
          userEmail={session.user.email}
          session={session}
          isAdmin={currentUserIsAdmin}
        />

        <main className="w-full min-w-0 max-w-full mx-auto animate-in fade-in duration-500 flex flex-col gap-1.5 md:gap-2 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0 overflow-x-hidden">
          {/* Une erreur de rendu ne remplace que la vue courante ; changer de vue la réinitialise (key). */}
          <ErrorBoundary key={currentView} context={`Vue ${VIEW_LABELS[currentView]}`} onReset={goToDashboard}>
            <Suspense fallback={<ViewLoader />}>
              {currentView === "dashboard" && (
                <DashboardView
                  accounts={accounts}
                  people={people}
                  configs={configs}
                  incomeConfigs={incomeConfigs}
                  paidItems={paidItems}
                  transfers={transfers}
                  settings={settings}
                  variableTransactions={variableTransactions}
                  categories={categories}
                  onNavigateToPlanner={navigateToPlannerWithContext}
                  onNavigateToConfig={() => navigateToConfig("budget")}
                />
              )}

              {currentView === "balances" && (
                <BalancesView
                  accounts={accounts}
                  people={people}
                  configs={configs}
                  incomeConfigs={incomeConfigs}
                  paidItems={paidItems}
                  variableTransactions={variableTransactions}
                  settings={settings}
                  categories={categories}
                  onSetAccountBalance={actions.setAccountBalance}
                  onNavigateToPlanner={navigateToPlannerWithContext}
                  isAdmin={currentUserIsAdmin}
                />
              )}

              {currentView === "planner" && (
                <OperationsView
                  initialDate={plannerContext?.date}
                  initialWeek={plannerContext?.weekNumber}
                  initialFilters={plannerContext?.filters}
                  configs={configs}
                  incomeConfigs={incomeConfigs}
                  variableTransactions={variableTransactions}
                  accounts={accounts}
                  people={people}
                  paidItems={paidItems}
                  settings={settings}
                  categories={categories}
                  savedLabels={savedLabels}
                  projects={projects}
                  transfers={transfers}
                  reviewStatuses={reviewStatuses}
                  reviewers={reviewers}
                  operationReviews={operationReviews}
                  onRequestReviews={actions.requestOperationReviews}
                  onCancelReview={actions.cancelOperationReview}
                  onTogglePaid={actions.setPaidStatus}
                  onUpsertVariable={actions.upsertVariableTransaction}
                  onDeleteVariable={actions.deleteVariableTransaction}
                  onMoveItem={actions.moveItem}
                  onImportOperations={actions.importBankOperations}
                  onVariableCreated={(type) =>
                    setPendingLabelImports((prev) => ({
                      expense: prev.expense || type === "EXPENSE",
                      income: prev.income || type === "INCOME",
                    }))
                  }
                />
              )}

              {currentView === "review" && (
                <ReviewView
                  currentUserEmail={session.user.email}
                  authorizedUsers={authorizedUsers}
                  paidItems={paidItems}
                  operationReviews={operationReviews}
                  accounts={accounts}
                  people={people}
                  onAnswer={actions.answerOperationReview}
                  onRequest={actions.requestOperationReviews}
                  onCancel={actions.cancelOperationReview}
                  onReassign={actions.reassignPaidItem}
                  onResolve={actions.resolveOperationReview}
                  onConfirm={actions.confirmOperationReview}
                  variableTransactions={variableTransactions}
                  categories={categories}
                  savedLabels={savedLabels}
                  projects={projects}
                  labelsSuggestions={settings.variable_labels}
                  onUpsertVariable={actions.upsertVariableTransaction}
                  onDeleteVariable={actions.deleteVariableTransaction}
                />
              )}

              {currentView === "transfers" && (
                <TransfersView
                  transfers={transfers}
                  variableTransactions={variableTransactions}
                  accounts={accounts}
                  people={people}
                  settings={settings}
                  categories={categories}
                  savedLabels={savedLabels}
                  onUpsertTransfer={actions.upsertTransfer}
                  onUpsertTransaction={actions.upsertVariableTransaction}
                  onDeleteTransfer={actions.deleteTransfer}
                  onUpdateAccountsSorting={actions.updateAccountsSorting}
                />
              )}

              {currentView === "config" && (
                <ConfigurationView
                  configs={configs}
                  incomeConfigs={incomeConfigs}
                  categories={categories}
                  people={people}
                  accounts={accounts}
                  settings={settings}
                  savedLabels={savedLabels}
                  authorizedUsers={authorizedUsers}
                  session={session}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  projects={projects}
                  onUpsertProject={actions.upsertProject}
                  onDeleteProject={actions.deleteProject}
                  onUpdateCategories={actions.upsertCategory}
                  onUpsertPerson={actions.upsertPerson}
                  onDeletePerson={actions.deletePerson}
                  onUpsertAccount={actions.upsertAccount}
                  onDeleteAccount={actions.deleteAccount}
                  onUpdateSettings={actions.updateSettings}
                  onUpdateAccountsSorting={actions.updateAccountsSorting}
                  onUpsertLabel={actions.upsertLabel}
                  onDeleteLabel={actions.deleteLabel}
                  onAddConfig={actions.upsertConfig}
                  onUpdateConfig={actions.upsertConfig}
                  onDeleteConfig={actions.deleteConfig}
                  onAddIncome={actions.upsertIncome}
                  onUpdateIncome={actions.upsertIncome}
                  onDeleteIncome={actions.deleteIncome}
                  onImportLabels={actions.importLabels}
                  onImportVirLabels={actions.importVirLabels}
                  onToggleUserAuthorization={actions.toggleUserAuthorization}
                  onUpdateUserNotes={actions.updateUserNotes}
                  onDeleteUser={actions.deleteAuthorizedUser}
                  onUpdateUserReviewSettings={actions.updateUserReviewSettings}
                />
              )}
              {currentView === "analytics" && (
                <AnalyticsView
                  accounts={accounts}
                  people={people}
                  configs={configs}
                  incomeConfigs={incomeConfigs}
                  paidItems={paidItems}
                  settings={settings}
                  variableTransactions={variableTransactions}
                  categories={categories}
                  onNavigateToPlanner={navigateToPlannerWithContext}
                  onNavigateToConfig={() => navigateToConfig("budget")}
                  projects={projects}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        </main>

        {/* Modale d'erreur globale */}
        {currentError && <ErrorModal isOpen={true} error={currentError.error} context={currentError.context} onClose={clearError} />}
        {autoImportToast && <Toast type={autoImportToast.type} message={autoImportToast.message} onClose={() => setAutoImportToast(null)} duration={4000} />}
      </div>
    </AdminStatusProvider>
  );
};

const App: React.FC = () => {
  return (
    <ErrorProvider>
      <PeriodNavigationProvider>
        <AdminViewProvider>
          <AppContent />
        </AdminViewProvider>
      </PeriodNavigationProvider>
    </ErrorProvider>
  );
};

export default App;
