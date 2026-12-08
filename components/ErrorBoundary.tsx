import * as React from "react";
import { logger } from "../services/logger";
import { ErrorDisplay } from "./ui/ErrorDisplay";

interface Props {
  children: React.ReactNode;
  /** Contexte affiché dans le message d'erreur (ex. « Vue Opérations »). */
  context?: string;
  /**
   * Boundary de vue (P2-4) : si fourni, l'erreur s'affiche en modale et « Fermer » / « Accueil »
   * effacent l'erreur puis appellent cette fonction (retour au tableau de bord), sans recharger
   * l'application. Sans `onReset`, boundary racine : écran plein et rechargement complet.
   */
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
  showDetails: boolean;
}

/**
 * Composant Error Boundary pour capturer les erreurs React.
 *
 * @description
 * Intercepte les erreurs non gérées dans l'arbre de composants et affiche
 * une UI de fallback élégante au lieu de faire crasher toute l'application.
 *
 * **Comportement :**
 * - Capture toutes les erreurs React dans ses enfants
 * - Log l'erreur dans la console (avec stack trace en dev)
 * - Affiche une page d'erreur user-friendly
 * - Permet de rafraîchir ou revenir à l'accueil
 *
 * **Usage :**
 * ```tsx
 * // Racine (index.tsx) : écran plein, rechargement complet
 * <ErrorBoundary>
 *   <App />
 * </ErrorBoundary>
 *
 * // Par vue (App.tsx) : seule la vue en erreur est remplacée, le header reste utilisable
 * <ErrorBoundary key={currentView} context="Vue Opérations" onReset={() => setCurrentView("dashboard")}>
 *   <OperationsView … />
 * </ErrorBoundary>
 * ```
 */
export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error,
    };
  }

  override componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log l'erreur avec détails
    logger.error("🔥 React Error Boundary a capturé une erreur:", {
      error: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
    });

    this.setState({
      error,
      errorInfo,
    });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null, errorInfo: null, showDetails: false });
    if (this.props.onReset) {
      this.props.onReset();
      return;
    }
    window.location.href = "/";
  };

  toggleDetails = () => {
    this.setState({ showDetails: !this.state.showDetails });
  };

  override render() {
    if (this.state.hasError && this.state.error) {
      return (
        <ErrorDisplay
          error={this.state.error}
          context={this.props.context ?? "Erreur dans le cycle de rendu React"}
          showDetails={this.state.showDetails}
          onToggleDetails={this.toggleDetails}
          onRefresh={this.handleReload}
          onGoHome={this.handleGoHome}
          onClose={this.props.onReset ? this.handleGoHome : undefined}
          isModal={!!this.props.onReset}
        />
      );
    }

    return this.props.children;
  }
}
