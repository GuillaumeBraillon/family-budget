/**
 * @file Fenêtre d'import d'un relevé bancaire CSV
 * @description Choix du fichier et du compte, aperçu des lignes rapprochées (nouvelle opération,
 * échéance récurrente à pointer, déjà saisie, virement, déjà importée), choix du libellé (un libellé
 * enregistré applique ses options, comme dans le formulaire de saisie), de la catégorie, du
 * bénéficiaire et des options (hors budget, salaire), puis import des lignes cochées via `onImport`
 * (action `importBankOperations`).
 */
import React, { useId, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { Modal } from "../../../ui/Modal";
import { useBankCsvImport, type UseBankCsvImportParams } from "../../../../hooks/operations";
import { useError } from "../../../../contexts/ErrorContext";
import { formatCurrency } from "../../../../services/currencyFormat";
import { parseLocalDate } from "../../../../services/dateUtils";
import {
  isExpenseCategoryName,
  type BankImportPayload,
  type BankImportSummary,
  type ImportCandidate,
  type ImportChoice,
} from "../../../../services/bankCsvImport";
import { MAX_LABEL_LENGTH } from "../../../../services/validation";
import type { CategoryDef, Person } from "../../../../types";
import { toUserError, type ActionResult } from "../../../../hooks/budget/actionResult";

interface BankCsvImportModalProps extends UseBankCsvImportParams {
  onClose: () => void;
  onImport: (payload: BankImportPayload) => Promise<ActionResult<BankImportSummary>>;
  onImported: (summary: BankImportSummary, payload: BankImportPayload) => void;
}

/** Séparateur entre catégorie et sous-catégorie dans la valeur d'une option */
const CATEGORY_SEPARATOR = "\u001f";

const SELECT_CLASS = "w-full p-2 rounded-lg border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-indigo-500 outline-hidden text-sm";

const formatShortDate = (dateKey: string) => parseLocalDate(dateKey).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });

const STATUS_BADGES: Record<ImportCandidate["match"]["kind"], { text: string; className: string }> = {
  NEW: { text: "Nouvelle", className: "bg-indigo-50 text-indigo-700" },
  RECURRING: { text: "Récurrente", className: "bg-sky-50 text-sky-700" },
  DUPLICATE: { text: "Déjà saisie", className: "bg-amber-50 text-amber-700" },
  TRANSFER: { text: "Virement", className: "bg-amber-50 text-amber-700" },
  ALREADY_IMPORTED: { text: "Déjà importée", className: "bg-slate-100 text-slate-600" },
};

const describeMatch = (candidate: ImportCandidate): string | null => {
  const { match } = candidate;
  switch (match.kind) {
    case "RECURRING":
      return `Pointera l'échéance « ${match.config.label} » (${formatCurrency(match.config.amount)}).`;
    case "DUPLICATE":
      return `Correspond à « ${match.label} » du ${formatShortDate(match.date)}.`;
    case "TRANSFER":
      return `Correspond au virement « ${match.label} » du ${formatShortDate(match.date)}.`;
    case "ALREADY_IMPORTED":
      return "Cette ligne a déjà été importée.";
    case "NEW":
      return null;
  }
};

interface CategorySelectProps {
  candidate: ImportCandidate;
  choice: ImportChoice;
  categories: CategoryDef[];
  onChange: (category: string, subCategory: string) => void;
}

