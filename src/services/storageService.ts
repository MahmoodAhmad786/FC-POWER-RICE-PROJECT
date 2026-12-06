import {
  ChartAccount,
  CompanyInformation,
  ItemCategory,
  Brand,
  Location,
  CostCentre,
  FiscalYear,
  VoucherTypeConfig,
  ItemInformation,
  ProductControl,
  SaleInvoiceHeader,
  SaleOrderHeader,
  SrHeader,
  PurchaseHeader,
  PrHeader,
  SAHeader,
  VoucherRow,
  ChequeReceipt,
  ChequeIssue,
  PricePolicyHeader,
  MessageTemplate,
} from '../types/erp';
import { ERPUser, INITIAL_ERP_USERS, ALL_SYSTEM_FORMS } from '../types/auth';
import {
  INITIAL_COMPANY,
  INITIAL_FISCAL_YEARS,
  INITIAL_LOCATIONS,
  INITIAL_BRANDS,
  INITIAL_CATEGORIES,
  INITIAL_COST_CENTRES,
  INITIAL_VOUCHER_TYPES,
  INITIAL_CHART_OF_ACCOUNTS,
  INITIAL_PRODUCT_CONTROL,
  INITIAL_ITEMS,
  INITIAL_SALES_INVOICES,
  INITIAL_PURCHASES,
  INITIAL_SALE_RETURNS,
  INITIAL_PURCHASE_RETURNS,
  INITIAL_STOCK_ADJUSTMENTS,
  INITIAL_VOUCHERS,
  INITIAL_CHEQUE_RECEIPTS,
  INITIAL_CHEQUE_ISSUES,
  INITIAL_MESSAGE_TEMPLATES,
} from '../data/seedData';

const STORAGE_KEY = 'sqlanywhere_erp_state_v1';

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  exchangeRate: number; // relative to USD base = 1.0
}

export const SUPPORTED_CURRENCIES: CurrencyConfig[] = [
  { code: 'PKR', symbol: 'Rs.', name: 'Pakistani Rupee (PKR)', exchangeRate: 1.0 },
  { code: 'USD', symbol: '$', name: 'US Dollar (USD)', exchangeRate: 1.0 },
  { code: 'EUR', symbol: '€', name: 'Euro (EUR)', exchangeRate: 1.0 },
  { code: 'GBP', symbol: '£', name: 'British Pound (GBP)', exchangeRate: 1.0 },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham (AED)', exchangeRate: 1.0 },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal (SAR)', exchangeRate: 1.0 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee (INR)', exchangeRate: 1.0 },
];

/**
 * Role-Based Menu Access Configuration Object
 * Defines which forms/menu items are accessible for each standard system role.
 * Granular form-level permissions allow exact 1-or-more form assignments.
 */
const SESSION_AUTH_KEY = 'sqlanywhere_erp_session_auth_v1';

