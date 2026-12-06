import React from 'react';
import {
  Wallet,
  Building2,
  TrendingUp,
  Percent,
  Package,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  CreditCard,
  Receipt,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  ChevronRight,
  ShoppingCart,
  DollarSign,
} from 'lucide-react';
import { erpStorage, ERPState } from '../../services/storageService';

interface DashboardProps {
  state: ERPState;
  onNavigate: (tab: string) => void;
}

export const DashboardOverview: React.FC<DashboardProps> = ({ state, onNavigate }) => {
  const metrics = erpStorage.getDashboardMetrics();

  // Low stock items
  const lowStockItems = state.items.filter(
    (item) => item.ReorderLevel && item.CurrentStock <= item.ReorderLevel
  );

  // Recent 5 sales
  const recentSales = state.saleInvoices.slice(0, 5);

  // Recent 5 vouchers (Ledger/Audit trail)
  const recentVouchers = [...state.vouchers]
    .sort((a, b) => new Date(b.VoucherDate).getTime() - new Date(a.VoucherDate).getTime())
    .slice(0, 6);

  // Pending cheques
  const pendingCheques = state.chequeReceipts.filter((c) => c.CHEQUE_STATUS !== 'Cleared');

  return (
    <div className="space-y-5 p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Welcome & Live Status Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Executive Management Dashboard</h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-800">
              Live Balance Sync
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            SQL Anywhere 11 Double-Entry General Ledger & Real-Time Perpetual Inventory
          </p>
        </div>

        {/* Action Shortcuts */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onNavigate('sales')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>New Sale POS</span>
          </button>
          <button
            onClick={() => onNavigate('purchases')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>New Purchase Bill</span>
          </button>
          <button
            onClick={() => onNavigate('cashbook')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Petty Cash Entry</span>
          </button>
          <button
            onClick={() => onNavigate('item_wise_report')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Package className="w-3.5 h-3.5 text-emerald-400" />
            <span>Item Summary</span>
          </button>
          <button
            onClick={() => onNavigate('account_wise_report')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-700 hover:bg-indigo-600 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5 text-indigo-200" />
            <span>Account Summary</span>
          </button>
        </div>
      </div>

      {/* Row 1: Real-Time Account Balances */}
      <div>
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
          Real-Time Account Balances (Chart of Accounts)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Cash in Hand */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Cash in Hand & Till</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-bold text-slate-900 tracking-tight">
                {erpStorage.formatMoney(metrics.cashBalance)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Petty Cash + Safe Vault</span>
              <button
                onClick={() => onNavigate('cashbook')}
                className="text-emerald-700 hover:underline font-medium cursor-pointer"
              >
                Cash Book →
              </button>
            </div>
          </div>

          {/* Bank Balances */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Total Bank Balances</span>
              <div className="w-8 h-8 rounded-lg bg-cyan-50 text-cyan-600 flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-bold text-slate-900 tracking-tight">
                {erpStorage.formatMoney(metrics.bankBalance)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>NCB + Standard Chartered</span>
              <button
                onClick={() => onNavigate('bankbook')}
                className="text-cyan-700 hover:underline font-medium cursor-pointer"
              >
                Bank Book →
              </button>
            </div>
          </div>

          {/* Accounts Receivable */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Accounts Receivable (Debtors)</span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-bold text-blue-950 tracking-tight">
                {erpStorage.formatMoney(metrics.receivables)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>From credit customers</span>
              <button
                onClick={() => onNavigate('coa')}
                className="text-blue-700 hover:underline font-medium cursor-pointer"
              >
                Customer Ledgers →
              </button>
            </div>
          </div>

          {/* Accounts Payable */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Accounts Payable (Creditors)</span>
              <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <ArrowDownRight className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-bold text-rose-950 tracking-tight">
                {erpStorage.formatMoney(metrics.payables)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Due to trade suppliers</span>
              <button
                onClick={() => onNavigate('purchases')}
                className="text-rose-700 hover:underline font-medium cursor-pointer"
              >
                Supplier Bills →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Real-Time Profit Margins & Stock Valuation */}
      <div>
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
          Profitability & Inventory Valuation
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Net Sales */}
          <div className="bg-slate-900 text-white p-4 rounded-xl border border-slate-800 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Net Sales Turnover</span>
              <span className="text-xs font-bold text-emerald-400">FY {state.activeFiscalYear}</span>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-bold text-white tracking-tight">
                {erpStorage.formatMoney(metrics.netSales)}
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-400 flex items-center justify-between">
              <span>Gross: {erpStorage.formatMoney(metrics.grossSales)}</span>
              <span>COGS: {erpStorage.formatMoney(metrics.cogs)}</span>
            </div>
          </div>

          {/* Gross Profit & Margin % */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Gross Profit Margin</span>
              <div className="flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-xs font-bold">
                <Percent className="w-3 h-3" />
                <span>{metrics.grossMarginPercent.toFixed(1)}%</span>
              </div>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-bold text-emerald-700 tracking-tight">
                {erpStorage.formatMoney(metrics.grossProfit)}
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              Net Sales minus Cost of Goods Sold
            </div>
          </div>

          {/* Net Profit & Margin % */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Net Profit Margin</span>
              <div className="flex items-center gap-1 text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded text-xs font-bold">
                <TrendingUp className="w-3 h-3" />
                <span>{metrics.netMarginPercent.toFixed(1)}%</span>
              </div>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-bold text-indigo-900 tracking-tight">
                {erpStorage.formatMoney(metrics.netProfit)}
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              Operating Overheads: {erpStorage.formatMoney(metrics.operatingExpenses)}
            </div>
          </div>

          {/* Inventory Valuation */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Inventory Stock Valuation</span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Package className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-bold text-slate-900 tracking-tight">
                {erpStorage.formatMoney(metrics.totalStockValuation)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>{metrics.totalStockUnits.toLocaleString()} units in stock</span>
              <button
                onClick={() => onNavigate('inventory')}
                className="text-amber-700 hover:underline font-medium cursor-pointer"
              >
                Stock Sheet →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Two Columns - Recent Invoices & Low Stock / Cheques */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Invoices & Automated Postings (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-600" />
              <h3 className="font-bold text-sm text-slate-900">Recent Sales Invoices & Ledger Status</h3>
            </div>
            <button
              onClick={() => onNavigate('sales')}
              className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
            >
              View All Sales
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-3.5 py-2.5">Invoice #</th>
                  <th className="px-3.5 py-2.5">Date</th>
                  <th className="px-3.5 py-2.5">Customer</th>
                  <th className="px-3.5 py-2.5">Type</th>
                  <th className="px-3.5 py-2.5 text-right">Net Amount</th>
                  <th className="px-3.5 py-2.5 text-center">Ledger Post</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentSales.map((inv) => (
                  <tr key={inv.SaleInvoiceCode} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3.5 py-2.5 font-mono font-bold text-slate-800">
                      {inv.SaleInvoiceCode}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{inv.InvoiceDate}</td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-800">{inv.Name}</td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold ${
                          inv.SalesType === 'Cash'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {inv.SalesType}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-bold text-slate-900">
                      {erpStorage.formatMoney(inv.NetAmount)}
                    </td>
                    <td className="px-3.5 py-2.5 text-center">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>Voucher {inv.VoucherID}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Low Stock Alerts & Outstanding Cheques */}
        <div className="space-y-4">
          {/* Low Stock Alerts */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <h3 className="font-bold text-sm text-slate-900">Low Stock Reorder Alerts</h3>
              </div>
              <span className="px-1.5 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800">
                {lowStockItems.length} items
              </span>
            </div>

            {lowStockItems.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">All product inventory is above reorder thresholds.</p>
            ) : (
              <div className="space-y-2">
                {lowStockItems.slice(0, 4).map((item) => (
                  <div
                    key={item.ItemCode}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-800">{item.ItemName}</div>
                      <div className="text-[11px] text-slate-500">
                        SKU: {item.ItemCode} • Min: {item.ReorderLevel} {item.MeasuringUnit}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded">
                        {item.CurrentStock} left
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending Cheques Alert */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-cyan-600" />
                <h3 className="font-bold text-sm text-slate-900">Inward Cheques Awaiting Clear</h3>
              </div>
              <button
                onClick={() => onNavigate('cheques')}
                className="text-xs font-semibold text-cyan-700 hover:underline cursor-pointer"
              >
                Clear Cheques
              </button>
            </div>

            {pendingCheques.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">No uncleared customer cheques in hand.</p>
            ) : (
              <div className="space-y-2">
                {pendingCheques.slice(0, 3).map((chq) => (
                  <div
                    key={chq.DOCUMENT_NO}
                    className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-xs flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold text-slate-800">{chq.NAME}</div>
                      <div className="text-[11px] text-slate-500">
                        {chq.BANK_NAME} • #{chq.CHEQUE_NO} (Due: {chq.CHEQUE_DATE})
                      </div>
                    </div>
                    <div className="text-right font-bold text-slate-900">
                      {erpStorage.formatMoney(chq.AMOUNT)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 4: Audit Trail - Recent General Ledger Entries */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-slate-700" />
            <h3 className="font-bold text-sm text-slate-900">
              Audit Trail & Automated Ledger Postings (saller.Voucher)
            </h3>
          </div>
          <button
            onClick={() => onNavigate('journal')}
            className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
          >
            Open Full General Journal →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-3 py-2">Voucher ID</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Cost Center (GroupCode)</th>
                <th className="px-3 py-2">Account Code & Title</th>
                <th className="px-3 py-2">Narration</th>
                <th className="px-3 py-2 text-right">Debit</th>
                <th className="px-3 py-2 text-right">Credit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentVouchers.map((v, i) => (
                <tr key={`${v.VoucherID}-${v.SeqNo}-${i}`} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono font-bold text-slate-800">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                      {v.VoucherID}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-slate-600">{v.VoucherDate}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {v.GroupCode ? (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-50 text-amber-900 border border-amber-200">
                        {v.GroupCode}
                        <span className="ml-1 text-slate-500 font-sans font-normal">
                          {state.costCentres.find((c) => c.GROUPCODE === v.GroupCode)?.GROUPNAME || ''}
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400 font-mono">-</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-mono text-slate-500 mr-1.5">{v.AccountCode}</span>
                    <span className="font-semibold text-slate-800">{v.AccountName}</span>
                  </td>
                  <td className="px-3 py-2 text-slate-600 truncate max-w-xs">{v.Narration}</td>
                  <td className="px-3 py-2 text-right font-medium text-emerald-700">
                    {v.Debit > 0 ? erpStorage.formatMoney(v.Debit) : '-'}
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-rose-700">
                    {v.Credit > 0 ? erpStorage.formatMoney(v.Credit) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
