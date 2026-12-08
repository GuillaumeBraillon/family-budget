/**
 * @file État de l'import d'un relevé bancaire CSV (vue Opérations)
 * @description Lit le fichier, rapproche les lignes des données existantes
 * (`services/bankCsvImport.ts`) et garde les choix de l'utilisateur (lignes cochées, catégorie,
 * bénéficiaire). Ne fait aucune écriture : `buildPayload` prépare les opérations que l'action
 * `importBankOperations` de `useBudget` enregistre.
 */
import { useCallback, useMemo, useState } from "react";
import { getDefaultAccountId } from "../accounts/getDefaultAccountId";
import {
  buildRecurringPaidItem,
  buildVariableTransaction,
  decodeCsvBytes,
  MAX_IMPORT_FILE_BYTES,
  parseBankCsv,
  prepareImportCandidates,
  type BankCsvRow,
  type BankImportPayload,
  type ImportCandidate,
  type ImportChoice,
} from "../../services/bankCsvImport";
import type { Account, CategoryDef, ExpenseConfig, IncomeConfig, PaidItemDetails, Person, SavedLabel, Transfer } from "../../types";

export interface UseBankCsvImportParams {
  accounts: Account[];
  people: Person[];
  categories: CategoryDef[];
  configs: ExpenseConfig[];
  incomeConfigs: IncomeConfig[];
  paidItems: Record<string, PaidItemDetails>;
  transfers: Transfer[];
  savedLabels: SavedLabel[];
}

/** Modification d'une ligne par l'utilisateur (le reste vient des suggestions) */
interface RowOverride {
  selected?: boolean;
  category?: string;
  subCategory?: string;
  beneficiaryId?: string;
}

/** Premier bénéficiaire dans l'ordre d'affichage (même règle que le formulaire de saisie) */
const getFirstPersonId = (people: Person[]): string => [...people].sort((a, b) => (a.displayOrder ?? Infinity) - (b.displayOrder ?? Infinity))[0]?.id ?? "";

export const useBankCsvImport = ({ accounts, people, categories, configs, incomeConfigs, paidItems, transfers, savedLabels }: UseBankCsvImportParams) => {
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<BankCsvRow[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [accountId, setAccountIdState] = useState(() => getDefaultAccountId(accounts, true));
  const [beneficiaryOverride, setBeneficiaryOverride] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, RowOverride>>({});

  // Bénéficiaire par défaut : choix explicite, sinon titulaire du compte, sinon première personne
  const account = accounts.find((a) => a.id === accountId);
  const defaultBeneficiaryId = beneficiaryOverride ?? (account && people.some((p) => p.id === account.ownerId) ? account.ownerId : getFirstPersonId(people));

  const candidates = useMemo(
    () =>
      accountId
        ? prepareImportCandidates(rows, { accountId, defaultBeneficiaryId, paidItems, transfers, configs, incomeConfigs, savedLabels, categories })
        : [],
    [rows, accountId, defaultBeneficiaryId, paidItems, transfers, configs, incomeConfigs, savedLabels, categories]
  );

  const isSelected = useCallback((candidate: ImportCandidate) => overrides[candidate.id]?.selected ?? candidate.selectedByDefault, [overrides]);

  const getChoice = useCallback(
    (candidate: ImportCandidate): ImportChoice => {
      const override = overrides[candidate.id];
      return {
        category: override?.category ?? candidate.suggestion.category,
        subCategory: override?.subCategory ?? candidate.suggestion.subCategory,
        beneficiaryId: override?.beneficiaryId ?? candidate.suggestion.beneficiaryId,
      };
    },
    [overrides]
  );

  const updateOverride = useCallback((id: string, patch: RowOverride) => {
    setOverrides((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }, []);

  /** Lit le fichier choisi. Lève une erreur si la lecture elle-même échoue (fichier illisible). */
  const loadFile = useCallback(async (file: File) => {
    setOverrides({});
    setFileName(file.name);
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setRows([]);
      setParseErrors([`Fichier trop volumineux (${Math.round(file.size / 1024)} ko, maximum ${MAX_IMPORT_FILE_BYTES / 1024 / 1024} Mo).`]);
      return;
    }
    const result = parseBankCsv(decodeCsvBytes(await file.arrayBuffer()));
    setRows(result.rows);
    setParseErrors(result.errors);
  }, []);

  /** Changer de compte refait le rapprochement : les choix ligne par ligne sont oubliés */
  const setAccountId = useCallback((id: string) => {
    setAccountIdState(id);
    setOverrides({});
  }, []);

  const setAllSelected = useCallback(
    (selected: boolean) => {
      setOverrides((prev) => {
        const next = { ...prev };
        candidates.forEach((candidate) => {
          // Une ligne déjà importée n'est jamais recochée en masse
          if (candidate.match.kind === "ALREADY_IMPORTED") return;
          next[candidate.id] = { ...next[candidate.id], selected };
        });
        return next;
      });
    },
    [candidates]
  );

  const selectedCandidates = useMemo(
    () => candidates.filter((candidate) => candidate.match.kind !== "ALREADY_IMPORTED" && isSelected(candidate)),
    [candidates, isSelected]
  );

  /** Opérations à enregistrer pour les lignes cochées */
  const buildPayload = useCallback((): BankImportPayload => {
    const payload: BankImportPayload = { variables: [], recurring: [] };
    selectedCandidates.forEach((candidate) => {
      if (candidate.match.kind === "RECURRING") payload.recurring.push(buildRecurringPaidItem(candidate, candidate.match, accountId));
      else payload.variables.push(buildVariableTransaction(candidate, getChoice(candidate), accountId, categories));
    });
    return payload;
  }, [selectedCandidates, getChoice, accountId, categories]);

  return {
    fileName,
    parseErrors,
    accountId,
    setAccountId,
    defaultBeneficiaryId,
    setDefaultBeneficiaryId: setBeneficiaryOverride,
    candidates,
    selectedCount: selectedCandidates.length,
    isSelected,
    getChoice,
    setSelected: (id: string, selected: boolean) => updateOverride(id, { selected }),
    setCategory: (id: string, category: string, subCategory: string) => updateOverride(id, { category, subCategory }),
    setBeneficiary: (id: string, beneficiaryId: string) => updateOverride(id, { beneficiaryId }),
    setAllSelected,
    loadFile,
    buildPayload,
  };
};
