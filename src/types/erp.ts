// SQL Anywhere 11 Retail Inventory & ERP Type Definitions

export type TAccountCategory =
  | 'Cash'
  | 'Bank'
  | 'Customer'
  | 'Vendor'
  | 'Director'
  | 'Payroll'
  | 'Other'
  | 'Inventory'
  | 'Assets';

export type TAccountType = 'D' | 'C' | 'T'; // Debit normal, Credit normal, Title/Group
export type TAccountClass = 'Assets A' | 'Liabilities L' | 'Capital C' | 'Revenue R' | 'Expenses E';
export type TStatus = '0' | '1' | 'A' | 'I'; // 0/1, Active/Inactive
export type TPurchaseType = 'R' | 'T' | 'N' | 'S'; // Retail, Trade, Normal, Special
export type TApproved = 'Y' | 'N' | 'P'; // Yes, No, Pending

// 3-Level Chart of Account: Level 1 (01 / 010000000), Level 2 (01-001 / 010010000), Level 3 (01-001-0001 / 010010001)
export interface ChartAccount {
  AccountCode: string; // e.g. "01-001-0001" or "010010001"
  AccountName: string;
  Address?: string;
  City?: string;
  Phone?: string;
  MobileNo?: string;
  Fax?: string;
  Email?: string;
  SaleTaxNo?: string;
  IncomeTaxNo?: string;
  AccountType: 'D' | 'C' | TAccountClass | string; // Debit normal, Credit normal, or Head of Account Class
  AccountCategory: TAccountCategory | 'Asset' | 'Liability' | 'Income' | 'Expense' | 'Capital' | string;
  BSPL: 'B' | 'P'; // Balance Sheet or Profit & Loss
  TotalDebit: number;
  TotalCredit: number;
  OpeningDr: number;
  OpeningCr: number;
  CurrentBalance?: number;
  UserCode?: string;
  Active: '1' | '0';
  Remarks?: string;
  GroupCode?: string;
  LevelNo: 1 | 2 | 3;
  MasterCode?: string; // Parent account code for hierarchy
  CreditLimit?: number;
  Salesman?: string;
}

export interface CompanyInformation {
  CompanyCode: number;
  Name: string;
  Address: string;
  City: string;
  PhoneNo: string;
  FaxNo?: string;
  SaleTaxNo: string;
  MobileNo?: string;
  EMail: string;
  CurrencySymbol: string;
  DefaultTaxRate: number;
  TaxEnabled?: boolean;
}

export interface ItemCategory {
  CATEGORYID: number;
  DESCRIPTION: string;
  STATUS: '1' | '0';
}

export interface Brand {
  BRANDID: string;
  DESCRIPTION: string;
  STATUS: '1' | '0';
}

export interface Location {
  LOCATIONID: string; // Warehouse ID
  DESCRIPTION: string;
  STATUS: '1' | '0';
  Manager?: string;
  IsDefault?: boolean;
}

export interface CostCentre {
  GROUPCODE: string;
  GROUPNAME: string;
  ACTIVE: '1' | '0';
  GroupCode?: string;
  GroupName?: string;
}

export interface FiscalYear {
  year: string; // e.g. "2025-2026"
  startdate: string;
  enddate: string;
  status: '1' | '0';
}

export interface VoucherTypeConfig {
  vouchertype: string; // e.g. "CPV", "CRV", "BPV", "BRV", "JV", "SINV", "PINV"
  vouchertypename: string;
  status: '1' | '0';
  prefix: string; // e.g. "CPV-", "SINV-"
  nextSeq: number;
  format: string; // e.g. "{PREFIX}{YEAR}-{SEQ4}"
}

