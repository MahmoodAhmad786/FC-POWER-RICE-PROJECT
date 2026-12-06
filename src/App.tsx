import React, { useState, useEffect } from 'react';
import { DesktopHeader } from './components/common/DesktopHeader';
import { LeftSidebarMenu } from './components/common/LeftSidebarMenu';
import { ModuleShortcutsView } from './components/common/ModuleShortcutsView';
import { LoginView } from './components/auth/LoginView';
import { DashboardOverview } from './components/dashboard/DashboardOverview';
import { ChartOfAccountsView } from './components/masters/ChartOfAccountsView';
import { ProductMasterView } from './components/masters/ProductMasterView';
import { OtherMastersView } from './components/masters/OtherMastersView';
import { PricePolicyView } from './components/masters/PricePolicyView';
import { CategoryBrandView } from './components/masters/CategoryBrandView';
import { ControlAccountsModal } from './components/masters/ControlAccountsView';
import { SalesModuleView } from './components/sales/SalesModuleView';
import { POSEntryView } from './components/sales/POSEntryView';
import { PurchasesModuleView } from './components/purchases/PurchasesModuleView';
import { FinancialBooksView } from './components/finance/FinancialBooksView';
import { ChequeManagementView } from './components/finance/ChequeManagementView';
import { InventoryValuationView } from './components/inventory/InventoryValuationView';
import { FinancialReportsView } from './components/reports/FinancialReportsView';
import { FormSummaryReportView } from './components/reports/FormSummaryReportView';
import { ItemWiseReportView } from './components/reports/ItemWiseReportView';
import { AccountWiseReportView } from './components/reports/AccountWiseReportView';
import { ItemWiseProfitReportView } from './components/reports/ItemWiseProfitReportView';
import { StockRegisterLedgerReportView } from './components/reports/StockRegisterLedgerReportView';
import { UnpostEntriesView } from './components/operations/UnpostEntriesView';
import { SqlSchemaView } from './components/sql/SqlSchemaView';
import { UserManagementView } from './components/admin/UserManagementView';
import { DatabaseBackupModal } from './components/common/DatabaseBackupModal';
import { erpStorage, ERPState } from './services/storageService';
import { ShieldAlert, ArrowRight, Database } from 'lucide-react';

