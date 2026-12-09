/**
 * @file Carte « Budget personnel (mois par mois) » (Analytics)
 * @description Version mensuelle de la carte « Budget personnel (Mensuel) » du tableau de bord :
 * pour chaque mois de l'année et chaque bénéficiaire, le disponible (allocation + report),
 * les dépenses et le reste. Le calcul est celui du report du tableau de bord
 * (`computePersonalBudgetMonths`) : le reste d'un mois + l'allocation = le disponible du suivant.
 */
import React from "react";
import { AlertTriangle, Info, Wallet } from "lucide-react";
import { Card } from "../../../ui/Card";
import { MobileTooltip } from "../../../ui/MobileTooltip";
import { ClickableAmount } from "../../../ui/atoms/ClickableAmount";
import { ExportCsvButton } from "../../../ui/atoms/ExportCsvButton";
import { usePersonalBudgetHistory } from "../../../../hooks/balances";
import { useCsvExport } from "../../../../hooks/useCsvExport";
import { buildOperationsFilters, sumMoney } from "../../../../services/financeUtils";
import { formatCurrency } from "../../../../services/currencyFormat";
import { Account, AppSettings, ExpenseConfig, IncomeConfig, OperationFilters, PaidItemDetails, Person } from "../../../../types";

interface PersonalBudgetHistoryCardProps {
  accounts: Account[];
  people: Person[];
  paidItems: Record<string, PaidItemDetails>;
  configs: ExpenseConfig[];
  incomeConfigs: IncomeConfig[];
  settings: AppSettings;
  year: number;
  onNavigateToPlanner: (date: Date, filters?: Partial<OperationFilters>, weekNumber?: number) => void;
}

const monthKeyToDate = (monthKey: string): Date => {
  const [y = 0, m = 1] = monthKey.split("-").map(Number);
  return new Date(y, m - 1, 1);
};

const formatMonthName = (monthKey: string): string => monthKeyToDate(monthKey).toLocaleDateString("fr-FR", { month: "long" });

const signClass = (amount: number) => (amount < 0 ? "text-rose-600" : "text-emerald-600");