export interface ItemInformation {
  ItemCode: string;
  ItemName: string;
  ItemType?: TPurchaseType;
  MeasuringUnit: string; // "PCS", "BOX", "KG", "LTR", "MTR"
  PackingQuantity: number;
  SaleRate: number;
  PurchaseRate: number;
  OpeningStock: number;
  CurrentStock: number;
  ReorderLevel?: number;
  Status: '1' | '0';
  UserCode?: string;
  OpeningRate?: number;
  OpeningAmount?: number;
  InventoryCode?: string; // Linked Chart Account
  InventoryAccountName?: string;
  taxable: 'Y' | 'N';
  taxRate?: number; // Sales tax percentage (e.g. 17% or 18%)
  category?: string;
  batch?: number;
  display?: string;
  LocationID?: string; // Warehouse
  BRANDID?: string;
}

export interface PricePolicyDetail {
  DOCUMENT_NO: string;
  SEQ_NO: number;
  ITEMCODE: string;
  ITEMNAME: string;
  RATE: number;
}

export interface PricePolicyHeader {
  DOCUMENT_NO: string;
  DOCUMENT_DATE: string;
  NARRATION: string;
  EFFECTED_DATE: string;
  APPROVED: '1' | '0';
  USER_CODE: string;
  items?: PricePolicyDetail[];
}

// ProductControl - System mapping of Control Accounts for automated posting
export interface ProductControl {
  defaultvoucherid: string;
  PurchaseAccountCode: string;
  purchaseaccountname: string;
  SaleAccountCode: string;
  saleaccountname: string;
  SrAccountCode: string; // Sale Return
  sraccountname: string;
  PrAccountCode: string; // Purchase Return
  praccountname: string;
  InventoryAccountCode: string;
  inventroyaccountname: string;
  CashAccount: string;
  CashName: string;
  FreightAccountCode?: string;
  FreighAccountName?: string;
  ChequeAccount?: string; // Cheque in Hand
  ChequeAccountName?: string;
  DiscountAccountCode?: string;
  DiscountAccountName?: string;
  SaleTaxAccountCode?: string;
  SaleTaxAccountName?: string;
  COGSAccountCode?: string;
  COGSAccountName?: string;
}

// Sales Orders
export interface SaleOrderDetail {
  SaleInvoiceCode: string;
  SeqNo: number;
  ItemCode: string;
  ItemName: string;
  MeasuringUnit: string;
  SaleRate: number;
  Quantity: number;
  Amount: number;
  DiscountRate: number;
  DiscountAmount: number;
  STRate: number; // Sales tax rate
  SaleTaxAmount: number;
  TotalAmount: number;
}

export interface SaleOrderHeader {
  SaleInvoiceCode: string;
  InvoiceDate: string;
  PartyCode: string; // Customer AccountCode
  Name: string;
  Address?: string;
  City?: string;
  SaleTaxNo?: string;
  DiscountAmount: number;
  SaleTaxAmount: number;
  NetAmount: number;
  TotalAmount: number;
  Status: 'Draft' | 'Confirmed' | 'Invoiced' | 'Cancelled';
  Remarks?: string;
  items: SaleOrderDetail[];
}

// Sales Invoice
export interface SaleInvoiceDetail {
  SaleInvoiceCode: string;
  SeqNo: number;
  ItemCode: string;
  ItemName: string;
  MeasuringUnit: string;
  Quantity: number;
  SaleRate: number;
  Amount: number;
  DiscountRate: number;
  DiscountAmount: number;
  STRate: number;
  SaleTaxAmount: number;
  TotalAmount: number;
  CostRate?: number; // Cost of Good for COGS posting
  GroupCode?: string; // Cost Center (e.g. CC-01)
}

