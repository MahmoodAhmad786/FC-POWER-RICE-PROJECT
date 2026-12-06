import React, { useMemo } from 'react';
import {
  Users,
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Download,
  Phone,
  MapPin,
  TrendingUp,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { ReportFilterState } from './ReportFilterBar';
import { ChartAccount } from '../../types/erp';

interface AccountsReceivableViewProps {
  state: ERPState;
  filters: ReportFilterState;
  onDrilldown: (accountCode: string) => void;
}

interface CustomerReceivableRow {
  account: ChartAccount;
  creditLimit: number;
  openingDr: number;
  openingCr: number;
  invoicedDr: number;
  collectedCr: number;
  closingNet: number;
  closingType: 'Dr' | 'Cr';
  isOverLimit: boolean;
  utilizationPct: number;
}

export const AccountsReceivableView: React.FC<AccountsReceivableViewProps> = ({
  state,
  filters,
  onDrilldown,
}) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  // STRICT RULE: Only Level 3 accounts AND AccountCategory === 'Customer'
  const customerRows = useMemo(() => {
    const customers = state.chartOfAccounts.filter(
      (a) => a.LevelNo === 3 && a.AccountCategory === 'Customer'
    );

    // Apply Account From / To filters
    let filtered = customers;
    if (filters.accountFrom) {
      filtered = filtered.filter((a) => a.AccountCode >= filters.accountFrom);
    }
    if (filters.accountTo) {
      filtered = filtered.filter((a) => a.AccountCode <= filters.accountTo);
    }

    // Apply Account Group filter
    if (filters.accountGroup && filters.accountGroup !== 'ALL') {
      filtered = filtered.filter(
        (a) =>
          a.MasterCode === filters.accountGroup ||
          a.AccountCategory === filters.accountGroup ||
          a.AccountType.includes(filters.accountGroup)
      );
    }

    return filtered.map((acc) => {
      const baseDr = acc.OpeningDr || 0;
      const baseCr = acc.OpeningCr || 0;

      let priorDr = 0;
      let priorCr = 0;
      let periodDr = 0;
      let periodCr = 0;

      state.vouchers.forEach((v) => {
        if (v.AccountCode === acc.AccountCode && v.Status === '1') {
          // Cost Center filter
          if (filters.costCenter !== 'ALL' && v.GroupCode !== filters.costCenter) {
            return;
          }

          // Prior period check
          if (filters.dateFrom && v.VoucherDate < filters.dateFrom) {
            priorDr += v.Debit || 0;
            priorCr += v.Credit || 0;
          }

          // Period check
          const afterFrom = !filters.dateFrom || v.VoucherDate >= filters.dateFrom;
          const beforeTo = !filters.dateTo || v.VoucherDate <= filters.dateTo;
          if (afterFrom && beforeTo) {
            periodDr += v.Debit || 0;
            periodCr += v.Credit || 0;
          }
        }
      });

      // Net Opening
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

      // Net Closing
      const netVal = openingDr + periodDr - (openingCr + periodCr);
      const closingNet = Math.abs(netVal);
      const closingType: 'Dr' | 'Cr' = netVal >= 0 ? 'Dr' : 'Cr';

      const creditLimit = acc.CreditLimit || 50000;
      const isOverLimit = closingType === 'Dr' && closingNet > creditLimit;
      const utilizationPct = creditLimit > 0 ? (closingNet / creditLimit) * 100 : 0;

      return {
        account: acc,
        creditLimit,
        openingDr,
        openingCr,
        invoicedDr: periodDr,
        collectedCr: periodCr,
        closingNet,
        closingType,
        isOverLimit,
        utilizationPct,
      };
    });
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

  // Aggregate metrics
  const metrics = useMemo(() => {
    return customerRows.reduce(
      (acc, r) => {
        acc.totalOpening += r.openingDr - r.openingCr;
        acc.totalInvoiced += r.invoicedDr;
        acc.totalCollected += r.collectedCr;
        acc.totalClosingReceivables += r.closingType === 'Dr' ? r.closingNet : -r.closingNet;
        if (r.isOverLimit) acc.overLimitCount += 1;
        return acc;
      },
      {
        totalOpening: 0,
        totalInvoiced: 0,
        totalCollected: 0,
        totalClosingReceivables: 0,
        overLimitCount: 0,
      }
    );
  }, [customerRows]);

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-indigo-600" />
            Registered Debtors
          </span>
          <div className="text-xl font-extrabold text-slate-900 font-mono">
            {customerRows.length}
          </div>
          <p className="text-[10px] text-slate-400">Level 3 Customer Accounts</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
            Opening Receivables
          </span>
          <div className="text-lg font-bold text-slate-800 font-mono">
            {erpStorage.formatMoney(metrics.totalOpening)}
          </div>
          <p className="text-[10px] text-slate-400">B/F as of {filters.dateFrom || 'Start'}</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">
            Invoiced in Period (DR)
          </span>
          <div className="text-lg font-bold text-indigo-900 font-mono">
            {erpStorage.formatMoney(metrics.totalInvoiced)}
          </div>
          <p className="text-[10px] text-indigo-600">Total credit sales debited</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
            Collected / Receipts (CR)
          </span>
          <div className="text-lg font-bold text-emerald-900 font-mono">
            {erpStorage.formatMoney(metrics.totalCollected)}
          </div>
          <p className="text-[10px] text-emerald-600">Cash, Bank & Cheque collections</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">
            Net Due Receivables
          </span>
          <div className="text-xl font-extrabold text-emerald-700 font-mono">
            {erpStorage.formatMoney(metrics.totalClosingReceivables)}
          </div>
          <p className="text-[10px] text-slate-500">
            {metrics.overLimitCount > 0 ? (
              <span className="text-rose-600 font-bold">
                {metrics.overLimitCount} customer(s) over credit limit
              </span>
            ) : (
              'All accounts within credit limit'
            )}
          </p>
        </div>
      </div>

      {/* Receivables Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span>
            <h3 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
              Accounts Receivable Schedule (Customer Debtors Ledger)
            </h3>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Only Category: Customer
            </span>
          </div>
          <span className="text-xs text-slate-500">
            Period: {filters.dateFrom || 'Opening'} to {filters.dateTo || 'Present'}
          </span>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-3 py-2.5">Customer Code</th>
                <th className="px-3 py-2.5">Customer / Company Title</th>
                <th className="px-3 py-2.5">City & Phone</th>
                <th className="px-3 py-2.5 text-right">Credit Limit ({curSymbol})</th>
                <th className="px-3 py-2.5 text-right">Opening Balance ({curSymbol})</th>
                <th className="px-3 py-2.5 text-right">Invoiced (DR)</th>
                <th className="px-3 py-2.5 text-right">Collected (CR)</th>
                <th className="px-3 py-2.5 text-right">Closing Due ({curSymbol})</th>
                <th className="px-2 py-2.5 text-center">Status</th>
                <th className="px-2 py-2.5 text-center">Ledger</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {customerRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                    No Customer accounts found matching the filter criteria.
                  </td>
                </tr>
              ) : (
                customerRows.map((row) => (
                  <tr
                    key={row.account.AccountCode}
                    className="hover:bg-slate-50 transition-colors cursor-pointer group"
                    onClick={() => onDrilldown(row.account.AccountCode)}
                  >
                    <td className="px-3 py-2 font-mono font-bold text-slate-800 whitespace-nowrap">
                      {row.account.AccountCode}
                    </td>

                    <td className="px-3 py-2 font-semibold text-slate-900">
                      <div className="flex items-center gap-1.5">
                        <span>{row.account.AccountName}</span>
                        {row.account.Salesman && (
                          <span className="text-[10px] text-slate-400 font-normal hidden md:inline">
                            • Rep: {row.account.Salesman}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-2 text-slate-500 text-[11px] whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {row.account.City && <span>{row.account.City}</span>}
                        {row.account.Phone && <span>• {row.account.Phone}</span>}
                      </div>
                    </td>

                    <td className="px-3 py-2 text-right font-mono text-slate-600">
                      {erpStorage.formatMoney(row.creditLimit)}
                    </td>

                    <td className="px-3 py-2 text-right font-mono text-slate-700">
                      {row.openingDr > 0 ? (
                        erpStorage.formatMoney(row.openingDr)
                      ) : row.openingCr > 0 ? (
                        <span className="text-rose-600 font-semibold">
                          -{erpStorage.formatMoney(row.openingCr)}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>

                    <td className="px-3 py-2 text-right font-mono font-semibold text-indigo-800">
                      {row.invoicedDr > 0 ? erpStorage.formatMoney(row.invoicedDr) : '-'}
                    </td>

                    <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-800">
                      {row.collectedCr > 0 ? erpStorage.formatMoney(row.collectedCr) : '-'}
                    </td>

                    <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                      {row.closingNet > 0 ? (
                        <span
                          className={
                            row.closingType === 'Dr' ? 'text-emerald-900' : 'text-rose-700'
                          }
                        >
                          {erpStorage.formatMoney(row.closingNet)}{' '}
                          <span className="text-[10px] font-normal text-slate-500">
                            {row.closingType}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">0.00</span>
                      )}
                    </td>

                    <td className="px-2 py-2 text-center whitespace-nowrap">
                      {row.isOverLimit ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                          <AlertTriangle className="w-3 h-3" />
                          Over Limit
                        </span>
                      ) : row.closingNet > 0 ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Active Due
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                          Settled
                        </span>
                      )}
                    </td>

                    <td className="px-2 py-2 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onDrilldown(row.account.AccountCode)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-600 hover:text-white rounded border border-indigo-200 transition-colors cursor-pointer"
                        title="View Customer Detailed Ledger"
                      >
                        <span>Ledger</span>
                        <ArrowRight className="w-2.5 h-2.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>

            <tfoot className="bg-slate-900 text-white font-bold text-xs border-t-2 border-slate-800">
              <tr>
                <td colSpan={4} className="px-3 py-3 uppercase tracking-wider text-[11px]">
                  Total Receivables ({customerRows.length} Debtors)
                </td>

                <td className="px-3 py-3 text-right font-mono text-slate-200">
                  {erpStorage.formatMoney(metrics.totalOpening)}
                </td>

                <td className="px-3 py-3 text-right font-mono text-indigo-300">
                  {erpStorage.formatMoney(metrics.totalInvoiced)}
                </td>

                <td className="px-3 py-3 text-right font-mono text-emerald-300">
                  {erpStorage.formatMoney(metrics.totalCollected)}
                </td>

                <td className="px-3 py-3 text-right font-mono text-emerald-400 text-sm">
                  {erpStorage.formatMoney(metrics.totalClosingReceivables)}
                </td>

                <td colSpan={2} className="px-3 py-3 text-center text-[10px] text-slate-400">
                  Net Recoverable Assets
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