export const PersonalBudgetHistoryCard: React.FC<PersonalBudgetHistoryCardProps> = ({
  accounts,
  people,
  paidItems,
  configs,
  incomeConfigs,
  settings,
  year,
  onNavigateToPlanner,
}) => {
  const { beneficiaries, months, allowancePerBeneficiary, currentMonthKey } = usePersonalBudgetHistory({
    accounts,
    people,
    paidItems,
    configs,
    incomeConfigs,
    settings,
    year,
  });
  const { exportToCsv, escapeCsv, formatNumberFr } = useCsvExport();

  const hasData = beneficiaries.length > 0 && months.length > 0;
  const allowanceTotal = allowancePerBeneficiary * months.length;
  const lastMonth = months.at(-1);

  const handleExport = () => {
    const headers = ["Mois", ...beneficiaries.flatMap((b) => [`${b.name} - Disponible`, `${b.name} - Dépenses`, `${b.name} - Reste`])];
    const rows = months.map((month) => [
      escapeCsv(month.monthKey),
      ...beneficiaries.flatMap((b) => {
        const entry = month.byBeneficiary[b.id];
        return [formatNumberFr(entry?.available ?? 0), formatNumberFr(entry?.spent ?? 0), formatNumberFr(entry?.remaining ?? 0)];
      }),
    ]);
    exportToCsv(headers, rows, `budget_personnel_${year}`);
  };

  return (
    <Card className="border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center gap-1.5">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-widest flex items-center gap-2">
            <Wallet size={16} className="text-indigo-600" /> Budget personnel (mois par mois)
          </h3>
          <MobileTooltip
            text="Pour chaque mois : Disponible = allocation mensuelle + reste du mois précédent (remis à zéro en janvier), Dépenses = dépenses standard affectées au bénéficiaire (hors Extra, hors virements internes), Reste = Disponible - Dépenses."
            icon={<Info size={16} />}
            widthClass="w-72"
          />
        </div>
        {hasData && <ExportCsvButton onClick={handleExport} label="Export CSV" />}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider">
            <tr>
              <th scope="col" rowSpan={2} className="px-4 py-3 w-32 align-bottom border-b-2 border-slate-400">
                Mois
              </th>
              {beneficiaries.map((b) => (
                <th key={b.id} scope="colgroup" colSpan={3} className="px-3 pt-3 pb-1 text-center text-slate-700 border-l border-slate-200">
                  {b.name}
                </th>
              ))}
            </tr>
            <tr className="border-b-2 border-slate-400">
              {beneficiaries.map((b) => (
                <React.Fragment key={b.id}>
                  <th scope="col" className="px-3 pb-2 pt-1 text-right border-l border-slate-200">
                    Disponible
                  </th>
                  <th scope="col" className="px-3 pb-2 pt-1 text-right">
                    Dépenses
                  </th>
                  <th scope="col" className="px-3 pb-2 pt-1 text-right">
                    Reste
                  </th>
                </React.Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {!hasData && (
              <tr>
                <td colSpan={1 + beneficiaries.length * 3} className="px-4 py-8 text-center text-slate-500 italic">
                  {beneficiaries.length === 0 ? "Aucun bénéficiaire de budget personnel." : `Aucune donnée pour l'année ${year}.`}
                </td>
              </tr>
            )}
            {hasData &&
              months.map((month) => {
                const isCurrent = month.monthKey === currentMonthKey;
                const monthDate = monthKeyToDate(month.monthKey);
                return (
                  <tr key={month.monthKey} className={`border-t border-slate-100 hover:bg-slate-50/60 transition-colors ${isCurrent ? "bg-indigo-50/40" : ""}`}>
                    <th scope="row" className="px-4 py-2 font-bold text-slate-900 capitalize whitespace-nowrap">
                      {formatMonthName(month.monthKey)}
                      {isCurrent && <span className="ml-1.5 text-[10px] font-semibold normal-case text-indigo-600">(en cours)</span>}
                    </th>
                    {beneficiaries.map((b) => {
                      const entry = month.byBeneficiary[b.id];
                      if (!entry) {
                        return (
                          <td key={b.id} colSpan={3} className="px-3 py-2 text-center text-slate-500 border-l border-slate-100">
                            -
                          </td>
                        );
                      }
                      const startsNegative = entry.available < 0;
                      return (
                        <React.Fragment key={b.id}>
                          <td className="px-3 py-2 text-right whitespace-nowrap border-l border-slate-100">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${startsNegative ? "text-rose-600" : "text-indigo-700"}`}
                              title={startsNegative ? "Le mois commence en négatif" : undefined}
                            >
                              {startsNegative && (
                                <>
                                  <AlertTriangle size={12} aria-hidden="true" />
                                  <span className="sr-only">Le mois commence en négatif :</span>
                                </>
                              )}
                              {formatCurrency(entry.available)}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <ClickableAmount
                              date={monthDate}
                              filters={buildOperationsFilters({
                                flux: "ALL",
                                source: "ALL",
                                status: "ALL",
                                nature: "EXCLUDE",
                                beneficiaryIds: [b.id],
                              })}
                              onNavigate={onNavigateToPlanner}
                              as="button"
                              className="font-semibold text-rose-700 hover:underline hover:text-rose-500"
                            >
                              {formatCurrency(entry.spent)}
                            </ClickableAmount>
                          </td>
                          <td className={`px-3 py-2 text-right whitespace-nowrap font-black ${signClass(entry.remaining)}`}>
                            {formatCurrency(entry.remaining)}
                          </td>
                        </React.Fragment>
                      );
                    })}
                  </tr>
                );
              })}
          </tbody>
          {hasData && (
            <tfoot className="bg-slate-100/70 border-t-2 border-slate-400">
              <tr>
                <th scope="row" className="px-4 py-2.5 font-black text-slate-700 uppercase tracking-wide whitespace-nowrap">
                  Total {year}
                </th>
                {beneficiaries.map((b) => {
                  const spentTotal = sumMoney(months.map((month) => month.byBeneficiary[b.id]?.spent ?? 0));
                  const finalRemaining = lastMonth?.byBeneficiary[b.id]?.remaining ?? 0;
                  return (
                    <React.Fragment key={b.id}>
                      <td
                        className="px-3 py-2.5 text-right whitespace-nowrap font-bold text-indigo-700 border-l border-slate-200"
                        title="Somme des allocations mensuelles"
                      >
                        {formatCurrency(allowanceTotal)}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap font-bold text-rose-700">{formatCurrency(spentTotal)}</td>
                      <td className={`px-3 py-2.5 text-right whitespace-nowrap font-black ${signClass(finalRemaining)}`}>{formatCurrency(finalRemaining)}</td>
                    </React.Fragment>
                  );
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </Card>
  );
};
