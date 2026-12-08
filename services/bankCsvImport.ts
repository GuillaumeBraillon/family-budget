/**
 * @file Import d'un relevé bancaire CSV (format BPCE : Banque Populaire / Caisse d'Épargne)
 * @description Fonctions pures : lecture du fichier, rapprochement avec les données existantes
 * et construction des opérations à enregistrer. Aucune écriture ici : l'enregistrement passe par
 * l'action `importBankOperations` de `useBudget`.
 *
 * Format attendu (séparateur `;`, une ligne d'en-tête) :
 * `Date de comptabilisation;Libelle simplifie;Libelle operation;Reference;Informations complementaires;
 * Type operation;Categorie;Sous categorie;Debit;Credit;Date operation;Date de valeur;Pointage operation`
 *
 * Rapprochement de chaque ligne, dans cet ordre :
 * 1. déjà importée (même identifiant déterministe, voir `buildImportId`) ;
 * 2. opération déjà saisie sur le compte (même sens, même montant, date à ±3 jours) ;
 * 3. virement enregistré depuis / vers le compte (même montant, date à ±3 jours) ;
 * 4. échéance récurrente non pointée du mois (même compte, même montant) : elle sera pointée ;
 * 5. sinon, nouvelle opération variable.
 * Chaque opération, virement ou échéance existante ne sert qu'à une seule ligne.
 */
import { roundMoney } from "./financeUtils";
import { isValidDateKey, MAX_LABEL_LENGTH, MAX_OPERATION_AMOUNT } from "./validation";
import type { CategoryDef, ExpenseConfig, IncomeConfig, PaidItemDetails, SavedLabel, Transfer, VariableTransaction } from "../types";

/** Écart maximal (en jours) entre la date bancaire et une opération existante pour la considérer comme la même */
export const DUPLICATE_WINDOW_DAYS = 3;

/** Taille maximale du fichier accepté (garde-fou contre un mauvais fichier) */
export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;

/** Une ligne du relevé, validée et normalisée */
export interface BankCsvRow {
  /** Numéro de ligne dans le fichier (1 = en-tête) */
  line: number;
  /** Date de comptabilisation `YYYY-MM-DD` */
  accountingDate: string;
  /** Date d'opération `YYYY-MM-DD` (date de comptabilisation si absente) */
  operationDate: string;
  shortLabel: string;
  label: string;
  reference: string;
  details: string;
  operationType: string;
  bankCategory: string;
  bankSubCategory: string;
  /** Montant signé, arrondi au centime : négatif pour un débit, positif pour un crédit */
  amount: number;
}

export interface BankCsvParseResult {
  rows: BankCsvRow[];
  /** Erreurs en français (`Ligne N : …`) ; les lignes en erreur sont ignorées */
  errors: string[];
}

// ---------------------------------------------------------------------------
// Lecture du fichier
// ---------------------------------------------------------------------------

/**
 * Décode le contenu du fichier : UTF-8 si valide, sinon Windows-1252 (encodage habituel des
 * exports bancaires français). Le BOM UTF-8 éventuel est retiré.
 */
export const decodeCsvBytes = (bytes: ArrayBuffer | Uint8Array): string => {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("windows-1252").decode(bytes);
  }
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
};

/** Découpe un texte CSV en lignes de cellules (guillemets `"…"` et `""` gérés, retours à la ligne inclus) */
export const splitCsv = (text: string, separator = ";"): string[][] => {
  const records: string[][] = [];
  let record: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === separator) {
      record.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      record.push(cell);
      records.push(record);
      record = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell !== "" || record.length > 0) {
    record.push(cell);
    records.push(record);
  }
  return records;
};

/** Minuscules, sans accents ni espaces superflus : pour comparer en-têtes, libellés et catégories */
export const normalizeText = (value: string): string => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Montant au format français (`-41,59`, `1 234,56`, `+12`) ; `null` si vide ou invalide. `\s` couvre aussi les espaces insécables. */
export const parseFrenchAmount = (value: string): number | null => {
  const compact = value.replace(/\s/g, "").replace(/^\+/, "");
  if (!compact) return null;
  if (!/^-?\d+(?:[.,]\d+)?$/.test(compact)) return null;
  return roundMoney(Number(compact.replace(",", ".")));
};

/** Date `JJ/MM/AAAA` → `AAAA-MM-JJ` ; `null` si invalide */
export const parseFrenchDate = (value: string): string | null => {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, day = "", month = "", year = ""] = match;
  const key = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return isValidDateKey(key) ? key : null;
};