export const ROLE_MENU_ACCESS_CONFIG: Record<string, string[]> = {
  'Super Administrator': ALL_SYSTEM_FORMS.map((f) => f.id),
  'Sales Cashier': [
    'pos_entry',
    'sale_invoice',
    'sale_return',
    'receivables',
    'account_wise_report',
  ],
  'Purchase Officer': [
    'purchase_bill',
    'purchase_return',
    'payables',
    'account_wise_report',
  ],
  'Senior Accountant': [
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
  'Warehouse Storekeeper': [
    'inventory',
    'stock_adjustment',
    'product_master',
    'category_brand',
    'stock_register',
    'item_ledger',
    'item_wise_report',
  ],
  'Compliance & Audit Officer': [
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
  'Custom User': [],
};

export interface ERPState {
  company: CompanyInformation;
  fiscalYears: FiscalYear[];
  activeFiscalYear: string;
  locations: Location[];
  brands: Brand[];
  categories: ItemCategory[];
  costCentres: CostCentre[];
  voucherTypes: VoucherTypeConfig[];
  chartOfAccounts: ChartAccount[];
  productControl: ProductControl;
  items: ItemInformation[];
  saleOrders: SaleOrderHeader[];
  saleInvoices: SaleInvoiceHeader[];
  saleReturns: SrHeader[];
  purchases: PurchaseHeader[];
  purchaseReturns: PrHeader[];
  stockAdjustments: SAHeader[];
  vouchers: VoucherRow[];
  chequeReceipts: ChequeReceipt[];
  chequeIssues: ChequeIssue[];
  pricePolicies: PricePolicyHeader[];
  messageTemplates: MessageTemplate[];
  selectedCurrency: string; // 'USD'
  users: ERPUser[];
  currentUser: ERPUser;
}

class StorageService {
  private state: ERPState;
  private listeners: Set<() => void> = new Set();
  private editingDraft: { type: string; data: any; mode?: string; docNo?: string } | null = null;

  constructor() {
    this.state = this.loadState();
  }

  private loadState(): ERPState {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed.chartOfAccounts)) {
          parsed.chartOfAccounts = parsed.chartOfAccounts.map((acc: ChartAccount) => ({
            ...acc,
            AccountCategory: this.normalizeAccountCategory(acc),
          }));
        }
        if (!Array.isArray(parsed.stockAdjustments) || parsed.stockAdjustments.length === 0) {
          parsed.stockAdjustments = INITIAL_STOCK_ADJUSTMENTS;
        }
        // Ensure default local currency is PKR (Rs.) if not explicitly configured or legacy USD default
        if (!parsed.selectedCurrency || parsed.selectedCurrency === 'USD') {
          parsed.selectedCurrency = 'PKR';
        }
        if (!parsed.company?.CurrencySymbol || parsed.company.CurrencySymbol === '$') {
          if (parsed.company) {
            parsed.company.CurrencySymbol = 'Rs.';
          }
        }
        if (parsed.company && parsed.company.TaxEnabled === undefined) {
          parsed.company.TaxEnabled = true;
        }
        if (!Array.isArray(parsed.voucherTypes)) {
          parsed.voucherTypes = INITIAL_VOUCHER_TYPES;
        } else if (!parsed.voucherTypes.some((vt: VoucherTypeConfig) => vt.vouchertype === 'POS')) {
          const sinvIdx = parsed.voucherTypes.findIndex((vt: VoucherTypeConfig) => vt.vouchertype === 'SINV');
          const posCfg: VoucherTypeConfig = {
            vouchertype: 'POS',
            vouchertypename: 'POS Counter Sales Receipt',
            status: '1',
            prefix: 'POS-',
            nextSeq: 1,
            format: '{PREFIX}{YYMM}{SEQ4}',
          };
          if (sinvIdx >= 0) {
            parsed.voucherTypes.splice(sinvIdx + 1, 0, posCfg);
          } else {
            parsed.voucherTypes.push(posCfg);
          }
        }
        if (!Array.isArray(parsed.users) || parsed.users.length === 0) {
          parsed.users = INITIAL_ERP_USERS;
          parsed.rbacVersion = 3;
        } else if (!parsed.rbacVersion || parsed.rbacVersion < 3) {
          // Upgrade existing seeded users so password, stock_adjustment, and pos_entry rights are populated
          parsed.users = parsed.users.map((u: ERPUser) => {
            const seedMatch = INITIAL_ERP_USERS.find((su) => su.id === u.id);
            const updatedForms = Array.isArray(u.allowedForms) ? [...u.allowedForms] : [];
            if (u.id === 'user-storekeeper') {
              for (const fId of ['stock_adjustment', 'stock_register', 'item_ledger']) {
                if (!updatedForms.includes(fId)) updatedForms.push(fId);
              }
            }
            if (u.id === 'user-cashier') {
              for (const fId of ['pos_entry', 'receivables']) {
                if (!updatedForms.includes(fId)) updatedForms.push(fId);
              }
            }
            if (u.id === 'user-purchase' && !updatedForms.includes('payables')) {
              updatedForms.push('payables');
            }
            return {
              ...u,
              password: u.password || seedMatch?.password || '123',
              allowedForms: u.isSystemAdmin ? ALL_SYSTEM_FORMS.map((f) => f.id) : updatedForms,
            };
          });
          parsed.rbacVersion = 3;
        }
        if (!parsed.currentUser) {
          parsed.currentUser = parsed.users[0] || INITIAL_ERP_USERS[0];
        } else {
          const matched = parsed.users.find((u: ERPUser) => u.id === parsed.currentUser.id);
          if (matched) {
            parsed.currentUser = matched;
          }
        }
        return {
          ...this.getDefaultState(),
          ...parsed,
        };
      }
    } catch (e) {
      console.error('Error loading state from localStorage:', e);
    }
    return this.getDefaultState();
  }

  private normalizeAccountCategory(acc: ChartAccount): string {
    const valid = [
      'Cash',
      'Bank',
      'Customer',
      'Vendor',
      'Director',
      'Payroll',
      'Other',
      'Inventory',
      'Assets',
    ];
    if (valid.includes(acc.AccountCategory)) {
      return acc.AccountCategory;
    }

    const cat = (acc.AccountCategory || '') as string;
    const name = (acc.AccountName || '').toLowerCase();
    const code = acc.AccountCode || '';
    const master = acc.MasterCode || '';

    if (cat === 'Cash' || name.includes('cash') || name.includes('drawer')) {
      return 'Cash';
    }
    if (cat === 'Bank' || name.includes('bank') || name.includes('checking')) {
      return 'Bank';
    }
    if (
      master.startsWith('01-002') ||
      master.startsWith('01002') ||
      name.includes('debtor') ||
      name.includes('customer') ||
      name.includes('receivable')
    ) {
      return 'Customer';
    }
    if (
      master.startsWith('02-001') ||
      master.startsWith('02001') ||
      name.includes('creditor') ||
      name.includes('vendor') ||
      name.includes('supplier')
    ) {
      return 'Vendor';
    }
    if (
      master.startsWith('01-003') ||
      master.startsWith('01003') ||
      name.includes('inventory') ||
      name.includes('stock')
    ) {
      return 'Inventory';
    }
    if (
      name.includes('capital') ||
      name.includes('director') ||
      name.includes('shareholder') ||
      name.includes('drawing')
    ) {
      return 'Director';
    }
    if (
      name.includes('salary') ||
      name.includes('salaries') ||
      name.includes('wage') ||
      name.includes('payroll')
    ) {
      return 'Payroll';
    }
    if (cat === 'Asset' || code.startsWith('01')) {
      return 'Assets';
    }
    return 'Other';
  }

  public getDefaultState(): ERPState {
    return {
      company: INITIAL_COMPANY,
      fiscalYears: INITIAL_FISCAL_YEARS,
      activeFiscalYear: '2025-2026',
      locations: INITIAL_LOCATIONS,
      brands: INITIAL_BRANDS,
      categories: INITIAL_CATEGORIES,
      costCentres: INITIAL_COST_CENTRES,
      voucherTypes: INITIAL_VOUCHER_TYPES,
      chartOfAccounts: INITIAL_CHART_OF_ACCOUNTS,
      productControl: INITIAL_PRODUCT_CONTROL,
      items: INITIAL_ITEMS,
      saleOrders: [],
      saleInvoices: INITIAL_SALES_INVOICES,
      saleReturns: INITIAL_SALE_RETURNS,
      purchases: INITIAL_PURCHASES,
      purchaseReturns: INITIAL_PURCHASE_RETURNS,
      stockAdjustments: INITIAL_STOCK_ADJUSTMENTS,
      vouchers: INITIAL_VOUCHERS,
      chequeReceipts: INITIAL_CHEQUE_RECEIPTS,
      chequeIssues: INITIAL_CHEQUE_ISSUES,
      pricePolicies: [
        {
          DOCUMENT_NO: 'PP-01',
          DOCUMENT_DATE: '2025-07-01',
          NARRATION: 'Standard Retail Counter Price Policy',
          EFFECTED_DATE: '2025-07-01',
          APPROVED: '1',
          USER_CODE: 'ADMIN',
        },
      ],
      messageTemplates: INITIAL_MESSAGE_TEMPLATES,
      selectedCurrency: 'PKR',
      users: INITIAL_ERP_USERS,
      currentUser: INITIAL_ERP_USERS[0],
    };
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.error('Error persisting ERP state:', e);
    }
    this.notify();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public getState(): ERPState {
    return this.state;
  }

  public resetToDefaults() {
    this.state = this.getDefaultState();
    this.persist();
  }

  public importState(newState: Partial<ERPState>) {
    this.state = {
      ...this.getDefaultState(),
      ...newState,
    };
    this.persist();
  }

  // --- Currency Support ---
  public setCurrency(currencyCode: string) {
    this.state.selectedCurrency = currencyCode;
    const cur = SUPPORTED_CURRENCIES.find((c) => c.code === currencyCode);
    if (cur && this.state.company) {
      this.state.company.CurrencySymbol = cur.symbol;
    }
    this.persist();
  }

  public getCurrency(): CurrencyConfig {
    const cur =
      SUPPORTED_CURRENCIES.find((c) => c.code === this.state.selectedCurrency) ||
      SUPPORTED_CURRENCIES[0];
    return {
      ...cur,
      symbol: this.state.company?.CurrencySymbol || cur.symbol,
    };
  }

  public getCurrencySymbol(): string {
    return this.state.company?.CurrencySymbol || this.getCurrency().symbol || 'Rs.';
  }

  public formatMoney(amount: number, overrideCurrency?: string): string {
    const cur = overrideCurrency
      ? SUPPORTED_CURRENCIES.find((c) => c.code === overrideCurrency) || this.getCurrency()
      : this.getCurrency();
    const symbol = cur.symbol || this.getCurrencySymbol();
    const val = Number(amount) || 0;
    return `${symbol} ${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  // --- Voucher / Document Numbering Engine (YYMM0001 per Voucher Type) ---
  public getYYMM(docDate?: string): string {
    if (docDate && /^\d{4}-\d{2}/.test(docDate)) {
      return `${docDate.slice(2, 4)}${docDate.slice(5, 7)}`;
    }
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    return `${yy}${mm}`;
  }

  public getNextDocNo(voucherType: string, docDate?: string, offset: number = 0): string {
    const config = this.state.voucherTypes.find((v) => v.vouchertype === voucherType);
    const prefix = config?.prefix ?? `${voucherType}-`;
    const yymm = this.getYYMM(docDate);
    const keyPrefix = `${prefix}${yymm}`;

    const candidateIds: string[] = [];
    this.state.vouchers.forEach((v) => {
      if (v.VoucherType === voucherType && v.VoucherID) candidateIds.push(v.VoucherID);
    });
    if (voucherType === 'SINV' || voucherType === 'POS') {
      this.state.saleInvoices.forEach((s) => {
        if (s.SaleInvoiceCode) candidateIds.push(s.SaleInvoiceCode);
      });
    } else if (voucherType === 'PINV') {
      this.state.purchases.forEach((p) => {
        if (p.PurchaseInvoiceCode) candidateIds.push(p.PurchaseInvoiceCode);
      });
    } else if (voucherType === 'SRTN') {
      this.state.saleReturns.forEach((s) => {
        if (s.SrNo) candidateIds.push(s.SrNo);
      });
    } else if (voucherType === 'PRTN') {
      this.state.purchaseReturns.forEach((p) => {
        if (p.PrNo) candidateIds.push(p.PrNo);
      });
    } else if (voucherType === 'STAD' || voucherType === 'STKA') {
      this.state.stockAdjustments.forEach((sa) => {
        if (sa.Documentno) candidateIds.push(sa.Documentno);
      });
    }
    if (voucherType === 'CRV') {
      this.state.chequeReceipts.forEach((c) => {
        if (c.DOCUMENT_NO) candidateIds.push(c.DOCUMENT_NO);
      });
    } else if (voucherType === 'CPV') {
      this.state.chequeIssues.forEach((c) => {
        if (c.DOCUMENT_NO) candidateIds.push(c.DOCUMENT_NO);
      });
    }

    let maxSeq = 0;
    candidateIds.forEach((id) => {
      if (id.startsWith(keyPrefix)) {
        const suffix = id.slice(keyPrefix.length);
        if (/^\d+$/.test(suffix)) {
          const parsed = parseInt(suffix, 10);
          if (!isNaN(parsed) && parsed > maxSeq) {
            maxSeq = parsed;
          }
        }
      }
    });

    const nextSeq = maxSeq + 1 + offset;
    return `${keyPrefix}${String(nextSeq).padStart(4, '0')}`;
  }

  public advanceDocSeq(voucherType: string) {
    const idx = this.state.voucherTypes.findIndex((v) => v.vouchertype === voucherType);
    if (idx !== -1) {
      this.state.voucherTypes[idx].nextSeq += 1;
      this.persist();
    }
  }

  // --- Dynamic Account Balance Calculation ---
  public getAccountBalance(accountCode: string, customState?: ERPState): number {
    const src = customState || this.state;
    const acc = src.chartOfAccounts.find((a) => a.AccountCode === accountCode);
    if (!acc) return 0;

    let debits = acc.OpeningDr || 0;
    let credits = acc.OpeningCr || 0;

    src.vouchers.forEach((v) => {
      if (v.AccountCode === accountCode && v.Status === '1') {
        debits += v.Debit || 0;
        credits += v.Credit || 0;
      }
    });

    // Debit normal accounts: Assets, Customer, Inventory, Cash, Bank, Expenses, Payroll
    if (
      acc.AccountCategory === 'Asset' ||
      acc.AccountCategory === 'Assets' ||
      acc.AccountCategory === 'Cash' ||
      acc.AccountCategory === 'Bank' ||
      acc.AccountCategory === 'Customer' ||
      acc.AccountCategory === 'Inventory' ||
      acc.AccountCategory === 'Expense' ||
      acc.AccountCategory === 'Payroll' ||
      acc.AccountType === 'D' ||
      acc.AccountType === 'Assets A' ||
      acc.AccountType === 'Expenses E'
    ) {
      return debits - credits;
    }
    // Credit normal accounts: Liabilities, Vendor, Capital, Director, Income
    return credits - debits;
  }

  public getAccount(accountCode: string): ChartAccount | undefined {
    return this.state.chartOfAccounts.find((a) => a.AccountCode === accountCode);
  }

  // --- Master Operations ---
  public saveCompany(comp: CompanyInformation) {
    this.state.company = comp;
    this.persist();
  }

  public saveProductControl(ctrl: ProductControl) {
    this.state.productControl = ctrl;
    this.persist();
  }

  public saveChartAccount(account: ChartAccount) {
    const index = this.state.chartOfAccounts.findIndex(
      (a) => a.AccountCode === account.AccountCode
    );
    if (index >= 0) {
      this.state.chartOfAccounts[index] = account;
    } else {
      this.state.chartOfAccounts.push(account);
    }
    this.persist();
  }

  public saveItem(item: ItemInformation) {
    const index = this.state.items.findIndex((i) => i.ItemCode === item.ItemCode);
    if (index >= 0) {
      this.state.items[index] = item;
    } else {
      this.state.items.push(item);
    }
    this.persist();
  }

  public deleteItem(itemCode: string) {
    this.state.items = this.state.items.filter((i) => i.ItemCode !== itemCode);
    this.persist();
  }

  public saveLocation(loc: Location) {
    const index = this.state.locations.findIndex((l) => l.LOCATIONID === loc.LOCATIONID);
    if (index >= 0) {
      this.state.locations[index] = loc;
    } else {
      this.state.locations.push(loc);
    }
    this.persist();
  }

  public saveCategory(cat: ItemCategory) {
    const index = this.state.categories.findIndex((c) => c.CATEGORYID === cat.CATEGORYID);
    if (index >= 0) {
      this.state.categories[index] = cat;
    } else {
      this.state.categories.push(cat);
    }
    this.persist();
  }

  public deleteCategory(catId: number) {
    this.state.categories = this.state.categories.filter((c) => c.CATEGORYID !== catId);
    this.persist();
  }

  public saveBrand(brand: Brand) {
    const index = this.state.brands.findIndex((b) => b.BRANDID === brand.BRANDID);
    if (index >= 0) {
      this.state.brands[index] = brand;
    } else {
      this.state.brands.push(brand);
    }
    this.persist();
  }

  public deleteBrand(brandId: string) {
    this.state.brands = this.state.brands.filter((b) => b.BRANDID !== brandId);
    this.persist();
  }

  public savePricePolicy(pp: PricePolicyHeader) {
    const index = this.state.pricePolicies.findIndex((p) => p.DOCUMENT_NO === pp.DOCUMENT_NO);
    if (index >= 0) {
      this.state.pricePolicies[index] = pp;
    } else {
      this.state.pricePolicies.push(pp);
    }
    this.persist();
  }

  public deletePricePolicy(docNo: string) {
    this.state.pricePolicies = this.state.pricePolicies.filter((p) => p.DOCUMENT_NO !== docNo);
    this.persist();
  }

  public saveVoucherType(vt: VoucherTypeConfig) {
    const index = this.state.voucherTypes.findIndex((v) => v.vouchertype === vt.vouchertype);
    if (index >= 0) {
      this.state.voucherTypes[index] = vt;
    } else {
      this.state.voucherTypes.push(vt);
    }
    this.persist();
  }

  public saveCostCentre(cc: CostCentre) {
    const index = this.state.costCentres.findIndex((c) => c.GROUPCODE === cc.GROUPCODE);
    if (index >= 0) {
      this.state.costCentres[index] = cc;
    } else {
      this.state.costCentres.push(cc);
    }
    this.persist();
  }

  public saveFiscalYear(fy: FiscalYear) {
    const index = this.state.fiscalYears.findIndex((f) => f.year === fy.year);
    if (index >= 0) {
      this.state.fiscalYears[index] = fy;
    } else {
      this.state.fiscalYears.push(fy);
    }
    this.persist();
  }

  public setActiveFiscalYear(year: string) {
    this.state.activeFiscalYear = year;
    this.persist();
  }

  // --- AUTOMATED LEDGER POSTING & TRANSACTIONS ---

  // 1. Post Sale Invoice
  public postSaleInvoice(invoice: SaleInvoiceHeader) {
    const ctrl = this.state.productControl;
    const transNo = Date.now();
    const newVouchers: VoucherRow[] = [];
    let seq = 1;

    const costCenter = invoice.GroupCode || 'CC-01';
    const paymentMode = invoice.PaymentMode || invoice.SalesType;

    // Dr. Cash / Bank / Both (Split) / Customer Account for Net Amount
    if (paymentMode === 'Both') {
      const cashAmt = Math.max(0, Number(invoice.CashAmount || 0));
      const bankAmt = Math.max(0, Number(invoice.BankAmount || 0));
      const cashAccCode = invoice.CashAccountCode || ctrl.CashAccount;
      const cashAcc = this.getAccount(cashAccCode);
      const bankAccCode =
        invoice.BankAccountCode ||
        this.state.chartOfAccounts.find((a) => a.AccountCategory === 'Bank' && a.LevelNo === 3)?.AccountCode ||
        '01-001-0003';
      const bankAcc = this.getAccount(bankAccCode);

      if (cashAmt > 0) {
        newVouchers.push({
          VoucherType: 'SINV',
          TransactionNO: transNo,
          SeqNo: seq++,
          VoucherID: invoice.SaleInvoiceCode,
          VoucherDate: invoice.InvoiceDate,
          AccountCode: cashAccCode,
          AccountName: invoice.CashAccountName || cashAcc?.AccountName || ctrl.CashName,
          Narration: `POS Cash Tender #${invoice.SaleInvoiceCode} - ${invoice.Name}`,
          Debit: cashAmt,
          Credit: 0,
          Status: '1',
          Documentno: invoice.SaleInvoiceCode,
          GroupCode: costCenter,
        });
      }
      if (bankAmt > 0) {
        newVouchers.push({
          VoucherType: 'SINV',
          TransactionNO: transNo,
          SeqNo: seq++,
          VoucherID: invoice.SaleInvoiceCode,
          VoucherDate: invoice.InvoiceDate,
          AccountCode: bankAccCode,
          AccountName: invoice.BankAccountName || bankAcc?.AccountName || 'Bank Account',
          Narration: `POS Bank Tender #${invoice.SaleInvoiceCode} - ${invoice.Name}${invoice.BankReference ? ` (Ref: ${invoice.BankReference})` : ''}`,
          Debit: bankAmt,
          Credit: 0,
          Status: '1',
          Documentno: invoice.SaleInvoiceCode,
          GroupCode: costCenter,
        });
      }
    } else if (paymentMode === 'Bank') {
      const bankAccCode =
        invoice.BankAccountCode ||
        this.state.chartOfAccounts.find((a) => a.AccountCategory === 'Bank' && a.LevelNo === 3)?.AccountCode ||
        '01-001-0003';
      const bankAcc = this.getAccount(bankAccCode);

      newVouchers.push({
        VoucherType: 'SINV',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: invoice.SaleInvoiceCode,
        VoucherDate: invoice.InvoiceDate,
        AccountCode: bankAccCode,
        AccountName: invoice.BankAccountName || bankAcc?.AccountName || 'Bank Account',
        Narration: `POS Bank Sale #${invoice.SaleInvoiceCode} - ${invoice.Name}${invoice.BankReference ? ` (Ref: ${invoice.BankReference})` : ''}`,
        Debit: invoice.NetAmount,
        Credit: 0,
        Status: '1',
        Documentno: invoice.SaleInvoiceCode,
        GroupCode: costCenter,
      });
    } else if (paymentMode === 'Cash') {
      const cashAccCode = invoice.CashAccountCode || ctrl.CashAccount;
      const cashAcc = this.getAccount(cashAccCode);
      const cashAccName = invoice.IsPOS
        ? invoice.CashAccountName || cashAcc?.AccountName || ctrl.CashName
        : 'Cash Sales';

      newVouchers.push({
        VoucherType: 'SINV',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: invoice.SaleInvoiceCode,
        VoucherDate: invoice.InvoiceDate,
        AccountCode: cashAccCode,
        AccountName: cashAccName,
        Narration: invoice.IsPOS
          ? `POS Cash Sale #${invoice.SaleInvoiceCode} - ${invoice.Name}`
          : `Sale Invoice #${invoice.SaleInvoiceCode} [${invoice.SalesType}]`,
        Debit: invoice.NetAmount,
        Credit: 0,
        Status: '1',
        Documentno: invoice.SaleInvoiceCode,
        GroupCode: costCenter,
      });
    } else {
      const customerAcc = invoice.PartyCode || ctrl.CashAccount;
      const customerName = invoice.Name;

      newVouchers.push({
        VoucherType: 'SINV',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: invoice.SaleInvoiceCode,
        VoucherDate: invoice.InvoiceDate,
        AccountCode: customerAcc,
        AccountName: customerName,
        Narration: `Sale Invoice #${invoice.SaleInvoiceCode} [${invoice.SalesType}]`,
        Debit: invoice.NetAmount,
        Credit: 0,
        Status: '1',
        Documentno: invoice.SaleInvoiceCode,
        GroupCode: costCenter,
      });
    }

    // Cr. Sales Revenue Account for Gross Total
    newVouchers.push({
      VoucherType: 'SINV',
      TransactionNO: transNo,
      SeqNo: seq++,
      VoucherID: invoice.SaleInvoiceCode,
      VoucherDate: invoice.InvoiceDate,
      AccountCode: ctrl.SaleAccountCode,
      AccountName: ctrl.saleaccountname,
      Narration: `Sales Gross Turnover #${invoice.SaleInvoiceCode}`,
      Debit: 0,
      Credit: invoice.TotalAmount,
      Status: '1',
      Documentno: invoice.SaleInvoiceCode,
      GroupCode: costCenter,
    });

    // Cr. Sales Tax Output (if any)
    if (invoice.SaleTaxAmount > 0 && ctrl.SaleTaxAccountCode) {
      newVouchers.push({
        VoucherType: 'SINV',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: invoice.SaleInvoiceCode,
        VoucherDate: invoice.InvoiceDate,
        AccountCode: ctrl.SaleTaxAccountCode,
        AccountName: ctrl.SaleTaxAccountName,
        Narration: `Sales Tax (GST) collected on #${invoice.SaleInvoiceCode}`,
        Debit: 0,
        Credit: invoice.SaleTaxAmount,
        Status: '1',
        Documentno: invoice.SaleInvoiceCode,
        GroupCode: costCenter,
      });
    }

    // Cr. Freight Account (if any)
    if (invoice.Freight > 0 && ctrl.FreightAccountCode) {
      newVouchers.push({
        VoucherType: 'SINV',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: invoice.SaleInvoiceCode,
        VoucherDate: invoice.InvoiceDate,
        AccountCode: ctrl.FreightAccountCode,
        AccountName: ctrl.FreighAccountName,
        Narration: `Freight charged on invoice #${invoice.SaleInvoiceCode}`,
        Debit: 0,
        Credit: invoice.Freight,
        Status: '1',
        Documentno: invoice.SaleInvoiceCode,
        GroupCode: costCenter,
      });
    }

    // Dr. Discount Allowed (if any)
    if (invoice.DiscountAmount > 0 && ctrl.DiscountAccountCode) {
      newVouchers.push({
        VoucherType: 'SINV',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: invoice.SaleInvoiceCode,
        VoucherDate: invoice.InvoiceDate,
        AccountCode: ctrl.DiscountAccountCode,
        AccountName: ctrl.DiscountAccountName,
        Narration: `Discount granted on invoice #${invoice.SaleInvoiceCode}`,
        Debit: invoice.DiscountAmount,
        Credit: 0,
        Status: '1',
        Documentno: invoice.SaleInvoiceCode,
        GroupCode: costCenter,
      });
    }

    // Cost of Goods Sold (COGS) & Inventory reduction perpetual entry
    let totalCostOfGoods = 0;
    invoice.items.forEach((item) => {
      const stockItem = this.state.items.find((i) => i.ItemCode === item.ItemCode);
      const unitCost = item.CostRate || stockItem?.PurchaseRate || 0;
      totalCostOfGoods += unitCost * item.Quantity;

      // Deduct inventory
      if (stockItem) {
        stockItem.CurrentStock = Math.max(0, stockItem.CurrentStock - item.Quantity);
      }
    });

    if (totalCostOfGoods > 0 && ctrl.COGSAccountCode && ctrl.InventoryAccountCode) {
      // Dr. COGS Expense
      newVouchers.push({
        VoucherType: 'SINV',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: invoice.SaleInvoiceCode,
        VoucherDate: invoice.InvoiceDate,
        AccountCode: ctrl.COGSAccountCode,
        AccountName: ctrl.COGSAccountName,
        Narration: `COGS perpetual cost of #${invoice.SaleInvoiceCode}`,
        Debit: totalCostOfGoods,
        Credit: 0,
        Status: '1',
        Documentno: invoice.SaleInvoiceCode,
        GroupCode: costCenter,
      });
      // Cr. Merchandise Inventory Asset
      newVouchers.push({
        VoucherType: 'SINV',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: invoice.SaleInvoiceCode,
        VoucherDate: invoice.InvoiceDate,
        AccountCode: ctrl.InventoryAccountCode,
        AccountName: ctrl.inventroyaccountname,
        Narration: `Inventory relief for #${invoice.SaleInvoiceCode}`,
        Debit: 0,
        Credit: totalCostOfGoods,
        Status: '1',
        Documentno: invoice.SaleInvoiceCode,
        GroupCode: costCenter,
      });
    }

    // Save invoice & vouchers
    this.state.saleInvoices.unshift(invoice);
    this.state.vouchers.push(...newVouchers);
    this.advanceDocSeq('SINV');
    this.persist();
  }

  // 2. Post Purchase Invoice
  public postPurchaseInvoice(purchase: PurchaseHeader) {
    const ctrl = this.state.productControl;
    const transNo = Date.now();
    const newVouchers: VoucherRow[] = [];
    let seq = 1;
    const costCenter = purchase.GroupCode || 'CC-01';

    // Dr. Inventory Asset for Gross Amount
    newVouchers.push({
      VoucherType: 'PINV',
      TransactionNO: transNo,
      SeqNo: seq++,
      VoucherID: purchase.PurchaseInvoiceCode,
      VoucherDate: purchase.PurchaseInvoiceDate,
      AccountCode: ctrl.InventoryAccountCode,
      AccountName: ctrl.inventroyaccountname,
      Narration: `Inventory addition Bill #${purchase.PurchaseInvoiceCode}`,
      Debit: purchase.TotalAmount,
      Credit: 0,
      Status: '1',
      Documentno: purchase.PurchaseInvoiceCode,
      GroupCode: costCenter,
    });

    // Dr. Sales Tax Input (Advance Tax Asset)
    if (purchase.SaleTaxAmount > 0) {
      const inputTaxAcc = '01-003-0002'; // Sales Tax Input Asset
      newVouchers.push({
        VoucherType: 'PINV',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: purchase.PurchaseInvoiceCode,
        VoucherDate: purchase.PurchaseInvoiceDate,
        AccountCode: inputTaxAcc,
        AccountName: 'Sales Tax Input (Advance Tax Paid)',
        Narration: `Input GST claimed on Bill #${purchase.PurchaseInvoiceCode}`,
        Debit: purchase.SaleTaxAmount,
        Credit: 0,
        Status: '1',
        Documentno: purchase.PurchaseInvoiceCode,
        GroupCode: costCenter,
      });
    }

    // Cr. Supplier Account or Cash for Net Amount
    const supplierAcc =
      purchase.PurchaseType === 'Cash'
        ? ctrl.CashAccount
        : purchase.PartyCode || ctrl.CashAccount;

    newVouchers.push({
      VoucherType: 'PINV',
      TransactionNO: transNo,
      SeqNo: seq++,
      VoucherID: purchase.PurchaseInvoiceCode,
      VoucherDate: purchase.PurchaseInvoiceDate,
      AccountCode: supplierAcc,
      AccountName: purchase.Name,
      Narration: `Purchase Bill Payable #${purchase.PurchaseInvoiceCode}`,
      Debit: 0,
      Credit: purchase.NetAmount,
      Status: '1',
      Documentno: purchase.PurchaseInvoiceCode,
      GroupCode: costCenter,
    });

    // Cr. Discount Received (if any)
    if (purchase.DiscountAmount > 0) {
      const discIncomeAcc = '03-002-0001';
      newVouchers.push({
        VoucherType: 'PINV',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: purchase.PurchaseInvoiceCode,
        VoucherDate: purchase.PurchaseInvoiceDate,
        AccountCode: discIncomeAcc,
        AccountName: 'Discount Received from Suppliers',
        Narration: `Supplier discount on Bill #${purchase.PurchaseInvoiceCode}`,
        Debit: 0,
        Credit: purchase.DiscountAmount,
        Status: '1',
        Documentno: purchase.PurchaseInvoiceCode,
        GroupCode: costCenter,
      });
    }

    // Increment inventory quantity
    purchase.items.forEach((item) => {
      const stockItem = this.state.items.find((i) => i.ItemCode === item.ItemCode);
      if (stockItem) {
        stockItem.CurrentStock += item.Quantity;
        // Update purchase rate
        stockItem.PurchaseRate = item.PurchaseRate;
      }
    });

    this.state.purchases.unshift(purchase);
    this.state.vouchers.push(...newVouchers);
    this.advanceDocSeq('PINV');
    this.persist();
  }

  // 3. Post Sale Return
  public postSaleReturn(sr: SrHeader) {
    const ctrl = this.state.productControl;
    const transNo = Date.now();
    const newVouchers: VoucherRow[] = [];
    let seq = 1;
    const costCenter = sr.GroupCode || 'CC-01';

    // Dr. Sale Return Account
    newVouchers.push({
      VoucherType: 'SRTN',
      TransactionNO: transNo,
      SeqNo: seq++,
      VoucherID: sr.SrNo,
      VoucherDate: sr.SrDate,
      AccountCode: ctrl.SrAccountCode,
      AccountName: ctrl.sraccountname,
      Narration: `Sales Return Note #${sr.SrNo}`,
      Debit: sr.GrossAmount,
      Credit: 0,
      Status: '1',
      Documentno: sr.SrNo,
      GroupCode: costCenter,
    });

    // Dr. Sales Tax Output reversal
    if (sr.STAmount > 0 && ctrl.SaleTaxAccountCode) {
      newVouchers.push({
        VoucherType: 'SRTN',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: sr.SrNo,
        VoucherDate: sr.SrDate,
        AccountCode: ctrl.SaleTaxAccountCode,
        AccountName: ctrl.SaleTaxAccountName,
        Narration: `Tax reversal on Return #${sr.SrNo}`,
        Debit: sr.STAmount,
        Credit: 0,
        Status: '1',
        Documentno: sr.SrNo,
        GroupCode: costCenter,
      });
    }

    // Cr. Customer / Cash
    const partyAcc = sr.SrType === 'Cash' ? ctrl.CashAccount : sr.PartyCode;
    newVouchers.push({
      VoucherType: 'SRTN',
      TransactionNO: transNo,
      SeqNo: seq++,
      VoucherID: sr.SrNo,
      VoucherDate: sr.SrDate,
      AccountCode: partyAcc,
      AccountName: sr.Name,
      Narration: `Customer credit against Return #${sr.SrNo}`,
      Debit: 0,
      Credit: sr.NetAmount,
      Status: '1',
      Documentno: sr.SrNo,
      GroupCode: costCenter,
    });

    // Restock items into inventory
    let returnCost = 0;
    sr.items.forEach((item) => {
      const stockItem = this.state.items.find((i) => i.ItemCode === item.ItemCode);
      if (stockItem) {
        stockItem.CurrentStock += item.Quantity;
        returnCost += stockItem.PurchaseRate * item.Quantity;
      }
    });

    if (returnCost > 0 && ctrl.InventoryAccountCode && ctrl.COGSAccountCode) {
      newVouchers.push({
        VoucherType: 'SRTN',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: sr.SrNo,
        VoucherDate: sr.SrDate,
        AccountCode: ctrl.InventoryAccountCode,
        AccountName: ctrl.inventroyaccountname,
        Narration: `Restocking inventory on Return #${sr.SrNo}`,
        Debit: returnCost,
        Credit: 0,
        Status: '1',
        Documentno: sr.SrNo,
        GroupCode: costCenter,
      });
      newVouchers.push({
        VoucherType: 'SRTN',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: sr.SrNo,
        VoucherDate: sr.SrDate,
        AccountCode: ctrl.COGSAccountCode,
        AccountName: ctrl.COGSAccountName,
        Narration: `COGS reversal on Return #${sr.SrNo}`,
        Debit: 0,
        Credit: returnCost,
        Status: '1',
        Documentno: sr.SrNo,
        GroupCode: costCenter,
      });
    }

    this.state.saleReturns.unshift(sr);
    this.state.vouchers.push(...newVouchers);
    this.advanceDocSeq('SRTN');
    this.persist();
  }

  // 3.5. Post Purchase Return
  public postPurchaseReturn(pr: PrHeader) {
    const ctrl = this.state.productControl;
    const transNo = Date.now();
    const newVouchers: VoucherRow[] = [];
    let seq = 1;
    const costCenter = pr.GroupCode || 'CC-01';

    // Dr. Supplier Account / Cash for Net Amount
    const supplierAcc = pr.PartyCode || ctrl.CashAccount;

    newVouchers.push({
      VoucherType: 'PRTN',
      TransactionNO: transNo,
      SeqNo: seq++,
      VoucherID: pr.PrNo,
      VoucherDate: pr.PrDate,
      AccountCode: supplierAcc,
      AccountName: pr.Name,
      Narration: `Purchase Return to Supplier #${pr.PrNo}`,
      Debit: pr.NetAmount,
      Credit: 0,
      Status: '1',
      Documentno: pr.PrNo,
      GroupCode: costCenter,
    });

    // Cr. Merchandise Inventory for Gross Amount
    newVouchers.push({
      VoucherType: 'PRTN',
      TransactionNO: transNo,
      SeqNo: seq++,
      VoucherID: pr.PrNo,
      VoucherDate: pr.PrDate,
      AccountCode: ctrl.InventoryAccountCode,
      AccountName: ctrl.inventroyaccountname,
      Narration: `Inventory return out on #${pr.PrNo}`,
      Debit: 0,
      Credit: pr.GrossAmount,
      Status: '1',
      Documentno: pr.PrNo,
      GroupCode: costCenter,
    });

    // Cr. Sales Tax Input reversal (if any)
    if (pr.SaleTaxAmount > 0) {
      const inputTaxAcc = '01-003-0002'; // Sales Tax Input Asset
      newVouchers.push({
        VoucherType: 'PRTN',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: pr.PrNo,
        VoucherDate: pr.PrDate,
        AccountCode: inputTaxAcc,
        AccountName: 'Sales Tax Input (Advance Tax Paid)',
        Narration: `Input tax reversal on Purchase Return #${pr.PrNo}`,
        Debit: 0,
        Credit: pr.SaleTaxAmount,
        Status: '1',
        Documentno: pr.PrNo,
        GroupCode: costCenter,
      });
    }

    // Dr. Discount reversal if any
    if (pr.DiscountAmount > 0) {
      const discIncomeAcc = '03-002-0001';
      newVouchers.push({
        VoucherType: 'PRTN',
        TransactionNO: transNo,
        SeqNo: seq++,
        VoucherID: pr.PrNo,
        VoucherDate: pr.PrDate,
        AccountCode: discIncomeAcc,
        AccountName: 'Discount Received from Suppliers',
        Narration: `Discount reversal on Purchase Return #${pr.PrNo}`,
        Debit: pr.DiscountAmount,
        Credit: 0,
        Status: '1',
        Documentno: pr.PrNo,
        GroupCode: costCenter,
      });
    }

    // Deduct stock from inventory
    pr.items.forEach((item) => {
      const stockItem = this.state.items.find((i) => i.ItemCode === item.ItemCode);
      if (stockItem) {
        stockItem.CurrentStock = Math.max(0, stockItem.CurrentStock - item.Quantity);
      }
    });

    this.state.purchaseReturns.unshift(pr);
    this.state.vouchers.push(...newVouchers);
    this.advanceDocSeq('PRTN');
    this.persist();
  }

  // 4. Post Stock Adjustment
  public postStockAdjustment(sa: SAHeader) {
    const ctrl = this.state.productControl;
    const transNo = Date.now();
    const newVouchers: VoucherRow[] = [];
    let seq = 1;

    let totalAdjustmentVal = 0;

    sa.items.forEach((item) => {
      const stockItem = this.state.items.find((i) => i.ItemCode === item.ItemCode);
      if (stockItem) {
        stockItem.CurrentStock += item.Quantity;
        const lineVal = item.Quantity * item.UnitCost;
        totalAdjustmentVal += lineVal;
      }
    });

    if (totalAdjustmentVal !== 0) {
      if (totalAdjustmentVal > 0) {
        // Surplus: Dr. Inventory Asset, Cr. Stock Adjustment Gain
        newVouchers.push({
          VoucherType: 'STAD',
          TransactionNO: transNo,
          SeqNo: seq++,
          VoucherID: sa.Documentno,
          VoucherDate: sa.DocumentDate,
          AccountCode: ctrl.InventoryAccountCode,
          AccountName: ctrl.inventroyaccountname,
          Narration: `Surplus stock adjustment #${sa.Documentno}`,
          Debit: totalAdjustmentVal,
          Credit: 0,
          Status: '1',
        });
        newVouchers.push({
          VoucherType: 'STAD',
          TransactionNO: transNo,
          SeqNo: seq++,
          VoucherID: sa.Documentno,
          VoucherDate: sa.DocumentDate,
          AccountCode: '03-002-0001',
          AccountName: 'Other Operating Income / Stock Gain',
          Narration: `Gain on physical stock count #${sa.Documentno}`,
          Debit: 0,
          Credit: totalAdjustmentVal,
          Status: '1',
        });
      } else {
        // Damage / Loss: Dr. Stock Shrinkage Expense, Cr. Inventory Asset
        const absVal = Math.abs(totalAdjustmentVal);
        newVouchers.push({
          VoucherType: 'STAD',
          TransactionNO: transNo,
          SeqNo: seq++,
          VoucherID: sa.Documentno,
          VoucherDate: sa.DocumentDate,
          AccountCode: '04-002-0006',
          AccountName: 'Stock Shrinkage & Damage Loss',
          Narration: `Damaged/lost stock write-off #${sa.Documentno}`,
          Debit: absVal,
          Credit: 0,
          Status: '1',
        });
        newVouchers.push({
          VoucherType: 'STAD',
          TransactionNO: transNo,
          SeqNo: seq++,
          VoucherID: sa.Documentno,
          VoucherDate: sa.DocumentDate,
          AccountCode: ctrl.InventoryAccountCode,
          AccountName: ctrl.inventroyaccountname,
          Narration: `Stock write-down #${sa.Documentno}`,
          Debit: 0,
          Credit: absVal,
          Status: '1',
        });
      }
    }

    this.state.stockAdjustments.unshift(sa);
    this.state.vouchers.push(...newVouchers);
    this.advanceDocSeq('STAD');
    this.persist();
  }

  // 5. Post General Journal / Cash / Bank Voucher
  public postVoucher(vouchers: VoucherRow[]) {
    this.state.vouchers.push(...vouchers);
    if (vouchers[0]?.VoucherType) {
      this.advanceDocSeq(vouchers[0].VoucherType);
    }
    this.persist();
  }

  /**
   * Computes exact ledger opening balance for an account strictly BEFORE the given YYYY-MM-DD date.
   */
  public getAccountOpeningBalanceAsOf(accountCode: string, beforeDate: string): number {
    const acc = this.state.chartOfAccounts.find((a) => a.AccountCode === accountCode);
    if (!acc) return 0;

    let debits = acc.OpeningDr || 0;
    let credits = acc.OpeningCr || 0;

    this.state.vouchers.forEach((v) => {
      if (v.AccountCode === accountCode && v.Status === '1' && v.VoucherDate < beforeDate) {
        debits += v.Debit || 0;
        credits += v.Credit || 0;
      }
    });

    if (
      acc.AccountCategory === 'Asset' ||
      acc.AccountCategory === 'Assets' ||
      acc.AccountCategory === 'Cash' ||
      acc.AccountCategory === 'Bank' ||
      acc.AccountCategory === 'Customer' ||
      acc.AccountCategory === 'Inventory' ||
      acc.AccountCategory === 'Expense' ||
      acc.AccountCategory === 'Payroll' ||
      acc.AccountType === 'D' ||
      acc.AccountType === 'Assets A' ||
      acc.AccountType === 'Expenses E'
    ) {
      return debits - credits;
    }
    return credits - debits;
  }

  /**
   * Saves/updates Cash Book or Bank Book Receipt & Payment rows for a given account & date.
   * Preserves non-book automated vouchers (e.g. SINV, PINV, JV) untouched.
   */
  public saveBookDayVouchers(params: {
    bookAccountCode: string;
    bookDate: string;
    bookKind: 'cash' | 'bank';
    deletedVoucherIds: string[];
    entries: Array<{
      existingVoucherId?: string;
      kind: 'receipt' | 'payment';
      voucherId: string;
      counterAccountCode: string;
      groupCode: string;
      chequeNo?: string;
      chequeDate?: string;
      narration: string;
      amount: number;
    }>;
  }): { savedCount: number; deletedCount: number } {
    const { bookAccountCode, bookDate, bookKind, deletedVoucherIds, entries } = params;
    const bookAcc = this.getAccount(bookAccountCode);
    const bookAccName = bookAcc?.AccountName || (bookKind === 'cash' ? 'Cash Account' : 'Bank Account');
    const allowedBookTypes = bookKind === 'cash' ? ['CRV', 'CPV'] : ['BRV', 'BPV'];

    const idsToPurge = new Set<string>(deletedVoucherIds.filter(Boolean));
    entries.forEach((e) => {
      if (e.existingVoucherId) {
        idsToPurge.add(e.existingVoucherId);
      }
      if (e.voucherId) {
        idsToPurge.add(e.voucherId);
      }
    });

    let deletedCount = 0;
    if (idsToPurge.size > 0) {
      this.state.vouchers = this.state.vouchers.filter((v) => {
        if (idsToPurge.has(v.VoucherID) && allowedBookTypes.includes(v.VoucherType)) {
          deletedCount += 1;
          return false;
        }
        return true;
      });
    }

    // Group entries sharing the same (voucherId, kind) so multi-line vouchers stay balanced
    const grouped = new Map<string, typeof entries>();
    entries.forEach((entry) => {
      if (!entry.counterAccountCode || Number(entry.amount) <= 0) return;
      const vType =
        bookKind === 'cash'
          ? entry.kind === 'receipt'
            ? 'CRV'
            : 'CPV'
          : entry.kind === 'receipt'
          ? 'BRV'
          : 'BPV';
      const finalVoucherId = entry.voucherId?.trim() || this.getNextDocNo(vType, bookDate);
      const key = `${vType}::${finalVoucherId}`;
      const list = grouped.get(key) || [];
      list.push({ ...entry, voucherId: finalVoucherId });
      grouped.set(key, list);
    });

    let savedCount = 0;
    const baseTransNo = Date.now();
    let groupIdx = 0;

    grouped.forEach((groupRows, key) => {
      const [vType, vId] = key.split('::');
      const isReceipt = vType === 'CRV' || vType === 'BRV';
      const transNo = baseTransNo + groupIdx;
      groupIdx += 1;

      const totalAmt = groupRows.reduce((s, r) => s + Number(r.amount || 0), 0);
      const firstRow = groupRows[0];
      const newRows: VoucherRow[] = [];
      let seq = 1;

      if (isReceipt) {
        // Debit Cash/Bank Book Account
        newRows.push({
          VoucherType: vType,
          TransactionNO: transNo,
          SeqNo: seq++,
          VoucherID: vId,
          VoucherDate: bookDate,
          AccountCode: bookAccountCode,
          AccountName: bookAccName,
          Narration:
            firstRow.narration ||
            `${bookKind === 'cash' ? 'Cash' : 'Bank'} receipt (${vId})`,
          Debit: totalAmt,
          Credit: 0,
          Status: '1',
          GroupCode: firstRow.groupCode || 'CC-01',
          ChequeNo: bookKind === 'bank' && firstRow.chequeNo ? firstRow.chequeNo : undefined,
          ChequeDate: bookKind === 'bank' && firstRow.chequeDate ? firstRow.chequeDate : undefined,
          UserCode: this.state.currentUser?.username || 'ADMIN',
        });

        groupRows.forEach((r) => {
          const counterAcc = this.getAccount(r.counterAccountCode);
          newRows.push({
            VoucherType: vType,
            TransactionNO: transNo,
            SeqNo: seq++,
            VoucherID: vId,
            VoucherDate: bookDate,
            AccountCode: r.counterAccountCode,
            AccountName: counterAcc?.AccountName || '',
            Narration: r.narration || `${bookKind === 'cash' ? 'Cash' : 'Bank'} receipt`,
            Debit: 0,
            Credit: Number(r.amount),
            Status: '1',
            GroupCode: r.groupCode || 'CC-01',
            ChequeNo: bookKind === 'bank' && r.chequeNo ? r.chequeNo : undefined,
            ChequeDate: bookKind === 'bank' && r.chequeDate ? r.chequeDate : undefined,
            UserCode: this.state.currentUser?.username || 'ADMIN',
          });
        });
      } else {
        // Payment: Debit Counter Account(s), Credit Cash/Bank Book Account
        groupRows.forEach((r) => {
          const counterAcc = this.getAccount(r.counterAccountCode);
          newRows.push({
            VoucherType: vType,
            TransactionNO: transNo,
            SeqNo: seq++,
            VoucherID: vId,
            VoucherDate: bookDate,
            AccountCode: r.counterAccountCode,
            AccountName: counterAcc?.AccountName || '',
            Narration: r.narration || `${bookKind === 'cash' ? 'Cash' : 'Bank'} payment`,
            Debit: Number(r.amount),
            Credit: 0,
            Status: '1',
            GroupCode: r.groupCode || 'CC-01',
            ChequeNo: bookKind === 'bank' && r.chequeNo ? r.chequeNo : undefined,
            ChequeDate: bookKind === 'bank' && r.chequeDate ? r.chequeDate : undefined,
            UserCode: this.state.currentUser?.username || 'ADMIN',
          });
        });

        newRows.push({
          VoucherType: vType,
          TransactionNO: transNo,
          SeqNo: seq++,
          VoucherID: vId,
          VoucherDate: bookDate,
          AccountCode: bookAccountCode,
          AccountName: bookAccName,
          Narration:
            firstRow.narration ||
            `${bookKind === 'cash' ? 'Cash' : 'Bank'} payment (${vId})`,
          Debit: 0,
          Credit: totalAmt,
          Status: '1',
          GroupCode: firstRow.groupCode || 'CC-01',
          ChequeNo: bookKind === 'bank' && firstRow.chequeNo ? firstRow.chequeNo : undefined,
          ChequeDate: bookKind === 'bank' && firstRow.chequeDate ? firstRow.chequeDate : undefined,
          UserCode: this.state.currentUser?.username || 'ADMIN',
        });
      }

      this.state.vouchers.push(...newRows);
      if (!firstRow.existingVoucherId) {
        const vtCfg = this.state.voucherTypes.find((vt) => vt.vouchertype === vType);
        if (vtCfg) {
          vtCfg.nextSeq += 1;
        }
      }
      savedCount += 1;
    });

    this.persist();
    return { savedCount, deletedCount };
  }

  // 6. Cheque Management
  public saveChequeReceipt(chq: ChequeReceipt) {
    const idx = this.state.chequeReceipts.findIndex((c) => c.DOCUMENT_NO === chq.DOCUMENT_NO);
    if (idx >= 0) {
      this.state.chequeReceipts[idx] = chq;
    } else {
      this.state.chequeReceipts.unshift(chq);
    }
    this.persist();
  }

  public clearChequeReceipt(docNo: string, depositBankAccCode: string, clearDate: string) {
    const chq = this.state.chequeReceipts.find((c) => c.DOCUMENT_NO === docNo);
    if (!chq) return;

    chq.CHEQUE_STATUS = 'Cleared';
    chq.CHEQUE_CLEAR_DATE = clearDate;
    chq.DEPOSIT_ACCOUNT_CODE = depositBankAccCode;

    const bankAcc = this.getAccount(depositBankAccCode);
    chq.DEPOSIT_ACCOUNT_NAME = bankAcc?.AccountName || 'Bank Account';

    // Post Bank Receipt Voucher: Dr. Bank Account, Cr. Cheques In Hand
    const transNo = Date.now();
    const vID = this.getNextDocNo('BRV', clearDate);
    const newVouchers: VoucherRow[] = [
      {
        VoucherType: 'BRV',
        TransactionNO: transNo,
        SeqNo: 1,
        VoucherID: vID,
        VoucherDate: clearDate,
        AccountCode: depositBankAccCode,
        AccountName: bankAcc?.AccountName,
        Narration: `Cheque #${chq.CHEQUE_NO} cleared from ${chq.NAME}`,
        Debit: chq.AMOUNT,
        Credit: 0,
        Status: '1',
        ChequeNo: chq.CHEQUE_NO,
        ChequeDate: chq.CHEQUE_DATE,
      },
      {
        VoucherType: 'BRV',
        TransactionNO: transNo,
        SeqNo: 2,
        VoucherID: vID,
        VoucherDate: clearDate,
        AccountCode: chq.GL_ACCOUNT_CODE || '01-001-0005',
        AccountName: 'Cheques in Hand / Clearing A/c',
        Narration: `Cheque #${chq.CHEQUE_NO} cleared deposit`,
        Debit: 0,
        Credit: chq.AMOUNT,
        Status: '1',
        ChequeNo: chq.CHEQUE_NO,
        ChequeDate: chq.CHEQUE_DATE,
      },
    ];

    chq.VOUCHER_TYPE = 'BRV';
    chq.VOUCHER_SEQ = vID;

    this.state.vouchers.push(...newVouchers);
    this.persist();
  }

  public saveChequeIssue(chq: ChequeIssue) {
    const idx = this.state.chequeIssues.findIndex((c) => c.DOCUMENT_NO === chq.DOCUMENT_NO);
    if (idx >= 0) {
      this.state.chequeIssues[idx] = chq;
    } else {
      this.state.chequeIssues.unshift(chq);
    }
    this.persist();
  }

  public clearChequeIssue(docNo: string, clearDate: string) {
    const chq = this.state.chequeIssues.find((c) => c.DOCUMENT_NO === docNo);
    if (!chq) return;

    chq.CHEQUE_STATUS = 'Cleared';
    chq.CHEQUE_CLEAR_DATE = clearDate;

    // Post Bank Payment Voucher: Dr. Cheques Issued A/c, Cr. Bank Account
    const transNo = Date.now();
    const vID = this.getNextDocNo('BPV', clearDate);
    const newVouchers: VoucherRow[] = [
      {
        VoucherType: 'BPV',
        TransactionNO: transNo,
        SeqNo: 1,
        VoucherID: vID,
        VoucherDate: clearDate,
        AccountCode: '02-001-0004', // Cheques Issued A/c
        AccountName: 'Cheques Issued / Outstanding A/c',
        Narration: `Cheque #${chq.CHEQUE_NO} honored to ${chq.NAME}`,
        Debit: chq.AMOUNT,
        Credit: 0,
        Status: '1',
        ChequeNo: chq.CHEQUE_NO,
      },
      {
        VoucherType: 'BPV',
        TransactionNO: transNo,
        SeqNo: 2,
        VoucherID: vID,
        VoucherDate: clearDate,
        AccountCode: chq.GL_ACCOUNT_CODE,
        AccountName: chq.GL_ACCOUNT_NAME,
        Narration: `Bank withdrawal for Cheque #${chq.CHEQUE_NO}`,
        Debit: 0,
        Credit: chq.AMOUNT,
        Status: '1',
        ChequeNo: chq.CHEQUE_NO,
      },
    ];

    chq.VOUCHER_TYPE = 'BPV';
    chq.VOUCHER_SEQ = vID;

    this.state.vouchers.push(...newVouchers);
    this.persist();
  }

  // --- Real-time Metrics & Profit Margins ---
  public getDashboardMetrics() {
    // 1. Total Cash Balance
    let cashBalance = 0;
    // 2. Total Bank Balance
    let bankBalance = 0;
    // 3. Accounts Receivable
    let receivables = 0;
    // 4. Accounts Payable
    let payables = 0;

    this.state.chartOfAccounts.forEach((acc) => {
      if (acc.LevelNo === 3) {
        const bal = this.getAccountBalance(acc.AccountCode);
        if (acc.AccountCategory === 'Cash') {
          cashBalance += bal;
        } else if (acc.AccountCategory === 'Bank') {
          bankBalance += bal;
        } else if (
          acc.AccountCategory === 'Customer' ||
          (acc.AccountCategory === 'Asset' && acc.MasterCode === '01-002') ||
          acc.MasterCode?.startsWith('01-002') ||
          acc.MasterCode?.startsWith('01002')
        ) {
          receivables += Math.max(0, bal);
        } else if (
          acc.AccountCategory === 'Vendor' ||
          (acc.AccountCategory === 'Liability' && acc.MasterCode === '02-001') ||
          acc.MasterCode?.startsWith('02-001') ||
          acc.MasterCode?.startsWith('02001')
        ) {
          payables += Math.max(0, bal);
        }
      }
    });

    // 5. Total Stock Valuation (units * cost)
    let totalStockUnits = 0;
    let totalStockValuation = 0;
    let lowStockCount = 0;

    this.state.items.forEach((item) => {
      totalStockUnits += item.CurrentStock;
      totalStockValuation += item.CurrentStock * item.PurchaseRate;
      if (item.ReorderLevel && item.CurrentStock <= item.ReorderLevel) {
        lowStockCount++;
      }
    });

    // 6. Revenue, COGS, Gross Profit, Operating Expenses, Net Profit
    let grossSales = 0;
    let salesReturns = 0;
    let cogs = 0;
    let operatingExpenses = 0;

    this.state.vouchers.forEach((v) => {
      if (v.Status !== '1') return;
      // Revenue
      if (v.AccountCode.startsWith('03-001-0001') || v.AccountCode.startsWith('03-001-0002')) {
        grossSales += v.Credit - v.Debit;
      }
      // Sales return
      if (v.AccountCode.startsWith('03-001-0003')) {
        salesReturns += v.Debit - v.Credit;
      }
      // COGS
      if (v.AccountCode.startsWith('04-001-0001')) {
        cogs += v.Debit - v.Credit;
      }
      // Operating Expenses
      if (v.AccountCode.startsWith('04-002') || v.AccountCode.startsWith('04-003')) {
        operatingExpenses += v.Debit - v.Credit;
      }
    });

    const netSales = Math.max(0, grossSales - salesReturns);
    const grossProfit = netSales - cogs;
    const netProfit = grossProfit - operatingExpenses;
    const grossMarginPercent = netSales > 0 ? (grossProfit / netSales) * 100 : 0;
    const netMarginPercent = netSales > 0 ? (netProfit / netSales) * 100 : 0;

    return {
      cashBalance,
      bankBalance,
      receivables,
      payables,
      totalStockUnits,
      totalStockValuation,
      lowStockCount,
      grossSales,
      netSales,
      cogs,
      grossProfit,
      operatingExpenses,
      netProfit,
      grossMarginPercent,
      netMarginPercent,
    };
  }

  // --- DRAFT FOR EDITING UN-POSTED ENTRIES ---
  public setEditingDraft(draft: { type: string; data: any; mode?: string; docNo?: string } | null) {
    this.editingDraft = draft;
    this.notify();
  }

  public getEditingDraft(): { type: string; data: any; mode?: string; docNo?: string } | null {
    return this.editingDraft;
  }

  public clearEditingDraft() {
    this.editingDraft = null;
    this.notify();
  }

  // --- UN-POST ENGINE: Purge System GL Vouchers, Revert Stock, & Stage for Edit ---

  public getSystemVouchersForDoc(voucherType: string, docNo: string): VoucherRow[] {
    const cleanDoc = (docNo || '').trim();
    return this.state.vouchers.filter((v) => {
      const vDoc = (v.Documentno || '').trim();
      const vId = (v.VoucherID || '').trim();
      if (voucherType === 'SINV') {
        return v.VoucherType === 'SINV' && (vDoc === cleanDoc || vId === cleanDoc);
      }
      if (voucherType === 'PINV') {
        return v.VoucherType === 'PINV' && (vDoc === cleanDoc || vId === cleanDoc);
      }
      if (voucherType === 'SRTN') {
        return v.VoucherType === 'SRTN' && (vDoc === cleanDoc || vId === cleanDoc);
      }
      if (voucherType === 'PRTN') {
        return v.VoucherType === 'PRTN' && (vDoc === cleanDoc || vId === cleanDoc);
      }
      if (voucherType === 'STAD' || voucherType === 'STKA') {
        return (
          (v.VoucherType === 'STAD' || v.VoucherType === 'STKA') &&
          (vDoc === cleanDoc || vId === cleanDoc)
        );
      }
      if (['CPV', 'CRV', 'BPV', 'BRV', 'JV'].includes(voucherType)) {
        return v.VoucherType === voucherType && (vId === cleanDoc || vDoc === cleanDoc);
      }
      return vDoc === cleanDoc || vId === cleanDoc;
    });
  }

  // 1. Unpost Sale Invoice
  public unpostSaleInvoice(invoiceCode: string): SaleInvoiceHeader | null {
    const invoice = this.state.saleInvoices.find((inv) => inv.SaleInvoiceCode === invoiceCode);
    if (!invoice) return null;

    // A. Revert stock deduction: add back sold items into inventory
    if (Array.isArray(invoice.items)) {
      invoice.items.forEach((item) => {
        const stockItem = this.state.items.find((i) => i.ItemCode === item.ItemCode);
        if (stockItem) {
          stockItem.CurrentStock += item.Quantity;
        }
      });
    }

    // B. Purge system-generated GL vouchers (SINV / POS)
    this.state.vouchers = this.state.vouchers.filter(
      (v) =>
        !(
          (v.VoucherType === 'SINV' || v.VoucherType === 'POS') &&
          (v.Documentno === invoiceCode || v.VoucherID === invoiceCode)
        )
    );

    // C. Remove from posted invoices list
    this.state.saleInvoices = this.state.saleInvoices.filter(
      (inv) => inv.SaleInvoiceCode !== invoiceCode
    );

    this.persist();
    return invoice;
  }

  // 2. Unpost Purchase Invoice
  public unpostPurchaseInvoice(purchaseCode: string): PurchaseHeader | null {
    const purchase = this.state.purchases.find(
      (p) => p.PurchaseInvoiceCode === purchaseCode
    );
    if (!purchase) return null;

    // A. Revert inventory addition: subtract purchased quantities
    if (Array.isArray(purchase.items)) {
      purchase.items.forEach((item) => {
        const stockItem = this.state.items.find((i) => i.ItemCode === item.ItemCode);
        if (stockItem) {
          stockItem.CurrentStock = Math.max(0, stockItem.CurrentStock - item.Quantity);
        }
      });
    }

    // B. Purge system-generated GL vouchers (PINV)
    this.state.vouchers = this.state.vouchers.filter(
      (v) =>
        !(
          v.VoucherType === 'PINV' &&
          (v.Documentno === purchaseCode || v.VoucherID === purchaseCode)
        )
    );

    // C. Remove from posted purchases
    this.state.purchases = this.state.purchases.filter(
      (p) => p.PurchaseInvoiceCode !== purchaseCode
    );

    this.persist();
    return purchase;
  }

  // 3. Unpost Sale Return
  public unpostSaleReturn(srNo: string): SrHeader | null {
    const sr = this.state.saleReturns.find((r) => r.SrNo === srNo);
    if (!sr) return null;

    // A. Revert inventory restocking: subtract returned items from inventory
    if (Array.isArray(sr.items)) {
      sr.items.forEach((item) => {
        const stockItem = this.state.items.find((i) => i.ItemCode === item.ItemCode);
        if (stockItem) {
          stockItem.CurrentStock = Math.max(0, stockItem.CurrentStock - item.Quantity);
        }
      });
    }

    // B. Purge system-generated GL vouchers (SRTN)
    this.state.vouchers = this.state.vouchers.filter(
      (v) =>
        !(
          v.VoucherType === 'SRTN' &&
          (v.Documentno === srNo || v.VoucherID === srNo)
        )
    );

    // C. Remove from posted sale returns
    this.state.saleReturns = this.state.saleReturns.filter((r) => r.SrNo !== srNo);

    this.persist();
    return sr;
  }

  // 4. Unpost Purchase Return
  public unpostPurchaseReturn(prNo: string): PrHeader | null {
    const pr = this.state.purchaseReturns.find((r) => r.PrNo === prNo);
    if (!pr) return null;

    // A. Revert inventory reduction: add back returned items into inventory
    if (Array.isArray(pr.items)) {
      pr.items.forEach((item) => {
        const stockItem = this.state.items.find((i) => i.ItemCode === item.ItemCode);
        if (stockItem) {
          stockItem.CurrentStock += item.Quantity;
        }
      });
    }

    // B. Purge system-generated GL vouchers (PRTN)
    this.state.vouchers = this.state.vouchers.filter(
      (v) =>
        !(
          v.VoucherType === 'PRTN' &&
          (v.Documentno === prNo || v.VoucherID === prNo)
        )
    );

    // C. Remove from posted purchase returns
    this.state.purchaseReturns = this.state.purchaseReturns.filter((r) => r.PrNo !== prNo);

    this.persist();
    return pr;
  }

  // 5. Unpost Stock Adjustment
  public unpostStockAdjustment(docNo: string): SAHeader | any {
    const sa = this.state.stockAdjustments.find((s) => s.Documentno === docNo);

    // A. Revert stock adjustment if structured SAHeader exists
    if (sa && Array.isArray(sa.items)) {
      sa.items.forEach((item) => {
        const stockItem = this.state.items.find((i) => i.ItemCode === item.ItemCode);
        if (stockItem) {
          // If was surplus (+), subtract; if was damage/shortage (-), add back
          stockItem.CurrentStock = Math.max(0, stockItem.CurrentStock - item.Quantity);
        }
      });
      this.state.stockAdjustments = this.state.stockAdjustments.filter(
        (s) => s.Documentno !== docNo
      );
    } else {
      // Check for STKA vouchers created from InventoryValuationView
      const relatedVouchers = this.state.vouchers.filter(
        (v) =>
          (v.VoucherType === 'STAD' || v.VoucherType === 'STKA') &&
          (v.VoucherID === docNo || v.Documentno === docNo)
      );
      if (relatedVouchers.length > 0) {
        // Inspect narration for quantity & item e.g. "Stock Deduction: ITM-001 (5 units)"
        relatedVouchers.forEach((v) => {
          const match = v.Narration?.match(/Stock (Addition|Deduction):?\s*([A-Za-z0-9_-]+)\s*\((\d+)\s*units\)/i);
          if (match) {
            const mode = match[1];
            const itemCode = match[2];
            const qty = parseInt(match[3], 10);
            const stockItem = this.state.items.find((i) => i.ItemCode === itemCode);
            if (stockItem && !isNaN(qty)) {
              if (mode.toLowerCase() === 'addition') {
                stockItem.CurrentStock = Math.max(0, stockItem.CurrentStock - qty);
              } else {
                stockItem.CurrentStock += qty;
              }
            }
          }
        });
      }
    }

    // B. Purge system-generated GL vouchers (STAD / STKA)
    this.state.vouchers = this.state.vouchers.filter(
      (v) =>
        !(
          (v.VoucherType === 'STAD' || v.VoucherType === 'STKA') &&
          (v.Documentno === docNo || v.VoucherID === docNo)
        )
    );

    this.persist();
    return sa || { Documentno: docNo };
  }

  // 6. Unpost Financial Voucher (CPV, CRV, BPV, BRV, JV)
  public unpostFinancialVoucher(voucherId: string, transNo?: number): VoucherRow[] {
    const cleanId = (voucherId || '').trim();
    const removedRows: VoucherRow[] = [];

    this.state.vouchers = this.state.vouchers.filter((v) => {
      const match =
        (cleanId && (v.VoucherID === cleanId || v.Documentno === cleanId)) ||
        (transNo && v.TransactionNO === transNo);
      if (match) {
        removedRows.push(v);
        return false;
      }
      return true;
    });

    // Check if any Cheque was cleared by this voucher and reset status
    if (cleanId) {
      this.state.chequeReceipts.forEach((chq) => {
        if (chq.VOUCHER_SEQ === cleanId) {
          chq.CHEQUE_STATUS = 'Received';
          chq.CHEQUE_CLEAR_DATE = undefined;
          chq.DEPOSIT_ACCOUNT_CODE = undefined;
          chq.DEPOSIT_ACCOUNT_NAME = undefined;
          chq.VOUCHER_TYPE = undefined;
          chq.VOUCHER_SEQ = undefined;
        }
      });
      this.state.chequeIssues.forEach((chq) => {
        if (chq.VOUCHER_SEQ === cleanId) {
          chq.CHEQUE_STATUS = 'Issued';
          chq.CHEQUE_CLEAR_DATE = undefined;
          chq.VOUCHER_TYPE = undefined;
          chq.VOUCHER_SEQ = undefined;
        }
      });
    }

    this.persist();
    return removedRows;
  }

  // --- Role-Based Access Control (RBAC) & Menu Permissions Methods ---

  public getRoleMenuConfig(): Record<string, string[]> {
    return ROLE_MENU_ACCESS_CONFIG;
  }

  public getCurrentUser(): ERPUser {
    return this.state.currentUser || this.state.users[0] || INITIAL_ERP_USERS[0];
  }

  public setCurrentUser(userIdOrUsername: string): void {
    const target = this.state.users.find(
      (u) => u.id === userIdOrUsername || u.username === userIdOrUsername
    );
    if (target) {
      this.state.currentUser = target;
      this.persist();
    }
  }

  public getUsers(): ERPUser[] {
    return this.state.users;
  }

  public updateUser(updatedUser: ERPUser): void {
    this.state.users = this.state.users.map((u) => (u.id === updatedUser.id ? updatedUser : u));
    if (this.state.currentUser?.id === updatedUser.id) {
      this.state.currentUser = updatedUser;
    }
    this.persist();
  }

  public addUser(newUser: ERPUser): void {
    const exists = this.state.users.some((u) => u.id === newUser.id);
    if (!exists) {
      this.state.users.push(newUser);
      this.persist();
    }
  }

  public deleteUser(userId: string): void {
    if (userId === 'user-admin') return;
    this.state.users = this.state.users.filter((u) => u.id !== userId);
    if (this.state.currentUser?.id === userId) {
      this.state.currentUser = this.state.users[0] || INITIAL_ERP_USERS[0];
    }
    this.persist();
  }

  public setUserAllowedForms(userId: string, forms: string[]): void {
    const user = this.state.users.find((u) => u.id === userId);
    if (user) {
      user.allowedForms = [...forms];
      if (this.state.currentUser?.id === userId) {
        this.state.currentUser.allowedForms = [...forms];
      }
      this.persist();
    }
  }

  public setUserDateRestrictions(
    userId: string,
    config: {
      restrictBackDateEntry: boolean;
      restrictOldReportData: boolean;
      minAllowedDate?: string;
    }
  ): void {
    const user = this.state.users.find((u) => u.id === userId);
    if (user) {
      user.restrictBackDateEntry = config.restrictBackDateEntry;
      user.restrictOldReportData = config.restrictOldReportData;
      user.minAllowedDate = config.minAllowedDate || undefined;
      if (this.state.currentUser?.id === userId) {
        this.state.currentUser = {
          ...this.state.currentUser,
          restrictBackDateEntry: config.restrictBackDateEntry,
          restrictOldReportData: config.restrictOldReportData,
          minAllowedDate: config.minAllowedDate || undefined,
        };
      }
      this.persist();
    }
  }

  public getMinAllowedEntryDate(user?: ERPUser): string | null {
    const target = user || this.getCurrentUser();
    if (!target || !target.restrictBackDateEntry) return null;
    return target.minAllowedDate?.trim() || new Date().toISOString().split('T')[0];
  }

  public getMinAllowedReportDate(user?: ERPUser): string | null {
    const target = user || this.getCurrentUser();
    if (!target || !target.restrictOldReportData) return null;
    return target.minAllowedDate?.trim() || new Date().toISOString().split('T')[0];
  }

  public validateEntryDate(
    dateStr: string,
    formLabel?: string
  ): { valid: boolean; minDate: string | null; message?: string } {
    const minDate = this.getMinAllowedEntryDate();
    if (!minDate) return { valid: true, minDate: null };
    if (!dateStr || dateStr < minDate) {
      return {
        valid: false,
        minDate,
        message: `Back-date entry restricted${formLabel ? ` (${formLabel})` : ''}: Date (${
          dateStr || 'blank'
        }) cannot be earlier than your allowed cutoff date (${minDate}).`,
      };
    }
    return { valid: true, minDate };
  }

  public getReportScopedState(sourceState: ERPState, user?: ERPUser): ERPState {
    const cutoff = this.getMinAllowedReportDate(user);
    if (!cutoff) return sourceState;

    return {
      ...sourceState,
      chartOfAccounts: sourceState.chartOfAccounts.map((acc) => ({
        ...acc,
        OpeningDr: 0,
        OpeningCr: 0,
      })),
      items: sourceState.items.map((itm) => ({
        ...itm,
        OpeningStock: 0,
        OpeningAmount: 0,
      })),
      vouchers: sourceState.vouchers.filter((v) => (v.VoucherDate || '') >= cutoff),
      saleInvoices: sourceState.saleInvoices.filter((s) => (s.InvoiceDate || '') >= cutoff),
      purchases: sourceState.purchases.filter((p) => (p.PurchaseInvoiceDate || '') >= cutoff),
      saleReturns: sourceState.saleReturns.filter((r) => (r.SrDate || '') >= cutoff),
      purchaseReturns: sourceState.purchaseReturns.filter((r) => (r.PrDate || '') >= cutoff),
      stockAdjustments: sourceState.stockAdjustments.filter((sa) => (sa.DocumentDate || '') >= cutoff),
      chequeReceipts: sourceState.chequeReceipts.filter((c) => (c.DOCUMENT_DATE || '') >= cutoff),
      chequeIssues: sourceState.chequeIssues.filter((c) => (c.DOCUMENT_DATE || '') >= cutoff),
    };
  }

  public isAuthenticated(): boolean {
    try {
      return sessionStorage.getItem(SESSION_AUTH_KEY) === 'true';
    } catch {
      return false;
    }
  }

  public authenticateUser(
    username: string,
    password?: string,
    fiscalYear?: string
  ): { success: boolean; user?: ERPUser; error?: string } {
    const normalized = username.trim().toLowerCase();
    const target = this.state.users.find(
      (u) => u.username.toLowerCase() === normalized || u.email.toLowerCase() === normalized
    );
    if (!target) {
      return { success: false, error: 'User account not found. Select a user profile or check username.' };
    }
    if (!target.isActive) {
      return { success: false, error: 'This user account is currently inactive. Contact System Administrator.' };
    }
    const expectedPwd = target.password || '123';
    if (password !== undefined && password !== '' && password !== expectedPwd && password !== target.username) {
      return { success: false, error: 'Invalid password for selected user account.' };
    }
    this.state.currentUser = target;
    if (fiscalYear) {
      this.state.activeFiscalYear = fiscalYear;
    }
    try {
      sessionStorage.setItem(SESSION_AUTH_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    this.persist();
    return { success: true, user: target };
  }

  public loginByUserId(userId: string, fiscalYear?: string): ERPUser | null {
    const target = this.state.users.find((u) => u.id === userId);
    if (!target || !target.isActive) return null;
    this.state.currentUser = target;
    if (fiscalYear) {
      this.state.activeFiscalYear = fiscalYear;
    }
    try {
      sessionStorage.setItem(SESSION_AUTH_KEY, 'true');
    } catch {
      // ignore
    }
    this.persist();
    return target;
  }

  public logout(): void {
    try {
      sessionStorage.removeItem(SESSION_AUTH_KEY);
    } catch {
      // ignore
    }
    this.notify();
  }

  public getAllowedFormsForUser(user?: ERPUser): string[] {
    const targetUser = user || this.getCurrentUser();
    if (!targetUser) return ['app_shortcuts', ...ALL_SYSTEM_FORMS.map((f) => f.id)];
    if (targetUser.isSystemAdmin || targetUser.role === 'Super Administrator') {
      return ['app_shortcuts', ...ALL_SYSTEM_FORMS.map((f) => f.id)];
    }
    if (Array.isArray(targetUser.allowedForms)) {
      return Array.from(new Set(['app_shortcuts', ...targetUser.allowedForms]));
    }
    const roleForms = ROLE_MENU_ACCESS_CONFIG[targetUser.role] || [];
    return Array.from(new Set(['app_shortcuts', ...roleForms]));
  }

  /**
   * Checks whether the current user has access to a specific menu item or form
   */
  public hasMenuAccess(menuItemId: string, user?: ERPUser): boolean {
    if (menuItemId === 'app_shortcuts') return true;
    const targetUser = user || this.getCurrentUser();
    if (!targetUser) return true;
    if (targetUser.isSystemAdmin || targetUser.role === 'Super Administrator') {
      return true;
    }

    // Authoritative form permission list on the user object
    if (Array.isArray(targetUser.allowedForms)) {
      if (targetUser.allowedForms.includes(menuItemId)) {
        return true;
      }
    } else {
      const rolePermissions = ROLE_MENU_ACCESS_CONFIG[targetUser.role];
      if (Array.isArray(rolePermissions) && rolePermissions.includes(menuItemId)) {
        return true;
      }
    }

    // Aliases / Parent-child module support:
    if (
      menuItemId === 'sales' &&
      (this.hasMenuAccess('pos_entry', targetUser) ||
        this.hasMenuAccess('sale_invoice', targetUser) ||
        this.hasMenuAccess('sale_return', targetUser))
    ) {
      return true;
    }
    if (
      menuItemId === 'purchases' &&
      (this.hasMenuAccess('purchase_bill', targetUser) || this.hasMenuAccess('purchase_return', targetUser))
    ) {
      return true;
    }
    if (
      menuItemId === 'cashbook' &&
      (this.hasMenuAccess('cash_receipt', targetUser) || this.hasMenuAccess('cash_payment', targetUser))
    ) {
      return true;
    }
    if (
      menuItemId === 'bankbook' &&
      (this.hasMenuAccess('bank_receipt', targetUser) || this.hasMenuAccess('bank_payment', targetUser))
    ) {
      return true;
    }

    return false;
  }
}

export const erpStorage = new StorageService();
