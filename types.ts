export enum AccountType {
  CHECKING = "COURANT",
  SAVINGS = "EPARGNE",
  TRANSFER = "VIREMENT",
}

export interface Person {
  id: string;
  name: string;
  isChild?: boolean;
  displayOrder?: number;
}

export interface BeneficiaryAmount {
  beneficiaryId: string;
  amount: number;
}

export interface AuthorizedUser {
  email: string;
  name?: string;
  avatarUrl?: string;
  isAllowed: boolean;
  addedAt?: string;
  addedBy?: string;
  lastLoginAt?: string;
  isAdmin?: boolean;
  notes?: string;
  /** Personne du foyer représentée par ce compte (validation des opérations) */
  personId?: string;
  /** Date `YYYY-MM-DD` à partir de laquelle ses dépenses variables sont à valider (absente = aucune) */
  reviewSince?: string;
}

/** Réponse de la personne : en attente, « Pour moi », « Pas pour moi » */
export type OperationReviewStatus = "PENDING" | "MINE" | "NOT_MINE";

/** Validation d'une opération pointée par la personne concernée (table operation_reviews) */
export interface OperationReview {
  instanceId: string;
  personId: string;
  status: OperationReviewStatus;
  comment?: string;
  requestedAt: string;
  requestedBy?: string;
  answeredAt?: string;
  answeredBy?: string;
  /** Réponse « Pas pour moi » : personne pour qui est l'opération, selon la personne qui valide */
  suggestedPersonId?: string;
  /** La réponse « Pour moi » a remplacé la ventilation par la personne */
  reassigned: boolean;
  /** Réponse traitée par un admin (ou sans suite à donner) */
  resolvedAt?: string;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  ownerId: string;
  currentBalance: number;
  bankName?: string;
  isJoint?: boolean;
}

export interface SubCategory {
  id: string;
  name: string;
  categoryId: string;
  createdAt?: string;
}

export interface CategoryDef {
  id: string;
  name: string;
  type: "EXPENSE" | "INCOME";
  subCategories: SubCategory[]; // Maintenant un tableau d'objets au lieu de strings
}

export interface SavedLabel {
  id: string;
  name: string;
  type: AccountType;
  isExpense: boolean;
  categoryId?: string; // Catégorie suggérée pour auto-complétion
  subCategoryId?: string; // Sous-catégorie suggérée pour auto-complétion
  accountId?: string; // Compte suggéré pour auto-complétion
  beneficiaryId?: string; // Bénéficiaire suggéré pour auto-complétion
  isExtra?: boolean; // Toggle "Extra" suggéré pour auto-complétion
  isRefund?: boolean; // Toggle "Remboursement" suggéré pour auto-complétion
}

/**
 * Regroupement libre d'opérations pointées (ex: "Vacances été 2026") permettant
 * de connaître le coût réel d'un événement/projet, indépendamment des catégories.
 * Une opération pointée appartient à au plus un projet (cardinalité simple).
 */
export interface Project {
  id: string;
  name: string;
  isArchived?: boolean;
  createdAt?: string;
}

export enum TransactionType {
  DEBIT = "DEBIT",
  CREDIT = "CREDIT",
}

export interface Transfer {
  id: string;
  date: string;
  label: string;
  amount: number;
  sourceAccountId: string;
  destinationAccountId: string;
  createdAt?: string;
  isInterest?: boolean; // Indique si le virement est un ajout d'intérêts ou un ajustement exceptionnel
}

export interface SavingsTransaction {
  id: string;
  date: string;
  label: string;
  amount: number;
  accountId: string;
}

export interface VariableTransaction {
  id: string;
  date: string;
  label: string;
  amount: number;
  category: string;
  subCategory?: string;
  accountId: string;
  beneficiaryId?: string;
  beneficiaryAmounts?: BeneficiaryAmount[];
  type: "EXPENSE" | "INCOME";
  isRefund?: boolean;
  isSalary?: boolean; // Revenu structurel (salaire, prime, etc.)
  isWaiting: boolean; // True = En attente, False = Pointé
  isExtra: boolean; // True = Hors budget
  comments?: string;
  position?: number; // Tri manuel (legacy/compat)
  projectId?: string; // Projet/événement associé (optionnel)
}

export type PeriodType = "FIXED_DAYS" | "CALENDAR_WEEKS" | "CUSTOM_SPLIT";
export type SortOrder = "asc" | "desc";

export interface AppSettings {
  personal_budget_amount?: number;
  family_variable_budget?: number;
  period_type: PeriodType;
  period_value: number;
  savings_labels?: string[];
  variable_labels?: string[];
  operations_sorting?: string[];
  accounts_sorting?: string[];
}

export interface ExpenseConfig {
  id: string;
  label: string;
  amount: number;
  category: string;
  subCategory?: string;
  beneficiaryId: string;
  accountId: string;
  dayOfMonth: number;
  startMonth?: string;
  endMonth?: string;
  isExtra?: boolean;
}

