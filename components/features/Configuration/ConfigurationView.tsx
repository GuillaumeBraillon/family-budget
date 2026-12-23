import React from "react";
import { Session } from "@supabase/supabase-js";
import { Settings, UserCircle, CreditCard, Sliders, Shield, Briefcase } from "lucide-react";
import { ConfigTab } from "../../../hooks/useConfigurationUI";
import { ExpenseConfig, IncomeConfig, CategoryDef, Person, Account, AppSettings, SavedLabel, AuthorizedUser, Project } from "../../../types";
import { InfoBox } from "../../ui/InfoBox";
import { CONFIGURATION_TABS_ID_PREFIX, ConfigurationTabs } from "./components/molecules/ConfigurationTabs";
import { TabPanel } from "../../ui/molecules/TabBar";
import { CategoryManager } from "./components/organisms/CategoryManager";
import { PeopleManager } from "./components/organisms/PeopleManager";
import { AccountManager } from "./components/organisms/AccountManager";
import { GlobalSettings } from "./components/organisms/GlobalSettings";
import { AccountLabelManager } from "./components/organisms/AccountLabelManager";
import { OperationsManager } from "./components/organisms/OperationsManager";
import { UsersManager } from "./components/organisms/UsersManager";
import { SystemSettings } from "./components/organisms/SystemSettings";
import { ProjectManager } from "./components/organisms/ProjectManager";
import { useBudgetActionsContext } from "../../../contexts/BudgetActionsContext";

/**
 * Les actions (enregistrer, supprimer, importer…) viennent de `BudgetActionsContext` (P3-4) ;
 * seules les données et l'onglet courant passent par props.
 */
interface ConfigurationViewProps {
  configs: ExpenseConfig[];
  incomeConfigs: IncomeConfig[];
  categories: CategoryDef[];
  people: Person[];
  accounts: Account[];
  settings: AppSettings;
  savedLabels: SavedLabel[];
  authorizedUsers?: AuthorizedUser[];
  session?: Session | null;
  activeTab: ConfigTab;
  setActiveTab: (tab: ConfigTab) => void;
  projects: Project[];
}

export const ConfigurationView: React.FC<ConfigurationViewProps> = ({
  configs,
  incomeConfigs,
  categories,
  people,
  accounts,
  settings,
  savedLabels,
  authorizedUsers = [],
  session,
  activeTab,
  setActiveTab,
  projects,
}) => {
  const actions = useBudgetActionsContext();

  return (
    <div className="flex flex-col gap-1.5 md:gap-2 m-2">
      <ConfigurationTabs activeTab={activeTab} onTabChange={setActiveTab} />

      <TabPanel idPrefix={CONFIGURATION_TABS_ID_PREFIX} tabId={activeTab} className="flex flex-col gap-1.5 md:gap-2">
        {activeTab === "family" && (
          <>
            <InfoBox
              title="Gestion des Bénéficiaires"
              description="Gérez les membres du foyer. Les enfants sont exclus automatiquement des calculs de contribution et d'équité financière."
              icon={<UserCircle size={18} />}
            />
            <PeopleManager people={people} onUpsertPerson={actions.upsertPerson} onDeletePerson={actions.deletePerson} />
          </>
        )}

        {activeTab === "accounts" && (
          <>
            <InfoBox
              title="Comptes Bancaires"
              description="Gérez vos comptes courants et d'épargne. Assignez un propriétaire pour le suivi des soldes et des ratios de répartition."
              icon={<CreditCard size={18} />}
            />
            <AccountManager
              accounts={accounts}
              people={people}
              onUpsertAccount={actions.upsertAccount}
              onDeleteAccount={actions.deleteAccount}
              settings={settings}
              onUpdateAccountsSorting={actions.updateAccountsSorting}
            />
          </>
        )}

        {/* ========== 2. ORGANISATION & CLASSIFICATION ========== */}

        {activeTab === "categories" && (
          <>
            <CategoryManager categories={categories} onSaveCategory={actions.upsertCategory} onDeleteCategory={actions.deleteCategory} />
          </>
        )}

        {activeTab === "projects" && (
          <>
            <InfoBox
              title="Projets & Événements"
              description="Regroupez des opérations de catégories différentes (restaurants, carburant, achats...) sous un même projet pour connaître son coût réel total (ex: vacances, travaux)."
              icon={<Briefcase size={18} />}
            />
            <ProjectManager projects={projects} onUpsertProject={actions.upsertProject} onDeleteProject={actions.deleteProject} />
          </>
        )}

        {/* ========== 3. OPÉRATIONS RÉCURRENTES ========== */}

        {activeTab === "operations" && (
          <OperationsManager
            configs={configs}
            incomeConfigs={incomeConfigs}
            categories={categories}
            people={people}
            accounts={accounts}
            onAddConfig={actions.upsertConfig}
            onUpdateConfig={actions.upsertConfig}
            onDeleteConfig={actions.deleteConfig}
            onAddIncome={actions.upsertIncome}
            onUpdateIncome={actions.upsertIncome}
            onDeleteIncome={actions.deleteIncome}
          />
        )}

        {activeTab === "labels" && (
          <AccountLabelManager
            labels={savedLabels}
            categories={categories}
            accounts={accounts}
            people={people}
            onUpsertLabel={actions.upsertLabel}
            onDeleteLabel={actions.deleteLabel}
            onImportLabels={actions.importLabels}
            onImportVirLabels={actions.importVirLabels}
          />
        )}

        {/* ========== 4. PARAMÈTRES SYSTÈME ========== */}

        {activeTab === "budget" && (
          <>
            <InfoBox
              title="Budget & Périodes"
              description="Configurez votre enveloppe mensuelle, le découpage des périodes (semaines/jours fixes/parts égales), et la stratégie de gestion des dépassements budgétaires."
              icon={<Sliders size={18} />}
            />
            <GlobalSettings settings={settings} onUpdate={actions.updateSettings} session={session} />
          </>
        )}

        {activeTab === "users" && (
          <>
            <InfoBox
              title="Utilisateurs Autorisés"
              description="Contrôlez les accès à l'application. Whitelist des utilisateurs autorisés à se connecter via Google OAuth."
              icon={<Shield size={18} />}
            />
            <UsersManager
              users={authorizedUsers}
              onToggleAuthorization={actions.toggleUserAuthorization}
              onUpdateNotes={actions.updateUserNotes}
              onDeleteUser={actions.deleteAuthorizedUser}
              currentUserEmail={session?.user.email}
              people={people}
              onUpdateReviewSettings={actions.updateUserReviewSettings}
            />
          </>
        )}

        {activeTab === "system" && (
          <>
            <InfoBox
              title="Paramètres Système"
              description="Actions système et informations techniques : version de l'application, gestion du localStorage, connexion à la base de données."
              icon={<Settings size={18} />}
            />
            <SystemSettings />
          </>
        )}
      </TabPanel>
    </div>
  );
};