type ColumnKey =
  | "accountingDate"
  | "shortLabel"
  | "label"
  | "reference"
  | "details"
  | "operationType"
  | "bankCategory"
  | "bankSubCategory"
  | "debit"
  | "credit"
  | "operationDate";

const COLUMN_HEADERS: Record<ColumnKey, string> = {
  accountingDate: "date de comptabilisation",
  shortLabel: "libelle simplifie",
  label: "libelle operation",
  reference: "reference",
  details: "informations complementaires",
  operationType: "type operation",
  bankCategory: "categorie",
  bankSubCategory: "sous categorie",
  debit: "debit",
  credit: "credit",
  operationDate: "date operation",
};

const REQUIRED_COLUMNS: ColumnKey[] = ["accountingDate", "shortLabel", "label", "debit", "credit"];

/**
 * Lit le relevé : repère les colonnes par leur en-tête (accents et casse ignorés), valide chaque
 * ligne et renvoie les lignes valides ainsi que les erreurs des autres.
 */
export const parseBankCsv = (text: string): BankCsvParseResult => {
  const records = splitCsv(text).filter((cells) => cells.some((cell) => cell.trim() !== ""));
  const [header, ...dataRecords] = records;
  if (!header) return { rows: [], errors: ["Le fichier est vide."] };

  const normalizedHeader = header.map(normalizeText);
  const columnIndex = Object.fromEntries(
    (Object.entries(COLUMN_HEADERS) as [ColumnKey, string][]).map(([key, title]) => [key, normalizedHeader.indexOf(title)])
  ) as Record<ColumnKey, number>;

  const missing = REQUIRED_COLUMNS.filter((key) => columnIndex[key] === -1).map((key) => `« ${COLUMN_HEADERS[key]} »`);
  if (missing.length > 0) {
    return {
      rows: [],
      errors: [`Format non reconnu : colonne${missing.length > 1 ? "s" : ""} manquante${missing.length > 1 ? "s" : ""} ${missing.join(", ")}.`],
    };
  }

  const rows: BankCsvRow[] = [];
  const errors: string[] = [];

  dataRecords.forEach((cells, index) => {
    // L'en-tête est la ligne 1 (les lignes vides ont été retirées : numéro indicatif)
    const line = index + 2;
    const cell = (key: ColumnKey) => {
      const position = columnIndex[key];
      return position === -1 ? "" : (cells[position] ?? "").trim();
    };

    const accountingDate = parseFrenchDate(cell("accountingDate"));
    if (!accountingDate) {
      errors.push(`Ligne ${line} : date de comptabilisation invalide (« ${cell("accountingDate")} »).`);
      return;
    }
    const operationDate = parseFrenchDate(cell("operationDate")) ?? accountingDate;

    const debit = parseFrenchAmount(cell("debit"));
    const credit = parseFrenchAmount(cell("credit"));
    if ((cell("debit") && debit === null) || (cell("credit") && credit === null)) {
      errors.push(`Ligne ${line} : montant invalide.`);
      return;
    }
    const amount = credit !== null && credit !== 0 ? Math.abs(credit) : debit !== null ? -Math.abs(debit) : 0;
    if (amount === 0) {
      errors.push(`Ligne ${line} : montant absent ou nul.`);
      return;
    }
    if (Math.abs(amount) > MAX_OPERATION_AMOUNT) {
      errors.push(`Ligne ${line} : montant supérieur à ${MAX_OPERATION_AMOUNT.toLocaleString("fr-FR")} €.`);
      return;
    }

    const shortLabel = cell("shortLabel");
    const label = cell("label");
    if (!shortLabel && !label) {
      errors.push(`Ligne ${line} : libellé absent.`);
      return;
    }

    rows.push({
      line,
      accountingDate,
      operationDate,
      shortLabel,
      label,
      reference: cell("reference"),
      details: cell("details"),
      operationType: cell("operationType"),
      bankCategory: cell("bankCategory"),
      bankSubCategory: cell("bankSubCategory"),
      amount,
    });
  });

  if (rows.length === 0 && errors.length === 0) errors.push("Le fichier ne contient aucune opération.");
  return { rows, errors };
};

// ---------------------------------------------------------------------------
// Identifiant déterministe
// ---------------------------------------------------------------------------

/** Hachage non cryptographique 53 bits (cyrb53) : suffisant pour distinguer des lignes de relevé */
const hash53 = (value: string): number => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};

const rowFingerprint = (accountId: string, row: BankCsvRow) =>
  [accountId, row.accountingDate, row.operationDate, row.amount.toFixed(2), row.reference, row.label, row.shortLabel].join("\u001f");

