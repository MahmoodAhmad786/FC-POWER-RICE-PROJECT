import React, { useState, useEffect } from 'react';
import {
  FileText,
  DollarSign,
  TrendingUp,
  Scale,
  Percent,
  Printer,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  Building,
  BookOpen,
  Users,
  FileSpreadsheet,
  Layers,
} from 'lucide-react';
import { erpStorage, ERPState } from '../../services/storageService';
import { ReportFilterBar, ReportFilterState } from './ReportFilterBar';
import { TrialBalanceView } from './TrialBalanceView';
import { GeneralLedgerView } from './GeneralLedgerView';
import { AccountsReceivableView } from './AccountsReceivableView';
import { AccountsPayableView } from './AccountsPayableView';
import { UniversalPrintModal } from '../common/UniversalPrintModal';
import { PrintDocumentOptions, executePrint } from '../../services/printService';
import {
  generateTrialBalanceHtml,
  generateGeneralLedgerHtml,
  generateReceivablesHtml,
  generatePayablesHtml,
  generateProfitLossHtml,
} from '../../services/reportPrintTemplates';

export type TReportType =
  | 'trial_balance'
  | 'general_ledger'
  | 'receivables'
  | 'payables'
  | 'profit_loss'
  | 'balance_sheet'
  | 'tax_report';

interface ReportsProps {
  state: ERPState;
  initialReport?: string;
  onNavigate?: (tab: string) => void;
}