export interface SaleInvoiceHeader {
  SaleInvoiceCode: string;
  InvoiceDate: string;
  PartyCode: string; // Customer AccountCode
  PartyType?: TPurchaseType;
  Name: string;
  Address?: string;
  City?: string;
  SaleTaxNo?: string;
  SalesType: 'Cash' | 'Credit';
  DiscountAmount: number;
  SaleTaxAmount: number;
  Freight: number;
  TotalAmount: number; // Gross amount
  NetAmount: number;   // Net payable
  Status: '1' | '0';   // 1 = Posted, 0 = Draft
  Remarks?: string;
  Def_account?: string;
  Def_Name?: string;
  VoucherType: string;
  VoucherID?: string; // Linked Voucher ID in General Ledger
  LOCATIONID: string; // Warehouse
  Price_policy_no?: string;
  so_Documentno?: string; // Linked Sale Order
  GroupCode?: string; // Cost Center (e.g. CC-01)
  IsPOS?: boolean;
  PaymentMode?: 'Cash' | 'Bank' | 'Both' | 'Credit';
  CashAccountCode?: string;
  CashAccountName?: string;
  CashAmount?: number;
  BankAccountCode?: string;
  BankAccountName?: string;
  BankAmount?: number;
  BankReference?: string;
  AmountTendered?: number;
  ChangeAmount?: number;
  CustomerPhone?: string;
  items: SaleInvoiceDetail[];
}

// Sales Return
export interface SrDetail {
  SrNo: string;
  SeqNo: number;
  ItemCode: string;
  ItemName: string;
  SaleRate: number;
  Quantity: number;
  Amount: number;
  DiscountRate: number;
  DiscountAmount: number;
  STRate: number;
  STAmount: number;
  NetAmount: number;
  MeasuringUnit: string;
  GroupCode?: string; // Cost Center (e.g. CC-01)
}

export interface SrHeader {
  SrNo: string;
  SrDate: string;
  SrType: 'Cash' | 'Credit';
  PartyCode: string;
  Name: string;
  Address?: string;
  GrossAmount: number;
  DiscountAmount: number;
  STAmount: number;
  NetAmount: number;
  Approved: '1' | '0';
  Remarks?: string;
  VoucherType: string;
  VoucherID?: string;
  LOCATIONID: string;
  GroupCode?: string; // Cost Center (e.g. CC-01)
  items: SrDetail[];
}

// Purchase Invoice
export interface PurchaseDetail {
  PurchaseInvoiceCode: string;
  SeqNo: number;
  ItemCode: string;
  ItemName: string;
  MeasuringUnit: string;
  PurchaseRate: number;
  Quantity: number;
  Amount: number;
  DiscountRate: number;
  DiscountAmount: number;
  STRate: number;
  SaleTaxAmount: number;
  TotalAmount: number;
  GroupCode?: string; // Cost Center (e.g. CC-01)
}

export interface PurchaseHeader {
  PurchaseInvoiceCode: string;
  PurchaseInvoiceDate: string;
  PartyCode: string; // Supplier AccountCode
  Name: string;
  Address?: string;
  City?: string;
  SaleTaxNo?: string;
  DiscountAmount: number;
  SaleTaxAmount: number;
  TotalAmount: number;
  NetAmount: number;
  PurchaseType: 'Cash' | 'Credit';
  Status: '1' | '0';
  Remarks?: string;
  VoucherType: string;
  VoucherID?: string;
  LOCATIONID: string;
  PONO?: string;
  SupplierBillNo?: string;
  GroupCode?: string; // Cost Center (e.g. CC-01)
  items: PurchaseDetail[];
}

// Purchase Return
export interface PrDetail {
  PrNo: string;
  SeqNo: number;
  ItemCode: string;
  ItemName: string;
  MeasuringUnit: string;
  PurchaseRate: number;
  Quantity: number;
  Amount: number;
  DiscountRate: number;
  DiscountAmount: number;
  STRate: number;
  STAmount: number;
  NetAmount: number;
  GroupCode?: string; // Cost Center (e.g. CC-01)
}

export interface PrHeader {
  PrNo: string;
  PrDate: string;
  PartyCode: string;
  Name: string;
  GrossAmount: number;
  DiscountAmount: number;
  SaleTaxAmount: number;
  NetAmount: number;
  Approved: '1' | '0';
  Remarks?: string;
  VoucherType: string;
  VoucherID?: string;
  LOCATIONID: string;
  GroupCode?: string; // Cost Center (e.g. CC-01)
  items: PrDetail[];
}