/**
 * Identifiant de l'opération créée pour une ligne : le même relevé importé deux fois (ou deux
 * relevés qui se chevauchent) donne les mêmes identifiants, ce qui permet de reconnaître les
 * lignes déjà importées. `occurrence` distingue deux lignes identiques d'un même fichier.
 */
export const buildImportId = (accountId: string, row: BankCsvRow, occurrence = 0): string =>
  `imp_${hash53(`${rowFingerprint(accountId, row)}\u001f${occurrence}`).toString(36)}`;

// ---------------------------------------------------------------------------
// Rapprochement et suggestions
// ---------------------------------------------------------------------------

export type ImportMatch =
  | { kind: "NEW" }
  | { kind: "ALREADY_IMPORTED" }
  | { kind: "DUPLICATE"; label: string; date: string }
  | { kind: "TRANSFER"; label: string; date: string }
  | { kind: "RECURRING"; instanceId: string; config: ExpenseConfig | IncomeConfig };

/** Valeurs proposées pour une nouvelle opération (modifiables dans l'aperçu) */
export interface ImportSuggestion {
  category: string;
  subCategory: string;
  beneficiaryId: string;
  isExtra: boolean;
  isRefund: boolean;
  isSalary: boolean;
  /** Origine de la catégorie proposée */
  source: "SAVED_LABEL" | "HISTORY" | "BANK" | "NONE";
}

export interface ImportCandidate {
  /** Identifiant de l'opération variable qui serait créée (`imp_…`) */
  id: string;
  row: BankCsvRow;
  /** Date retenue : date d'opération */
  date: string;
  label: string;
  /** Valeur absolue */
  amount: number;
  type: "EXPENSE" | "INCOME";
  match: ImportMatch;
  suggestion: ImportSuggestion;
  /** Coché par défaut : nouvelle opération ou échéance récurrente à pointer */
  selectedByDefault: boolean;
}

export interface ImportContext {
  accountId: string;
  /** Bénéficiaire quand rien d'autre n'est connu */
  defaultBeneficiaryId: string;
  paidItems: Record<string, PaidItemDetails>;
  transfers: Transfer[];
  configs: ExpenseConfig[];
  incomeConfigs: IncomeConfig[];
  savedLabels: SavedLabel[];
  categories: CategoryDef[];
}

const DAY_MS = 86_400_000;
const dayNumber = (dateKey: string) => {
  const [year = 0, month = 1, day = 1] = dateKey.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
};
const daysBetween = (a: string, b: string) => Math.abs(dayNumber(a) - dayNumber(b));

const isWithinWindow = (row: BankCsvRow, dateKey: string) =>
  daysBetween(row.operationDate, dateKey) <= DUPLICATE_WINDOW_DAYS || daysBetween(row.accountingDate, dateKey) <= DUPLICATE_WINDOW_DAYS;

/** Libellé retenu pour l'opération : libellé simplifié, sinon libellé complet, tronqué à la limite de saisie */
export const getImportLabel = (row: BankCsvRow): string => (row.shortLabel || row.label).slice(0, MAX_LABEL_LENGTH).trim();

const isConfigActiveInMonth = (config: ExpenseConfig | IncomeConfig, monthKey: string) => {
  if (config.startMonth && monthKey < config.startMonth) return false;
  if (config.endMonth && monthKey > config.endMonth) return false;
  return true;
};

/** Vrai si la catégorie (par son nom) est une catégorie de dépense : un crédit dans cette catégorie est un remboursement */
export const isExpenseCategoryName = (categories: CategoryDef[], categoryName: string): boolean =>
  categories.find((category) => category.name === categoryName)?.type === "EXPENSE";

/** Garde la catégorie / sous-catégorie seulement si elles existent encore */
const resolveCategory = (categories: CategoryDef[], categoryName: string | undefined, subCategoryName: string | undefined) => {
  const category = categoryName ? categories.find((c) => c.name === categoryName) : undefined;
  if (!category) return null;
  const subCategory = subCategoryName ? category.subCategories.find((s) => s.name === subCategoryName) : undefined;
  return { category: category.name, subCategory: subCategory?.name ?? "" };
};