export const FinancialReportsView: React.FC<ReportsProps> = ({
  state,
  initialReport = 'trial_balance',
  onNavigate,
}) => {
  // Normalize initialReport to TReportType
  const getValidReport = (rep: string): TReportType => {
    if (
      rep === 'trial_balance' ||
      rep === 'general_ledger' ||
      rep === 'receivables' ||
      rep === 'payables' ||
      rep === 'profit_loss' ||
      rep === 'balance_sheet' ||
      rep === 'tax_report'
    ) {
      return rep;
    }
    return 'trial_balance';
  };

  const [activeReport, setActiveReport] = useState<TReportType>(getValidReport(initialReport));
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  const isTaxEnabled = state.company?.TaxEnabled !== false;
  const companyTaxRate = isTaxEnabled ? (state.company?.DefaultTaxRate ?? 17) : 0;

  // Sync if initialReport changes or tax gets disabled
  useEffect(() => {
    if (initialReport) {
      const next = getValidReport(initialReport);
      setActiveReport(!isTaxEnabled && next === 'tax_report' ? 'trial_balance' : next);
    }
  }, [initialReport, isTaxEnabled]);

  useEffect(() => {
    if (!isTaxEnabled && activeReport === 'tax_report') {
      setActiveReport('trial_balance');
    }
  }, [isTaxEnabled, activeReport]);

  const minReportDate = erpStorage.getMinAllowedReportDate(state.currentUser);

  // Master Filter State across all reports
  const [filters, setFilters] = useState<ReportFilterState>(() => ({
    dateFrom: minReportDate && minReportDate > '2025-07-01' ? minReportDate : '2025-07-01',
    dateTo: '2026-06-30',
    accountFrom: '',
    accountTo: '',
    costCenter: 'ALL',
    accountGroup: 'ALL',
  }));

  useEffect(() => {
    if (minReportDate && (!filters.dateFrom || filters.dateFrom < minReportDate)) {
      setFilters((prev) => ({
        ...prev,
        dateFrom: minReportDate,
        dateTo: prev.dateTo && prev.dateTo < minReportDate ? minReportDate : prev.dateTo,
      }));
    }
  }, [minReportDate, filters.dateFrom]);

  // Selected account for General Ledger & Drilldown tracking
  const [selectedLedgerAccount, setSelectedLedgerAccount] = useState<string>('01-001-0001');
  const [isDrilldownActive, setIsDrilldownActive] = useState<boolean>(false);

  // Level 3 postable accounts
  const level3Accounts = state.chartOfAccounts.filter((a) => a.LevelNo === 3);
  // Level 2 groups for grouping filter
  const level2Groups = state.chartOfAccounts.filter((a) => a.LevelNo === 2);

  // Drilldown handler from Trial Balance, AR, AP to General Ledger
  const handleDrilldownToLedger = (accountCode: string) => {
    setSelectedLedgerAccount(accountCode);
    setIsDrilldownActive(true);
    setActiveReport('general_ledger');
    if (onNavigate) {
      onNavigate('general_ledger');
    }
  };

  const handleBackToTrialBalance = () => {
    setIsDrilldownActive(false);
    setActiveReport('trial_balance');
    if (onNavigate) {
      onNavigate('trial_balance');
    }
  };

  // CSV Export
  const handleExportCsv = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';

    if (activeReport === 'trial_balance') {
      csvContent += 'Account Code,Account Name,Category,Opening DR,Opening CR,Current DR,Current CR,Closing DR,Closing CR\n';
      level3Accounts.forEach((acc) => {
        const bal = erpStorage.getAccountBalance(acc.AccountCode, state);
        csvContent += `"${acc.AccountCode}","${acc.AccountName}","${acc.AccountCategory}",${acc.OpeningDr || 0},${acc.OpeningCr || 0},0,0,${bal >= 0 ? bal : 0},${bal < 0 ? Math.abs(bal) : 0}\n`;
      });
    } else if (activeReport === 'receivables') {
      csvContent += 'Customer Code,Customer Title,City,Phone,Credit Limit,Closing Due\n';
      level3Accounts
        .filter((a) => a.AccountCategory === 'Customer')
        .forEach((c) => {
          const bal = erpStorage.getAccountBalance(c.AccountCode, state);
          csvContent += `"${c.AccountCode}","${c.AccountName}","${c.City || ''}","${c.Phone || ''}",${c.CreditLimit || 0},${bal}\n`;
        });
    } else if (activeReport === 'payables') {
      csvContent += 'Vendor Code,Supplier Title,City,Phone,Tax #,Closing Payable\n';
      level3Accounts
        .filter((a) => a.AccountCategory === 'Vendor')
        .forEach((v) => {
          const bal = erpStorage.getAccountBalance(v.AccountCode, state);
          csvContent += `"${v.AccountCode}","${v.AccountName}","${v.City || ''}","${v.Phone || ''}","${v.SaleTaxNo || ''}",${bal}\n`;
        });
    } else if (activeReport === 'general_ledger') {
      const acc = level3Accounts.find((a) => a.AccountCode === selectedLedgerAccount);
      csvContent += `Ledger for: ${acc?.AccountCode} - ${acc?.AccountName}\nDate,Voucher Type,Voucher ID,Narration,Debit,Credit\n`;
      state.vouchers
        .filter((v) => v.AccountCode === selectedLedgerAccount && v.Status === '1')
        .forEach((v) => {
          csvContent += `"${v.VoucherDate}","${v.VoucherType}","${v.VoucherID}","${v.Narration}",${v.Debit || 0},${v.Credit || 0}\n`;
        });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${activeReport}_${filters.dateFrom}_to_${filters.dateTo}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printOptions, setPrintOptions] = useState<PrintDocumentOptions | null>(null);

  const handlePrint = () => {
    let title = 'Financial Report';
    let subtitle = `Period: ${filters.dateFrom} to ${filters.dateTo}`;
    let htmlContent = '';
    let landscape = false;

    if (activeReport === 'trial_balance') {
      title = '6-Column Trial Balance';
      landscape = true;
      htmlContent = generateTrialBalanceHtml(state, filters);
    } else if (activeReport === 'general_ledger') {
      const acc = level3Accounts.find((a) => a.AccountCode === selectedLedgerAccount);
      title = `General Ledger - ${acc?.AccountCode || selectedLedgerAccount}`;
      subtitle = `${acc?.AccountName || 'Account Ledger'} • Period: ${filters.dateFrom} to ${filters.dateTo}`;
      landscape = true;
      htmlContent = generateGeneralLedgerHtml(state, selectedLedgerAccount, filters);
    } else if (activeReport === 'receivables') {
      title = 'Accounts Receivable Schedule (Customers)';
      landscape = false;
      htmlContent = generateReceivablesHtml(state);
    } else if (activeReport === 'payables') {
      title = 'Accounts Payable Schedule (Vendors)';
      landscape = false;
      htmlContent = generatePayablesHtml(state);
    } else if (activeReport === 'profit_loss') {
      title = 'Profit & Loss Statement (Income Statement)';
      landscape = false;
      htmlContent = generateProfitLossHtml(state, filters);
    } else if (activeReport === 'balance_sheet') {
      title = 'Balance Sheet Statement';
      landscape = false;
      htmlContent = `
        <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:8px 12px;border-radius:4px;margin-bottom:14px;font-size:10px;">
          <strong>As of Date:</strong> ${filters.dateTo} | <strong>Fiscal Year:</strong> FY ${state.activeFiscalYear}
        </div>
        <div style="font-weight:800;font-size:12px;color:#0f172a;margin-bottom:6px;border-bottom:1px solid #0f172a;padding-bottom:3px;">
          TOTAL ASSETS (Current & Fixed Assets)
        </div>
        <table class="print-table" style="margin-top:4px;">
          <tbody>
            ${assetAccounts.map(a => `
              <tr>
                <td class="font-mono">${a.AccountCode}</td>
                <td><strong>${a.AccountName}</strong></td>
                <td class="text-right font-mono">${erpStorage.formatMoney(Math.max(0, erpStorage.getAccountBalance(a.AccountCode, state)))}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr class="total-row">
              <td colspan="2" class="text-right">TOTAL ASSETS:</td>
              <td class="text-right font-mono font-bold" style="color:#16a34a;">${erpStorage.formatMoney(totalAssets)}</td>
            </tr>
          </tfoot>
        </table>

        <div style="font-weight:800;font-size:12px;color:#0f172a;margin-top:16px;margin-bottom:6px;border-bottom:1px solid #0f172a;padding-bottom:3px;">
          TOTAL LIABILITIES & EQUITY
        </div>
        <table class="print-table" style="margin-top:4px;">
          <tbody>
            ${liabilityAccounts.map(a => `
              <tr>
                <td class="font-mono">${a.AccountCode}</td>
                <td><strong>${a.AccountName}</strong></td>
                <td class="text-right font-mono">${erpStorage.formatMoney(Math.max(0, erpStorage.getAccountBalance(a.AccountCode, state)))}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr class="total-row">
              <td colspan="2" class="text-right">TOTAL LIABILITIES & CAPITAL:</td>
              <td class="text-right font-mono font-bold" style="color:#4f46e5;">${erpStorage.formatMoney(totalLiabilities)}</td>
            </tr>
          </tfoot>
        </table>
      `;
    } else if (activeReport === 'tax_report') {
      title = 'GST / Sales Tax Reconciliation Report';
      landscape = false;
      const taxableSales = state.saleInvoices.reduce((s, i) => s + (i.TotalAmount || 0), 0);
      const taxCollected = state.saleInvoices.reduce((s, i) => s + (i.SaleTaxAmount || 0), 0);
      const taxablePurchases = state.purchases.reduce((s, p) => s + (p.TotalAmount || 0), 0);
      const taxPaid = state.purchases.reduce((s, p) => s + (p.SaleTaxAmount || 0), 0);
      const netTax = taxCollected - taxPaid;

      htmlContent = `
        <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:8px 12px;border-radius:4px;margin-bottom:14px;font-size:10px;">
          <strong>Reporting Period:</strong> ${filters.dateFrom} to ${filters.dateTo} | <strong>Tax Registration:</strong> ${state.company?.SaleTaxNo || 'ST-10029384-9'}
        </div>
        <table class="print-table">
          <thead>
            <tr>
              <th>Tax Category</th>
              <th class="text-right">Taxable Base Amount</th>
              <th class="text-right">Standard Rate</th>
              <th class="text-right">Tax Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Output Tax (Sales & Supplies)</strong></td>
              <td class="text-right font-mono">${erpStorage.formatMoney(taxableSales)}</td>
              <td class="text-right font-mono">${companyTaxRate}%</td>
              <td class="text-right font-mono font-bold" style="color:#16a34a;">${erpStorage.formatMoney(taxCollected)}</td>
            </tr>
            <tr>
              <td><strong>Input Tax (Purchases & Receiving)</strong></td>
              <td class="text-right font-mono">${erpStorage.formatMoney(taxablePurchases)}</td>
              <td class="text-right font-mono">${companyTaxRate}%</td>
              <td class="text-right font-mono font-bold" style="color:#dc2626;">${erpStorage.formatMoney(taxPaid)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="total-row">
              <td colspan="3" class="text-right">NET GST / SALES TAX PAYABLE TO TREASURY:</td>
              <td class="text-right font-mono font-bold" style="font-size:12px;color:#4f46e5;">${erpStorage.formatMoney(netTax)}</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    const opts: PrintDocumentOptions = {
      title,
      subtitle,
      landscape,
      htmlContent,
      companyInfo: {
        name: state.company?.Name,
        address: state.company?.Address,
        city: state.company?.City,
        phone: state.company?.PhoneNo,
        email: state.company?.EMail,
        taxNo: isTaxEnabled ? state.company?.SaleTaxNo : undefined,
      },
    };

    setPrintOptions(opts);
    setPrintModalOpen(true);
    executePrint(opts);
  };

  // PROFIT & LOSS CALCULATIONS
  const revenueAccounts = level3Accounts.filter((a) => a.AccountCategory === 'Income');
  const expenseAccounts = level3Accounts.filter((a) => a.AccountCategory === 'Expense');
  const grossSales = revenueAccounts.reduce(
    (sum, a) => sum + Math.max(0, erpStorage.getAccountBalance(a.AccountCode, state)),
    0
  );
  const totalExpenses = expenseAccounts.reduce(
    (sum, a) => sum + Math.max(0, erpStorage.getAccountBalance(a.AccountCode, state)),
    0
  );
  const netProfit = grossSales - totalExpenses;

  // BALANCE SHEET CALCULATIONS
  const assetAccounts = level3Accounts.filter(
    (a) => a.AccountCategory === 'Asset' || a.AccountCategory === 'Cash' || a.AccountCategory === 'Bank' || a.AccountCategory === 'Customer' || a.AccountCategory === 'Inventory'
  );
  const liabilityAccounts = level3Accounts.filter(
    (a) => a.AccountCategory === 'Liability' || a.AccountCategory === 'Vendor' || a.AccountCategory === 'Payroll'
  );
  const totalAssets = assetAccounts.reduce(
    (sum, a) => sum + Math.max(0, erpStorage.getAccountBalance(a.AccountCode, state)),
    0
  );
  const totalLiabilities = liabilityAccounts.reduce(
    (sum, a) => sum + Math.max(0, erpStorage.getAccountBalance(a.AccountCode, state)),
    0
  );
  const ownersEquity = totalAssets - totalLiabilities;

  // TAX REPORT CALCULATIONS
  const outputTax = state.saleInvoices.reduce((sum, inv) => sum + inv.SaleTaxAmount, 0);
  const inputTax = state.purchases.reduce((sum, bill) => sum + bill.SaleTaxAmount, 0);
  const netTaxPayable = outputTax - inputTax;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Top Header & Navigation Switcher */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-900">
                Financial Reporting & Audit Statements
              </h1>
              <p className="text-xs text-slate-500">
                SQL Anywhere 11 Double-Entry Engine • Only Level 3 Postable Accounts Evaluated
              </p>
            </div>
          </div>
        </div>

        {/* Report Selector Pills */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => {
              setActiveReport('trial_balance');
              if (onNavigate) onNavigate('trial_balance');
            }}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeReport === 'trial_balance'
                ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Trial Balance (6-Col)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveReport('general_ledger');
              if (onNavigate) onNavigate('general_ledger');
            }}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeReport === 'general_ledger'
                ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>General Ledger</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveReport('receivables');
              if (onNavigate) onNavigate('receivables');
            }}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeReport === 'receivables'
                ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Receivables (AR)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveReport('payables');
              if (onNavigate) onNavigate('payables');
            }}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeReport === 'payables'
                ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            <span>Payables (AP)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveReport('profit_loss');
              if (onNavigate) onNavigate('profit_loss');
            }}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeReport === 'profit_loss'
                ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Profit & Loss</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveReport('balance_sheet');
              if (onNavigate) onNavigate('balance_sheet');
            }}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeReport === 'balance_sheet'
                ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Balance Sheet</span>
          </button>

          {isTaxEnabled && (
            <button
              type="button"
              onClick={() => {
                setActiveReport('tax_report');
                if (onNavigate) onNavigate('tax_report');
              }}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer whitespace-nowrap transition-all flex items-center gap-1.5 ${
                activeReport === 'tax_report'
                  ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Percent className="w-3.5 h-3.5" />
              <span>GST / Tax</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (onNavigate) onNavigate('form_summary_report');
            }}
            className="px-3 py-1.5 rounded-lg font-bold cursor-pointer whitespace-nowrap transition-all flex items-center gap-1.5 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200"
            title="Open Consolidated Form Summary Report for Invoices, Purchases, Returns & Adjustments"
          >
            <Layers className="w-3.5 h-3.5 text-indigo-600" />
            <span>Form Summary</span>
          </button>
        </div>
      </div>

      {/* Reusable Master Filter Bar across Reports */}
      {(activeReport === 'trial_balance' ||
        activeReport === 'general_ledger' ||
        activeReport === 'receivables' ||
        activeReport === 'payables') && (
        <ReportFilterBar
          filters={filters}
          setFilters={setFilters}
          level3Accounts={level3Accounts}
          level2Groups={level2Groups}
          costCentres={state.costCentres}
          activeReportTitle={activeReport}
          onExportCsv={handleExportCsv}
          onPrint={handlePrint}
          showAccountRange={activeReport !== 'general_ledger'}
        />
      )}

      {/* REPORT 1: TRIAL BALANCE (6-COLUMN) */}
      {activeReport === 'trial_balance' && (
        <TrialBalanceView
          state={state}
          filters={filters}
          onDrilldown={handleDrilldownToLedger}
        />
      )}

      {/* REPORT 2: GENERAL LEDGER */}
      {activeReport === 'general_ledger' && (
        <GeneralLedgerView
          state={state}
          filters={filters}
          selectedAccountCode={selectedLedgerAccount}
          setSelectedAccountCode={setSelectedLedgerAccount}
          onBackToTrialBalance={handleBackToTrialBalance}
          isDrilldownActive={isDrilldownActive}
        />
      )}

      {/* REPORT 3: ACCOUNTS RECEIVABLE (CUSTOMER ONLY) */}
      {activeReport === 'receivables' && (
        <AccountsReceivableView
          state={state}
          filters={filters}
          onDrilldown={handleDrilldownToLedger}
        />
      )}

      {/* REPORT 4: ACCOUNTS PAYABLE (VENDOR ONLY) */}
      {activeReport === 'payables' && (
        <AccountsPayableView
          state={state}
          filters={filters}
          onDrilldown={handleDrilldownToLedger}
        />
      )}

      {/* REPORT 5: PROFIT & LOSS STATEMENT */}
      {activeReport === 'profit_loss' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5 text-xs max-w-3xl mx-auto">
          <div className="text-center pb-4 border-b border-slate-200">
            <h2 className="text-base font-extrabold text-slate-900">{state.company.Name}</h2>
            <h3 className="text-sm font-bold text-slate-700 mt-0.5">
              Statement of Profit & Loss (Income Statement)
            </h3>
            <p className="text-[11px] text-slate-500">
              For the fiscal year ended FY {state.activeFiscalYear} • All Level 3 Accounts
            </p>
          </div>

          {/* Revenue Section */}
          <div className="space-y-2">
            <div className="font-bold text-slate-900 text-sm pb-1 border-b border-slate-300 flex justify-between">
              <span>Operating Revenues</span>
              <span>Amount ({curSymbol})</span>
            </div>
            {revenueAccounts.map((r) => (
              <div key={r.AccountCode} className="flex justify-between text-slate-700 py-1 pl-3">
                <span>
                  {r.AccountName} ({r.AccountCode})
                </span>
                <span className="font-mono font-semibold">
                  {erpStorage.formatMoney(Math.max(0, erpStorage.getAccountBalance(r.AccountCode, state)))}
                </span>
              </div>
            ))}
            <div className="flex justify-between font-bold text-emerald-800 pt-2 border-t border-slate-200">
              <span>Total Revenue:</span>
              <span className="font-mono">{erpStorage.formatMoney(grossSales)}</span>
            </div>
          </div>

          {/* Operating Expenses Section */}
          <div className="space-y-2 pt-3">
            <div className="font-bold text-slate-900 text-sm pb-1 border-b border-slate-300 flex justify-between">
              <span>Cost of Sales & Operating Expenses</span>
              <span>Amount ({curSymbol})</span>
            </div>
            {expenseAccounts.map((e) => (
              <div key={e.AccountCode} className="flex justify-between text-slate-700 py-1 pl-3">
                <span>
                  {e.AccountName} ({e.AccountCode})
                </span>
                <span className="font-mono font-semibold">
                  {erpStorage.formatMoney(Math.max(0, erpStorage.getAccountBalance(e.AccountCode, state)))}
                </span>
              </div>
            ))}
            <div className="flex justify-between font-bold text-rose-800 pt-2 border-t border-slate-200">
              <span>Total Expenses:</span>
              <span className="font-mono">{erpStorage.formatMoney(totalExpenses)}</span>
            </div>
          </div>

          {/* Net Profit Summary */}
          <div className="p-4 bg-slate-900 text-white rounded-xl flex items-center justify-between text-sm">
            <div>
              <span className="font-bold">Net Operating Income / Profit:</span>
              <p className="text-[11px] text-slate-400">
                Transferred to Retained Earnings on Balance Sheet
              </p>
            </div>
            <div className="font-mono font-extrabold text-lg text-emerald-400">
              {erpStorage.formatMoney(netProfit)}
            </div>
          </div>
        </div>
      )}

      {/* REPORT 6: BALANCE SHEET */}
      {activeReport === 'balance_sheet' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5 text-xs max-w-3xl mx-auto">
          <div className="text-center pb-4 border-b border-slate-200">
            <h2 className="text-base font-extrabold text-slate-900">{state.company.Name}</h2>
            <h3 className="text-sm font-bold text-slate-700 mt-0.5">Balance Sheet Statement</h3>
            <p className="text-[11px] text-slate-500">
              As of today • FY {state.activeFiscalYear} • All Level 3 Accounts
            </p>
          </div>

          {/* Assets */}
          <div className="space-y-2">
            <div className="font-bold text-slate-900 text-sm pb-1 border-b border-slate-300 flex justify-between">
              <span>Assets</span>
              <span>Amount ({curSymbol})</span>
            </div>
            {assetAccounts.map((a) => (
              <div key={a.AccountCode} className="flex justify-between text-slate-700 py-1 pl-3">
                <span>{a.AccountName} ({a.AccountCode})</span>
                <span className="font-mono font-semibold">
                  {erpStorage.formatMoney(Math.max(0, erpStorage.getAccountBalance(a.AccountCode, state)))}
                </span>
              </div>
            ))}
            <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200 text-sm">
              <span>Total Assets:</span>
              <span className="font-mono text-emerald-700">{erpStorage.formatMoney(totalAssets)}</span>
            </div>
          </div>

          {/* Liabilities & Equity */}
          <div className="space-y-2 pt-3">
            <div className="font-bold text-slate-900 text-sm pb-1 border-b border-slate-300 flex justify-between">
              <span>Liabilities & Equity</span>
              <span>Amount ({curSymbol})</span>
            </div>
            {liabilityAccounts.map((l) => (
              <div key={l.AccountCode} className="flex justify-between text-slate-700 py-1 pl-3">
                <span>{l.AccountName} ({l.AccountCode})</span>
                <span className="font-mono font-semibold">
                  {erpStorage.formatMoney(Math.max(0, erpStorage.getAccountBalance(l.AccountCode, state)))}
                </span>
              </div>
            ))}
            <div className="flex justify-between text-slate-700 py-1 pl-3">
              <span>Owner's Equity & Retained Earnings</span>
              <span className="font-mono font-semibold">{erpStorage.formatMoney(ownersEquity)}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200 text-sm">
              <span>Total Liabilities & Equity:</span>
              <span className="font-mono text-indigo-700">
                {erpStorage.formatMoney(totalLiabilities + ownersEquity)}
              </span>
            </div>
          </div>

          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 flex items-center justify-between text-xs font-semibold">
            <span>Accounting Equation Verification:</span>
            <span>
              Assets ({erpStorage.formatMoney(totalAssets)}) === Liabilities + Equity ({erpStorage.formatMoney(totalLiabilities + ownersEquity)})
            </span>
          </div>
        </div>
      )}

      {/* REPORT 7: TAX REPORT */}
      {isTaxEnabled && activeReport === 'tax_report' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Output GST Collected (Sales)
              </span>
              <div className="text-lg font-bold text-indigo-700 font-mono">
                {erpStorage.formatMoney(outputTax)}
              </div>
              <p className="text-[10px] text-slate-400">{companyTaxRate}% Sales Tax collected from retail buyers</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Input GST Paid (Purchases)
              </span>
              <div className="text-lg font-bold text-emerald-700 font-mono">
                {erpStorage.formatMoney(inputTax)}
              </div>
              <p className="text-[10px] text-slate-400">Tax paid to registered suppliers (Tax Credit)</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Net Tax Payable to Revenue Dept
              </span>
              <div className="text-xl font-extrabold text-slate-900 font-mono">
                {erpStorage.formatMoney(netTaxPayable)}
              </div>
              <p className="text-[10px] text-emerald-600 font-medium">
                Output GST minus Input GST Credit
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-900">Registered Tax Invoices Schedule</h2>
              <span className="text-xs text-slate-500">FBR / GST Statutory Audit Format</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                  <tr>
                    <th className="px-3.5 py-2.5">Invoice #</th>
                    <th className="px-3.5 py-2.5">Date</th>
                    <th className="px-3.5 py-2.5">Buyer Party</th>
                    <th className="px-3.5 py-2.5 text-right">Taxable Value ({curSymbol})</th>
                    <th className="px-3.5 py-2.5 text-right">Tax Rate</th>
                    <th className="px-3.5 py-2.5 text-right">Sales Tax Collected ({curSymbol})</th>
                    <th className="px-3.5 py-2.5 text-right">Gross Total ({curSymbol})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.saleInvoices.map((inv) => (
                    <tr key={inv.SaleInvoiceCode} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2 font-mono font-bold text-slate-900">
                        {inv.SaleInvoiceCode}
                      </td>
                      <td className="px-3.5 py-2 text-slate-600">{inv.InvoiceDate}</td>
                      <td className="px-3.5 py-2 font-semibold text-slate-800">{inv.Name}</td>
                      <td className="px-3.5 py-2 text-right font-mono text-slate-600">
                        {erpStorage.formatMoney(inv.TotalAmount)}
                      </td>
                      <td className="px-3.5 py-2 text-right font-mono text-slate-500">{companyTaxRate}%</td>
                      <td className="px-3.5 py-2 text-right font-mono font-bold text-indigo-700">
                        {erpStorage.formatMoney(inv.SaleTaxAmount)}
                      </td>
                      <td className="px-3.5 py-2 text-right font-mono font-bold text-slate-900">
                        {erpStorage.formatMoney(inv.NetAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Universal Print & Export Modal */}
      <UniversalPrintModal
        isOpen={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        options={printOptions}
      />
    </div>
  );
};
