// Role Based Access Control (RBAC) & Form-Level Permissions Types

export interface FormPermissionDefinition {
  id: string;
  name: string;
  shortLabel: string;
  category: 'Core' | 'Sales' | 'Purchasing' | 'Financials' | 'Inventory' | 'Masters' | 'Reports' | 'Administration';
  code: string;
  description: string;
}

export interface ERPUser {
  id: string;
  username: string;
  password?: string;
  fullName: string;
  email: string;
  role: string; // 'Admin' | 'Sales Cashier' | 'Purchase Officer' | 'Accountant' | 'Storekeeper' | 'Auditor' | 'Custom'
  avatarColor: string;
  allowedForms: string[]; // Array of form IDs
  isActive: boolean;
  isSystemAdmin?: boolean;
  restrictBackDateEntry?: boolean; // Restrict back-date entry across all data entry forms
  restrictOldReportData?: boolean; // Hide old report data before minAllowedDate
  minAllowedDate?: string; // YYYY-MM-DD cutoff date
}

export const ALL_SYSTEM_FORMS: FormPermissionDefinition[] = [
  // Core
  {
    id: 'dashboard',
    name: 'Executive Dashboard',
    shortLabel: 'Dashboard',
    category: 'Core',
    code: 'DASH',
    description: 'Financial & Operational Key Performance Indicators',
  },

  // Sales & Distribution (Separated Forms)
  {
    id: 'pos_entry',
    name: 'POS Counter Entry',
    shortLabel: 'POS Entry',
    category: 'Sales',
    code: 'POS',
    description: 'Fast Counter POS with Customer Name Edit & Cash / Bank / Both Payment',
  },
  {
    id: 'sale_invoice',
    name: 'Sale Invoice',
    shortLabel: 'Sale Invoice',
    category: 'Sales',
    code: 'SINV',
    description: 'Customer Counter POS, Retail & Credit Invoices',
  },
  {
    id: 'sale_return',
    name: 'Sale Return Note',
    shortLabel: 'Sale Return',
    category: 'Sales',
    code: 'SRTN',
    description: 'Customer Goods Inward & Credit Reversal Notes',
  },

  // Purchasing & Materials (Separated Forms)
  {
    id: 'purchase_bill',
    name: 'Purchase Bill',
    shortLabel: 'Purchase Bill',
    category: 'Purchasing',
    code: 'PINV',
    description: 'Vendor Invoices, Receiving & Freight Costing',
  },
  {
    id: 'purchase_return',
    name: 'Purchase Return Note',
    shortLabel: 'Purchase Return',
    category: 'Purchasing',
    code: 'PRTN',
    description: 'Vendor Outward Reversals & Debit Notes',
  },

  // Financial Accounting (Separated Forms)
  {
    id: 'cash_receipt',
    name: 'Cash Receipt Voucher',
    shortLabel: 'Cash Receipt (CRV)',
    category: 'Financials',
    code: 'CRV',
    description: 'Cash Collections from Customers & Other Inflows',
  },
  {
    id: 'cash_payment',
    name: 'Cash Payment Voucher',
    shortLabel: 'Cash Payment (CPV)',
    category: 'Financials',
    code: 'CPV',
    description: 'Cash Disbursements to Vendors, Expenses & Petty Cash',
  },
  {
    id: 'bank_receipt',
    name: 'Bank Receipt Voucher',
    shortLabel: 'Bank Receipt (BRV)',
    category: 'Financials',
    code: 'BRV',
    description: 'Direct Bank Deposits, Transfers & Remittances Inward',
  },
  {
    id: 'bank_payment',
    name: 'Bank Payment Voucher',
    shortLabel: 'Bank Payment (BPV)',
    category: 'Financials',
    code: 'BPV',
    description: 'Cheques Issued & Online Electronic Bank Transfers',
  },
  {
    id: 'journal',
    name: 'General Journal Voucher',
    shortLabel: 'Journal (JV)',
    category: 'Financials',
    code: 'JV',
    description: 'Adjusting, Accrual & Multi-Leg Double Entries',
  },
  {
    id: 'cheques',
    name: 'Cheque Management',
    shortLabel: 'Cheques (PDC)',
    category: 'Financials',
    code: 'PDC',
    description: 'Post-Dated Cheques Clearing, Realization & Bounced Status',
  },
  {
    id: 'coa',
    name: 'Chart of Accounts',
    shortLabel: 'COA Tree',
    category: 'Financials',
    code: '01-001',
    description: '3-Level Account Hierarchy & General Ledger Heads',
  },
  {
    id: 'control_accounts',
    name: 'Control Accounts Setup',
    shortLabel: 'Control A/c',
    category: 'Financials',
    code: 'CONF',
    description: 'Automated Posting Mappings for System Vouchers',
  },
  {
    id: 'unpost',
    name: 'Un-Post Entries (Audit)',
    shortLabel: 'Un-Post Form',
    category: 'Financials',
    code: 'UNP',
    description: 'Unpost entries, purge system GL vouchers & reopen for edit',
  },

  // Inventory & Operations
  {
    id: 'inventory',
    name: 'Inventory Valuation & Stock Card',
    shortLabel: 'Inventory Valuation',
    category: 'Inventory',
    code: 'STK',
    description: 'Perpetual Stock Balances, Cost & Retail Valuation Summary',
  },
  {
    id: 'stock_adjustment',
    name: 'Stock Adjustment Voucher',
    shortLabel: 'Stock Adjustment',
    category: 'Inventory',
    code: 'STKA',
    description: 'Physical Audit Additions, Shrinkage & Damage Stock Entries',
  },

  // Master Data
  {
    id: 'product_master',
    name: 'Product & Item Master',
    shortLabel: 'Item Master',
    category: 'Masters',
    code: 'ITEM',
    description: 'SKU Catalog, Stock Thresholds, Purchase & Sale Rates',
  },
  {
    id: 'price_policy',
    name: 'Price Policy Management',
    shortLabel: 'Price Policy',
    category: 'Masters',
    code: 'PRC',
    description: 'Wholesale, Retail & Margin Tier Price Matrix',
  },
  {
    id: 'category_brand',
    name: 'Category & Brand Master',
    shortLabel: 'Category & Brand',
    category: 'Masters',
    code: 'CAT',
    description: 'Product Classification Hierarchy & Manufacturer Brands',
  },
  {
    id: 'masters',
    name: 'System Master Forms & Config',
    shortLabel: 'System Config',
    category: 'Masters',
    code: 'CFG',
    description: 'Voucher Series, Warehouses, Fiscal Years & Cost Centers',
  },

  // Reports & Statements
  {
    id: 'trial_balance',
    name: 'Trial Balance (6-Column)',
    shortLabel: 'Trial Balance',
    category: 'Reports',
    code: 'TB-6',
    description: 'Opening, Current Movement & Closing Balances with Drilldown',
  },
  {
    id: 'general_ledger',
    name: 'General Ledger (GL)',
    shortLabel: 'General Ledger',
    category: 'Reports',
    code: 'GL-3',
    description: 'Chronological Ledger Account Statements & Running Balance',
  },
  {
    id: 'receivables',
    name: 'Accounts Receivable (AR)',
    shortLabel: 'Receivables (AR)',
    category: 'Reports',
    code: 'AR',
    description: 'Customer Outstanding Aging & Collections Schedule',
  },
  {
    id: 'payables',
    name: 'Accounts Payable (AP)',
    shortLabel: 'Payables (AP)',
    category: 'Reports',
    code: 'AP',
    description: 'Vendor Outstanding Aging & Payment Due Schedule',
  },
  {
    id: 'form_summary_report',
    name: 'Form Summary Report',
    shortLabel: 'Form Summary',
    category: 'Reports',
    code: 'FRM-SUM',
    description: 'Sales, Purchases, Returns & Stock Adjustments with Printing',
  },
  {
    id: 'item_wise_report',
    name: 'Item Wise Detail & Summary Report',
    shortLabel: 'Item Wise Report',
    category: 'Reports',
    code: 'ITM-RPT',
    description: 'Item-level sales, purchases & returns detail & summary with average rates',
  },
  {
    id: 'account_wise_report',
    name: 'Account Wise Summary & Detail Report',
    shortLabel: 'Account Wise Report',
    category: 'Reports',
    code: 'ACC-RPT',
    description: 'Account/Party wise item detail & summary grouped by Account ID with group totals',
  },
  {
    id: 'item_profit_report',
    name: 'Item Wise Profit Detail & Summary',
    shortLabel: 'Item Profit Report',
    category: 'Reports',
    code: 'PRF-RPT',
    description: 'Item-level sales profit analysis with historical average purchase rate on invoice date',
  },
  {
    id: 'stock_register',
    name: 'Stock Register Report',
    shortLabel: 'Stock Register',
    category: 'Reports',
    code: 'STK-REG',
    description: 'Warehouse & Item wise opening, inwards, outwards, and closing stock valuation summary',
  },
  {
    id: 'item_ledger',
    name: 'Item Ledger (Stock Card)',
    shortLabel: 'Item Ledger',
    category: 'Reports',
    code: 'ITM-LDG',
    description: 'Chronological item-level stock movement card with running balance and transaction value',
  },
  {
    id: 'reports',
    name: 'Financial Statements (P&L, BS)',
    shortLabel: 'Financial Statements',
    category: 'Reports',
    code: 'FIN-STMT',
    description: 'Balance Sheet, Profit & Loss and GST Tax Reports',
  },

  // Administration & Security
  {
    id: 'user_management',
    name: 'User Roles & Form Permissions',
    shortLabel: 'Users & Permissions',
    category: 'Administration',
    code: 'RBAC',
    description: 'Configure Role-Based Access Control and Form-Level Access',
  },
  {
    id: 'sql_schema',
    name: 'SQL Anywhere 11 Engine DDL',
    shortLabel: 'SQL Schema',
    category: 'Administration',
    code: 'DDL',
    description: 'Sybase SA11 Database Schema, Triggers & Foreign Keys',
  },
  {
    id: 'backup_database',
    name: 'Backup Database (Export SQL/JSON)',
    shortLabel: 'Backup DB',
    category: 'Administration',
    code: 'BAK',
    description: 'Export live SQL Anywhere 11 data dump and JSON snapshots for off-site disaster recovery',
  },
];

