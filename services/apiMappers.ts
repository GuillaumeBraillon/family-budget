import {
  Person,
  Account,
  CategoryDef,
  SubCategory,
  ExpenseConfig,
  IncomeConfig,
  PaidItemDetails,
  AppSettings,
  AccountType,
  VariableTransaction,
  SavedLabel,
  Transfer,
  AuthorizedUser,
  BeneficiaryAmount,
  Project,
  OperationReview,
  OperationReviewStatus,
} from "../types";
import { createDefaultAppSettings } from "../constants/settings";
import {
  DbPerson,
  DbAuthorizedUser,
  DbPaidItemBeneficiary,
  DbAccount,
  DbCategory,
  DbSubCategory,
  DbSavedLabel,
  DbExpenseConfig,
  DbIncomeConfig,
  DbPaidItem,
  DbTransfer,
  DbSettings,
  DbProject,
  DbOperationReview,
} from "./dbTypes";

export const mapDbPerson = (person: DbPerson): Person => ({
  id: person.id,
  name: person.name,
  isChild: !!person.is_child,
  displayOrder: person.display_order ?? undefined,
});

export const mapDbAuthorizedUser = (user: DbAuthorizedUser): AuthorizedUser => {
  return {
    email: user.email,
    name: user.name ?? undefined,
    avatarUrl: user.avatar_url ?? undefined,
    isAllowed: !!user.is_allowed,
    addedAt: user.added_at ?? undefined,
    addedBy: user.added_by ?? undefined,
    lastLoginAt: user.last_login_at ?? undefined,
    isAdmin: !!user.is_admin,
    notes: user.notes ?? undefined,
    personId: user.person_id ?? undefined,
    reviewSince: user.review_since ?? undefined,
  };
};

const REVIEW_STATUSES: readonly OperationReviewStatus[] = ["PENDING", "MINE", "NOT_MINE"];

const toReviewStatus = (status: string): OperationReviewStatus => REVIEW_STATUSES.find((s) => s === status) ?? "PENDING";

export const mapDbOperationReview = (review: DbOperationReview): OperationReview => ({
  instanceId: review.paid_item_instance_id,
  personId: review.person_id,
  status: toReviewStatus(review.status),
  comment: review.comment ?? undefined,
  suggestedPersonId: review.suggested_person_id ?? undefined,
  requestedAt: review.requested_at,
  requestedBy: review.requested_by ?? undefined,
  answeredAt: review.answered_at ?? undefined,
  answeredBy: review.answered_by ?? undefined,
  reassigned: !!review.reassigned,
  resolvedAt: review.resolved_at ?? undefined,
});

export const mapDbBeneficiaryAmount = (beneficiaryAmount: DbPaidItemBeneficiary): BeneficiaryAmount => ({
  beneficiaryId: beneficiaryAmount.beneficiary_id,
  amount: Number(beneficiaryAmount.amount),
});

const ACCOUNT_TYPES: Record<DbAccount["type"], AccountType> = {
  COURANT: AccountType.CHECKING,
  EPARGNE: AccountType.SAVINGS,
  VIREMENT: AccountType.TRANSFER,
};

export const mapDbAccount = (account: DbAccount): Account => ({
  id: account.id,
  name: account.name,
  type: ACCOUNT_TYPES[account.type],
  ownerId: account.owner_id,
  currentBalance: account.current_balance ?? 0,
  bankName: account.bank_name ?? undefined,
  isJoint: !!account.is_joint,
});

export const mapDbSubCategory = (subCategory: DbSubCategory): SubCategory => ({
  id: subCategory.id,
  name: subCategory.name,
  categoryId: subCategory.category_id,
  createdAt: subCategory.created_at ?? undefined,
});

export const mapDbCategory = (category: DbCategory, subCategories: DbSubCategory[] = []): CategoryDef => ({
  id: category.id,
  name: category.name,
  type: category.type ?? "EXPENSE",
  subCategories: subCategories.filter((sc) => sc.category_id === category.id).map(mapDbSubCategory),
});

