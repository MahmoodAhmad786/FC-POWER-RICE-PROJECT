import { ERPState, erpStorage } from './storageService';

export interface BackupMetadata {
  engine: string;
  version: string;
  databaseName: string;
  backupDate: string;
  companyName: string;
  fiscalYear: string;
  totalTables: number;
  totalRecords: number;
  tableCounts: Record<string, number>;
  generatedBy: string;
}

export interface JsonBackupFile {
  metadata: BackupMetadata;
  state: ERPState;
}

/**
 * Escapes a string value for safe SQL Anywhere 11 statement embedding.
 */
function sqlEscape(val: any): string {
  if (val === null || val === undefined) {
    return 'NULL';
  }
  if (typeof val === 'number') {
    return isNaN(val) ? '0' : val.toString();
  }
  if (typeof val === 'boolean') {
    return val ? "'1'" : "'0'";
  }
  const str = String(val).replace(/'/g, "''");
  return `'${str}'`;
}

/**
 * Generates an executable, production-grade SQL Anywhere 11 Data Dump script (.sql)
 * containing transaction blocks, table locking, clear instructions, and INSERTs.
 */
export function generateSqlAnywhereDataDump(state: ERPState): string {
  const timestamp = new Date().toISOString();
  const dateFormatted = timestamp.slice(0, 19).replace('T', ' ');
  const user = state.currentUser ? `${state.currentUser.username} (${state.currentUser.role})` : 'DBA Administrator';
  const company = state.company?.Name || 'Pak Euro Traders Pvt Ltd';
  const fy = state.activeFiscalYear || '2025-2026';

  const counts: Record<string, number> = {
    ChartOfAccounts: state.chartOfAccounts.length,
    ItemCatalog: state.items.length,
    Vouchers: state.vouchers.length,
    SaleInvoices: state.saleInvoices.length,
    PurchaseBills: state.purchases.length,
    SaleReturns: state.saleReturns.length,
    PurchaseReturns: state.purchaseReturns.length,
    StockAdjustments: state.stockAdjustments.length,
    ChequeReceipts: state.chequeReceipts.length,
    ChequeIssues: state.chequeIssues.length,
    Locations: state.locations.length,
    Users: state.users.length,
  };

  const totalRecords = Object.values(counts).reduce((a, b) => a + b, 0);

  const lines: string[] = [
    `-- ============================================================================`,
    `-- SYBASE / SAP SQL ANYWHERE 11 - DATABASE STATE EXPORT / BACKUP DUMP`,
    `-- ============================================================================`,
    `-- Engine Target  : Sybase SQL Anywhere 11.0.1+`,
    `-- Database Name  : retail_erp`,
    `-- Backup Date    : ${dateFormatted} UTC`,
    `-- Exported By    : ${user}`,
    `-- Company Head   : ${company}`,
    `-- Active Fiscal  : FY ${fy}`,
    `-- Total Records  : ${totalRecords} rows across ${Object.keys(counts).length} entities`,
    `-- Execution Tool : Interactive SQL (dbisql) / Sybase Central`,
    `-- ============================================================================`,
    ``,
    `SET TEMPORARY OPTION ESCAPE_CHARACTER = 'ON';`,
    `SET TEMPORARY OPTION COMMIT_ON_EXIT = 'ON';`,
    ``,
    `-- Begin Safe Transactional Data Restoration`,
    `BEGIN TRANSACTION;`,
    ``,
  ];

  // 1. Company Information
  if (state.company) {
    lines.push(`-- ----------------------------------------------------------------------------`);
    lines.push(`-- TABLE: CompanyInformation`);
    lines.push(`-- ----------------------------------------------------------------------------`);
    lines.push(`DELETE FROM CompanyInformation;`);
    const c = state.company;
    lines.push(
      `INSERT INTO CompanyInformation (CompanyCode, Name, Address, City, PhoneNo, SaleTaxNo, EMail, CurrencySymbol, DefaultTaxRate) ` +
        `VALUES (${sqlEscape(c.CompanyCode || 1)}, ${sqlEscape(c.Name)}, ${sqlEscape(c.Address)}, ${sqlEscape(c.City)}, ` +
        `${sqlEscape(c.PhoneNo)}, ${sqlEscape(c.SaleTaxNo)}, ${sqlEscape(c.EMail)}, ${sqlEscape(c.CurrencySymbol || 'Rs.')}, ${sqlEscape(c.DefaultTaxRate || 18)});`
    );
    lines.push(``);
  }

  // 2. Locations / Warehouses
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: Location (Warehouses: ${state.locations.length} records)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM Location;`);
  state.locations.forEach((loc) => {
    lines.push(
      `INSERT INTO Location (LOCATIONID, DESCRIPTION, STATUS, Manager, IsDefault) ` +
        `VALUES (${sqlEscape(loc.LOCATIONID)}, ${sqlEscape(loc.DESCRIPTION)}, ${sqlEscape(loc.STATUS)}, ${sqlEscape(loc.Manager || 'Warehouse Manager')}, ${sqlEscape(loc.IsDefault ? '1' : '0')});`
    );
  });
  lines.push(``);

  // 3. Brands & Categories
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: Brand (${state.brands.length} records) & itemcategory (${state.categories.length} records)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM Brand;`);
  state.brands.forEach((b) => {
    lines.push(`INSERT INTO Brand (BRANDID, DESCRIPTION, STATUS) VALUES (${sqlEscape(b.BRANDID)}, ${sqlEscape(b.DESCRIPTION)}, ${sqlEscape(b.STATUS)});`);
  });
  lines.push(`DELETE FROM itemcategory;`);
  state.categories.forEach((cat) => {
    lines.push(`INSERT INTO itemcategory (CATEGORYID, DESCRIPTION, STATUS) VALUES (${sqlEscape(cat.CATEGORYID)}, ${sqlEscape(cat.DESCRIPTION)}, ${sqlEscape(cat.STATUS)});`);
  });
  lines.push(``);

  // 4. Cost Centres & Fiscal Years
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: COST_CENTRE & Fiscalyears`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM COST_CENTRE;`);
  state.costCentres.forEach((cc) => {
    lines.push(`INSERT INTO COST_CENTRE (GROUPCODE, GROUPNAME, ACTIVE) VALUES (${sqlEscape(cc.GROUPCODE)}, ${sqlEscape(cc.GROUPNAME)}, ${sqlEscape(cc.ACTIVE)});`);
  });
  lines.push(`DELETE FROM Fiscalyears;`);
  state.fiscalYears.forEach((fyItem) => {
    lines.push(`INSERT INTO Fiscalyears (year, startdate, enddate, status) VALUES (${sqlEscape(fyItem.year)}, ${sqlEscape(fyItem.startdate)}, ${sqlEscape(fyItem.enddate)}, ${sqlEscape(fyItem.status)});`);
  });
  lines.push(``);

  // 5. Voucher Types
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: VoucherType (${state.voucherTypes.length} series)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM VoucherType;`);
  state.voucherTypes.forEach((vt) => {
    lines.push(
      `INSERT INTO VoucherType (vouchertype, vouchertypename, status, prefix, nextSeq, format) ` +
        `VALUES (${sqlEscape(vt.vouchertype)}, ${sqlEscape(vt.vouchertypename)}, ${sqlEscape(vt.status)}, ${sqlEscape(vt.prefix)}, ${sqlEscape(vt.nextSeq)}, ${sqlEscape(vt.format)});`
    );
  });
  lines.push(``);

  // 6. Chart of Accounts (Level 1, Level 2, Level 3)
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: saller.Chart (3-Level COA: ${state.chartOfAccounts.length} accounts)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM saller.Chart;`);
  state.chartOfAccounts.forEach((acc) => {
    lines.push(
      `INSERT INTO saller.Chart (AccountCode, AccountName, Address, City, Phone, MobileNo, SaleTaxNo, IncomeTaxNo, AccountType, AccountCategory, BSPL, TotalDebit, TotalCredit, OpeningDr, OpeningCr, CurrentBalance, Active, LevelNo, MasterCode, CreditLimit) ` +
        `VALUES (${sqlEscape(acc.AccountCode)}, ${sqlEscape(acc.AccountName)}, ${sqlEscape(acc.Address || '')}, ${sqlEscape(acc.City || '')}, ` +
        `${sqlEscape(acc.Phone || '')}, ${sqlEscape(acc.MobileNo || '')}, ${sqlEscape(acc.SaleTaxNo || '')}, ${sqlEscape(acc.IncomeTaxNo || '')}, ` +
        `${sqlEscape(acc.AccountType)}, ${sqlEscape(acc.AccountCategory)}, ${sqlEscape(acc.BSPL)}, ${sqlEscape(acc.TotalDebit || 0)}, ${sqlEscape(acc.TotalCredit || 0)}, ` +
        `${sqlEscape(acc.OpeningDr || 0)}, ${sqlEscape(acc.OpeningCr || 0)}, ${sqlEscape(acc.CurrentBalance || 0)}, ${sqlEscape(acc.Active)}, ` +
        `${sqlEscape(acc.LevelNo)}, ${sqlEscape(acc.MasterCode || '')}, ${sqlEscape(acc.CreditLimit || 0)});`
    );
  });
  lines.push(``);

  // 7. Product Control Accounts Setup
  if (state.productControl) {
    lines.push(`-- ----------------------------------------------------------------------------`);
    lines.push(`-- TABLE: saller.ProductControl`);
    lines.push(`-- ----------------------------------------------------------------------------`);
    lines.push(`DELETE FROM saller.ProductControl;`);
    const pc = state.productControl;
    lines.push(
      `INSERT INTO saller.ProductControl (defaultvoucherid, PurchaseAccountCode, purchaseaccountname, SaleAccountCode, saleaccountname, SrAccountCode, sraccountname, PrAccountCode, praccountname, InventoryAccountCode, inventroyaccountname, CashAccount, CashName) ` +
        `VALUES (${sqlEscape(pc.defaultvoucherid)}, ${sqlEscape(pc.PurchaseAccountCode)}, ${sqlEscape(pc.purchaseaccountname)}, ` +
        `${sqlEscape(pc.SaleAccountCode)}, ${sqlEscape(pc.saleaccountname)}, ${sqlEscape(pc.SrAccountCode)}, ${sqlEscape(pc.sraccountname)}, ` +
        `${sqlEscape(pc.PrAccountCode)}, ${sqlEscape(pc.praccountname)}, ${sqlEscape(pc.InventoryAccountCode)}, ${sqlEscape(pc.inventroyaccountname)}, ` +
        `${sqlEscape(pc.CashAccount)}, ${sqlEscape(pc.CashName)});`
    );
    lines.push(``);
  }

  // 8. Item Information (SKU Catalog)
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: saller.ItemInformation (${state.items.length} SKUs)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM saller.ItemInformation;`);
  state.items.forEach((itm) => {
    lines.push(
      `INSERT INTO saller.ItemInformation (ItemCode, ItemName, ItemType, MeasuringUnit, PackingQuantity, SaleRate, PurchaseRate, OpeningStock, CurrentStock, ReorderLevel, Status, OpeningRate, OpeningAmount, InventoryCode, taxable, taxRate, category, LocationID, BRANDID) ` +
        `VALUES (${sqlEscape(itm.ItemCode)}, ${sqlEscape(itm.ItemName)}, ${sqlEscape(itm.ItemType || 'R')}, ${sqlEscape(itm.MeasuringUnit || 'PCS')}, ` +
        `${sqlEscape(itm.PackingQuantity || 1)}, ${sqlEscape(itm.SaleRate || 0)}, ${sqlEscape(itm.PurchaseRate || 0)}, ${sqlEscape(itm.OpeningStock || 0)}, ` +
        `${sqlEscape(itm.CurrentStock || 0)}, ${sqlEscape(itm.ReorderLevel || 0)}, ${sqlEscape(itm.Status || '1')}, ${sqlEscape(itm.OpeningRate || 0)}, ` +
        `${sqlEscape(itm.OpeningAmount || 0)}, ${sqlEscape(itm.InventoryCode || '')}, ${sqlEscape(itm.taxable || 'N')}, ${sqlEscape(itm.taxRate || 0)}, ` +
        `${sqlEscape(itm.category || 'Standard')}, ${sqlEscape(itm.LocationID || 'WH-01')}, ${sqlEscape(itm.BRANDID || 'Generic')});`
    );
  });
  lines.push(``);

  // 9. Price Policy
  if (state.pricePolicies.length > 0) {
    lines.push(`-- ----------------------------------------------------------------------------`);
    lines.push(`-- TABLE: saller.PricePolicyHeader & Detail (${state.pricePolicies.length} policies)`);
    lines.push(`-- ----------------------------------------------------------------------------`);
    lines.push(`DELETE FROM saller.PricePolicyDetail;`);
    lines.push(`DELETE FROM saller.PricePolicyHeader;`);
    state.pricePolicies.forEach((pp) => {
      lines.push(
        `INSERT INTO saller.PricePolicyHeader (DOCUMENT_NO, DOCUMENT_DATE, NARRATION, EFFECTED_DATE, APPROVED, USER_CODE) ` +
          `VALUES (${sqlEscape(pp.DOCUMENT_NO)}, ${sqlEscape(pp.DOCUMENT_DATE)}, ${sqlEscape(pp.NARRATION)}, ${sqlEscape(pp.EFFECTED_DATE)}, ${sqlEscape(pp.APPROVED)}, ${sqlEscape(pp.USER_CODE)});`
      );
      (pp.items || []).forEach((row) => {
        lines.push(
          `INSERT INTO saller.PricePolicyDetail (DOCUMENT_NO, SEQ_NO, ITEMCODE, ITEMNAME, RATE) ` +
            `VALUES (${sqlEscape(row.DOCUMENT_NO)}, ${sqlEscape(row.SEQ_NO)}, ${sqlEscape(row.ITEMCODE)}, ${sqlEscape(row.ITEMNAME)}, ${sqlEscape(row.RATE)});`
        );
      });
    });
    lines.push(``);
  }

  // 10. Sale Invoices
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: saller.SaleInvoiceHeader & Detail (${state.saleInvoices.length} invoices)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM saller.SaleInvoiceDetail;`);
  lines.push(`DELETE FROM saller.SaleInvoiceHeader;`);
  state.saleInvoices.forEach((inv) => {
    lines.push(
      `INSERT INTO saller.SaleInvoiceHeader (SaleInvoiceCode, InvoiceDate, PartyCode, Name, Address, City, TotalAmount, DiscountAmount, SaleTaxAmount, NetAmount, Remarks, Status, LOCATIONID, UserCode, IsPOS, PaymentMode, CashAccountCode, CashAmount, BankAccountCode, BankAmount, BankReference, CustomerPhone) ` +
        `VALUES (${sqlEscape(inv.SaleInvoiceCode)}, ${sqlEscape(inv.InvoiceDate)}, ${sqlEscape(inv.PartyCode)}, ${sqlEscape(inv.Name)}, ` +
        `${sqlEscape(inv.Address || '')}, ${sqlEscape(inv.City || '')}, ${sqlEscape(inv.TotalAmount || 0)}, ${sqlEscape(inv.DiscountAmount || 0)}, ` +
        `${sqlEscape(inv.SaleTaxAmount || 0)}, ${sqlEscape(inv.NetAmount || 0)}, ${sqlEscape(inv.Remarks || '')}, ${sqlEscape(inv.Status || '1')}, ` +
        `${sqlEscape(inv.LOCATIONID || 'WH-01')}, ${sqlEscape((inv as any).UserCode || 'ADMIN')}, ${sqlEscape(inv.IsPOS ? '1' : '0')}, ` +
        `${sqlEscape(inv.PaymentMode || inv.SalesType || 'Credit')}, ${sqlEscape(inv.CashAccountCode || '')}, ${sqlEscape(inv.CashAmount || 0)}, ` +
        `${sqlEscape(inv.BankAccountCode || '')}, ${sqlEscape(inv.BankAmount || 0)}, ${sqlEscape(inv.BankReference || '')}, ${sqlEscape(inv.CustomerPhone || '')});`
    );
    (inv.items || []).forEach((itm, idx) => {
      lines.push(
        `INSERT INTO saller.SaleInvoiceDetail (SaleInvoiceCode, SeqNo, ItemCode, ItemName, MeasuringUnit, SaleRate, Quantity, Amount, DiscountRate, DiscountAmount, TotalAmount) ` +
          `VALUES (${sqlEscape(inv.SaleInvoiceCode)}, ${idx + 1}, ${sqlEscape(itm.ItemCode)}, ${sqlEscape(itm.ItemName || '')}, ` +
          `${sqlEscape(itm.MeasuringUnit || 'PCS')}, ${sqlEscape(itm.SaleRate || 0)}, ${sqlEscape(itm.Quantity || 0)}, ` +
          `${sqlEscape(itm.Amount || 0)}, ${sqlEscape(itm.DiscountRate || 0)}, ${sqlEscape(itm.DiscountAmount || 0)}, ${sqlEscape(itm.TotalAmount || 0)});`
      );
    });
  });
  lines.push(``);

  // 11. Sale Returns
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: saller.SrHeader & Detail (${state.saleReturns.length} returns)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM saller.SrDetail;`);
  lines.push(`DELETE FROM saller.SrHeader;`);
  state.saleReturns.forEach((sr) => {
    lines.push(
      `INSERT INTO saller.SrHeader (SrNo, SrDate, PartyCode, Name, Address, GrossAmount, DiscountAmount, NetAmount, Remarks, Approved, LOCATIONID) ` +
        `VALUES (${sqlEscape(sr.SrNo)}, ${sqlEscape(sr.SrDate)}, ${sqlEscape(sr.PartyCode)}, ${sqlEscape(sr.Name)}, ` +
        `${sqlEscape(sr.Address || '')}, ${sqlEscape(sr.GrossAmount || 0)}, ${sqlEscape(sr.DiscountAmount || 0)}, ` +
        `${sqlEscape(sr.NetAmount || 0)}, ${sqlEscape(sr.Remarks || '')}, ${sqlEscape(sr.Approved || '1')}, ${sqlEscape(sr.LOCATIONID || 'WH-01')});`
    );
    (sr.items || []).forEach((itm, idx) => {
      lines.push(
        `INSERT INTO saller.SrDetail (SrNo, SeqNo, ItemCode, ItemName, MeasuringUnit, SaleRate, Quantity, Amount, DiscountAmount, NetAmount) ` +
          `VALUES (${sqlEscape(sr.SrNo)}, ${idx + 1}, ${sqlEscape(itm.ItemCode)}, ${sqlEscape(itm.ItemName || '')}, ` +
          `${sqlEscape(itm.MeasuringUnit || 'PCS')}, ${sqlEscape(itm.SaleRate || 0)}, ${sqlEscape(itm.Quantity || 0)}, ` +
          `${sqlEscape(itm.Amount || 0)}, ${sqlEscape(itm.DiscountAmount || 0)}, ${sqlEscape(itm.NetAmount || 0)});`
      );
    });
  });
  lines.push(``);

  // 12. Purchases
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: saller.PurchaseHeader & Detail (${state.purchases.length} bills)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM saller.PurchaseDetail;`);
  lines.push(`DELETE FROM saller.PurchaseHeader;`);
  state.purchases.forEach((pur) => {
    lines.push(
      `INSERT INTO saller.PurchaseHeader (PurchaseInvoiceCode, PurchaseInvoiceDate, PartyCode, Name, Address, City, TotalAmount, DiscountAmount, NetAmount, Remarks, Status, LOCATIONID, UserCode) ` +
        `VALUES (${sqlEscape(pur.PurchaseInvoiceCode)}, ${sqlEscape(pur.PurchaseInvoiceDate)}, ${sqlEscape(pur.PartyCode)}, ${sqlEscape(pur.Name)}, ` +
        `${sqlEscape(pur.Address || '')}, ${sqlEscape(pur.City || '')}, ${sqlEscape(pur.TotalAmount || 0)}, ${sqlEscape(pur.DiscountAmount || 0)}, ` +
        `${sqlEscape(pur.NetAmount || 0)}, ${sqlEscape(pur.Remarks || '')}, ${sqlEscape(pur.Status || '1')}, ${sqlEscape(pur.LOCATIONID || 'WH-01')}, ${sqlEscape((pur as any).UserCode || 'ADMIN')});`
    );
    (pur.items || []).forEach((itm, idx) => {
      lines.push(
        `INSERT INTO saller.PurchaseDetail (PurchaseInvoiceCode, SeqNo, ItemCode, ItemName, MeasuringUnit, PurchaseRate, Quantity, Amount, DiscountAmount, TotalAmount) ` +
          `VALUES (${sqlEscape(pur.PurchaseInvoiceCode)}, ${idx + 1}, ${sqlEscape(itm.ItemCode)}, ${sqlEscape(itm.ItemName || '')}, ` +
          `${sqlEscape(itm.MeasuringUnit || 'PCS')}, ${sqlEscape(itm.PurchaseRate || 0)}, ${sqlEscape(itm.Quantity || 0)}, ` +
          `${sqlEscape(itm.Amount || 0)}, ${sqlEscape(itm.DiscountAmount || 0)}, ${sqlEscape(itm.TotalAmount || 0)});`
      );
    });
  });
  lines.push(``);

  // 13. Purchase Returns
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: saller.PrHeader & Detail (${state.purchaseReturns.length} returns)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM saller.PrDetail;`);
  lines.push(`DELETE FROM saller.PrHeader;`);
  state.purchaseReturns.forEach((pr) => {
    lines.push(
      `INSERT INTO saller.PrHeader (PrNo, PrDate, PartyCode, Name, GrossAmount, DiscountAmount, NetAmount, Remarks, Approved, LOCATIONID) ` +
        `VALUES (${sqlEscape(pr.PrNo)}, ${sqlEscape(pr.PrDate)}, ${sqlEscape(pr.PartyCode)}, ${sqlEscape(pr.Name)}, ` +
        `${sqlEscape(pr.GrossAmount || 0)}, ${sqlEscape(pr.DiscountAmount || 0)}, ${sqlEscape(pr.NetAmount || 0)}, ` +
        `${sqlEscape(pr.Remarks || '')}, ${sqlEscape(pr.Approved || '1')}, ${sqlEscape(pr.LOCATIONID || 'WH-01')});`
    );
    (pr.items || []).forEach((itm, idx) => {
      lines.push(
        `INSERT INTO saller.PrDetail (PrNo, SeqNo, ItemCode, ItemName, MeasuringUnit, PurchaseRate, Quantity, Amount, NetAmount) ` +
          `VALUES (${sqlEscape(pr.PrNo)}, ${idx + 1}, ${sqlEscape(itm.ItemCode)}, ${sqlEscape(itm.ItemName || '')}, ` +
          `${sqlEscape(itm.MeasuringUnit || 'PCS')}, ${sqlEscape(itm.PurchaseRate || 0)}, ${sqlEscape(itm.Quantity || 0)}, ` +
          `${sqlEscape(itm.Amount || 0)}, ${sqlEscape(itm.NetAmount || 0)});`
      );
    });
  });
  lines.push(``);

  // 14. Stock Adjustments
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: saller.SAHeader & Detail (${state.stockAdjustments.length} adjustments)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM saller.SADetail;`);
  lines.push(`DELETE FROM saller.SAHeader;`);
  state.stockAdjustments.forEach((sa) => {
    lines.push(
      `INSERT INTO saller.SAHeader (Documentno, DocumentDate, Locationid, Remarks, Status, UserCode) ` +
        `VALUES (${sqlEscape(sa.Documentno)}, ${sqlEscape(sa.DocumentDate)}, ${sqlEscape(sa.Locationid || 'WH-01')}, ` +
        `${sqlEscape(sa.Remarks || '')}, ${sqlEscape(sa.Status || '1')}, ${sqlEscape((sa as any).UserCode || 'ADMIN')});`
    );
    (sa.items || []).forEach((itm, idx) => {
      lines.push(
        `INSERT INTO saller.SADetail (Documentno, SeqNo, ItemCode, ItemName, MeasuringUnit, Quantity, UnitCost) ` +
          `VALUES (${sqlEscape(sa.Documentno)}, ${idx + 1}, ${sqlEscape(itm.ItemCode)}, ${sqlEscape(itm.ItemName || '')}, ` +
          `${sqlEscape(itm.MeasuringUnit || 'PCS')}, ${sqlEscape(itm.Quantity || 0)}, ${sqlEscape(itm.UnitCost || 0)});`
      );
    });
  });
  lines.push(``);

  // 15. General Ledger Vouchers
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: saller.Voucher (${state.vouchers.length} double-entry voucher rows)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM saller.Voucher;`);
  state.vouchers.forEach((v) => {
    lines.push(
      `INSERT INTO saller.Voucher (VoucherType, TransactionNO, SeqNo, VoucherID, VoucherDate, AccountCode, AccountName, Narration, Debit, Credit, GroupCode, Status) ` +
        `VALUES (${sqlEscape(v.VoucherType)}, ${sqlEscape(v.TransactionNO)}, ${sqlEscape(v.SeqNo)}, ${sqlEscape(v.VoucherID)}, ` +
        `${sqlEscape(v.VoucherDate)}, ${sqlEscape(v.AccountCode)}, ${sqlEscape(v.AccountName)}, ${sqlEscape(v.Narration || '')}, ` +
        `${sqlEscape(v.Debit || 0)}, ${sqlEscape(v.Credit || 0)}, ${sqlEscape(v.GroupCode || 'MAIN')}, ${sqlEscape(v.Status || '1')});`
    );
  });
  lines.push(``);

  // 16. Post-Dated Cheques (PDC Receipts & Issues)
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: saller.ChequeReceipt (${state.chequeReceipts.length}) & ChequeIssue (${state.chequeIssues.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM saller.ChequeReceipt;`);
  state.chequeReceipts.forEach((c) => {
    lines.push(
      `INSERT INTO saller.ChequeReceipt (CHEQUE_NO, CHEQUE_DATE, PARTY_CODE, PARTY_NAME, BANK_NAME, AMOUNT, CHEQUE_STATUS, DEPOSIT_ACCOUNT, CLEARING_DATE, NARRATION) ` +
        `VALUES (${sqlEscape(c.CHEQUE_NO)}, ${sqlEscape(c.CHEQUE_DATE)}, ${sqlEscape(c.ACCOUNT_CODE)}, ${sqlEscape(c.NAME)}, ` +
        `${sqlEscape(c.BANK_NAME)}, ${sqlEscape(c.AMOUNT || 0)}, ${sqlEscape(c.CHEQUE_STATUS)}, ${sqlEscape(c.DEPOSIT_ACCOUNT_CODE || '')}, ` +
        `${sqlEscape(c.CHEQUE_CLEAR_DATE || '')}, ${sqlEscape(c.REMARKS || '')});`
    );
  });
  lines.push(`DELETE FROM saller.ChequeIssue;`);
  state.chequeIssues.forEach((c) => {
    lines.push(
      `INSERT INTO saller.ChequeIssue (CHEQUE_NO, CHEQUE_DATE, PARTY_CODE, PARTY_NAME, BANK_NAME, AMOUNT, CHEQUE_STATUS, BANK_ACCOUNT, CLEARING_DATE, NARRATION) ` +
        `VALUES (${sqlEscape(c.CHEQUE_NO)}, ${sqlEscape(c.CHEQUE_DATE)}, ${sqlEscape(c.ACCOUNT_CODE)}, ${sqlEscape(c.NAME)}, ` +
        `${sqlEscape(c.BANK_NAME)}, ${sqlEscape(c.AMOUNT || 0)}, ${sqlEscape(c.CHEQUE_STATUS)}, ${sqlEscape(c.BANK_ACCOUNT_NO || '')}, ` +
        `${sqlEscape(c.CHEQUE_CLEAR_DATE || '')}, ${sqlEscape(c.REMARKS || '')});`
    );
  });
  lines.push(``);

  // 17. Security Users & Roles
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- TABLE: saller.ERPUsers (${state.users.length} user accounts)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DELETE FROM saller.ERPUsers;`);
  state.users.forEach((u) => {
    lines.push(
      `INSERT INTO saller.ERPUsers (id, username, fullName, email, role, avatarColor, allowedForms, isActive, isSystemAdmin) ` +
        `VALUES (${sqlEscape(u.id)}, ${sqlEscape(u.username)}, ${sqlEscape(u.fullName)}, ${sqlEscape(u.email)}, ` +
        `${sqlEscape(u.role)}, ${sqlEscape(u.avatarColor)}, ${sqlEscape(JSON.stringify(u.allowedForms || []))}, ` +
        `${sqlEscape(u.isActive ? '1' : '0')}, ${sqlEscape(u.isSystemAdmin ? '1' : '0')});`
    );
  });
  lines.push(``);

  // Commit transaction
  lines.push(`-- Commit All Transactions Atomically`);
  lines.push(`COMMIT;`);
  lines.push(``);
  lines.push(`-- Verification Query: Output Total Active Entities`);
  lines.push(`SELECT 'Database Restoration Succeeded' AS [STATUS], CURRENT TIMESTAMP AS [RESTORED_AT], `);
  lines.push(`       (SELECT count(*) FROM saller.Chart) AS [ACCOUNTS_COUNT], `);
  lines.push(`       (SELECT count(*) FROM saller.ItemInformation) AS [ITEMS_COUNT], `);
  lines.push(`       (SELECT count(*) FROM saller.Voucher) AS [VOUCHERS_COUNT];`);
  lines.push(`-- ========================== END OF DATABASE DUMP ============================`);

  return lines.join('\n');
}

/**
 * Generates portable, standardized JSON snapshot file.
 */
export function generateJsonBackup(state: ERPState): string {
  const timestamp = new Date().toISOString();
  const counts: Record<string, number> = {
    chartOfAccounts: state.chartOfAccounts.length,
    items: state.items.length,
    vouchers: state.vouchers.length,
    saleInvoices: state.saleInvoices.length,
    purchases: state.purchases.length,
    saleReturns: state.saleReturns.length,
    purchaseReturns: state.purchaseReturns.length,
    stockAdjustments: state.stockAdjustments.length,
    chequeReceipts: state.chequeReceipts.length,
    chequeIssues: state.chequeIssues.length,
    locations: state.locations.length,
    users: state.users.length,
  };

  const totalRecords = Object.values(counts).reduce((a, b) => a + b, 0);

  const backupObject: JsonBackupFile = {
    metadata: {
      engine: 'Sybase / SAP SQL Anywhere 11.0.1',
      version: '2.4',
      databaseName: 'retail_erp',
      backupDate: timestamp,
      companyName: state.company?.Name || 'Retail Enterprise',
      fiscalYear: state.activeFiscalYear || '2025-2026',
      totalTables: Object.keys(counts).length,
      totalRecords,
      tableCounts: counts,
      generatedBy: state.currentUser?.username || 'DBA Administrator',
    },
    state,
  };

  return JSON.stringify(backupObject, null, 2);
}

/**
 * Initiates browser file download to local disk.
 */
export function downloadLocalBackupFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Validates and restores state from JSON backup.
 */
export function restoreFromJsonBackup(jsonString: string): {
  success: boolean;
  message: string;
  metadata?: BackupMetadata;
} {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || typeof parsed !== 'object') {
      return { success: false, message: 'Invalid JSON file: file is empty or corrupted.' };
    }

    // Support both direct state object or wrapped { metadata, state } format
    const targetState: ERPState = parsed.state || parsed;

    if (!Array.isArray(targetState.chartOfAccounts) || !Array.isArray(targetState.items)) {
      return {
        success: false,
        message: 'Invalid backup structure: Required tables (ChartOfAccounts, ItemCatalog) are missing.',
      };
    }

    erpStorage.importState(targetState);

    return {
      success: true,
      message: 'Database backup restored successfully into current active session.',
      metadata: parsed.metadata,
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to restore database backup: ${err.message || 'Syntax error in JSON'}`,
    };
  }
}
