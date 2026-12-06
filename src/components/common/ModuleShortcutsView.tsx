import React, { useState, useMemo } from 'react';
import {
  Coins,
  Landmark,
  BookOpen,
  CreditCard,
  FolderTree,
  Sliders,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Boxes,
  ArrowRightLeft,
  Package,
  Tag,
  Layers,
  ShieldCheck,
  Database,
  LayoutDashboard,
  Scale,
  Users,
  Building,
  FileText,
  Building2,
  TrendingUp,
  FileSpreadsheet,
  Search,
  X,
  ArrowUpRight,
  LogOut,
  Wrench,
  BarChart3,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';

export interface ModuleShortcutsViewProps {
  state: ERPState;
  onNavigate: (tab: string) => void;
  onOpenControlAccounts: () => void;
  onOpenBackupDatabase: () => void;
  onLogout: () => void;
}

interface FormShortcutItem {
  id: string;
  title: string;
  code: string;
  summary: string;
  metric?: string;
  icon: React.ComponentType<{ className?: string }>;
  isModalAction?: 'control_accounts' | 'backup_database';
}

interface ModuleGroupDefinition {
  id: 'accounts' | 'purchase' | 'sales' | 'inventory' | 'setup' | 'reports';
  title: string;
  subtitle: string;
  moduleIcon: React.ComponentType<{ className?: string }>;
  iconContainerClass: string;
  itemIconClass: string;
  forms: FormShortcutItem[];
}

export const ModuleShortcutsView: React.FC<ModuleShortcutsViewProps> = ({
  state,
  onNavigate,
  onOpenControlAccounts,
  onOpenBackupDatabase,
  onLogout,
}) => {
  const [selectedModuleFilter, setSelectedModuleFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const currentUser = state.currentUser || erpStorage.getCurrentUser();
  const canManageUsers = erpStorage.hasMenuAccess('user_management', currentUser);

  const pendingChequesCount = useMemo(
    () => state.chequeReceipts.filter((c) => c.CHEQUE_STATUS !== 'Cleared').length,
    [state.chequeReceipts]
  );

  // Master Module-Wise Application Form Directory
  // Covers all 6 core modules: Accounts, Purchase, Sales, Inventory, Setup / Maintain Forms, and Reports
  const allModules: ModuleGroupDefinition[] = useMemo(
    () => [
      {
        id: 'accounts',
        title: 'Accounts',
        subtitle: 'Cash & bank vouchers, journal entries, cheque clearing, chart of accounts, and posting audit',
        moduleIcon: Landmark,
        iconContainerClass: 'bg-indigo-50 text-indigo-700',
        itemIconClass: 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white',
        forms: [
          {
            id: 'cashbook',
            title: 'Cash Book Register',
            code: 'CBK',
            summary: 'Daily cash receipts, payments & Cost Center register',
            icon: Coins,
          },
          {
            id: 'bankbook',
            title: 'Bank Book Register',
            code: 'BBK',
            summary: 'Daily bank register with Cost Center & Cheque details',
            icon: Landmark,
          },
          {
            id: 'cash_receipt',
            title: 'Cash Receipt Voucher',
            code: 'CRV',
            summary: 'Customer cash receipts & counter inflows',
            icon: Coins,
          },
          {
            id: 'cash_payment',
            title: 'Cash Payment Voucher',
            code: 'CPV',
            summary: 'Supplier cash payments & petty expenses',
            icon: Coins,
          },
          {
            id: 'bank_receipt',
            title: 'Bank Receipt Voucher',
            code: 'BRV',
            summary: 'Direct bank deposits & inward transfers',
            icon: Landmark,
          },
          {
            id: 'bank_payment',
            title: 'Bank Payment Voucher',
            code: 'BPV',
            summary: 'Cheque disbursements & online transfers',
            icon: Landmark,
          },
          {
            id: 'journal',
            title: 'General Journal Voucher',
            code: 'JV',
            summary: 'Double-entry adjustments & accruals',
            metric: `${state.vouchers.length} Ledger Rows`,
            icon: BookOpen,
          },
          {
            id: 'cheques',
            title: 'Cheque Management',
            code: 'PDC',
            summary: 'Post-dated cheque realization & status',
            metric: `${pendingChequesCount} Pending`,
            icon: CreditCard,
          },
          {
            id: 'coa',
            title: 'Chart of Accounts',
            code: 'COA',
            summary: '3-level general ledger account hierarchy',
            metric: `${state.chartOfAccounts.length} Accounts`,
            icon: FolderTree,
          },
          {
            id: 'control_accounts',
            title: 'Control Accounts Setup',
            code: 'CONF',
            summary: 'Automated GL account mapping rules',
            icon: Sliders,
            isModalAction: 'control_accounts',
          },
          {
            id: 'unpost',
            title: 'Un-Post Entries (Audit)',
            code: 'UNP',
            summary: 'Reopen posted documents & rollback GL',
            icon: RotateCcw,
          },
        ],
      },
      {
        id: 'purchase',
        title: 'Purchase',
        subtitle: 'Supplier inward billing, freight landing cost, and vendor debit return notes',
        moduleIcon: ShoppingBag,
        iconContainerClass: 'bg-sky-50 text-sky-700',
        itemIconClass: 'bg-sky-50 text-sky-600 group-hover:bg-sky-600 group-hover:text-white',
        forms: [
          {
            id: 'purchase_bill',
            title: 'Purchase Bill',
            code: 'PINV',
            summary: 'Vendor purchase invoices & inward stock',
            metric: `${state.purchases.length} Bills`,
            icon: ShoppingBag,
          },
          {
            id: 'purchase_return',
            title: 'Purchase Return Note',
            code: 'PRTN',
            summary: 'Outward supplier returns & debit notes',
            metric: `${state.purchaseReturns.length} Returns`,
            icon: RotateCcw,
          },
        ],
      },
      {
        id: 'sales',
        title: 'Sales',
        subtitle:
          state.company?.TaxEnabled !== false
            ? 'Retail POS billing, credit tax invoicing, and customer inward return reversals'
            : 'Retail POS billing, credit invoicing, and customer inward return reversals',
        moduleIcon: ShoppingCart,
        iconContainerClass: 'bg-emerald-50 text-emerald-700',
        itemIconClass: 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white',
        forms: [
          {
            id: 'pos_entry',
            title: 'POS Counter Entry',
            code: 'POS',
            summary: 'Editable customer name & Cash / Bank / Both split tender',
            metric: `${state.saleInvoices.filter((s) => s.IsPOS || s.SaleInvoiceCode.startsWith('POS-')).length} POS`,
            icon: ShoppingCart,
          },
          {
            id: 'sale_invoice',
            title: 'Sale Invoice',
            code: 'SINV',
            summary: 'Standard & credit customer billing',
            metric: `${state.saleInvoices.length} Invoices`,
            icon: FileText,
          },
          {
            id: 'sale_return',
            title: 'Sale Return Note',
            code: 'SRTN',
            summary: 'Customer goods inward & credit notes',
            metric: `${state.saleReturns.length} Returns`,
            icon: RotateCcw,
          },
        ],
      },
      {
        id: 'inventory',
        title: 'Inventory',
        subtitle: 'Perpetual warehouse valuation, stock balances, and physical stock adjustment vouchers',
        moduleIcon: Boxes,
        iconContainerClass: 'bg-amber-50 text-amber-700',
        itemIconClass: 'bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white',
        forms: [
          {
            id: 'inventory',
            title: 'Inventory Valuation & Stock',
            code: 'STK',
            summary: 'Real-time SKU stock levels & cost value',
            metric: `${state.items.length} SKUs`,
            icon: Boxes,
          },
          {
            id: 'stock_adjustment',
            title: 'Stock Adjustment Voucher',
            code: 'STKA',
            summary: 'Post physical count additions & shrinkage',
            metric: `${state.stockAdjustments.length} Adjustments`,
            icon: ArrowRightLeft,
          },
        ],
      },
      {
        id: 'setup',
        title: 'Setup & Maintain Forms',
        subtitle: 'Master data catalogs, pricing policies, warehouses, user permissions, and database backup',
        moduleIcon: Wrench,
        iconContainerClass: 'bg-slate-100 text-slate-700',
        itemIconClass: 'bg-slate-100 text-slate-700 group-hover:bg-slate-800 group-hover:text-white',
        forms: [
          {
            id: 'product_master',
            title: 'Product & Item Master',
            code: 'ITEM',
            summary: 'Maintain SKU catalog, rates & reorder levels',
            metric: `${state.items.length} Items`,
            icon: Package,
          },
          {
            id: 'category_brand',
            title: 'Category & Brand Master',
            code: 'CAT',
            summary: 'Maintain product categories & brands',
            metric: `${state.categories.length} Cat / ${state.brands.length} Brands`,
            icon: Layers,
          },
          {
            id: 'price_policy',
            title: 'Price Policy Management',
            code: 'PRC',
            summary: 'Wholesale & retail customer rate tiers',
            metric: `${state.pricePolicies.length} Policies`,
            icon: Tag,
          },
          {
            id: 'masters',
            title: 'System Master Forms & Config',
            code: 'CFG',
            summary: 'Company, warehouses, voucher series & FY',
            metric: `${state.locations.length} Locations`,
            icon: Sliders,
          },
          {
            id: 'user_management',
            title: 'User Roles & Form Permissions',
            code: 'RBAC',
            summary: 'Maintain operator accounts & form rights',
            metric: `${state.users.length} Users`,
            icon: ShieldCheck,
          },
          {
            id: 'backup_database',
            title: 'Backup Database',
            code: 'BAK',
            summary: 'Export SQL Anywhere dump & JSON archive',
            icon: Database,
            isModalAction: 'backup_database',
          },
          {
            id: 'sql_schema',
            title: 'SQL Anywhere 11 Schema',
            code: 'DDL',
            summary: 'Inspect database tables, keys & triggers',
            icon: Database,
          },
          {
            id: 'dashboard',
            title: 'Executive KPI Dashboard',
            code: 'DASH',
            summary: 'Live cash, bank, receivable & stock KPIs',
            icon: LayoutDashboard,
          },
        ],
      },
      {
        id: 'reports',
        title: 'Reports',
        subtitle: 'Financial statements, general ledger, aging schedules, profit analysis, and stock registers',
        moduleIcon: BarChart3,
        iconContainerClass: 'bg-purple-50 text-purple-700',
        itemIconClass: 'bg-purple-50 text-purple-600 group-hover:bg-purple-600 group-hover:text-white',
        forms: [
          {
            id: 'trial_balance',
            title: 'Trial Balance (6-Column)',
            code: 'TB-6',
            summary: 'Opening, period movement & closing balances',
            icon: Scale,
          },
          {
            id: 'general_ledger',
            title: 'General Ledger (GL)',
            code: 'GL-3',
            summary: 'Account statement with running balance',
            icon: BookOpen,
          },
          {
            id: 'receivables',
            title: 'Accounts Receivable (AR)',
            code: 'AR',
            summary: 'Customer outstanding & collection aging',
            icon: Users,
          },
          {
            id: 'payables',
            title: 'Accounts Payable (AP)',
            code: 'AP',
            summary: 'Supplier balances & due payment schedule',
            icon: Building,
          },
          {
            id: 'reports',
            title: 'Financial Statements (P&L, BS)',
            code: 'FIN-STMT',
            icon: FileSpreadsheet,
            summary:
              state.company?.TaxEnabled !== false
                ? 'Profit & Loss, Balance Sheet & Tax summary'
                : 'Profit & Loss & Balance Sheet summary',
          },
          {
            id: 'form_summary_report',
            title: 'Form Summary Report',
            code: 'FRM-SUM',
            summary: 'Document register across sales & purchases',
            icon: FileText,
          },
          {
            id: 'account_wise_report',
            title: 'Account Wise Detail & Summary',
            code: 'ACC-RPT',
            summary: 'Party-wise item movement & group totals',
            icon: Building2,
          },
          {
            id: 'item_wise_report',
            title: 'Item Wise Detail & Summary',
            code: 'ITM-RPT',
            summary: 'SKU-wise sales, purchases & average rates',
            icon: Package,
          },
          {
            id: 'item_profit_report',
            title: 'Item Wise Profit Analysis',
            code: 'PRF-RPT',
            summary: 'Gross margin & historical cost per invoice',
            icon: TrendingUp,
          },
          {
            id: 'stock_register',
            title: 'Stock Register Report',
            code: 'STK-REG',
            summary: 'Opening, inward, outward & closing valuation',
            icon: Boxes,
          },
          {
            id: 'item_ledger',
            title: 'Item Ledger (Stock Card)',
            code: 'ITM-LDG',
            summary: 'Chronological SKU bin card movement',
            icon: FileText,
          },
        ],
      },
    ],
    [
      state.vouchers.length,
      pendingChequesCount,
      state.chartOfAccounts.length,
      state.purchases.length,
      state.purchaseReturns.length,
      state.saleInvoices.length,
      state.saleReturns.length,
      state.items.length,
      state.stockAdjustments.length,
      state.categories.length,
      state.brands.length,
      state.pricePolicies.length,
      state.locations.length,
      state.users.length,
    ]
  );

  // Filter strictly by logged-on user's authorized form rights
  const authorizedModules = useMemo(() => {
    return allModules
      .map((mod) => ({
        ...mod,
        forms: mod.forms.filter((f) => erpStorage.hasMenuAccess(f.id, currentUser)),
      }))
      .filter((mod) => mod.forms.length > 0);
  }, [allModules, currentUser, state.users]);

  const totalAuthorizedForms = useMemo(
    () => authorizedModules.reduce((acc, mod) => acc + mod.forms.length, 0),
    [authorizedModules]
  );

  // Apply interactive module tab filter & search filter
  const visibleModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return authorizedModules
      .filter((mod) => selectedModuleFilter === 'all' || mod.id === selectedModuleFilter)
      .map((mod) => ({
        ...mod,
        forms: q
          ? mod.forms.filter(
              (f) =>
                f.title.toLowerCase().includes(q) ||
                f.code.toLowerCase().includes(q) ||
                f.summary.toLowerCase().includes(q)
            )
          : mod.forms,
      }))
      .filter((mod) => mod.forms.length > 0);
  }, [authorizedModules, selectedModuleFilter, searchQuery]);

  const handleOpenForm = (form: FormShortcutItem) => {
    if (form.isModalAction === 'control_accounts') {
      onOpenControlAccounts();
      return;
    }
    if (form.isModalAction === 'backup_database') {
      onOpenBackupDatabase();
      return;
    }
    onNavigate(form.id);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Logged-On User Context & Workspace Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <div
            className={`w-11 h-11 rounded-xl ${currentUser.avatarColor} text-white font-bold text-sm flex items-center justify-center shrink-0`}
          >
            {currentUser.username.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight truncate">
              Application Module Shortcuts
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-1">
              <span className="font-semibold text-slate-800">{currentUser.fullName}</span>
              <span aria-hidden="true">·</span>
              <span>{currentUser.role}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {totalAuthorizedForms} Authorized {totalAuthorizedForms === 1 ? 'Form' : 'Forms'} across{' '}
                {authorizedModules.length} {authorizedModules.length === 1 ? 'Module' : 'Modules'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">FY {state.activeFiscalYear}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canManageUsers && (
            <button
              type="button"
              onClick={() => onNavigate('user_management')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
              <span>User Form Rights</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch User / Log Out</span>
          </button>
        </div>
      </section>

      {/* Interactive Module Filter Bar & Search */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Segmented Module Filter Buttons (Only showing modules user has rights to) */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/75 rounded-lg overflow-x-auto">
          <button
            type="button"
            onClick={() => setSelectedModuleFilter('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedModuleFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Modules ({totalAuthorizedForms})
          </button>
          {authorizedModules.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => setSelectedModuleFilter(mod.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                selectedModuleFilter === mod.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mod.title} ({mod.forms.length})
            </button>
          ))}
        </div>

        {/* Instant Form Search */}
        <div className="relative w-full md:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Find form by name or code..."
            className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Clear form search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      {/* Module-Wise Form Shortcut Sections */}
      {authorizedModules.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-base font-bold text-slate-900">No Authorized Forms Assigned</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Your user profile ({currentUser.username}) currently has no form rights enabled. Sign in as System Administrator to grant module permissions.
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Return to Logon Screen</span>
          </button>
        </section>
      ) : visibleModules.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-bold text-slate-900">
            No authorized forms match "{searchQuery}"
          </p>
          <p className="text-xs text-slate-500">
            Try clearing the search query or switching to All Modules.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedModuleFilter('all');
            }}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Reset Filter
          </button>
        </section>
      ) : (
        <div className="space-y-8">
          {visibleModules.map((mod) => {
            const ModuleIcon = mod.moduleIcon;
            return (
              <section key={mod.id} className="space-y-3.5">
                {/* Module Header */}
                <div className="flex items-end justify-between gap-4 pb-2.5 border-b border-slate-200">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${mod.iconContainerClass}`}
                    >
                      <ModuleIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-slate-900 tracking-tight">
                        {mod.title}
                      </h2>
                      <p className="text-xs text-slate-500 truncate">{mod.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
                    {mod.forms.length} {mod.forms.length === 1 ? 'form' : 'forms'}
                  </span>
                </div>

                {/* Form Shortcut Buttons Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {mod.forms.map((form) => {
                    const FormIcon = form.icon;
                    return (
                      <button
                        key={form.id}
                        type="button"
                        onClick={() => handleOpenForm(form)}
                        className="group bg-white hover:bg-slate-50/80 border border-slate-200 hover:border-indigo-400 rounded-xl p-4 text-left transition-colors duration-150 flex items-start gap-3.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                      >
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors duration-150 ${mod.itemIconClass}`}
                        >
                          <FormIcon className="w-5 h-5" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 group-hover:text-indigo-700 transition-colors leading-snug truncate">
                              {form.title}
                            </span>
                            <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </div>

                          <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                            {form.summary}
                          </p>

                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono tabular-nums mt-2">
                            <span className="text-slate-600 font-medium">{form.code}</span>
                            {form.metric && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{form.metric}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
