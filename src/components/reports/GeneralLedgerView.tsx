import React, { useState, useMemo, useEffect } from 'react';
import {
  BookOpen,
  ArrowLeft,
  Calendar,
  Building2,
  Layers,
  ChevronLeft,
  ChevronRight,
  Printer,
  Download,
  Search,
  CheckCircle2,
  Tag,
  Info,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { ReportFilterState } from './ReportFilterBar';
import { ChartAccount, VoucherRow } from '../../types/erp';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';

interface GeneralLedgerViewProps {
  state: ERPState;
  filters: ReportFilterState;
  selectedAccountCode: string;
  setSelectedAccountCode: (code: string) => void;
  onBackToTrialBalance?: () => void;
  isDrilldownActive?: boolean;
}

interface LedgerLine {
  date: string;
  voucherType: string;
  voucherId: string;
  docNo?: string;
  chequeNo?: string;
  referenceNo?: string;
  narration: string;
  costCenter?: string;
  debit: number;
  credit: number;
  runningBalance: number;
  balanceType: 'Dr' | 'Cr';
}

export const GeneralLedgerView: React.FC<GeneralLedgerViewProps> = ({
  state,
  filters,
  selectedAccountCode,
  setSelectedAccountCode,
  onBackToTrialBalance,
  isDrilldownActive,
}) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  // Only Level 3 accounts
  const level3Accounts = useMemo(() => {
    return state.chartOfAccounts.filter((a) => a.LevelNo === 3);
  }, [state.chartOfAccounts]);

  // Set default account if none selected
  useEffect(() => {
    if (!selectedAccountCode && level3Accounts.length > 0) {
      setSelectedAccountCode(level3Accounts[0].AccountCode);
    }
  }, [selectedAccountCode, level3Accounts, setSelectedAccountCode]);

  const activeAccount = useMemo(() => {
    return level3Accounts.find((a) => a.AccountCode === selectedAccountCode) || level3Accounts[0];
  }, [level3Accounts, selectedAccountCode]);

  const parentGroup = useMemo(() => {
    if (!activeAccount) return undefined;
    return state.chartOfAccounts.find((p) => p.AccountCode === activeAccount.MasterCode);
  }, [state.chartOfAccounts, activeAccount]);

  // Account normal balance check (Debit vs Credit)
  const isDebitNormal = useMemo(() => {
    if (!activeAccount) return true;
    const cat = activeAccount.AccountCategory;
    const typ = activeAccount.AccountType;
    return (
      cat === 'Cash' ||
      cat === 'Bank' ||
      cat === 'Customer' ||
      cat === 'Inventory' ||
      cat === 'Asset' ||
      cat === 'Assets' ||
      cat === 'Expense' ||
      cat === 'Payroll' ||
      typ === 'D' ||
      typ === 'Assets A' ||
      typ === 'Expenses E'
    );
  }, [activeAccount]);

  // Ledger computation
  const { openingBalance, openingBalanceType, lines, totalDebit, totalCredit, closingBalance, closingBalanceType } =
    useMemo(() => {
      if (!activeAccount) {
        return {
          openingBalance: 0,
          openingBalanceType: 'Dr' as const,
          lines: [],
          totalDebit: 0,
          totalCredit: 0,
          closingBalance: 0,
          closingBalanceType: 'Dr' as const,
        };
      }

      const accCode = activeAccount.AccountCode;
      const baseDr = activeAccount.OpeningDr || 0;
      const baseCr = activeAccount.OpeningCr || 0;

      // 1. Calculate Prior Opening Position
      let priorDr = 0;
      let priorCr = 0;

      const matchingVouchers = state.vouchers.filter((v) => {
        if (v.AccountCode !== accCode || v.Status !== '1') return false;
        if (filters.costCenter !== 'ALL' && v.GroupCode !== filters.costCenter) return false;
        return true;
      });

      matchingVouchers.forEach((v) => {
        if (filters.dateFrom && v.VoucherDate < filters.dateFrom) {
          priorDr += v.Debit || 0;
          priorCr += v.Credit || 0;
        }
      });

      const totalOpenDr = baseDr + priorDr;
      const totalOpenCr = baseCr + priorCr;

      let openBal = 0;
      let openBalType: 'Dr' | 'Cr' = 'Dr';
      if (totalOpenDr >= totalOpenCr) {
        openBal = totalOpenDr - totalOpenCr;
        openBalType = 'Dr';
      } else {
        openBal = totalOpenCr - totalOpenDr;
        openBalType = 'Cr';
      }

      // 2. Filter Current Period Vouchers
      const periodVouchers = matchingVouchers
        .filter((v) => {
          const afterOrOnFrom = !filters.dateFrom || v.VoucherDate >= filters.dateFrom;
          const beforeOrOnTo = !filters.dateTo || v.VoucherDate <= filters.dateTo;
          return afterOrOnFrom && beforeOrOnTo;
        })
        .sort((a, b) => {
          if (a.VoucherDate !== b.VoucherDate) return a.VoucherDate.localeCompare(b.VoucherDate);
          return (a.TransactionNO || 0) - (b.TransactionNO || 0);
        });

      // 3. Compute running balance line by line
      let runningCumulative = openBalType === 'Dr' ? openBal : -openBal;
      let periodTotDr = 0;
      let periodTotCr = 0;

      const ledgerLines: LedgerLine[] = periodVouchers.map((v) => {
        const dr = v.Debit || 0;
        const cr = v.Credit || 0;
        periodTotDr += dr;
        periodTotCr += cr;

        // Debit increases running if Dr normal, decreases if Cr normal
        runningCumulative += dr - cr;

        const balVal = Math.abs(runningCumulative);
        const balType: 'Dr' | 'Cr' = runningCumulative >= 0 ? 'Dr' : 'Cr';

        return {
          date: v.VoucherDate,
          voucherType: v.VoucherType,
          voucherId: v.VoucherID,
          docNo: v.Documentno,
          chequeNo: v.ChequeNo,
          referenceNo: v.ReferenceNo,
          narration: v.Narration,
          costCenter: v.GroupCode,
          debit: dr,
          credit: cr,
          runningBalance: balVal,
          balanceType: balType,
        };
      });

      const closeVal = Math.abs(runningCumulative);
      const closeType: 'Dr' | 'Cr' = runningCumulative >= 0 ? 'Dr' : 'Cr';

      return {
        openingBalance: openBal,
        openingBalanceType: openBalType,
        lines: ledgerLines,
        totalDebit: periodTotDr,
        totalCredit: periodTotCr,
        closingBalance: closeVal,
        closingBalanceType: closeType,
      };
    }, [activeAccount, state.vouchers, filters.dateFrom, filters.dateTo, filters.costCenter]);

  // Previous / Next account navigation
  const currentIndex = level3Accounts.findIndex((a) => a.AccountCode === activeAccount?.AccountCode);
  const handlePrevAccount = () => {
    if (currentIndex > 0) {
      setSelectedAccountCode(level3Accounts[currentIndex - 1].AccountCode);
    }
  };
  const handleNextAccount = () => {
    if (currentIndex < level3Accounts.length - 1) {
      setSelectedAccountCode(level3Accounts[currentIndex + 1].AccountCode);
    }
  };

  if (!activeAccount) {
    return (
      <div className="p-8 text-center text-slate-400 bg-white rounded-xl border border-slate-200">
        No Level 3 accounts found.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Drilldown Back Notification Banner */}
      {isDrilldownActive && onBackToTrialBalance && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex items-center justify-between gap-3 text-xs text-indigo-900 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse"></span>
            <span>
              Drilldown Active: Viewing ledger for{' '}
              <strong className="font-mono">{activeAccount.AccountCode}</strong> ({activeAccount.AccountName})
            </span>
          </div>
          <button
            type="button"
            onClick={onBackToTrialBalance}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-indigo-300 text-indigo-700 hover:bg-indigo-100 rounded-lg font-bold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Trial Balance</span>
          </button>
        </div>
      )}

      {/* Account Selector & Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          {/* Account Selector with Search */}
          <div className="flex-1 max-w-xl">
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Select Level 3 Ledger Account
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <AccountSearchCombobox
                  accounts={level3Accounts}
                  value={activeAccount.AccountCode}
                  levelNo={3}
                  showBalance={true}
                  placeholder="Search Ledger Account ID (Code) or Name..."
                  onValueChange={(val) => {
                    if (val) setSelectedAccountCode(val);
                  }}
                  onChange={(acc) => setSelectedAccountCode(acc.AccountCode)}
                />
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrevAccount}
                  disabled={currentIndex <= 0}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  title="Previous Account"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextAccount}
                  disabled={currentIndex >= level3Accounts.length - 1}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  title="Next Account"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Account Key Info Badges */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-[10px] text-slate-400 block font-semibold">PARENT GROUP</span>
              <span className="font-semibold text-slate-800">
                {parentGroup ? `${parentGroup.AccountCode} - ${parentGroup.AccountName}` : activeAccount.MasterCode || 'Top'}
              </span>
            </div>

            <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-[10px] text-slate-400 block font-semibold">CATEGORY</span>
              <span className="font-semibold text-slate-800">{activeAccount.AccountCategory}</span>
            </div>

            <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-[10px] text-slate-400 block font-semibold">NORMAL BALANCE</span>
              <span className="font-semibold text-indigo-700">
                {isDebitNormal ? 'Debit (Dr)' : 'Credit (Cr)'}
              </span>
            </div>
          </div>
        </div>

        {/* Financial Highlights */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-0.5">
            <span className="text-[10px] font-semibold text-slate-500 uppercase">
              Opening Balance ({filters.dateFrom || 'Start'})
            </span>
            <div className="text-sm font-bold font-mono text-slate-900">
              {erpStorage.formatMoney(openingBalance)}{' '}
              <span className="text-xs font-semibold text-slate-500">{openingBalanceType}</span>
            </div>
          </div>

          <div className="p-3 bg-indigo-50/50 rounded-lg border border-indigo-100 space-y-0.5">
            <span className="text-[10px] font-semibold text-indigo-700 uppercase">
              Period Debits (+)
            </span>
            <div className="text-sm font-bold font-mono text-indigo-900">
              {erpStorage.formatMoney(totalDebit)}
            </div>
          </div>

          <div className="p-3 bg-rose-50/50 rounded-lg border border-rose-100 space-y-0.5">
            <span className="text-[10px] font-semibold text-rose-700 uppercase">
              Period Credits (-)
            </span>
            <div className="text-sm font-bold font-mono text-rose-900">
              {erpStorage.formatMoney(totalCredit)}
            </div>
          </div>

          <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 space-y-0.5">
            <span className="text-[10px] font-semibold text-emerald-800 uppercase">
              Closing Balance ({filters.dateTo || 'Today'})
            </span>
            <div className="text-sm font-extrabold font-mono text-emerald-950">
              {erpStorage.formatMoney(closingBalance)}{' '}
              <span className="text-xs font-semibold text-emerald-700">{closingBalanceType}</span>
            </div>
          </div>
        </div>
      </div>

      {/* General Ledger Transactions Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-3 py-2.5 w-24">Date</th>
                <th className="px-2 py-2.5 w-24">Voucher Type</th>
                <th className="px-2 py-2.5 w-28">Voucher #</th>
                <th className="px-2 py-2.5 w-28">Ref / Doc #</th>
                <th className="px-3 py-2.5">Narration & Description</th>
                <th className="px-2 py-2.5 w-20">Cost Ctr</th>
                <th className="px-3 py-2.5 text-right w-28">Debit ({curSymbol})</th>
                <th className="px-3 py-2.5 text-right w-28">Credit ({curSymbol})</th>
                <th className="px-3 py-2.5 text-right w-32">Running Bal ({curSymbol})</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 font-sans">
              {/* Row 0: Opening Balance */}
              <tr className="bg-slate-100/60 font-semibold text-slate-800">
                <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                  {filters.dateFrom || '0000-00-00'}
                </td>
                <td className="px-2 py-2">
                  <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-slate-200 text-slate-700">
                    B/F
                  </span>
                </td>
                <td className="px-2 py-2 font-mono text-slate-500 text-[11px]">-</td>
                <td className="px-2 py-2 text-slate-400 text-[11px]">-</td>
                <td className="px-3 py-2 text-slate-700 italic">
                  Balance Brought Forward as of {filters.dateFrom || 'Opening'}
                </td>
                <td className="px-2 py-2 text-slate-400 text-[11px]">-</td>
                <td className="px-3 py-2 text-right font-mono">
                  {openingBalanceType === 'Dr' && openingBalance > 0
                    ? erpStorage.formatMoney(openingBalance)
                    : '-'}
                </td>
                <td className="px-3 py-2 text-right font-mono">
                  {openingBalanceType === 'Cr' && openingBalance > 0
                    ? erpStorage.formatMoney(openingBalance)
                    : '-'}
                </td>
                <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 bg-slate-200/50">
                  {erpStorage.formatMoney(openingBalance)} {openingBalanceType}
                </td>
              </tr>

              {/* Transactions in Period */}
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400 italic">
                    No transactions recorded for this account within the selected period and filters.
                  </td>
                </tr>
              ) : (
                lines.map((line, idx) => (
                  <tr key={`${line.voucherId}-${idx}`} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3 py-2 font-mono text-slate-700 text-[11px] whitespace-nowrap">
                      {line.date}
                    </td>

                    <td className="px-2 py-2 whitespace-nowrap">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {line.voucherType}
                      </span>
                    </td>

                    <td className="px-2 py-2 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {line.voucherId}
                    </td>

                    <td className="px-2 py-2 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                      {line.docNo || line.chequeNo || line.referenceNo || '-'}
                    </td>

                    <td className="px-3 py-2 text-slate-800">{line.narration}</td>

                    <td className="px-2 py-2 whitespace-nowrap">
                      {line.costCenter ? (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-100 text-slate-600">
                          {line.costCenter}
                        </span>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>

                    <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-800">
                      {line.debit > 0 ? erpStorage.formatMoney(line.debit) : '-'}
                    </td>

                    <td className="px-3 py-2 text-right font-mono font-semibold text-rose-800">
                      {line.credit > 0 ? erpStorage.formatMoney(line.credit) : '-'}
                    </td>

                    <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 bg-slate-50/50">
                      {erpStorage.formatMoney(line.runningBalance)}{' '}
                      <span className="text-[10px] font-normal text-slate-500">
                        {line.balanceType}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>

            {/* Footer Summary */}
            <tfoot className="bg-slate-900 text-white font-bold text-xs border-t-2 border-slate-800">
              <tr>
                <td colSpan={6} className="px-3 py-3 uppercase tracking-wider text-[11px]">
                  Total Period Transactions ({lines.length} entries) • Closing Balance
                </td>

                <td className="px-3 py-3 text-right font-mono text-emerald-400">
                  {erpStorage.formatMoney(totalDebit)}
                </td>

                <td className="px-3 py-3 text-right font-mono text-rose-400">
                  {erpStorage.formatMoney(totalCredit)}
                </td>

                <td className="px-3 py-3 text-right font-mono text-emerald-300 text-sm bg-slate-800">
                  {erpStorage.formatMoney(closingBalance)} {closingBalanceType}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