const suggestFor = (row: BankCsvRow, label: string, type: "EXPENSE" | "INCOME", ctx: ImportContext, history: PaidItemDetails[]): ImportSuggestion => {
  const isCredit = type === "INCOME";
  const normalizedLabel = normalizeText(label);
  const base: ImportSuggestion = {
    category: "",
    subCategory: "",
    beneficiaryId: ctx.defaultBeneficiaryId,
    isExtra: false,
    isRefund: false,
    isSalary: false,
    source: "NONE",
  };

  // 1. Libellé enregistré (un remboursement est enregistré côté « Dépenses » avec isRefund)
  const savedLabel = ctx.savedLabels.find(
    (saved) => normalizeText(saved.name) === normalizedLabel && (isCredit ? !saved.isExpense || !!saved.isRefund : saved.isExpense && !saved.isRefund)
  );
  if (savedLabel) {
    const category = ctx.categories.find((c) => c.id === savedLabel.categoryId);
    const subCategory = category?.subCategories.find((s) => s.id === savedLabel.subCategoryId);
    return {
      ...base,
      category: category?.name ?? "",
      subCategory: subCategory?.name ?? "",
      beneficiaryId: savedLabel.beneficiaryId || base.beneficiaryId,
      isExtra: !!savedLabel.isExtra,
      isRefund: isCredit && !!savedLabel.isRefund,
      source: category ? "SAVED_LABEL" : "NONE",
    };
  }

  // 2. Dernière opération de même libellé et de même sens (y compris un import précédent recatégorisé)
  const previous = history.find((item) => item.type === type && normalizeText(item.label) === normalizedLabel);
  const resolved = previous ? resolveCategory(ctx.categories, previous.category, previous.subCategory) : null;
  if (previous && resolved) {
    return {
      ...base,
      ...resolved,
      beneficiaryId: previous.beneficiaryAmounts?.[0]?.beneficiaryId || base.beneficiaryId,
      isExtra: previous.isExtra,
      isRefund: isCredit && !!previous.isRefund,
      isSalary: isCredit && !previous.isRefund && !!previous.isSalary,
      source: "HISTORY",
    };
  }

  // 3. Catégorie de la banque, si une catégorie de l'application porte le même nom
  const bankCategory = ctx.categories.find((c) => normalizeText(c.name) === normalizeText(row.bankCategory));
  if (bankCategory) {
    const bankSubCategory = bankCategory.subCategories.find((s) => normalizeText(s.name) === normalizeText(row.bankSubCategory));
    return { ...base, category: bankCategory.name, subCategory: bankSubCategory?.name ?? "", source: "BANK" };
  }

  return base;
};

/**
 * Rapproche les lignes du relevé des données existantes du compte et propose une catégorie et un
 * bénéficiaire pour chaque nouvelle opération.
 */
export const prepareImportCandidates = (rows: BankCsvRow[], ctx: ImportContext): ImportCandidate[] => {
  // Identifiants déterministes (une ligne répétée à l'identique reçoit un numéro d'occurrence)
  const occurrences = new Map<string, number>();
  const ids = rows.map((row) => {
    const fingerprint = rowFingerprint(ctx.accountId, row);
    const occurrence = occurrences.get(fingerprint) ?? 0;
    occurrences.set(fingerprint, occurrence + 1);
    return buildImportId(ctx.accountId, row, occurrence);
  });

  // Opérations existantes du compte, hors celles qu'une ligne a déjà importées
  const importedIds = new Set(ids.filter((id) => ctx.paidItems[id]));
  const usedPaidItems = new Set<string>(importedIds);
  const usedTransfers = new Set<string>();
  const usedInstances = new Set<string>();
  const accountPaidItems = Object.values(ctx.paidItems).filter((item) => item.accountId === ctx.accountId);

  // Historique pour les suggestions : le plus récent d'abord
  const history = Object.values(ctx.paidItems).sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

  return rows.map((row, index): ImportCandidate => {
    const id = ids[index] ?? buildImportId(ctx.accountId, row);
    const type: ImportCandidate["type"] = row.amount < 0 ? "EXPENSE" : "INCOME";
    const amount = Math.abs(row.amount);
    const label = getImportLabel(row);
    const suggestion = suggestFor(row, label, type, ctx, history);
    const candidate = { id, row, date: row.operationDate, label, amount, type, suggestion };

    if (importedIds.has(id)) return { ...candidate, match: { kind: "ALREADY_IMPORTED" }, selectedByDefault: false };

    // Opération déjà saisie : la plus proche en date
    const duplicate = accountPaidItems
      .filter(
        (item) => !usedPaidItems.has(item.instanceId) && item.type === type && roundMoney(item.amount) === amount && isWithinWindow(row, item.paymentDate)
      )
      .sort((a, b) => daysBetween(row.operationDate, a.paymentDate) - daysBetween(row.operationDate, b.paymentDate))[0];
    if (duplicate) {
      usedPaidItems.add(duplicate.instanceId);
      return { ...candidate, match: { kind: "DUPLICATE", label: duplicate.label, date: duplicate.paymentDate }, selectedByDefault: false };
    }

    // Virement enregistré (débit = virement sortant, crédit = virement entrant)
    const transfer = ctx.transfers.find(
      (t) =>
        !usedTransfers.has(t.id) &&
        (type === "EXPENSE" ? t.sourceAccountId === ctx.accountId : t.destinationAccountId === ctx.accountId) &&
        roundMoney(t.amount) === amount &&
        isWithinWindow(row, t.date)
    );
    if (transfer) {
      usedTransfers.add(transfer.id);
      return { ...candidate, match: { kind: "TRANSFER", label: transfer.label, date: transfer.date }, selectedByDefault: false };
    }

    // Échéance récurrente non pointée du mois de l'opération (ou de comptabilisation)
    const monthKeys = Array.from(new Set([row.operationDate.slice(0, 7), row.accountingDate.slice(0, 7)]));
    const recurringConfigs: (ExpenseConfig | IncomeConfig)[] = type === "EXPENSE" ? ctx.configs : ctx.incomeConfigs;
    for (const monthKey of monthKeys) {
      const config = recurringConfigs.find((c) => {
        const instanceId = `${c.id}-${monthKey}`;
        return (
          c.accountId === ctx.accountId &&
          roundMoney(c.amount) === amount &&
          isConfigActiveInMonth(c, monthKey) &&
          !ctx.paidItems[instanceId] &&
          !usedInstances.has(instanceId)
        );
      });
      if (config) {
        const instanceId = `${config.id}-${monthKey}`;
        usedInstances.add(instanceId);
        return { ...candidate, match: { kind: "RECURRING", instanceId, config }, selectedByDefault: true };
      }
    }

    return { ...candidate, match: { kind: "NEW" }, selectedByDefault: true };
  });
};

