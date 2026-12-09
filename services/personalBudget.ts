/**
 * @file Budget personnel mois par mois (fonctions pures)
 * @description Calcul de l'enveloppe personnelle de chaque bénéficiaire : allocation mensuelle,
 * report cumulatif depuis janvier (remise à zéro annuelle), dépenses et reste.
 *
 * Source de vérité du report utilisé par le tableau de bord (`useAllowanceContext`) et du
 * tableau mois par mois de la vue Analytics (`usePersonalBudgetHistory`) : les deux lisent
 * les mêmes chiffres, donc le « Disponible » d'un mois = allocation + « Reste » du mois précédent.
 *
 * Dépenses d'un mois = parts standard des opérations pointées (date de paiement dans le mois,
 * dépenses moins revenus hors salaires) + parts des récurrents actifs non encore pointés.
 */
import { Account, AppSettings, ExpenseConfig, IncomeConfig, PaidItemDetails, Person } from "../types";
import { getBeneficiaryStandardShare, isBudgetExcluded, resolveBeneficiaryAmounts } from "./financeUtils";

/** Allocation mensuelle par défaut quand `personal_budget_amount` n'est pas renseigné. */
export const DEFAULT_PERSONAL_BUDGET_AMOUNT = 350;

export const getAllowancePerBeneficiary = (settings: Pick<AppSettings, "personal_budget_amount">): number =>
  Number(settings.personal_budget_amount || DEFAULT_PERSONAL_BUDGET_AMOUNT);

/** Bénéficiaires du budget personnel : propriétaires (non enfants) d'un compte courant non joint. */
export const getPersonalBeneficiaryIds = (accounts: Account[], people: Person[]): string[] => {
  const nonChildIds = new Set(people.filter((person) => !person.isChild).map((person) => person.id));
  return Array.from(new Set(accounts.filter((account) => account.type === "COURANT" && !account.isJoint).map((account) => account.ownerId))).filter((id) =>
    nonChildIds.has(id)
  );
};

export const toMonthKey = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