// Stock Adjustment
export interface SADetail {
  Documentno: string;
  SeqNo: number;
  ItemCode: string;
  ItemName: string;
  Quantity: number; // positive = surplus, negative = damage/shrinkage
  MeasuringUnit: string;
  UnitCost: number;
  AdjustmentType: 'Surplus' | 'Damage' | 'Physical Discrepancy' | 'Expired';
}

export interface SAHeader {
  Documentno: string;
  DocumentDate: string;
  Remarks: string;
  Status: '1' | '0';
  Locationid: string; // Warehouse
  IssueTo?: string;
  ReceivedBy?: string;
  items: SADetail[];
  VoucherID?: string;
}

// General Ledger Voucher (Cash Book, Bank Book, Journal)
export interface VoucherRow {
  VoucherType: string; // 'CPV', 'CRV', 'BPV', 'BRV', 'JV', 'SINV', 'PINV', etc.
  TransactionNO: number;
  SeqNo: number;
  VoucherID: string; // e.g. "JV-2025-0012"
  VoucherDate: string;
  AccountCode: string; // "01-001-0001"
  AccountName?: string;
  Narration: string;
  Debit: number;
  Credit: number;
  UserCode?: string;
  Status: '1' | '0';
  Documentno?: string; // Linked Invoice / Bill / Cheque No
  DocumentName?: string;
  GroupCode?: string; // Cost Center
  ChequeNo?: string;
  ChequeDate?: string;
  ReferenceNo?: string;
}

// Cheque Management
export interface ChequeReceipt {
  COMPANY_CODE: string;
  DOCUMENT_NO: string;
  DOCUMENT_DATE: string;
  GROUP_CODE: string;
  ACCOUNT_CODE: string; // Customer account
  NAME: string;
  GL_ACCOUNT_CODE: string; // Cheque in Hand A/c
  GL_ACCOUNT_NAME: string;
  CHEQUE_NO: string;
  CHEQUE_DATE: string;
  CHEQUE_STATUS: 'Received' | 'Deposited' | 'Cleared' | 'Cancelled' | 'Bounced';
  BANK_ACCOUNT_NO: string;
  BANK_NAME: string;
  TITLE_OF_ACCOUNT: string;
  AMOUNT: number;
  REMARKS?: string;
  DEPOSIT_ACCOUNT_CODE?: string; // Deposited to which Bank Account
  DEPOSIT_ACCOUNT_NAME?: string;
  DEPOSIT_DATE?: string;
  CHEQUE_CLEAR_DATE?: string;
  VOUCHER_TYPE?: string;
  VOUCHER_SEQ?: string;
}

export interface ChequeIssue {
  COMPANY_CODE: string;
  DOCUMENT_NO: string;
  DOCUMENT_DATE: string;
  GROUP_CODE: string;
  ACCOUNT_CODE: string; // Supplier account
  NAME: string;
  GL_ACCOUNT_CODE: string; // Our Bank Account Code
  GL_ACCOUNT_NAME: string;
  CHEQUE_NO: string;
  CHEQUE_DATE: string;
  CHEQUE_STATUS: 'Issued' | 'Cleared' | 'Cancelled' | 'Stopped';
  BANK_ACCOUNT_NO: string;
  BANK_NAME: string;
  TITLE_OF_ACCOUNT: string;
  AMOUNT: number;
  REMARKS?: string;
  CHEQUE_CLEAR_DATE?: string;
  VOUCHER_TYPE?: string;
  VOUCHER_SEQ?: string;
}

export interface MessageTemplate {
  TempleteID: number;
  TempleteType: string; // "Sale Invoice", "Payment Receipt", "Cheque Clearance", "Credit Alert"
  MessageTitle: string;
  MessageBody: string;
  auto_send: '1' | '0';
}