export const mapDbSavedLabel = (label: DbSavedLabel): SavedLabel => ({
  id: label.id,
  name: label.name,
  type: label.type as AccountType,
  isExpense: label.is_expense !== false, // Default true si null/undefined pour rétrocompatibilité
  categoryId: label.category_id ?? undefined,
  subCategoryId: label.sub_category_id ?? undefined,
  accountId: label.account_id ?? undefined,
  beneficiaryId: label.beneficiary_id ?? undefined,
  isExtra: !!label.is_extra,
  isRefund: !!label.is_refund,
});

export const mapDbExpenseConfig = (config: DbExpenseConfig): ExpenseConfig => ({
  id: config.id,
  label: config.label,
  amount: config.amount ?? 0,
  category: config.category,
  subCategory: config.sub_category ?? undefined,
  beneficiaryId: config.beneficiary_id,
  accountId: config.account_id,
  dayOfMonth: config.day_of_month,
  startMonth: config.start_month || undefined,
  endMonth: config.end_month || undefined,
  isExtra: !!config.is_extra,
});

export const mapDbIncomeConfig = (income: DbIncomeConfig): IncomeConfig => ({
  id: income.id,
  label: income.label,
  amount: income.amount ?? 0,
  accountId: income.account_id,
  beneficiaryId: income.beneficiary_id,
  dayOfMonth: income.day_of_month,
  category: income.category,
  subCategory: income.sub_category ?? undefined,
  isExtra: !!income.is_extra,
  isSalary: !!income.is_salary,
  startMonth: income.start_month || undefined,
  endMonth: income.end_month || undefined,
});

export const mapDbPaidItem = (item: DbPaidItem): PaidItemDetails => ({
  instanceId: item.instance_id,
  amount: Number(item.amount),
  paymentDate: item.payment_date,
  accountId: item.account_id,
  label: item.label,
  category: item.category,
  subCategory: item.sub_category ?? undefined,
  type: item.type || "EXPENSE",
  isRefund: !!item.is_refund,
  isSalary: !!item.is_salary,
  isVariable: !!item.is_variable,
  isWaiting: !!item.is_waiting,
  isExtra: !!item.is_extra,
  comments: item.comments || undefined,
  projectId: item.project_id ?? undefined,
});

export const mapDbTransfer = (transfer: DbTransfer): Transfer => ({
  id: transfer.id,
  date: transfer.date,
  label: transfer.label,
  amount: Number(transfer.amount),
  sourceAccountId: transfer.source_account_id,
  destinationAccountId: transfer.destination_account_id,
  createdAt: transfer.created_at ?? undefined,
  isInterest: !!transfer.is_interest,
});

/**
 * Transaction variable à partir d'une opération pointée déjà convertie (`is_variable = true`).
 * Source unique : `fetchInitialData` l'utilise au lieu de reconstruire l'objet à la main.
 */
export const paidItemToVariableTransaction = (item: PaidItemDetails): VariableTransaction => ({
  id: item.instanceId,
  date: item.paymentDate,
  label: item.label,
  amount: item.amount,
  category: item.category,
  subCategory: item.subCategory,
  accountId: item.accountId,
  beneficiaryId: item.beneficiaryAmounts?.[0]?.beneficiaryId,
  beneficiaryAmounts: item.beneficiaryAmounts,
  type: item.type,
  isRefund: !!item.isRefund,
  isSalary: !!item.isSalary,
  isWaiting: item.isWaiting,
  isExtra: item.isExtra,
  comments: item.comments,
  projectId: item.projectId,
});

export const mapDbProject = (project: DbProject): Project => ({
  id: project.id,
  name: project.name,
  isArchived: !!project.is_archived,
  createdAt: project.created_at ?? undefined,
});

export const mapDbSettings = (data: DbSettings | null): AppSettings => {
  if (!data) return createDefaultAppSettings();
  return {
    personal_budget_amount: Number(data.personal_budget_amount ?? 350),
    family_variable_budget: Number(data.family_variable_budget || 0),
    period_type: data.period_type || "FIXED_DAYS",
    period_value: Number(data.period_value || 7),
    operations_sorting: data.operations_sorting || [],
    accounts_sorting: data.accounts_sorting || [],
    transfers_sorting: data.transfers_sorting || [],
  };
};
