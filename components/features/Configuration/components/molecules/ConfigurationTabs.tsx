import React from "react";
import { ConfigTab } from "../../../../../hooks/useConfigurationUI";
import { Settings2, Users, CreditCard, Tag, List, CalendarRange, Shield, Wallet, Briefcase } from "lucide-react";
import { TabBar, TabItem } from "../../../../ui/molecules/TabBar";

interface ConfigurationTabsProps {
  activeTab: ConfigTab;
  onTabChange: (tab: ConfigTab) => void;
}

export const CONFIGURATION_TABS_ID_PREFIX = "configuration";

const CONFIGURATION_TABS: readonly TabItem<ConfigTab>[] = [
  { id: "budget", label: "Budget", icon: <Wallet size={14} /> },
  { id: "operations", label: "Opérations", icon: <CalendarRange size={14} /> },
  { id: "categories", label: "Catégories", icon: <Tag size={14} /> },
  { id: "projects", label: "Projets", icon: <Briefcase size={14} /> },
  { id: "labels", label: "Libellés", icon: <List size={14} /> },
  { id: "accounts", label: "Comptes", icon: <CreditCard size={14} /> },
  { id: "family", label: "Bénéficiaires", icon: <Users size={14} /> },
  { id: "users", label: "Utilisateurs", icon: <Shield size={14} /> },
  { id: "system", label: "Système", icon: <Settings2 size={14} /> },
];

export const ConfigurationTabs: React.FC<ConfigurationTabsProps> = ({ activeTab, onTabChange }) => (
  <TabBar idPrefix={CONFIGURATION_TABS_ID_PREFIX} ariaLabel="Sections des réglages" tabs={CONFIGURATION_TABS} activeTab={activeTab} onTabChange={onTabChange} />
);
