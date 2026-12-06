import React, { useState, useMemo } from 'react';
import {
  LayoutDashboard,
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
  Database,
  Sliders,
  ChevronRight,
  ChevronDown,
  Search,
  X,
  Store,
  PanelLeftClose,
  PanelLeft,
  Calendar,
  Globe,
  RefreshCw,
  Layers,
  FileText,
  Building2,
  CheckCircle2,
  Scale,
  Building,
  Package,
  Tag,
  RotateCcw,
  Receipt,
  Truck,
  ShieldCheck,
  KeyRound,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  LayoutGrid,
  ArrowRightLeft,
  LogOut,
} from 'lucide-react';
import { ERPState, erpStorage, SUPPORTED_CURRENCIES } from '../../services/storageService';
import { ERPUser } from '../../types/auth';

export interface LeftSidebarMenuProps {
  state: ERPState;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
  onOpenControlAccounts: () => void;
  onOpenBackupDatabase?: () => void;
  onLogout?: () => void;
}

export interface MenuItem {
  id: string;
  label: string;
  shortLabel?: string;
  code: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeType?: 'default' | 'emerald' | 'amber' | 'blue' | 'purple' | 'indigo';
  description?: string;
  isAction?: boolean;
}

export interface MenuSection {
  title: string;
  code: string;
  items: MenuItem[];
}