export default function App() {
  const [state, setState] = useState<ERPState>(erpStorage.getState());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    erpStorage.isAuthenticated()
  );
  // Default view immediately after logon is the Module-Wise Form Shortcut Launchpad
  const [activeTab, setActiveTab] = useState<string>('app_shortcuts');
  const [isControlModalOpen, setIsControlModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = erpStorage.subscribe(() => {
      setState({ ...erpStorage.getState() });
      setIsAuthenticated(erpStorage.isAuthenticated());
    });
    return () => unsubscribe();
  }, []);

  // When current user changes or permissions update, verify access to current activeTab
  useEffect(() => {
    if (!isAuthenticated) return;
    const currentUser = state.currentUser || erpStorage.getCurrentUser();
    if (!erpStorage.hasMenuAccess(activeTab, currentUser)) {
      setActiveTab('app_shortcuts');
    }
  }, [state.currentUser, activeTab, isAuthenticated]);

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    setActiveTab('app_shortcuts');
  };

  const handleLogout = () => {
    erpStorage.logout();
    setIsAuthenticated(false);
    setActiveTab('app_shortcuts');
  };

  // Show ERP Operator Logon Screen before entering workspace
  if (!isAuthenticated) {
    return <LoginView state={state} onLoginSuccess={handleLoginSuccess} />;
  }

  const currentUser = state.currentUser || erpStorage.getCurrentUser();
  const hasAccess = erpStorage.hasMenuAccess(activeTab, currentUser);
  const reportScopedState = erpStorage.getReportScopedState(state, currentUser);

  return (
    <div className="h-screen bg-slate-100 flex flex-col text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900 overflow-hidden">
      {/* Top Application Header / Global Bar */}
      <DesktopHeader
        state={state}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenControlAccounts={() => setIsControlModalOpen(true)}
        onOpenBackupDatabase={() => setIsBackupModalOpen(true)}
        onLogout={handleLogout}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        isMobileOpen={isMobileMenuOpen}
        setIsMobileOpen={setIsMobileMenuOpen}
      />

      {/* Main ERP Workspace: Left Side Menu + Content Viewport */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Side ERP Menu */}
        <LeftSidebarMenu
          state={state}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isCollapsed={isSidebarCollapsed}
          setIsCollapsed={setIsSidebarCollapsed}
          isMobileOpen={isMobileMenuOpen}
          setIsMobileOpen={setIsMobileMenuOpen}
          onOpenControlAccounts={() => setIsControlModalOpen(true)}
          onOpenBackupDatabase={() => setIsBackupModalOpen(true)}
          onLogout={handleLogout}
        />

        {/* Main Work Area with Independent Smooth Scroll */}
        <div className="flex-1 flex flex-col overflow-hidden bg-slate-100 min-w-0">
          <main className="flex-1 overflow-y-auto pb-8 scrollbar-thin">
            {!hasAccess ? (
              <div className="p-8 max-w-xl mx-auto my-12 bg-white rounded-xl border border-rose-200 shadow-xs text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">Access Restricted by Role</h2>
                <p className="text-xs text-slate-600">
                  Your current role (<strong>{currentUser.role}</strong>) does not have authorization to view this form.
                </p>
                <button
                  onClick={() => setActiveTab('app_shortcuts')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  <span>Back to Authorized Form Shortcuts</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <>
                {/* Application Module-Wise Form Shortcut Launchpad (Shown Immediately After Logon) */}
                {activeTab === 'app_shortcuts' && (
                  <ModuleShortcutsView
                    state={state}
                    onNavigate={(tab) => setActiveTab(tab)}
                    onOpenControlAccounts={() => setIsControlModalOpen(true)}
                    onOpenBackupDatabase={() => setIsBackupModalOpen(true)}
                    onLogout={handleLogout}
                  />
                )}

                {activeTab === 'dashboard' && (
                  <DashboardOverview state={state} onNavigate={(tab) => setActiveTab(tab)} />
                )}

                {/* Sales Forms: Dedicated POS Entry, Sale Invoice and Sale Return */}
                {activeTab === 'pos_entry' && (
                  <POSEntryView state={state} onNavigate={(tab) => setActiveTab(tab)} />
                )}

                {activeTab === 'sale_invoice' && (
                  <SalesModuleView
                    state={state}
                    initialTab="new_invoice"
                    onNavigate={(tab) => setActiveTab(tab)}
                  />
                )}

                {activeTab === 'sale_return' && (
                  <SalesModuleView
                    state={state}
                    initialTab="new_return"
                    onNavigate={(tab) => setActiveTab(tab)}
                  />
                )}

                {activeTab === 'sales' && (
                  <SalesModuleView state={state} onNavigate={(tab) => setActiveTab(tab)} />
                )}

                {/* Purchase Forms: Separate Purchase Bill and Purchase Return Support */}
                {activeTab === 'purchase_bill' && (
                  <PurchasesModuleView
                    state={state}
                    initialTab="new_invoice"
                    onNavigate={(tab) => setActiveTab(tab)}
                  />
                )}

                {activeTab === 'purchase_return' && (
                  <PurchasesModuleView
                    state={state}
                    initialTab="new_return"
                    onNavigate={(tab) => setActiveTab(tab)}
                  />
                )}

                {activeTab === 'purchases' && (
                  <PurchasesModuleView state={state} onNavigate={(tab) => setActiveTab(tab)} />
                )}

                {/* Financial Books & Vouchers (Separated Entries) */}
                {(activeTab === 'cash_receipt' ||
                  activeTab === 'cash_payment' ||
                  activeTab === 'bank_receipt' ||
                  activeTab === 'bank_payment' ||
                  activeTab === 'cashbook' ||
                  activeTab === 'bankbook' ||
                  activeTab === 'journal') && (
                  <FinancialBooksView
                    state={state}
                    initialBook={
                      activeTab as
                        | 'cash_receipt'
                        | 'cash_payment'
                        | 'bank_receipt'
                        | 'bank_payment'
                        | 'cashbook'
                        | 'bankbook'
                        | 'journal'
                    }
                  />
                )}

                {activeTab === 'cheques' && <ChequeManagementView state={state} />}

                {activeTab === 'inventory' && (
                  <InventoryValuationView state={state} initialTab="valuation" />
                )}

                {activeTab === 'stock_adjustment' && (
                  <InventoryValuationView state={state} initialTab="new_adjustment" />
                )}

                {activeTab === 'coa' && <ChartOfAccountsView state={state} />}

                {activeTab === 'masters' && (
                  <OtherMastersView state={state} onNavigate={(tab) => setActiveTab(tab)} />
                )}

                {activeTab === 'product_master' && (
                  <ProductMasterView state={state} onNavigate={(tab) => setActiveTab(tab)} />
                )}

                {activeTab === 'price_policy' && (
                  <PricePolicyView state={state} onNavigate={(tab) => setActiveTab(tab)} />
                )}

                {activeTab === 'category_brand' && (
                  <CategoryBrandView state={state} onNavigate={(tab) => setActiveTab(tab)} />
                )}

                {(activeTab === 'reports' ||
                  activeTab === 'trial_balance' ||
                  activeTab === 'general_ledger' ||
                  activeTab === 'receivables' ||
                  activeTab === 'payables') && (
                  <FinancialReportsView
                    state={reportScopedState}
                    initialReport={activeTab === 'reports' ? 'profit_loss' : activeTab}
                    onNavigate={(tab) => setActiveTab(tab)}
                  />
                )}

                {activeTab === 'form_summary_report' && (
                  <FormSummaryReportView state={reportScopedState} />
                )}

                {activeTab === 'item_wise_report' && (
                  <ItemWiseReportView state={reportScopedState} />
                )}

                {activeTab === 'account_wise_report' && (
                  <AccountWiseReportView state={reportScopedState} />
                )}

                {activeTab === 'item_profit_report' && (
                  <ItemWiseProfitReportView
                    state={reportScopedState}
                    onNavigate={(tab) => setActiveTab(tab)}
                  />
                )}

                {activeTab === 'stock_register' && (
                  <StockRegisterLedgerReportView
                    state={reportScopedState}
                    initialTab="register"
                    onNavigate={(tab) => setActiveTab(tab)}
                  />
                )}

                {activeTab === 'item_ledger' && (
                  <StockRegisterLedgerReportView
                    state={reportScopedState}
                    initialTab="ledger"
                    onNavigate={(tab) => setActiveTab(tab)}
                  />
                )}

                {activeTab === 'unpost' && (
                  <UnpostEntriesView state={state} onNavigate={(tab) => setActiveTab(tab)} />
                )}

                {activeTab === 'user_management' && (
                  <UserManagementView state={state} onNavigate={(tab) => setActiveTab(tab)} />
                )}

                {activeTab === 'sql_schema' && <SqlSchemaView />}
              </>
            )}
          </main>

          {/* Quiet Application Footer */}
          <footer className="bg-slate-900 border-t border-slate-800 text-slate-400 text-[11px] px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 select-none shrink-0 z-20">
            <div className="flex items-center gap-2.5">
              <span className="font-semibold text-slate-200">{state.company?.Name || 'Apex Mart'}</span>
              <span className="text-slate-600">·</span>
              <span className="font-mono">
                {currentUser.username} ({currentUser.role})
              </span>
              <span className="text-slate-600">·</span>
              <span className="tabular-nums">FY {state.activeFiscalYear}</span>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 tabular-nums">
              <span>
                Vouchers: <strong className="text-slate-200">{state.vouchers.length}</strong>
              </span>
              <span>
                Items: <strong className="text-slate-200">{state.items.length}</strong>
              </span>
              <span>
                Accounts: <strong className="text-slate-200">{state.chartOfAccounts.length}</strong>
              </span>

              {erpStorage.hasMenuAccess('backup_database', currentUser) && (
                <button
                  type="button"
                  onClick={() => setIsBackupModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-950 hover:bg-emerald-900 text-emerald-300 hover:text-emerald-200 border border-emerald-700/70 transition-colors cursor-pointer text-[11px] font-semibold"
                  title="Export SQL Anywhere Database Backup to local file"
                >
                  <Database className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Backup Database</span>
                </button>
              )}
            </div>
          </footer>
        </div>
      </div>

      {/* Control Accounts Setup Modal */}
      <ControlAccountsModal
        state={state}
        isOpen={isControlModalOpen}
        onClose={() => setIsControlModalOpen(false)}
      />

      {/* Database Backup & Disaster Recovery Modal */}
      <DatabaseBackupModal
        state={state}
        isOpen={isBackupModalOpen}
        onClose={() => setIsBackupModalOpen(false)}
      />
    </div>
  );
}