/** Catégories : dépenses pour un débit ; revenus puis dépenses (remboursement) pour un crédit */
const CategorySelect: React.FC<CategorySelectProps> = ({ candidate, choice, categories, onChange }) => {
  const ordered =
    candidate.type === "EXPENSE"
      ? categories.filter((c) => c.type === "EXPENSE")
      : [...categories.filter((c) => c.type === "INCOME"), ...categories.filter((c) => c.type === "EXPENSE")];

  return (
    <select
      aria-label={`Catégorie de « ${candidate.label} »`}
      className={SELECT_CLASS}
      value={`${choice.category}${CATEGORY_SEPARATOR}${choice.subCategory}`}
      onChange={(e) => {
        const [category = "", subCategory = ""] = e.target.value.split(CATEGORY_SEPARATOR);
        onChange(category, subCategory);
      }}
    >
      <option value={CATEGORY_SEPARATOR}>Sans catégorie</option>
      {ordered.map((category) => (
        <optgroup key={category.id} label={candidate.type === "INCOME" && category.type === "EXPENSE" ? `${category.name} (remboursement)` : category.name}>
          <option value={`${category.name}${CATEGORY_SEPARATOR}`}>{category.name}</option>
          {category.subCategories.map((sub) => (
            <option key={sub.id} value={`${category.name}${CATEGORY_SEPARATOR}${sub.name}`}>
              {category.name} › {sub.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
};

interface ImportRowProps {
  candidate: ImportCandidate;
  selected: boolean;
  choice: ImportChoice;
  categories: CategoryDef[];
  people: Person[];
  /** Identifiant de la liste des libellés enregistrés pour le sens de la ligne */
  labelListId: string;
  onSelectedChange: (selected: boolean) => void;
  onLabelChange: (label: string) => void;
  onCategoryChange: (category: string, subCategory: string) => void;
  onBeneficiaryChange: (beneficiaryId: string) => void;
  onExtraChange: (isExtra: boolean) => void;
  onSalaryChange: (isSalary: boolean) => void;
}

const ImportRow: React.FC<ImportRowProps> = ({
  candidate,
  selected,
  choice,
  categories,
  people,
  labelListId,
  onSelectedChange,
  onLabelChange,
  onCategoryChange,
  onBeneficiaryChange,
  onExtraChange,
  onSalaryChange,
}) => {
  const isAlreadyImported = candidate.match.kind === "ALREADY_IMPORTED";
  const badge = STATUS_BADGES[candidate.match.kind];
  const description = describeMatch(candidate);
  const isEditable = selected && candidate.match.kind !== "RECURRING" && !isAlreadyImported;
  const isCredit = candidate.type === "INCOME";
  // Même règle que buildVariableTransaction : un crédit classé en dépense est un remboursement
  const isRefund = isCredit && (choice.category ? isExpenseCategoryName(categories, choice.category) : candidate.suggestion.isRefund);

  return (
    <li className={`py-2 px-1 ${selected ? "" : "opacity-70"}`}>
      <div className="flex items-start gap-2">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 accent-indigo-600 shrink-0"
          checked={selected}
          disabled={isAlreadyImported}
          onChange={(e) => onSelectedChange(e.target.checked)}
          aria-label={`Importer « ${candidate.label} » du ${formatShortDate(candidate.date)}`}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-xs text-slate-500 tabular-nums shrink-0">{formatShortDate(candidate.date)}</span>
            <span className="text-sm font-medium text-slate-900 truncate" title={candidate.row.label}>
              {candidate.label}
            </span>
            <span className={`ml-auto text-sm font-semibold tabular-nums shrink-0 ${candidate.type === "INCOME" ? "text-emerald-600" : "text-slate-900"}`}>
              {formatCurrency(candidate.type === "INCOME" ? candidate.amount : -candidate.amount, { sign: "always" })}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className={`text-[11px] font-bold uppercase px-1.5 py-0.5 rounded-sm ${badge.className}`}>{badge.text}</span>
            {description && <span className="text-xs text-slate-500 truncate">{description}</span>}
          </div>
          {isEditable && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
              <input
                type="text"
                list={labelListId}
                aria-label={`Libellé de l'opération du ${formatShortDate(candidate.date)} (${candidate.label})`}
                className={`${SELECT_CLASS} sm:col-span-2`}
                value={choice.label}
                maxLength={MAX_LABEL_LENGTH}
                placeholder={candidate.label}
                onChange={(e) => onLabelChange(e.target.value)}
                autoComplete="off"
              />
              <CategorySelect candidate={candidate} choice={choice} categories={categories} onChange={onCategoryChange} />
              <select
                aria-label={`Bénéficiaire de « ${candidate.label} »`}
                className={SELECT_CLASS}
                value={choice.beneficiaryId}
                onChange={(e) => onBeneficiaryChange(e.target.value)}
              >
                {people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:col-span-2 text-xs text-slate-600">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" className="h-4 w-4 accent-amber-500" checked={choice.isExtra} onChange={(e) => onExtraChange(e.target.checked)} />
                  Hors budget
                </label>
                {isCredit && !isRefund && (
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-emerald-600"
                      checked={choice.isSalary}
                      onChange={(e) => onSalaryChange(e.target.checked)}
                    />
                    Salaire
                  </label>
                )}
                {isRefund && <span className="text-emerald-700 font-medium">Remboursement</span>}
              </div>
            </div>
          )}
        </div>
      </div>
    </li>
  );
};

export const BankCsvImportModal: React.FC<BankCsvImportModalProps> = ({ onClose, onImport, onImported, ...params }) => {
  const { accounts, people, categories } = params;
  const importState = useBankCsvImport(params);
  const { showError } = useError();
  const [isImporting, setIsImporting] = useState(false);
  const fileInputId = useId();
  const accountSelectId = useId();
  const beneficiarySelectId = useId();
  const expenseLabelsId = useId();
  const incomeLabelsId = useId();

  const { candidates, selectedCount } = importState;
  const counts = candidates.reduce<Record<ImportCandidate["match"]["kind"], number>>(
    (acc, candidate) => ({ ...acc, [candidate.match.kind]: acc[candidate.match.kind] + 1 }),
    { NEW: 0, RECURRING: 0, DUPLICATE: 0, TRANSFER: 0, ALREADY_IMPORTED: 0 }
  );
  const missingBeneficiary = !importState.defaultBeneficiaryId;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importState.loadFile(file);
    } catch (err) {
      showError(toUserError(err), "Lecture du relevé CSV");
    }
  };

  const handleImport = async () => {
    if (selectedCount === 0 || isImporting) return;
    const payload = importState.buildPayload();
    setIsImporting(true);
    // L'action affiche elle-même ses erreurs (ActionResult) ; la fenêtre reste ouverte en cas d'échec total
    const result = await onImport(payload);
    setIsImporting(false);
    if (result.ok) onImported(result.data, payload);
  };

  const footer = (
    <div className="flex gap-2.5">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
      >
        Annuler
      </button>
      <button
        type="button"
        onClick={() => void handleImport()}
        disabled={selectedCount === 0 || isImporting}
        className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-xl font-bold shadow-xs transition-colors flex items-center justify-center gap-2 disabled:bg-indigo-300 disabled:cursor-not-allowed"
      >
        {isImporting ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <FileUp size={18} aria-hidden="true" />}
        {isImporting ? "Import en cours…" : `Importer ${selectedCount} opération${selectedCount > 1 ? "s" : ""}`}
      </button>
    </div>
  );

  return (
    <Modal isOpen onClose={onClose} title="Importer un relevé bancaire" maxWidth="max-w-3xl" footer={footer}>
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label htmlFor={fileInputId} className="text-xs font-medium text-slate-500 uppercase mb-1 block">
              Fichier CSV
            </label>
            <input
              id={fileInputId}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleFileChange(e)}
              className="w-full text-sm text-slate-700 file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold hover:file:bg-indigo-100"
            />
          </div>
          <div>
            <label htmlFor={accountSelectId} className="text-xs font-medium text-slate-500 uppercase mb-1 block">
              Compte du relevé
            </label>
            <select id={accountSelectId} className={SELECT_CLASS} value={importState.accountId} onChange={(e) => importState.setAccountId(e.target.value)}>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={beneficiarySelectId} className="text-xs font-medium text-slate-500 uppercase mb-1 block">
              Bénéficiaire par défaut
            </label>
            <select
              id={beneficiarySelectId}
              className={SELECT_CLASS}
              value={importState.defaultBeneficiaryId}
              onChange={(e) => importState.setDefaultBeneficiaryId(e.target.value)}
            >
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Format attendu : export CSV (séparateur « ; ») avec les colonnes Date de comptabilisation, Libellé simplifié, Libellé opération, Débit, Crédit… Les
          opérations importées sont pointées à leur date de comptabilisation. Choisir un libellé enregistré applique ses options (catégorie, bénéficiaire, hors
          budget), comme dans le formulaire de saisie. Une ligne déjà saisie, un virement ou une ligne déjà importée est décochée ; une échéance récurrente
          reconnue (même compte, même montant, un mot de son libellé dans le libellé bancaire) est pointée au lieu d&apos;être créée.
        </p>

        {missingBeneficiary && <p className="text-sm text-rose-600 font-medium">Ajoutez au moins une personne dans les Réglages avant d&apos;importer.</p>}

        {importState.parseErrors.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-sm text-amber-800" role="alert">
            <p className="font-semibold">
              {importState.parseErrors.length} ligne{importState.parseErrors.length > 1 ? "s" : ""} ignorée{importState.parseErrors.length > 1 ? "s" : ""}
            </p>
            <ul className="list-disc pl-5 text-xs mt-1">
              {importState.parseErrors.slice(0, 5).map((error) => (
                <li key={error}>{error}</li>
              ))}
              {importState.parseErrors.length > 5 && <li>… et {importState.parseErrors.length - 5} autre(s)</li>}
            </ul>
          </div>
        )}

        {candidates.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span className="font-semibold text-slate-900">{importState.fileName}</span>
              <span>{candidates.length} lignes</span>
              <span>{counts.NEW} nouvelles</span>
              {counts.RECURRING > 0 && <span>{counts.RECURRING} récurrentes</span>}
              {counts.DUPLICATE + counts.TRANSFER > 0 && <span>{counts.DUPLICATE + counts.TRANSFER} déjà saisies</span>}
              {counts.ALREADY_IMPORTED > 0 && <span>{counts.ALREADY_IMPORTED} déjà importées</span>}
              <span className="ml-auto flex gap-2">
                <button type="button" className="font-semibold text-indigo-600 hover:underline" onClick={() => importState.setAllSelected(true)}>
                  Tout cocher
                </button>
                <button type="button" className="font-semibold text-indigo-600 hover:underline" onClick={() => importState.setAllSelected(false)}>
                  Tout décocher
                </button>
              </span>
            </div>
            <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg px-2">
              {candidates.map((candidate) => (
                <ImportRow
                  key={candidate.id}
                  candidate={candidate}
                  selected={candidate.match.kind !== "ALREADY_IMPORTED" && importState.isSelected(candidate)}
                  choice={importState.getChoice(candidate)}
                  categories={categories}
                  people={people}
                  labelListId={candidate.type === "INCOME" ? incomeLabelsId : expenseLabelsId}
                  onSelectedChange={(selected) => importState.setSelected(candidate.id, selected)}
                  onLabelChange={(label) => importState.setLabel(candidate, label)}
                  onCategoryChange={(category, subCategory) => importState.setCategory(candidate.id, category, subCategory)}
                  onBeneficiaryChange={(beneficiaryId) => importState.setBeneficiary(candidate.id, beneficiaryId)}
                  onExtraChange={(isExtra) => importState.setExtra(candidate.id, isExtra)}
                  onSalaryChange={(isSalary) => importState.setSalary(candidate.id, isSalary)}
                />
              ))}
            </ul>
            <datalist id={expenseLabelsId}>
              {importState.labelOptions.EXPENSE.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <datalist id={incomeLabelsId}>
              {importState.labelOptions.INCOME.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </>
        )}
      </div>
    </Modal>
  );
};