export const LeftSidebarMenu: React.FC<LeftSidebarMenuProps> = ({
  state,
  activeTab,
  setActiveTab,
  isCollapsed,
  setIsCollapsed,
  isMobileOpen,
  setIsMobileOpen,
  onOpenControlAccounts,
  onOpenBackupDatabase,
  onLogout,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [isUserSwitcherOpen, setIsUserSwitcherOpen] = useState(false);

  const currentUser = state.currentUser || erpStorage.getCurrentUser();
  const allUsers = state.users || erpStorage.getUsers();

  // Pending cheques count
  const pendingChequesCount = useMemo(() => {
    return state.chequeReceipts.filter((c) => c.CHEQUE_STATUS !== 'Cleared').length;
  }, [state.chequeReceipts]);

  // Master ERP Menu Definition with EVERY FORM SEPARATED
  const allMenuSections: MenuSection[] = useMemo(
    () => [
      {
        title: 'Core System',
        code: 'CORE',
        items: [
          {
            id: 'app_shortcuts',
            label: 'Application Form Shortcuts',
            shortLabel: 'Form Shortcuts',
            code: 'HOME',
            icon: LayoutGrid,
            badge: 'Modules',
            badgeType: 'indigo',
            description: 'Module-wise form launchpad filtered by user rights',
          },
          {
            id: 'dashboard',
            label: 'Executive Dashboard',
            shortLabel: 'Dashboard',
            code: 'DASH',
            icon: LayoutDashboard,
            badge: 'Live',
            badgeType: 'emerald',
            description: 'Financial & Operational KPIs',
          },
        ],
      },
      {
        title: 'Sales & Distribution (SD)',
        code: 'SD',
        items: [
          {
            id: 'pos_entry',
            label: 'POS Counter Entry',
            shortLabel: 'POS Entry',
            code: 'POS',
            icon: Receipt,
            badge: `${state.saleInvoices.filter((s) => s.IsPOS || s.SaleInvoiceCode.startsWith('POS-')).length} POS`,
            badgeType: 'emerald',
            description: 'POS Counter Billing (Customer Name & Cash/Bank/Both)',
          },
          {
            id: 'sale_invoice',
            label: 'Sale Invoice',
            shortLabel: 'Sale Invoice',
            code: 'SINV',
            icon: ShoppingCart,
            badge: `${state.saleInvoices.length} Invoices`,
            badgeType: 'emerald',
            description: 'Customer Counter POS & Credit Invoices',
          },
          {
            id: 'sale_return',
            label: 'Sale Return Note',
            shortLabel: 'Sale Return',
            code: 'SRTN',
            icon: RotateCcw,
            badge: `${state.saleReturns.length} Returns`,
            badgeType: 'amber',
            description: 'Customer Goods Inward & Credit Reversal Notes',
          },
        ],
      },
      {
        title: 'Materials Management (MM)',
        code: 'MM',
        items: [
          {
            id: 'purchase_bill',
            label: 'Purchase Bill',
            shortLabel: 'Purchase Bill',
            code: 'PINV',
            icon: ShoppingBag,
            badge: `${state.purchases.length} Bills`,
            badgeType: 'blue',
            description: 'Vendor Invoices, Receiving & Freight Costing',
          },
          {
            id: 'purchase_return',
            label: 'Purchase Return Note',
            shortLabel: 'Purchase Return',
            code: 'PRTN',
            icon: RotateCcw,
            badge: `${state.purchaseReturns.length} Returns`,
            badgeType: 'purple',
            description: 'Vendor Outward Reversals & Debit Notes',
          },
          {
            id: 'inventory',
            label: 'Inventory Valuation & Stock Card',
            shortLabel: 'Inventory',
            code: 'STK',
            icon: Boxes,
            badge: 'Perpetual',
            badgeType: 'indigo',
            description: 'Perpetual Stock Balances & Cost Valuation',
          },
          {
            id: 'stock_adjustment',
            label: 'Stock Adjustment Voucher',
            shortLabel: 'Stock Adjust',
            code: 'STKA',
            icon: ArrowRightLeft,
            badge: `${state.stockAdjustments.length} Vouchers`,
            badgeType: 'amber',
            description: 'Physical Audit Additions & Shrinkage Entries',
          },
        ],
      },
      {
        title: 'Financial Accounting (FI)',
        code: 'FI',
        items: [
          {
            id: 'cashbook',
            label: 'Cash Book Register',
            shortLabel: 'Cash Book',
            code: 'CBK',
            icon: Coins,
            badge: 'Daily Book',
            badgeType: 'emerald',
            description: 'Daily Cash Receipts, Payments & Running Balance',
          },
          {
            id: 'bankbook',
            label: 'Bank Book Register',
            shortLabel: 'Bank Book',
            code: 'BBK',
            icon: Landmark,
            badge: 'Cheque Book',
            badgeType: 'indigo',
            description: 'Daily Bank Receipts, Payments, Cheques & Cost Centers',
          },
          {
            id: 'cash_receipt',
            label: 'Cash Receipt Voucher',
            shortLabel: 'Cash Receipt (CRV)',
            code: 'CRV',
            icon: Coins,
            badge: 'Inflow',
            badgeType: 'emerald',
            description: 'Cash Collections from Customers & Other Inflows',
          },
          {
            id: 'cash_payment',
            label: 'Cash Payment Voucher',
            shortLabel: 'Cash Payment (CPV)',
            code: 'CPV',
            icon: Coins,
            badge: 'Disburse',
            badgeType: 'amber',
            description: 'Cash Disbursements to Vendors & Expenses',
          },
          {
            id: 'bank_receipt',
            label: 'Bank Receipt Voucher',
            shortLabel: 'Bank Receipt (BRV)',
            code: 'BRV',
            icon: Landmark,
            badge: 'Deposit',
            badgeType: 'indigo',
            description: 'Direct Bank Deposits & Electronic Transfers Inward',
          },
          {
            id: 'bank_payment',
            label: 'Bank Payment Voucher',
            shortLabel: 'Bank Payment (BPV)',
            code: 'BPV',
            icon: Landmark,
            badge: 'Online/Cheque',
            badgeType: 'blue',
            description: 'Cheques Issued & Electronic Bank Transfers Outward',
          },
          {
            id: 'journal',
            label: 'General Journal Voucher',
            shortLabel: 'Journal (JV)',
            code: 'JV',
            icon: BookOpen,
            badge: 'Double-Entry',
            badgeType: 'purple',
            description: 'Adjusting, Accrual & Multi-Leg Double Entries',
          },
          {
            id: 'cheques',
            label: 'Cheque Management',
            shortLabel: 'Cheques (PDC)',
            code: 'PDC',
            icon: CreditCard,
            badge: pendingChequesCount > 0 ? `${pendingChequesCount} In-Hand` : 'Cleared',
            badgeType: pendingChequesCount > 0 ? 'amber' : 'default',
            description: 'Post-Dated Cheques Clearing & Bounced Status',
          },
          {
            id: 'coa',
            label: 'Chart of Accounts',
            shortLabel: 'COA Tree',
            code: '01-001',
            icon: FolderTree,
            badge: '3-Level',
            badgeType: 'blue',
            description: '3-Level Account Hierarchy & General Ledger Heads',
          },
          {
            id: 'control_accounts',
            label: 'Control Accounts Setup',
            shortLabel: 'Control A/c',
            code: 'CONF',
            icon: Sliders,
            badge: 'GL Rules',
            badgeType: 'purple',
            description: 'Automated Posting Mappings for System Vouchers',
            isAction: true,
          },
          {
            id: 'unpost',
            label: 'Un-Post Entries (Audit)',
            shortLabel: 'Un-Post Form',
            code: 'UNP',
            icon: RotateCcw,
            badge: 'Audit & Edit',
            badgeType: 'amber',
            description: 'Unpost entries, purge system GL vouchers & reopen for edit',
          },
        ],
      },
      {
        title: 'Master Data (MDM)',
        code: 'MDM',
        items: [
          {
            id: 'product_master',
            label: 'Product & Item Master',
            shortLabel: 'Item Master',
            code: 'ITEM',
            icon: Package,
            badge: `${state.items.length} SKUs`,
            badgeType: 'emerald',
            description: 'SKU Catalog, Stock Thresholds, Purchase & Sale Rates',
          },
          {
            id: 'price_policy',
            label: 'Price Policy Management',
            shortLabel: 'Price Policy',
            code: 'PRC',
            icon: Tag,
            badge: `${state.pricePolicies.length} Policies`,
            badgeType: 'purple',
            description: 'Wholesale & Retail Margin Rate Matrix',
          },
          {
            id: 'category_brand',
            label: 'Category & Brand Master',
            shortLabel: 'Cat & Brand',
            code: 'CAT',
            icon: Layers,
            badge: `${state.categories.length}/${state.brands.length}`,
            badgeType: 'blue',
            description: 'Item Categories, Brands & Groupings',
          },
          {
            id: 'masters',
            label: 'Master Forms & Configuration',
            shortLabel: 'System Config',
            code: 'CFG',
            icon: Sliders,
            badge: 'System',
            badgeType: 'indigo',
            description: 'Vouchers, Warehouses, Fiscal Years & Cost Centers',
          },
        ],
      },
      {
        title: 'Reports & Statements (RPT)',
        code: 'RPT',
        items: [
          {
            id: 'trial_balance',
            label: 'Trial Balance (6-Column)',
            shortLabel: 'Trial Balance',
            code: 'TB-6',
            icon: Scale,
            badge: 'Level 3',
            badgeType: 'blue',
            description: 'Opening, Current Movement & Closing Balances with Drilldown',
          },
          {
            id: 'general_ledger',
            label: 'General Ledger (GL)',
            shortLabel: 'General Ledger',
            code: 'GL-3',
            icon: BookOpen,
            badge: 'Running Bal',
            badgeType: 'indigo',
            description: 'Chronological Ledger Account Statements & Running Balance',
          },
          {
            id: 'receivables',
            label: 'Accounts Receivable (AR)',
            shortLabel: 'Receivables (AR)',
            code: 'AR',
            icon: Users,
            badge: 'Customers',
            badgeType: 'emerald',
            description: 'Customer Outstanding Aging & Collections Schedule',
          },
          {
            id: 'payables',
            label: 'Accounts Payable (AP)',
            shortLabel: 'Payables (AP)',
            code: 'AP',
            icon: Building,
            badge: 'Vendors',
            badgeType: 'amber',
            description: 'Vendor Outstanding Aging & Payment Due Schedule',
          },
          {
            id: 'form_summary_report',
            label: 'Form Summary Report',
            shortLabel: 'Form Summary',
            code: 'FRM-SUM',
            icon: FileText,
            badge: 'All Forms',
            badgeType: 'purple',
            description: 'Sales, Purchases, Returns & Stock Adjustments with Printing',
          },
          {
            id: 'item_wise_report',
            label: 'Item Wise Detail & Summary',
            shortLabel: 'Item Summary',
            code: 'ITM-RPT',
            icon: Package,
            badge: `${state.items.length} SKUs`,
            badgeType: 'emerald',
            description: 'Item-level sales, purchases & returns detail & summary with average rates',
          },
          {
            id: 'account_wise_report',
            label: 'Account Wise Summary & Detail',
            shortLabel: 'Account Summary',
            code: 'ACC-RPT',
            icon: Building2,
            badge: 'Group Totals',
            badgeType: 'indigo',
            description: 'Account/Party wise items, quantities, and totals grouped on Account ID',
          },
          {
            id: 'item_profit_report',
            label: 'Item Wise Profit Analysis',
            shortLabel: 'Item Profit',
            code: 'PRF-RPT',
            icon: TrendingUp,
            badge: 'Profit & Margin',
            badgeType: 'emerald',
            description: 'Item-level sales profit analysis with historical average purchase rate on invoice date',
          },
          {
            id: 'stock_register',
            label: 'Stock Register & Valuation',
            shortLabel: 'Stock Register',
            code: 'STK-REG',
            icon: Boxes,
            badge: 'Perpetual',
            badgeType: 'emerald',
            description: 'Warehouse & Item wise opening, inwards, outwards, and closing stock valuation summary',
          },
          {
            id: 'item_ledger',
            label: 'Item Ledger (Stock Card)',
            shortLabel: 'Item Ledger',
            code: 'ITM-LDG',
            icon: FileText,
            badge: 'Bin Card',
            badgeType: 'indigo',
            description: 'Chronological item-level stock movement card with running balance and transaction value',
          },
          {
            id: 'reports',
            label: 'Financial Statements (P&L, BS)',
            shortLabel: 'Statements',
            code: 'FIN-STMT',
            icon: FileSpreadsheet,
            description:
              state.company?.TaxEnabled !== false
                ? 'Balance Sheet, Profit & Loss and GST Tax Reports'
                : 'Balance Sheet and Profit & Loss Statements',
          },
        ],
      },
      {
        title: 'Administration & Security (SYS)',
        code: 'SYS',
        items: [
          {
            id: 'user_management',
            label: 'User Roles & Form Permissions',
            shortLabel: 'Users & RBAC',
            code: 'RBAC',
            icon: ShieldCheck,
            badge: 'Role Security',
            badgeType: 'emerald',
            description: 'Configure Role-Based Access Control and Form-Level Access',
          },
          {
            id: 'sql_schema',
            label: 'SQL Anywhere 11 Engine DDL',
            shortLabel: 'SQL Schema',
            code: 'DDL',
            icon: Database,
            badge: 'Sybase SA11',
            badgeType: 'emerald',
            description: 'Sybase SA11 Database Schema, Triggers & Foreign Keys',
          },
          {
            id: 'backup_database',
            label: 'Backup Database (Export SQL/JSON)',
            shortLabel: 'Backup DB',
            code: 'BAK',
            icon: Database,
            badge: 'Export',
            badgeType: 'emerald',
            description: 'Export live SQL Anywhere 11 data dump and JSON snapshots for off-site disaster recovery',
            isAction: true,
          },
        ],
      },
    ],
    [
      state.chequeReceipts,
      state.saleInvoices.length,
      state.saleReturns.length,
      state.purchases.length,
      state.purchaseReturns.length,
      state.items.length,
      state.stockAdjustments.length,
      state.pricePolicies.length,
      state.categories.length,
      state.brands.length,
      pendingChequesCount,
    ]
  );

  // Role-Based Menu Filtering:
  // Conditionally filter navigation items based on currently logged-in user's role and allowed forms!
  const roleFilteredSections: MenuSection[] = useMemo(() => {
    return allMenuSections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => erpStorage.hasMenuAccess(item.id, currentUser)),
      }))
      .filter((section) => section.items.length > 0);
  }, [allMenuSections, currentUser, state.users]);

  // Search Filter applied on top of role-filtered sections
  const filteredSections: MenuSection[] = useMemo(() => {
    if (!searchQuery.trim()) return roleFilteredSections;
    const q = searchQuery.toLowerCase();

    return roleFilteredSections
      .map((section) => ({
        ...section,
        items: section.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.code.toLowerCase().includes(q) ||
            (item.description && item.description.toLowerCase().includes(q)) ||
            (item.shortLabel && item.shortLabel.toLowerCase().includes(q))
        ),
      }))
      .filter((section) => section.items.length > 0);
  }, [roleFilteredSections, searchQuery]);

  const toggleSection = (code: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  const handleItemClick = (item: MenuItem) => {
    if (item.isAction) {
      if (item.id === 'control_accounts') {
        onOpenControlAccounts();
      } else if (item.id === 'backup_database') {
        onOpenBackupDatabase?.();
      }
    } else {
      setActiveTab(item.id);
    }
    // Auto-close on mobile
    if (isMobileOpen) {
      setIsMobileOpen(false);
    }
  };

  const handleSwitchUser = (userId: string) => {
    erpStorage.setCurrentUser(userId);
    setIsUserSwitcherOpen(false);
    setActiveTab('app_shortcuts');
  };

  const getBadgeClass = (type?: string) => {
    switch (type) {
      case 'emerald':
        return 'bg-emerald-950 text-emerald-300 border border-emerald-800';
      case 'amber':
        return 'bg-amber-950 text-amber-300 border border-amber-800';
      case 'blue':
        return 'bg-sky-950 text-sky-300 border border-sky-800';
      case 'purple':
        return 'bg-purple-950 text-purple-300 border border-purple-800';
      case 'indigo':
        return 'bg-indigo-950 text-indigo-300 border border-indigo-800';
      default:
        return 'bg-slate-800 text-slate-300 border border-slate-700';
    }
  };

  const isItemActive = (itemId: string) => {
    if (activeTab === itemId) return true;
    if (itemId === 'sale_invoice' && activeTab === 'sales') return true;
    if (itemId === 'purchase_bill' && activeTab === 'purchases') return true;
    return false;
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          className="fixed inset-0 bg-slate-950/70 z-40 md:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`
          fixed md:relative top-0 bottom-0 left-0 z-40
          bg-slate-900 border-r border-slate-800 text-slate-200
          flex flex-col transition-all duration-200 ease-in-out select-none
          ${isCollapsed ? 'w-16' : 'w-72'}
          ${isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
      >
        {/* Sidebar Header / Brand */}
        <div className="h-14 px-3 flex items-center justify-between border-b border-slate-800 shrink-0">
          {!isCollapsed ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm shadow-md shrink-0">
                <Store className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-xs text-white tracking-wide truncate">
                  {state.company?.Name || 'APEX MART'}
                </h1>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  <span className="font-medium text-emerald-400">Sybase SA11</span>
                  <span>•</span>
                  <span>v2.4</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full flex justify-center">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm shadow-md">
                <Store className="w-4 h-4" />
              </div>
            </div>
          )}

          {/* Mobile close button */}
          <button
            onClick={() => setIsMobileOpen(false)}
            className="md:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current User Role Access Banner (When not collapsed) */}
        {!isCollapsed && (
          <div className="px-3 pt-2 pb-1 border-b border-slate-800/80 bg-slate-950/40">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
              <span className="flex items-center gap-1 font-semibold text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
                <span>Role-Based Menu</span>
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-300 border border-indigo-800 font-mono">
                {currentUser.isSystemAdmin ? 'Full Access' : `${roleFilteredSections.reduce((s, sec) => s + sec.items.length, 0)} Forms`}
              </span>
            </div>
          </div>
        )}

        {/* Search Bar (Only when expanded) */}
        {!isCollapsed && (
          <div className="p-2 border-b border-slate-800/80 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search authorized forms..."
                className="w-full pl-8 pr-7 py-1.5 bg-slate-950/80 border border-slate-800 rounded-md text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-2 text-slate-500 hover:text-slate-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-2 space-y-3 scrollbar-thin">
          {filteredSections.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500">
              {searchQuery ? (
                <>No matching forms found in authorized modules</>
              ) : (
                <div className="space-y-1">
                  <p className="font-semibold text-slate-400">No forms assigned</p>
                  <p className="text-[11px]">This role has no authorized menu forms.</p>
                </div>
              )}
            </div>
          ) : (
            filteredSections.map((section) => {
              const isSectionCollapsed = collapsedSections[section.code] && !searchQuery;

              return (
                <div key={section.code} className="space-y-0.5">
                  {/* Section Title */}
                  {!isCollapsed ? (
                    <button
                      onClick={() => toggleSection(section.code)}
                      className="w-full px-2 py-1 flex items-center justify-between text-[11px] font-semibold tracking-wider text-slate-400 hover:text-slate-200 transition-colors uppercase group"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 font-mono text-[10px]">[{section.code}]</span>
                        <span>{section.title}</span>
                      </div>
                      <ChevronDown
                        className={`w-3 h-3 text-slate-500 group-hover:text-slate-300 transition-transform ${
                          isSectionCollapsed ? '-rotate-90' : ''
                        }`}
                      />
                    </button>
                  ) : (
                    <div className="h-px bg-slate-800 my-1 mx-2" title={section.title} />
                  )}

                  {/* Section Items */}
                  {!isSectionCollapsed && (
                    <div className="space-y-0.5">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = isItemActive(item.id);

                        return (
                          <button
                            key={item.id}
                            onClick={() => handleItemClick(item)}
                            title={isCollapsed ? `${item.label} (${item.code})` : undefined}
                            className={`
                              w-full text-left rounded-lg transition-all relative group flex items-center
                              ${isCollapsed ? 'p-2 justify-center' : 'px-2.5 py-1.5 gap-2.5'}
                              ${
                                isActive
                                  ? 'bg-indigo-600 text-white font-medium shadow-xs'
                                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                              }
                            `}
                          >
                            {/* Icon */}
                            <Icon
                              className={`
                                shrink-0 transition-colors
                                ${isCollapsed ? 'w-5 h-5' : 'w-4 h-4'}
                                ${
                                  isActive
                                    ? 'text-white'
                                    : 'text-slate-400 group-hover:text-indigo-400'
                                }
                              `}
                            />

                            {/* Label & Details (Expanded) */}
                            {!isCollapsed && (
                              <div className="flex-1 min-w-0 flex items-center justify-between gap-1">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs truncate">{item.label}</span>
                                    <span
                                      className={`
                                        text-[9px] font-mono px-1 rounded
                                        ${isActive ? 'bg-indigo-700/60 text-indigo-100' : 'text-slate-500 bg-slate-800/80'}
                                      `}
                                    >
                                      {item.code}
                                    </span>
                                  </div>
                                </div>

                                {item.badge && (
                                  <span
                                    className={`
                                      px-1.5 py-0.2 text-[9px] font-medium font-mono rounded whitespace-nowrap shrink-0
                                      ${getBadgeClass(item.badgeType)}
                                    `}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Collapsed Mode Active Dot */}
                            {isCollapsed && isActive && (
                              <span className="absolute right-1 top-1 w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* User Profile Card & Role Switcher at Bottom */}
        <div className="border-t border-slate-800 bg-slate-950/90 text-xs shrink-0 relative">
          {!isCollapsed ? (
            <div className="p-2.5">
              {/* Active User Card with Switch Button */}
              <div
                onClick={() => setIsUserSwitcherOpen(!isUserSwitcherOpen)}
                className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors cursor-pointer flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-full ${currentUser.avatarColor} text-white font-bold flex items-center justify-center text-[11px] shrink-0 shadow-xs`}
                  >
                    {currentUser.username.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-white text-[11px] truncate flex items-center gap-1">
                      <span>{currentUser.fullName}</span>
                    </div>
                    <div className="text-[10px] text-indigo-400 font-medium truncate flex items-center gap-1">
                      <span>{currentUser.role}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] text-slate-400 font-mono">Switch</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                      isUserSwitcherOpen ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </div>

              {/* User Switcher Dropdown Modal / Popover */}
              {isUserSwitcherOpen && (
                <div className="absolute bottom-full left-2 right-2 mb-2 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2 z-50 space-y-1 max-h-72 overflow-y-auto">
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 flex items-center justify-between">
                    <span>Select User Role</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveTab('user_management');
                        setIsUserSwitcherOpen(false);
                      }}
                      className="text-indigo-400 hover:text-indigo-300 font-medium text-[10px]"
                    >
                      Manage RBAC
                    </button>
                  </div>
                  {allUsers.map((u) => {
                    const isSelected = u.id === currentUser.id;
                    return (
                      <button
                        key={u.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSwitchUser(u.id);
                        }}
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

                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
                      </button>
                    );
                  })}

                  {onLogout && (
                    <div className="pt-1 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsUserSwitcherOpen(false);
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

              {/* System Metadata Footer */}
              <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-amber-400" />
                  <span>FY {state.activeFiscalYear}</span>
                </span>
                <span className="flex items-center gap-1 font-mono">
                  <Globe className="w-3 h-3 text-cyan-400" />
                  <span>{state.selectedCurrency}</span>
                </span>
                <span className="text-emerald-400 font-mono">SA11: ONLINE</span>
              </div>
            </div>
          ) : (
            <div className="p-2 flex flex-col items-center gap-2">
              <button
                onClick={() => setIsUserSwitcherOpen(!isUserSwitcherOpen)}
                className={`w-8 h-8 rounded-full ${currentUser.avatarColor} text-white font-bold flex items-center justify-center text-xs shadow-xs hover:ring-2 hover:ring-indigo-400 cursor-pointer`}
                title={`${currentUser.fullName} (${currentUser.role})`}
              >
                {currentUser.username.slice(0, 2).toUpperCase()}
              </button>
              <div
                className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"
                title="SQL Anywhere 11: ONLINE"
              ></div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
