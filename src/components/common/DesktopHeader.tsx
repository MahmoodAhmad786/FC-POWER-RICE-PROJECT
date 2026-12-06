import React, { useState } from 'react';
import {
  Database,
  Calendar,
  Globe,
  RefreshCw,
  Sliders,
  Menu,
  PanelLeftClose,
  PanelLeft,
  ChevronRight,
  ChevronDown,
  FolderTree,
  Coins,
  Landmark,
  BookOpen,
  CreditCard,
  ShoppingCart,
  ShoppingBag,
  Boxes,
  Users,
  FileSpreadsheet,
  LayoutDashboard,
  Package,
  Tag,
  Layers,
  RotateCcw,
  ShieldCheck,
  KeyRound,
  UserCheck,
  TrendingUp,
  FileText,
  LayoutGrid,
  LogOut,
  ArrowRightLeft,
} from 'lucide-react';
import { erpStorage, SUPPORTED_CURRENCIES, ERPState } from '../../services/storageService';

interface DesktopHeaderProps {
  state: ERPState;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenControlAccounts: () => void;
  onOpenBackupDatabase?: () => void;
  onLogout?: () => void;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
}

export const DesktopHeader: React.FC<DesktopHeaderProps> = ({
  state,
  activeTab,
  setActiveTab,
  onOpenControlAccounts,
  onOpenBackupDatabase,
  onLogout,
  isCollapsed,
  setIsCollapsed,
  isMobileOpen,
  setIsMobileOpen,
}) => {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const currentUser = state.currentUser || erpStorage.getCurrentUser();
  const allUsers = state.users || erpStorage.getUsers();

  const handleCurrencyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    erpStorage.setCurrency(e.target.value);
  };

  const handleFiscalYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    erpStorage.setActiveFiscalYear(e.target.value);
  };

  const handleUserSelect = (userId: string) => {
    erpStorage.setCurrentUser(userId);
    setIsUserMenuOpen(false);
    setActiveTab('app_shortcuts');
  };

  // Module info for breadcrumb
  const getModuleMeta = (tab: string) => {
    switch (tab) {
      case 'app_shortcuts':
        return { section: 'Application Workspace', title: 'Module Form Shortcuts', icon: LayoutGrid };
      case 'dashboard':
        return { section: 'Core System', title: 'Executive Dashboard', icon: LayoutDashboard };
      case 'pos_entry':
        return { section: 'Sales & Distribution', title: 'POS Counter Entry (POS)', icon: ShoppingCart };
      case 'sale_invoice':
        return { section: 'Sales & Distribution', title: 'Sale Invoice (SINV)', icon: ShoppingCart };
      case 'sale_return':
        return { section: 'Sales & Distribution', title: 'Sale Return Note (SRTN)', icon: RotateCcw };
      case 'sales':
        return { section: 'Sales & Distribution', title: 'Sales & POS Invoicing', icon: ShoppingCart };
      case 'purchase_bill':
        return { section: 'Purchasing & Materials', title: 'Purchase Bill (PINV)', icon: ShoppingBag };
      case 'purchase_return':
        return { section: 'Purchasing & Materials', title: 'Purchase Return Note (PRTN)', icon: RotateCcw };
      case 'purchases':
        return { section: 'Purchasing & Materials', title: 'Purchasing & Bills', icon: ShoppingBag };
      case 'inventory':
        return { section: 'Inventory', title: 'Inventory Valuation & Stock Card', icon: Boxes };
      case 'stock_adjustment':
        return { section: 'Inventory', title: 'Stock Adjustment Voucher (STKA)', icon: ArrowRightLeft };
      case 'cash_receipt':
        return { section: 'Financial Accounting', title: 'Cash Receipt Voucher (CRV)', icon: Coins };
      case 'cash_payment':
        return { section: 'Financial Accounting', title: 'Cash Payment Voucher (CPV)', icon: Coins };
      case 'bank_receipt':
        return { section: 'Financial Accounting', title: 'Bank Receipt Voucher (BRV)', icon: Landmark };
      case 'bank_payment':
        return { section: 'Financial Accounting', title: 'Bank Payment Voucher (BPV)', icon: Landmark };
      case 'cashbook':
        return { section: 'Financial Accounting', title: 'Cash Book (CPV / CRV)', icon: Coins };
      case 'bankbook':
        return { section: 'Financial Accounting', title: 'Bank Book (BPV / BRV)', icon: Landmark };
      case 'journal':
        return { section: 'Financial Accounting', title: 'General Journal (JV)', icon: BookOpen };
      case 'cheques':
        return { section: 'Financial Accounting', title: 'Cheque Management (PDC)', icon: CreditCard };
      case 'coa':
        return { section: 'Financial Accounting', title: 'Chart of Accounts (01-001)', icon: FolderTree };
      case 'masters':
        return { section: 'Master Data', title: 'Master Forms & Configuration', icon: Sliders };
      case 'product_master':
        return { section: 'Master Data', title: 'Product & Item Master (SKUs)', icon: Package };
      case 'price_policy':
        return { section: 'Master Data', title: 'Price Policy Management', icon: Tag };
      case 'category_brand':
        return { section: 'Master Data', title: 'Category & Brand Master', icon: Layers };
      case 'form_summary_report':
        return { section: 'Reports & Statements', title: 'Form Summary Report', icon: FileSpreadsheet };
      case 'item_wise_report':
        return { section: 'Reports & Statements', title: 'Item Wise Detail & Summary', icon: Package };
      case 'account_wise_report':
        return { section: 'Reports & Statements', title: 'Account Wise Summary & Detail Report', icon: Users };
      case 'item_profit_report':
        return { section: 'Reports & Statements', title: 'Item Wise Profit Detail & Summary', icon: TrendingUp };
      case 'stock_register':
        return { section: 'Reports & Statements', title: 'Stock Register & Valuation Report', icon: Boxes };
      case 'item_ledger':
        return { section: 'Reports & Statements', title: 'Item Ledger (Stock Card Movement)', icon: FileText };
      case 'trial_balance':
        return { section: 'Reports & Statements', title: 'Trial Balance (6-Column)', icon: FileSpreadsheet };
      case 'general_ledger':
        return { section: 'Reports & Statements', title: 'General Ledger (GL)', icon: BookOpen };
      case 'receivables':
        return { section: 'Reports & Statements', title: 'Accounts Receivable (AR)', icon: Users };
      case 'payables':
        return { section: 'Reports & Statements', title: 'Accounts Payable (AP)', icon: ShoppingBag };
      case 'reports':
        return { section: 'Reports & Statements', title: 'Financial Statements (P&L, BS)', icon: FileSpreadsheet };
      case 'user_management':
        return { section: 'Administration & Security', title: 'User Roles & Form Permissions (RBAC)', icon: ShieldCheck };
      case 'sql_schema':
        return { section: 'System & Engine', title: 'SQL Anywhere 11 DDL Engine', icon: Database };
      case 'unpost':
        return { section: 'Audit & Rollback Engine', title: 'Un-Post Transactions & Entries', icon: RotateCcw };
      default:
        return { section: 'ERP', title: 'Overview', icon: LayoutDashboard };
    }
  };

  const currentMeta = getModuleMeta(activeTab);
  const CurrentIcon = currentMeta.icon;

  return (
    <header className="bg-slate-900 text-slate-100 border-b border-slate-800 select-none shadow-xs z-30 shrink-0">
      <div className="h-14 px-3 sm:px-4 flex items-center justify-between gap-2">
        {/* Left: Sidebar Toggle & Breadcrumb */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Mobile hamburger menu toggle */}
          <button
            onClick={() => setIsMobileOpen(!isMobileOpen)}
            className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Open Left ERP Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Desktop Left Sidebar Collapse Toggle */}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden md:flex items-center gap-1.5 p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            title={isCollapsed ? 'Expand ERP Sidebar' : 'Collapse ERP Sidebar'}
          >
            {isCollapsed ? (
              <PanelLeft className="w-4 h-4 text-emerald-400" />
            ) : (
              <PanelLeftClose className="w-4 h-4 text-slate-400" />
            )}
            <span className="text-[11px] font-medium text-slate-400 hidden xl:inline">
              {isCollapsed ? 'Menu' : 'Collapse'}
            </span>
          </button>

          <span className="hidden md:inline-block text-slate-700">|</span>

          {/* Active Module Breadcrumb */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1 rounded bg-slate-800 text-emerald-400 hidden sm:flex items-center justify-center shrink-0">
              <CurrentIcon className="w-3.5 h-3.5" />
            </div>
            <div className="flex items-center gap-1.5 text-xs truncate">
              <span className="text-slate-400 hidden sm:inline">{currentMeta.section}</span>
              <ChevronRight className="w-3 h-3 text-slate-600 hidden sm:inline" />
              <span className="font-semibold text-white truncate">{currentMeta.title}</span>
            </div>
          </div>
        </div>

        {/* Right: Global ERP System Bar */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Return to Module Form Shortcuts */}
          <button
            type="button"
            onClick={() => setActiveTab('app_shortcuts')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'app_shortcuts'
                ? 'bg-indigo-600 text-white border-indigo-500'
                : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
            }`}
            title="Open Module-Wise Application Form Shortcuts"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Form Shortcuts</span>
          </button>
          {/* Active Role & User Selector Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs transition-colors cursor-pointer"
              title="Switch user account & active role"
            >
              <div
                className={`w-5 h-5 rounded-full ${currentUser.avatarColor} text-white font-bold text-[10px] flex items-center justify-center shrink-0`}
              >
                {currentUser.username.slice(0, 2).toUpperCase()}
              </div>
              <div className="text-left hidden sm:block">
                <span className="font-semibold text-slate-200 block text-[11px] leading-tight">
                  {currentUser.role}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {isUserMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-64 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2 z-50 space-y-1">
                <div className="px-2.5 py-1.5 text-[11px] border-b border-slate-800 flex items-center justify-between">
                  <span className="font-bold text-slate-300">Switch Active Role</span>
                  <button
                    onClick={() => {
                      setActiveTab('user_management');
                      setIsUserMenuOpen(false);
                    }}
                    className="text-indigo-400 hover:text-indigo-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>RBAC</span>
                  </button>
                </div>

                <div className="max-h-60 overflow-y-auto space-y-1">
                  {allUsers.map((u) => {
                    const isSelected = u.id === currentUser.id;
                    return (
                      <button
                        key={u.id}
                        onClick={() => handleUserSelect(u.id)}
                        className={`w-full text-left p-2 rounded-lg flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-600 text-white font-semibold'
                            : 'hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`w-6 h-6 rounded-full ${u.avatarColor} text-white font-bold flex items-center justify-center text-[10px] shrink-0`}
                          >
                            {u.username.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] truncate">{u.fullName}</div>
                            <div className="text-[10px] text-slate-400 truncate">{u.role}</div>
                          </div>
                        </div>

                        {isSelected && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/40">
                            Active
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {onLogout && (
                  <div className="pt-1 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full p-2 rounded-lg flex items-center justify-center gap-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-950/60 hover:text-rose-200 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out to Logon Screen</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Fiscal Year Selector */}
          <div className="hidden md:flex items-center gap-1 bg-slate-800 px-2 py-1 rounded border border-slate-700 text-xs">
            <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-slate-400 font-medium hidden lg:inline">FY:</span>
            <select
              value={state.activeFiscalYear}
              onChange={handleFiscalYearChange}
              className="bg-transparent text-white font-semibold outline-none cursor-pointer text-xs"
            >
              {state.fiscalYears.map((fy) => (
                <option key={fy.year} value={fy.year} className="bg-slate-800 text-white">
                  {fy.year} {fy.status === '1' ? '(Active)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Currency Switcher */}
          <div className="hidden md:flex items-center gap-1 bg-slate-800 px-2 py-1 rounded border border-slate-700 text-xs">
            <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <select
              value={state.selectedCurrency}
              onChange={handleCurrencyChange}
              className="bg-transparent text-cyan-300 font-semibold outline-none cursor-pointer text-xs"
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code} className="bg-slate-800 text-white">
                  {cur.code} ({cur.symbol})
                </option>
              ))}
            </select>
          </div>

          {/* Manual Backup Database Trigger */}
          {onOpenBackupDatabase && erpStorage.hasMenuAccess('backup_database', currentUser) && (
            <button
              onClick={onOpenBackupDatabase}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 hover:bg-emerald-900 transition-colors text-xs font-medium cursor-pointer"
              title="Manual Backup Database - Export SQL Anywhere 11 Dump & Snapshots"
            >
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline font-semibold">Backup DB</span>
            </button>
          )}

          {/* Control Account Setup Button */}
          {erpStorage.hasMenuAccess('control_accounts', currentUser) && (
            <button
              onClick={onOpenControlAccounts}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-950 text-indigo-300 border border-indigo-700 hover:bg-indigo-900 transition-colors text-xs font-medium cursor-pointer"
              title="Configure default Control Accounts for automated posting"
            >
              <Sliders className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden lg:inline">Control A/c</span>
            </button>
          )}

          {/* Sign Out Button */}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 border border-slate-700 transition-colors text-xs font-medium cursor-pointer"
              title="Sign out and return to User Logon"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden xl:inline">Log Out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