export const INITIAL_ERP_USERS: ERPUser[] = [
  {
    id: 'user-admin',
    username: 'admin',
    password: '123',
    fullName: 'System Administrator',
    email: 'admin@apexmart.com',
    role: 'Super Administrator',
    avatarColor: 'bg-indigo-600',
    allowedForms: ALL_SYSTEM_FORMS.map((f) => f.id),
    isActive: true,
    isSystemAdmin: true,
  },
  {
    id: 'user-cashier',
    username: 'cashier',
    password: '123',
    fullName: 'Ahmed Raza (POS Cashier)',
    email: 'cashier.pos@apexmart.com',
    role: 'Sales Cashier',
    avatarColor: 'bg-emerald-600',
    allowedForms: ['pos_entry', 'sale_invoice', 'sale_return', 'receivables', 'account_wise_report'],
    isActive: true,
  },
  {
    id: 'user-purchase',
    username: 'purchase_agent',
    password: '123',
    fullName: 'Fatima Noor (Inward Officer)',
    email: 'purchases@apexmart.com',
    role: 'Purchase Officer',
    avatarColor: 'bg-blue-600',
    allowedForms: ['purchase_bill', 'purchase_return', 'payables', 'account_wise_report'],
    isActive: true,
  },
  {
    id: 'user-accountant',
    username: 'accountant',
    password: '123',
    fullName: 'Bilal Siddiqui (Chief Bookkeeper)',
    email: 'accounts.bilal@apexmart.com',
    role: 'Senior Accountant',
    avatarColor: 'bg-purple-600',
    allowedForms: [
      'dashboard',
      'cash_receipt',
      'cash_payment',
      'bank_receipt',
      'bank_payment',
      'journal',
      'cheques',
      'coa',
      'control_accounts',
      'trial_balance',
      'general_ledger',
      'receivables',
      'payables',
      'reports',
      'form_summary_report',
      'item_wise_report',
      'account_wise_report',
      'item_profit_report',
      'stock_register',
      'item_ledger',
      'backup_database',
    ],
    isActive: true,
  },
  {
    id: 'user-storekeeper',
    username: 'storekeeper',
    password: '123',
    fullName: 'Tariq Mehmood (Warehouse)',
    email: 'warehouse.tariq@apexmart.com',
    role: 'Warehouse Storekeeper',
    avatarColor: 'bg-amber-600',
    allowedForms: [
      'inventory',
      'stock_adjustment',
      'product_master',
      'category_brand',
      'stock_register',
      'item_ledger',
      'item_wise_report',
    ],
    isActive: true,
  },
  {
    id: 'user-auditor',
    username: 'auditor',
    password: '123',
    fullName: 'Zainab Qureshi (Internal Auditor)',
    email: 'audit@apexmart.com',
    role: 'Compliance & Audit Officer',
    avatarColor: 'bg-rose-600',
    allowedForms: [
      'dashboard',
      'unpost',
      'form_summary_report',
      'item_wise_report',
      'account_wise_report',
      'item_profit_report',
      'stock_register',
      'item_ledger',
      'general_ledger',
      'trial_balance',
      'reports',
      'backup_database',
    ],
    isActive: true,
  },
];