// ---------------------------------------------------------------------------
// Construction des opérations à enregistrer
// ---------------------------------------------------------------------------

/** Choix de l'utilisateur pour une nouvelle opération */
export interface ImportChoice {
  category: string;
  subCategory: string;
  beneficiaryId: string;
}

/** Opérations à enregistrer : nouvelles opérations variables et échéances récurrentes à pointer */
export interface BankImportPayload {
  variables: VariableTransaction[];
  recurring: PaidItemDetails[];
}

export interface BankImportSummary {
  imported: number;
  failed: number;
}

/**
 * Nouvelle opération variable pointée. Un crédit classé dans une catégorie de dépense est un
 * remboursement (type INCOME + isRefund, comme dans le formulaire de saisie).
 */
export const buildVariableTransaction = (
  candidate: ImportCandidate,
  choice: ImportChoice,
  accountId: string,
  categories: CategoryDef[]
): VariableTransaction => {
  const isCredit = candidate.type === "INCOME";
  const isRefund = isCredit && (choice.category ? isExpenseCategoryName(categories, choice.category) : candidate.suggestion.isRefund);
  const fullLabel = candidate.row.label && candidate.row.label !== candidate.label ? candidate.row.label : "";

  return {
    id: candidate.id,
    date: candidate.date,
    label: candidate.label,
    amount: candidate.amount,
    category: choice.category,
    subCategory: choice.subCategory || undefined,
    accountId,
    beneficiaryId: choice.beneficiaryId || undefined,
    beneficiaryAmounts: choice.beneficiaryId ? [{ beneficiaryId: choice.beneficiaryId, amount: candidate.amount }] : [],
    type: candidate.type,
    isRefund,
    isSalary: isCredit && !isRefund && candidate.suggestion.isSalary ? true : undefined,
    isWaiting: false,
    isExtra: candidate.suggestion.isExtra,
    comments: fullLabel ? `Import CSV : ${fullLabel}`.slice(0, 500) : "Import CSV",
  };
};

/** Pointage d'une échéance récurrente au montant et à la date du relevé */
export const buildRecurringPaidItem = (candidate: ImportCandidate, match: Extract<ImportMatch, { kind: "RECURRING" }>, accountId: string): PaidItemDetails => {
  const { config } = match;
  return {
    instanceId: match.instanceId,
    amount: candidate.amount,
    paymentDate: candidate.date,
    accountId,
    beneficiaryAmounts: config.beneficiaryId ? [{ beneficiaryId: config.beneficiaryId, amount: candidate.amount }] : [],
    label: config.label,
    category: config.category,
    subCategory: config.subCategory,
    type: candidate.type,
    isSalary: "isSalary" in config ? !!config.isSalary : undefined,
    isVariable: false,
    isWaiting: false,
    isExtra: !!config.isExtra,
  };
};