export interface IncomeConfig {
  id: string;
  label: string;
  amount: number;
  accountId: string;
  beneficiaryId: string;
  dayOfMonth: number;
  category: string;
  subCategory?: string;
  isExtra?: boolean;
  isSalary?: boolean; // Nouveau champ pour identifier les revenus structurels
  startMonth?: string;
  endMonth?: string;
}

export interface PaidItemDetails {
  instanceId: string;
  amount: number;
  paymentDate: string;
  accountId: string;
  beneficiaryAmounts?: BeneficiaryAmount[];
  label: string;
  category: string;
  subCategory?: string;
  type: "EXPENSE" | "INCOME";
  isRefund?: boolean;
  isSalary?: boolean;
  isVariable: boolean;
  isWaiting: boolean;
  isExtra: boolean;
  comments?: string;
  projectId?: string; // Projet/événement associé (optionnel)
}

export type PlannedItemType = "EXPENSE" | "INCOME";

export interface PlannedItem {
  type: PlannedItemType;
  source: "RECURRING" | "VARIABLE";
  configId: string;
  instanceId: string;
  day: number;
  label: string;
  amount: number;
  originalAmount: number;
  paidDetails?: PaidItemDetails;
  isPaid: boolean; // Pour l'UI : inverse de isWaiting
  isWaiting: boolean; // Pour la logique métier
  category: string;
  categoryId?: string; // ID de la catégorie pour filtrage
  subCategory?: string;
  subCategoryId?: string; // ID de la sous-catégorie pour filtrage
  beneficiaryId: string;
  beneficiaryAmounts?: BeneficiaryAmount[];
  isExtra: boolean;
  isExtraGlobal: boolean;
  isRefund?: boolean;
  isSalary?: boolean; // Propagation de l'info structurelle
  accountId: string;
  startMonth?: string;
  endMonth?: string;
  comments?: string;
  projectId?: string; // Projet/événement associé (optionnel, uniquement si pointé)
}

export interface WeeklyBudget {
  weekNumber: number;
  label: string;
  items: PlannedItem[];
  startDate: number;
  endDate: number;
  periodLimit?: number;
}

export interface NameAmountDetail {
  name: string;
  amount: number;
}

export interface ConsumedDetail {
  beneficiaryId: string;
  name: string;
  amount: number;
  available: number;
  remaining: number;
}

export interface AllowanceContext {
  allowancePerBeneficiary: number;
  previousCarryoverTotal: number;
  availableMonthlyAllowance: number;
  carryoverByBeneficiary: Record<string, number>;
}

export interface FamilyVariableNetBreakdown {
  nature: {
    standard: number;
    refunds: number;
    extra: number;
    total: number;
  };
  status: {
    real: number;
    waiting: number;
    realStandard: number;
    waitingStandard: number;
    realExtra: number;
    waitingExtra: number;
  };
}

export interface FamilyVariablePeriodCarryovers {
  periodBudgets: number[];
  periodRemaining: number[];
  monthBudget: number;
  monthSpent: number;
  monthRemaining: number;
}

export interface AccountBalanceStats {
  paid: number;
  remaining: number;
  remainingStandard: number;
  paidStandard: number;
  planned?: number;
  pendingCount?: number;
}

export interface BalancesStats {
  fixedToPay: number;
  fixedDelays: number;
  byAccount: Record<string, AccountBalanceStats>;
}

export interface BalanceRowCalculation {
  sharePercent?: number;
  theoreticalAmount?: number;
  isContributor?: boolean;
  jointDebts?: number;
  jointGap?: number;
  fromPersonals?: number;
  fromLdds?: number;
}

export interface BalanceRow {
  id: string;
  name: string;
  owner: string;
  balance: number;
  target: number;
  transfer: number;
  isJoint: boolean;
  pendingAmount?: number;
  pendingStandard?: number;
  pendingExtra?: number;
  paidAmount?: number;
  paidStandard?: number;
  paidExtra?: number;
  calculation?: BalanceRowCalculation;
}

export interface OperationFilters {
  flux: "EXPENSE" | "INCOME" | "REFUND" | "ALL";
  source: "RECURRING" | "VARIABLE" | "ALL";
  status: "WAITING" | "REAL" | "ALL";
  nature: "ALL" | "ONLY" | "EXCLUDE";
  salary: "ALL" | "ONLY" | "EXCLUDE" | "NONE";
  accountIds: string[];
  isAccountFilterActive: boolean;
  beneficiaryIds: string[];
  isBeneficiaryFilterActive: boolean;
  // Filtres par catégories
  includedCategoryIds: string[];
  isCategoryFilterActive: boolean; // true = filtre actif ([] = rien afficher)
  includedSubCategoryIds: string[];
  isSubCategoryFilterActive: boolean; // true = filtre actif ([] = rien afficher)
  projectFilterMode: "ALL" | "WITH_PROJECT" | "WITHOUT_PROJECT" | "SELECTED";
  includedProjectIds: string[];
  isProjectFilterActive: boolean; // true = filtre actif ([] = rien afficher)
}
