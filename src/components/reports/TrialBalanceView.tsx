import React, { useMemo } from 'react';
import {
  Scale,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Search,
  ExternalLink,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { ReportFilterState } from './ReportFilterBar';
import { ChartAccount } from '../../types/erp';

interface TrialBalanceViewProps {
  state: ERPState;
  filters: ReportFilterState;
  onDrilldown: (accountCode: string) => void;
}

export interface TrialBalanceRow {
  account: ChartAccount;
  parentGroup?: ChartAccount;
  openingDr: number;
  openingCr: number;
  currentDr: number;
  currentCr: number;
  closingDr: number;
  closingCr: number;
  hasActivity: boolean;
}

export const TrialBalanceView: React.FC<TrialBalanceViewProps> = ({
  state,
  filters,
  onDrilldown,
}) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  // Compute 6-Column Trial Balance for Level 3 accounts
  const trialData = useMemo(() => {
    // Strictly ONLY Level 3 accounts
    const level3Accounts = state.chartOfAccounts.filter((a) => a.LevelNo === 3);

    // Filter by Account From / To
    let filtered = level3Accounts;
    if (filters.accountFrom) {
      filtered = filtered.filter((a) => a.AccountCode >= filters.accountFrom);
    }
    if (filters.accountTo) {
      filtered = filtered.filter((a) => a.AccountCode <= filters.accountTo);
    }

    // Filter by Account Group
    if (filters.accountGroup && filters.accountGroup !== 'ALL') {
      filtered = filtered.filter(
        (a) =>
          a.MasterCode === filters.accountGroup ||
          a.AccountCategory === filters.accountGroup ||
          a.AccountType.includes(filters.accountGroup)
      );
    }

    const rows: TrialBalanceRow[] = filtered.map((acc) => {
      const parentGroup = state.chartOfAccounts.find((p) => p.AccountCode === acc.MasterCode);

      // 1. Opening Balance Calculation
      const baseDr = acc.OpeningDr || 0;
      const baseCr = acc.OpeningCr || 0;

      // Prior vouchers before dateFrom
      let priorDr = 0;
      let priorCr = 0;
      let currentDr = 0;
      let currentCr = 0;

      state.vouchers.forEach((v) => {
        if (v.AccountCode === acc.AccountCode && v.Status === '1') {
          // Cost Center check
          if (filters.costCenter !== 'ALL' && v.GroupCode !== filters.costCenter) {
            return;
          }

          // Prior period check
          if (filters.dateFrom && v.VoucherDate < filters.dateFrom) {
            priorDr += v.Debit || 0;
            priorCr += v.Credit || 0;
          }

          // Current period check
          const afterOrOnFrom = !filters.dateFrom || v.VoucherDate >= filters.dateFrom;
          const beforeOrOnTo = !filters.dateTo || v.VoucherDate <= filters.dateTo;
          if (afterOrOnFrom && beforeOrOnTo) {
            currentDr += v.Debit || 0;
            currentCr += v.Credit || 0;
          }
        }
      });

      // Net Opening Position
      const totOpenDr = baseDr + priorDr;
      const totOpenCr = baseCr + priorCr;
      let openingDr = 0;
      let openingCr = 0;
      if (totOpenDr >= totOpenCr) {
        openingDr = totOpenDr - totOpenCr;
        openingCr = 0;
      } else {
        openingDr = 0;
        openingCr = totOpenCr - totOpenDr;
      }

      // Closing Position
      const totNetDr = openingDr + currentDr;
      const totNetCr = openingCr + currentCr;
      let closingDr = 0;
      let closingCr = 0;
      if (totNetDr >= totNetCr) {
        closingDr = totNetDr - totNetCr;
        closingCr = 0;
      } else {
        closingDr = 0;
        closingCr = totNetCr - totNetDr;
      }

      const hasActivity =
        openingDr > 0 ||
        openingCr > 0 ||
        currentDr > 0 ||
        currentCr > 0 ||
        closingDr > 0 ||
        closingCr > 0;

      return {
        account: acc,
        parentGroup,
        openingDr,
        openingCr,
        currentDr,
        currentCr,
        closingDr,
        closingCr,
        hasActivity,
      };
    });

    return rows;
  }, [
    state.chartOfAccounts,
    state.vouchers,
    filters.dateFrom,
    filters.dateTo,
    filters.costCenter,
    filters.accountFrom,
    filters.accountTo,
    filters.accountGroup,
  ]);

  // Totals for all 6 columns
  const totals = useMemo(() => {
    return trialData.reduce(
      (acc, r) => {
        acc.openingDr += r.openingDr;
        acc.openingCr += r.openingCr;
        acc.currentDr += r.currentDr;
        acc.currentCr += r.currentCr;
        acc.closingDr += r.closingDr;
        acc.closingCr += r.closingCr;
        return acc;
      },
      {
        openingDr: 0,
        openingCr: 0,
        currentDr: 0,
        currentCr: 0,
        closingDr: 0,
        closingCr: 0,
      }
    );
  }, [trialData]);

  // Reconciliation checks
  const isOpeningBalanced = Math.abs(totals.openingDr - totals.openingCr) < 0.05;
  const isCurrentBalanced = Math.abs(totals.currentDr - totals.currentCr) < 0.05;
  const isClosingBalanced = Math.abs(totals.closingDr - totals.closingCr) < 0.05;
  const isFullyReconciled = isOpeningBalanced && isCurrentBalanced && isClosingBalanced;

  return (
    <div className="space-y-4">
      {/* Trial Balance Audit Banner & Reconcile Metrics */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span>
            <h2 className="text-sm font-bold text-slate-900">
              6-Column General Ledger Trial Balance
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Only Level 3 Postable Accounts
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Period: {filters.dateFrom || 'Inception'} to {filters.dateTo || 'Present'} •{' '}
            Cost Center: {filters.costCenter === 'ALL' ? 'Consolidated All' : filters.costCenter} •{' '}
            Accounts: {trialData.length} active Level 3 items
          </p>
        </div>

        {/* 3 Balanced Pillars (Opening, Current, Closing) */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div
            className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 ${
              isOpeningBalanced
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              Opening:{' '}
              <strong className="font-mono">
                {isOpeningBalanced ? 'Balanced' : 'Diff $' + Math.abs(totals.openingDr - totals.openingCr).toFixed(2)}
              </strong>
            </span>
          </div>

          <div
            className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 ${
              isCurrentBalanced
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              Current:{' '}
              <strong className="font-mono">
                {isCurrentBalanced ? 'Balanced' : 'Diff $' + Math.abs(totals.currentDr - totals.currentCr).toFixed(2)}
              </strong>
            </span>
          </div>

          <div
            className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 ${
              isClosingBalanced
                ? 'bg-indigo-50 text-indigo-900 border-indigo-200 font-semibold'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <Scale className="w-3.5 h-3.5 text-indigo-600" />
            <span>
              Closing:{' '}
              <strong className="font-mono">
                {isClosingBalanced ? 'Balanced (DR=CR)' : 'Unbalanced'}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Trial Balance Table (6 Columns) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              {/* Header Tier 1: Grouping */}
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-300 font-bold uppercase text-[10px] tracking-wider text-center">
                <th colSpan={3} className="px-3 py-2 text-left border-r border-slate-300">
                  Account Specification
                </th>
                <th colSpan={2} className="px-2 py-2 border-r border-slate-300 bg-slate-200/70 text-slate-800">
                  1. Opening Balance
                </th>
                <th colSpan={2} className="px-2 py-2 border-r border-slate-300 bg-indigo-50/70 text-indigo-900">
                  2. Current Period Movement
                </th>
                <th colSpan={2} className="px-2 py-2 border-r border-slate-300 bg-emerald-50/70 text-emerald-900">
                  3. Closing Balance
                </th>
                <th className="px-2 py-2 text-center">Audit</th>
              </tr>

              {/* Header Tier 2: 6 DR/CR columns */}
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase text-[10px] tracking-wider">
                <th className="px-3 py-2 text-left">Code</th>
                <th className="px-3 py-2 text-left">Account Title</th>
                <th className="px-2 py-2 text-left border-r border-slate-200">Category</th>
                {/* Opening */}
                <th className="px-2 py-2 text-right w-24 bg-slate-100/60 text-slate-700 font-mono">
                  Dr ({curSymbol})
                </th>
                <th className="px-2 py-2 text-right w-24 border-r border-slate-200 bg-slate-100/60 text-slate-700 font-mono">
                  Cr ({curSymbol})
                </th>
                {/* Current */}
                <th className="px-2 py-2 text-right w-24 bg-indigo-50/40 text-indigo-900 font-mono">
                  Dr ({curSymbol})
                </th>
                <th className="px-2 py-2 text-right w-24 border-r border-slate-200 bg-indigo-50/40 text-indigo-900 font-mono">
                  Cr ({curSymbol})
                </th>
                {/* Closing */}
                <th className="px-2 py-2 text-right w-24 bg-emerald-50/40 text-emerald-900 font-mono">
                  Dr ({curSymbol})
                </th>
                <th className="px-2 py-2 text-right w-24 border-r border-slate-200 bg-emerald-50/40 text-emerald-900 font-mono">
                  Cr ({curSymbol})
                </th>
                {/* Action */}
                <th className="px-2 py-2 text-center w-20">Drilldown</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {trialData.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                    No Level 3 accounts match the current filter criteria.
                  </td>
                </tr>
              ) : (
                trialData.map((row) => (
                  <tr
                    key={row.account.AccountCode}
                    className="hover:bg-indigo-50/40 transition-colors group cursor-pointer"
                    onClick={() => onDrilldown(row.account.AccountCode)}
                    title={`Click to drill down into General Ledger for ${row.account.AccountName}`}
                  >
                    {/* Account Code */}
                    <td className="px-3 py-2 font-mono font-bold text-slate-800 whitespace-nowrap">
                      {row.account.AccountCode}
                    </td>

                    {/* Account Title & Group */}
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      <div className="flex items-center gap-1.5">
                        <span>{row.account.AccountName}</span>
                        {row.parentGroup && (
                          <span className="text-[10px] text-slate-400 font-normal hidden lg:inline">
                            ({row.parentGroup.AccountName})
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Category */}
                    <td className="px-2 py-2 border-r border-slate-200 whitespace-nowrap">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {row.account.AccountCategory}
                      </span>
                    </td>

                    {/* 1. Opening DR */}
                    <td className="px-2 py-2 text-right font-mono text-slate-700 bg-slate-50/30">
                      {row.openingDr > 0 ? (
                        <span className="font-semibold text-slate-800">
                          {erpStorage.formatMoney(row.openingDr)}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>

                    {/* 1. Opening CR */}
                    <td className="px-2 py-2 text-right font-mono text-slate-700 border-r border-slate-200 bg-slate-50/30">
                      {row.openingCr > 0 ? (
                        <span className="font-semibold text-slate-800">
                          {erpStorage.formatMoney(row.openingCr)}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>

                    {/* 2. Current DR */}
                    <td className="px-2 py-2 text-right font-mono text-indigo-700 bg-indigo-50/10">
                      {row.currentDr > 0 ? (
                        <span className="font-semibold text-indigo-800">
                          {erpStorage.formatMoney(row.currentDr)}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>

                    {/* 2. Current CR */}
                    <td className="px-2 py-2 text-right font-mono text-indigo-700 border-r border-slate-200 bg-indigo-50/10">
                      {row.currentCr > 0 ? (
                        <span className="font-semibold text-indigo-800">
                          {erpStorage.formatMoney(row.currentCr)}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>

                    {/* 3. Closing DR */}
                    <td className="px-2 py-2 text-right font-mono text-emerald-800 bg-emerald-50/10">
                      {row.closingDr > 0 ? (
                        <span className="font-bold text-emerald-900">
                          {erpStorage.formatMoney(row.closingDr)}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>

                    {/* 3. Closing CR */}
                    <td className="px-2 py-2 text-right font-mono text-rose-800 border-r border-slate-200 bg-rose-50/10">
                      {row.closingCr > 0 ? (
                        <span className="font-bold text-rose-900">
                          {erpStorage.formatMoney(row.closingCr)}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>

                    {/* Drilldown button */}
                    <td className="px-2 py-2 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onDrilldown(row.account.AccountCode)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-600 hover:text-white rounded border border-indigo-200 transition-colors cursor-pointer"
                        title="Drilldown to General Ledger"
                      >
                        <span>Ledger</span>
                        <ArrowRight className="w-2.5 h-2.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>

            {/* 6-Column Totals Footer */}
            <tfoot className="bg-slate-900 text-white font-bold text-xs border-t-2 border-slate-800">
              <tr>
                <td colSpan={3} className="px-3 py-3 uppercase tracking-wider text-[11px]">
                  Total 6-Column Trial Balance ({trialData.length} Accounts)
                </td>

                {/* Opening Totals */}
                <td className="px-2 py-3 text-right font-mono text-slate-200 bg-slate-800/80">
                  {erpStorage.formatMoney(totals.openingDr)}
                </td>
                <td className="px-2 py-3 text-right font-mono text-slate-200 border-r border-slate-700 bg-slate-800/80">
                  {erpStorage.formatMoney(totals.openingCr)}
                </td>

                {/* Current Totals */}
                <td className="px-2 py-3 text-right font-mono text-indigo-300 bg-slate-800/50">
                  {erpStorage.formatMoney(totals.currentDr)}
                </td>
                <td className="px-2 py-3 text-right font-mono text-indigo-300 border-r border-slate-700 bg-slate-800/50">
                  {erpStorage.formatMoney(totals.currentCr)}
                </td>

                {/* Closing Totals */}
                <td className="px-2 py-3 text-right font-mono text-emerald-400 bg-slate-800/30">
                  {erpStorage.formatMoney(totals.closingDr)}
                </td>
                <td className="px-2 py-3 text-right font-mono text-rose-400 border-r border-slate-700 bg-slate-800/30">
                  {erpStorage.formatMoney(totals.closingCr)}
                </td>

                <td className="px-2 py-3 text-center text-[10px] text-slate-400 font-mono">
                  {isFullyReconciled ? 'BALANCED' : 'RECHECK'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
