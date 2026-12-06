import React, { useMemo } from 'react';
import {
  Building,
  CheckCircle2,
  ArrowRight,
  Phone,
  MapPin,
  TrendingDown,
  FileCheck,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { ReportFilterState } from './ReportFilterBar';
import { ChartAccount } from '../../types/erp';

interface AccountsPayableViewProps {
  state: ERPState;
  filters: ReportFilterState;
  onDrilldown: (accountCode: string) => void;
}

interface VendorPayableRow {
  account: ChartAccount;
  openingDr: number;
  openingCr: number;
  billsCr: number;
  paymentsDr: number;
  closingNet: number;
  closingType: 'Dr' | 'Cr';
}

export const AccountsPayableView: React.FC<AccountsPayableViewProps> = ({
  state,
  filters,
  onDrilldown,
}) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  // STRICT RULE: Only Level 3 accounts AND AccountCategory === 'Vendor'
  const vendorRows = useMemo(() => {
    const vendors = state.chartOfAccounts.filter(
      (a) => a.LevelNo === 3 && a.AccountCategory === 'Vendor'
    );

    // Apply Account From / To filters
    let filtered = vendors;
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

      // Net Opening (for Vendor, Credit is normal balance)
      const totOpenDr = baseDr + priorDr;
      const totOpenCr = baseCr + priorCr;
      let openingDr = 0;
      let openingCr = 0;
      if (totOpenCr >= totOpenDr) {
        openingCr = totOpenCr - totOpenDr;
        openingDr = 0;
      } else {
        openingDr = totOpenDr - totOpenCr;
        openingCr = 0;
      }

      // Net Closing (Credits increase payables, debits/payments reduce payables)
      const netVal = openingCr + periodCr - (openingDr + periodDr);
      const closingNet = Math.abs(netVal);
      const closingType: 'Dr' | 'Cr' = netVal >= 0 ? 'Cr' : 'Dr';

      return {
        account: acc,
        openingDr,
        openingCr,
        billsCr: periodCr,
        paymentsDr: periodDr,
        closingNet,
        closingType,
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
    return vendorRows.reduce(
      (acc, r) => {
        acc.totalOpening += r.openingCr - r.openingDr;
        acc.totalBills += r.billsCr;
        acc.totalPayments += r.paymentsDr;
        acc.totalClosingPayables += r.closingType === 'Cr' ? r.closingNet : -r.closingNet;
        return acc;
      },
      {
        totalOpening: 0,
        totalBills: 0,
        totalPayments: 0,
        totalClosingPayables: 0,
      }
    );
  }, [vendorRows]);

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <Building className="w-3.5 h-3.5 text-amber-600" />
            Registered Suppliers
          </span>
          <div className="text-xl font-extrabold text-slate-900 font-mono">
            {vendorRows.length}
          </div>
          <p className="text-[10px] text-slate-400">Level 3 Vendor Accounts</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
            Opening Payables
          </span>
          <div className="text-lg font-bold text-slate-800 font-mono">
            {erpStorage.formatMoney(metrics.totalOpening)}
          </div>
          <p className="text-[10px] text-slate-400">B/F as of {filters.dateFrom || 'Start'}</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">
            Bills / Invoices in Period (CR)
          </span>
          <div className="text-lg font-bold text-indigo-900 font-mono">
            {erpStorage.formatMoney(metrics.totalBills)}
          </div>
          <p className="text-[10px] text-indigo-600">Vendor purchase bills credited</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
            Payments Made in Period (DR)
          </span>
          <div className="text-lg font-bold text-emerald-900 font-mono">
            {erpStorage.formatMoney(metrics.totalPayments)}
          </div>
          <p className="text-[10px] text-emerald-600">Bank, Cheque & Cash payments</p>
        </div>
      </div>

      {/* Payables Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600"></span>
            <h3 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
              Accounts Payable Schedule (Trade Creditors Ledger)
            </h3>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              Only Category: Vendor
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
                <th className="px-3 py-2.5">Vendor Code</th>
                <th className="px-3 py-2.5">Supplier / Company Title</th>
                <th className="px-3 py-2.5">City & Phone</th>
                <th className="px-3 py-2.5">Tax / NTN #</th>
                <th className="px-3 py-2.5 text-right">Opening Balance ({curSymbol})</th>
                <th className="px-3 py-2.5 text-right">Bills / Purchases (CR)</th>
                <th className="px-3 py-2.5 text-right">Payments Made (DR)</th>
                <th className="px-3 py-2.5 text-right">Closing Due ({curSymbol})</th>
                <th className="px-2 py-2.5 text-center">Status</th>
                <th className="px-2 py-2.5 text-center">Ledger</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {vendorRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                    No Vendor accounts found matching the filter criteria.
                  </td>
                </tr>
              ) : (
                vendorRows.map((row) => (
                  <tr
                    key={row.account.AccountCode}
                    className="hover:bg-slate-50 transition-colors cursor-pointer group"
                    onClick={() => onDrilldown(row.account.AccountCode)}
                  >
                    <td className="px-3 py-2 font-mono font-bold text-slate-800 whitespace-nowrap">
                      {row.account.AccountCode}
                    </td>

                    <td className="px-3 py-2 font-semibold text-slate-900">
                      {row.account.AccountName}
                    </td>

                    <td className="px-3 py-2 text-slate-500 text-[11px] whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {row.account.City && <span>{row.account.City}</span>}
                        {row.account.Phone && <span>• {row.account.Phone}</span>}
                      </div>
                    </td>

                    <td className="px-3 py-2 font-mono text-slate-500 text-[11px]">
                      {row.account.SaleTaxNo || row.account.IncomeTaxNo || '-'}
                    </td>

                    <td className="px-3 py-2 text-right font-mono text-slate-700">
                      {row.openingCr > 0 ? (
                        erpStorage.formatMoney(row.openingCr)
                      ) : row.openingDr > 0 ? (
                        <span className="text-emerald-700 font-semibold">
                          (Adv {erpStorage.formatMoney(row.openingDr)})
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>

                    <td className="px-3 py-2 text-right font-mono font-semibold text-indigo-800">
                      {row.billsCr > 0 ? erpStorage.formatMoney(row.billsCr) : '-'}
                    </td>

                    <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-800">
                      {row.paymentsDr > 0 ? erpStorage.formatMoney(row.paymentsDr) : '-'}
                    </td>

                    <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                      {row.closingNet > 0 ? (
                        <span
                          className={
                            row.closingType === 'Cr' ? 'text-amber-900' : 'text-emerald-700'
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
                      {row.closingNet > 0 && row.closingType === 'Cr' ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-900 border border-amber-200">
                          Payable Due
                        </span>
                      ) : row.closingNet > 0 && row.closingType === 'Dr' ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Debit Advance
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
                        title="View Vendor Detailed Ledger"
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
                  Total Payables ({vendorRows.length} Vendors)
                </td>

                <td className="px-3 py-3 text-right font-mono text-slate-200">
                  {erpStorage.formatMoney(metrics.totalOpening)}
                </td>

                <td className="px-3 py-3 text-right font-mono text-indigo-300">
                  {erpStorage.formatMoney(metrics.totalBills)}
                </td>

                <td className="px-3 py-3 text-right font-mono text-emerald-300">
                  {erpStorage.formatMoney(metrics.totalPayments)}
                </td>

                <td className="px-3 py-3 text-right font-mono text-amber-300 text-sm">
                  {erpStorage.formatMoney(metrics.totalClosingPayables)}
                </td>

                <td colSpan={2} className="px-3 py-3 text-center text-[10px] text-slate-400">
                  Net Vendor Liabilities
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