/** Génère tous les mois au format YYYY-MM entre start (inclus) et end (exclus). */
export const generateMonthRange = (start: string, end: string): string[] => {
  const result: string[] = [];
  let [y = 0, m = 0] = start.split("-").map(Number);
  const [ey = 0, em = 0] = end.split("-").map(Number);
  while (y < ey || (y === ey && m < em)) {
    result.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return result;
};

const isConfigActiveInMonth = (conf: { startMonth?: string; endMonth?: string }, monthKey: string): boolean => {
  if (conf.startMonth && monthKey < conf.startMonth) return false;
  if (conf.endMonth && monthKey > conf.endMonth) return false;
  return true;
};

export interface PersonalBudgetEntry {
  /** Allocation du mois + report du mois précédent (peut être négatif). */
  available: number;
  /** Consommation du mois (dépenses - revenus hors salaires, parts standard). */
  spent: number;
  /** available - spent : report vers le mois suivant. */
  remaining: number;
}

export interface PersonalBudgetMonth {
  monthKey: string;
  byBeneficiary: Record<string, PersonalBudgetEntry>;
}

interface ComputePersonalBudgetMonthsParams {
  /** Année calculée : le report repart de zéro au 1er janvier. */
  year: number;
  /** Premier mois NON calculé (YYYY-MM, exclu). */
  endMonthKey: string;
  paidItems: Record<string, PaidItemDetails>;
  configs: ExpenseConfig[];
  incomeConfigs: IncomeConfig[];
  personalBeneficiaryIds: string[];
  allowancePerBeneficiary: number;
}

/**
 * Budget personnel de chaque mois de janvier de `year` jusqu'à `endMonthKey` (exclu),
 * avec le report cumulatif d'un mois sur l'autre.
 */
export const computePersonalBudgetMonths = ({
  year,
  endMonthKey,
  paidItems,
  configs,
  incomeConfigs,
  personalBeneficiaryIds,
  allowancePerBeneficiary,
}: ComputePersonalBudgetMonthsParams): PersonalBudgetMonth[] => {
  if (personalBeneficiaryIds.length === 0) return [];

  const monthKeys = generateMonthRange(`${year}-01`, endMonthKey);
  if (monthKeys.length === 0) return [];
  const monthKeySet = new Set(monthKeys);

  const spentByMonth: Record<string, Record<string, number>> = {};
  const addSpent = (monthKey: string, beneficiaryId: string, delta: number) => {
    const month = (spentByMonth[monthKey] ??= {});
    month[beneficiaryId] = (month[beneficiaryId] ?? 0) + delta;
  };

  // --- Montants réellement pointés ---
  Object.values(paidItems).forEach((details) => {
    if (isBudgetExcluded(details)) return;
    if (details.isSalary) return;
    if (details.type !== "EXPENSE" && details.type !== "INCOME") return;

    const monthKey = details.paymentDate.slice(0, 7);
    if (!monthKeySet.has(monthKey)) return;

    resolveBeneficiaryAmounts(details)
      .filter((ba) => personalBeneficiaryIds.includes(ba.beneficiaryId))
      .forEach((ba) => {
        const standardShare = getBeneficiaryStandardShare(details, ba.beneficiaryId);
        addSpent(monthKey, ba.beneficiaryId, details.type === "EXPENSE" ? standardShare : -standardShare);
      });
  });

  // --- Récurrents planifiés mais NON pointés (aucune entrée paidItems) ---
  // Cohérence avec consumedDetails du mois courant qui inclut les items isPaid=false.
  monthKeys.forEach((monthKey) => {
    configs.forEach((conf) => {
      if (isBudgetExcluded(conf)) return;
      if (!isConfigActiveInMonth(conf, monthKey)) return;
      if (paidItems[`${conf.id}-${monthKey}`]) return; // Déjà compté via paidItems

      personalBeneficiaryIds.forEach((beneficiaryId) => {
        const share = getBeneficiaryStandardShare(conf, beneficiaryId);
        if (share > 0) addSpent(monthKey, beneficiaryId, share);
      });
    });

    incomeConfigs.forEach((inc) => {
      if (isBudgetExcluded(inc)) return;
      if (inc.isSalary) return;
      if (!isConfigActiveInMonth(inc, monthKey)) return;
      if (paidItems[`${inc.id}-${monthKey}`]) return;

      personalBeneficiaryIds.forEach((beneficiaryId) => {
        const share = getBeneficiaryStandardShare(inc, beneficiaryId);
        // Un revenu non pointé réduit la consommation (sens opposé)
        if (share > 0) addSpent(monthKey, beneficiaryId, -share);
      });
    });
  });

  // --- Report cumulatif ---
  const carryover: Record<string, number> = {};
  return monthKeys.map((monthKey) => {
    const byBeneficiary: Record<string, PersonalBudgetEntry> = {};
    personalBeneficiaryIds.forEach((beneficiaryId) => {
      const spent = spentByMonth[monthKey]?.[beneficiaryId] ?? 0;
      const available = allowancePerBeneficiary + (carryover[beneficiaryId] ?? 0);
      const remaining = available - spent;
      carryover[beneficiaryId] = remaining;
      byBeneficiary[beneficiaryId] = { available, spent, remaining };
    });
    return { monthKey, byBeneficiary };
  });
};

/**
 * Mois affichés pour une année : toute l'année si elle est passée, janvier → mois en cours
 * si c'est l'année en cours, aucun si elle est future. Retourne le premier mois exclu.
 */
export const getPersonalBudgetHistoryEndMonthKey = (year: number, today: Date): string | null => {
  const todayYear = today.getFullYear();
  if (year > todayYear) return null;
  if (year < todayYear) return `${year + 1}-01`;
  return toMonthKey(new Date(todayYear, today.getMonth() + 1, 1));
};
