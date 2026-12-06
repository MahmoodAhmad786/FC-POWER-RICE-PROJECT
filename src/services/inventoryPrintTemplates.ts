import { ERPState, erpStorage } from './storageService';
import {
  SaleInvoiceHeader,
  SrHeader,
  PurchaseHeader,
  PrHeader,
  SAHeader,
} from '../types/erp';
import {
  PrintDocumentOptions,
  PrintLanguage,
  PrintPaperFormat,
} from './printService';

export type InventoryFormCode = 'SINV' | 'POS' | 'SRTN' | 'PINV' | 'PRTN' | 'STAD';

export interface FormPrintPreference {
  paperFormat: PrintPaperFormat;
  language: PrintLanguage;
}

const PRINT_PREFS_STORAGE_KEY = 'erp_form_print_prefs_v1';

const DEFAULT_PREF: FormPrintPreference = {
  paperFormat: 'A4',
  language: 'en',
};

export function getAllFormPrintPreferences(): Record<string, FormPrintPreference> {
  try {
    const raw = localStorage.getItem(PRINT_PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function getFormPrintPreference(formCode: InventoryFormCode): FormPrintPreference {
  const all = getAllFormPrintPreferences();
  const entry = all[formCode];
  if (!entry) {
    return formCode === 'POS'
      ? { paperFormat: 'THERMAL', language: 'en' }
      : { ...DEFAULT_PREF };
  }
  return {
    paperFormat:
      entry.paperFormat === 'A4' || entry.paperFormat === 'A5' || entry.paperFormat === 'THERMAL'
        ? entry.paperFormat
        : formCode === 'POS'
        ? 'THERMAL'
        : 'A4',
    language: entry.language === 'ur' ? 'ur' : 'en',
  };
}

export function saveFormPrintPreference(
  formCode: InventoryFormCode,
  pref: FormPrintPreference
): void {
  try {
    const all = getAllFormPrintPreferences();
    all[formCode] = {
      paperFormat: pref.paperFormat,
      language: pref.language,
    };
    localStorage.setItem(PRINT_PREFS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors
  }
}

function escapeHtml(text: unknown): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function fmtMoney(amount: number): string {
  return erpStorage.formatMoney(Number.isFinite(amount) ? amount : 0);
}

/**
 * Convert numeric amount into English words
 */
export function englishNumberToWords(amount: number, currencySymbol?: string): string {
  const curSymbol = currencySymbol || erpStorage.getCurrencySymbol();
  const unit =
    curSymbol === 'Rs.' || curSymbol === 'PKR'
      ? 'Rupees'
      : curSymbol === '$'
      ? 'Dollars'
      : `${curSymbol} Units`;
  const num = Math.floor(Math.abs(amount || 0));
  if (num === 0) return `Zero ${unit} Only`;

  const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const teens = [
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertSection(n: number): string {
    let str = '';
    if (n >= 100) {
      str += units[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n >= 10 && n <= 19) {
      str += teens[n - 10] + ' ';
    } else if (n >= 20) {
      str += tens[Math.floor(n / 10)] + ' ';
      n %= 10;
      if (n > 0) str += units[n] + ' ';
    } else if (n > 0) {
      str += units[n] + ' ';
    }
    return str;
  }

  let words = '';
  const millions = Math.floor(num / 1000000);
  const thousands = Math.floor((num % 1000000) / 1000);
  const remainder = num % 1000;

  if (millions > 0) words += convertSection(millions) + 'Million ';
  if (thousands > 0) words += convertSection(thousands) + 'Thousand ';
  if (remainder > 0) words += convertSection(remainder);

  return `${words.trim()} ${unit} Only`;
}

/**
 * Convert numeric amount into Urdu words (PKR/Rupees/Dollars) using South Asian numbering (سو، ہزار، لاکھ، کروڑ)
 */
export function urduNumberToWords(amount: number, currencySymbol?: string): string {
  const curSymbol = currencySymbol || erpStorage.getCurrencySymbol();
  const unit =
    curSymbol === 'Rs.' || curSymbol === 'PKR'
      ? 'روپے'
      : curSymbol === '$'
      ? 'ڈالر'
      : curSymbol;
  const num = Math.floor(Math.abs(amount || 0));
  if (num === 0) return `صفر ${unit} صرف`;

  const under100: Record<number, string> = {
    0: '',
    1: 'ایک',
    2: 'دو',
    3: 'تین',
    4: 'چار',
    5: 'پانچ',
    6: 'چھ',
    7: 'سات',
    8: 'آٹھ',
    9: 'نو',
    10: 'دس',
    11: 'گیارہ',
    12: 'بارہ',
    13: 'تیرہ',
    14: 'چودہ',
    15: 'پندرہ',
    16: 'سولہ',
    17: 'سترہ',
    18: 'اٹھارہ',
    19: 'انیس',
    20: 'بیس',
    21: 'اکیس',
    22: 'بائیس',
    23: 'تئیس',
    24: 'چوبیس',
    25: 'پچیس',
    26: 'چھبیس',
    27: 'ستائیس',
    28: 'اٹھائیس',
    29: 'انتیس',
    30: 'تیس',
    31: 'اکتیس',
    32: 'بتیس',
    33: 'تینتیس',
    34: 'چونتیس',
    35: 'پینتیس',
    36: 'چھتیس',
    37: 'سینتیس',
    38: 'اڑتیس',
    39: 'انتالیس',
    40: 'چالیس',
    41: 'اکتالیس',
    42: 'بیالیس',
    43: 'تینتالیس',
    44: 'چوالیس',
    45: 'پینتالیس',
    46: 'چھیالیس',
    47: 'سینتالیس',
    48: 'اڑتالیس',
    49: 'انچاس',
    50: 'پچاس',
    51: 'اکیاون',
    52: 'باون',
    53: 'ترپن',
    54: 'چون',
    55: 'پچپن',
    56: 'چھپن',
    57: 'ستاون',
    58: 'اٹھاون',
    59: 'انسٹھ',
    60: 'ساٹھ',
    61: 'اکسٹھ',
    62: 'باسٹھ',
    63: 'ترسٹھ',
    64: 'چونسٹھ',
    65: 'پینسٹھ',
    66: 'چھیاسٹھ',
    67: 'سڑسٹھ',
    68: 'اڑسٹھ',
    69: 'انہتر',
    70: 'ستر',
    71: 'اکہتر',
    72: 'بہتر',
    73: 'تہتر',
    74: 'چوہتر',
    75: 'پچہتر',
    76: 'چھہتر',
    77: 'ستتر',
    78: 'اٹھہتر',
    79: 'اناسی',
    80: 'اسی',
    81: 'اکیاسی',
    82: 'بیاسی',
    83: 'تراسی',
    84: 'چوراسی',
    85: 'پچاسی',
    86: 'چھیاسی',
    87: 'ستاسی',
    88: 'اٹھاسی',
    89: 'نواسی',
    90: 'نوے',
    91: 'اکیانوے',
    92: 'بانوے',
    93: 'ترانوے',
    94: 'چورانوے',
    95: 'پچانوے',
    96: 'چھیانوے',
    97: 'ستانوے',
    98: 'اٹھانوے',
    99: 'ننانوے',
  };

  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const hundred = Math.floor((num % 1000) / 100);
  const rest = num % 100;

  if (crore > 0) {
    parts.push(`${crore < 100 ? under100[crore] : crore.toLocaleString()} کروڑ`);
  }
  if (lakh > 0) {
    parts.push(`${under100[lakh] || lakh} لاکھ`);
  }
  if (thousand > 0) {
    parts.push(`${under100[thousand] || thousand} ہزار`);
  }
  if (hundred > 0) {
    parts.push(`${under100[hundred]} سو`);
  }
  if (rest > 0) {
    parts.push(under100[rest]);
  }

  return `${parts.join(' ')} ${unit} صرف`;
}

export interface NormalizedInventoryLine {
  seq: number;
  itemCode: string;
  itemName: string;
  uom: string;
  qty: number;
  rate: number;
  amount: number;
  discount: number;
  tax: number;
  taxRate: number;
  net: number;
  note?: string;
}

export interface NormalizedInventoryDocument {
  formCode: InventoryFormCode;
  docNo: string;
  date: string;
  partyCode: string;
  partyName: string;
  partyAddress?: string;
  partyCity?: string;
  partyTaxNo?: string;
  warehouseId: string;
  warehouseName?: string;
  costCenter: string;
  paymentMode: string;
  voucherId: string;
  refNo?: string;
  statusText: string;
  remarks?: string;
  grossAmount: number;
  discountAmount: number;
  taxAmount: number;
  freightAmount: number;
  netAmount: number;
  cashAmount?: number;
  bankAmount?: number;
  cashAccountName?: string;
  bankAccountName?: string;
  bankReference?: string;
  amountTendered?: number;
  changeAmount?: number;
  customerPhone?: string;
  lines: NormalizedInventoryLine[];
}

function getFormTheme(formCode: InventoryFormCode) {
  switch (formCode) {
    case 'POS':
      return {
        enTitle: 'POS SALES RECEIPT',
        urTitle: 'پوائنٹ آف سیل بل / رسید',
        enShort: 'POS RECEIPT',
        urShort: 'پی او ایس رسید',
        enPartyLabel: 'Customer Details',
        urPartyLabel: 'کسٹمر کی تفصیل',
        accent: '#059669',
        bgTint: '#ecfdf5',
      };
    case 'SINV':
      return {
        enTitle: 'SALE TAX INVOICE',
        urTitle: 'سیل ٹیکس انوائس (فروخت بل)',
        enShort: 'SALE INVOICE',
        urShort: 'سیل انوائس',
        enPartyLabel: 'Customer / Billed To',
        urPartyLabel: 'کسٹمر / خریدار کی تفصیل',
        accent: '#047857',
        bgTint: '#ecfdf5',
      };
    case 'SRTN':
      return {
        enTitle: 'SALE RETURN & CREDIT NOTE',
        urTitle: 'سیل ریٹرن / واپسی نوٹ',
        enShort: 'SALE RETURN',
        urShort: 'سیل ریٹرن',
        enPartyLabel: 'Customer / Return Party',
        urPartyLabel: 'کسٹمر / واپسی پارٹی',
        accent: '#be123c',
        bgTint: '#fff1f2',
      };
    case 'PINV':
      return {
        enTitle: 'PURCHASE VENDOR BILL',
        urTitle: 'پرچیز بل / خریداری رسید',
        enShort: 'PURCHASE BILL',
        urShort: 'پرچیز بل',
        enPartyLabel: 'Supplier / Vendor',
        urPartyLabel: 'سپلائر / فراہم کنندہ',
        accent: '#4338ca',
        bgTint: '#eef2ff',
      };
    case 'PRTN':
      return {
        enTitle: 'PURCHASE RETURN DEBIT NOTE',
        urTitle: 'پرچیز ریٹرن / ڈیبٹ نوٹ',
        enShort: 'PURCHASE RETURN',
        urShort: 'پرچیز ریٹرن',
        enPartyLabel: 'Supplier / Debit Party',
        urPartyLabel: 'سپلائر / واپسی پارٹی',
        accent: '#c2410c',
        bgTint: '#fff7ed',
      };
    case 'STAD':
      return {
        enTitle: 'STOCK ADJUSTMENT NOTE',
        urTitle: 'اسٹاک ایڈجسٹمنٹ / تبدیلی نوٹ',
        enShort: 'STOCK ADJUSTMENT',
        urShort: 'اسٹاک ایڈجسٹمنٹ',
        enPartyLabel: 'Warehouse / Custodian',
        urPartyLabel: 'گودام / ذمہ دار',
        accent: '#6d28d9',
        bgTint: '#f5f3ff',
      };
  }
}

export function normalizeSaleInvoice(inv: SaleInvoiceHeader, state: ERPState): NormalizedInventoryDocument {
  const acc = state.chartOfAccounts.find((a) => a.AccountCode === inv.PartyCode);
  const loc = state.locations.find((l) => l.LOCATIONID === inv.LOCATIONID);
  return {
    formCode: inv.IsPOS ? 'POS' : 'SINV',
    docNo: inv.SaleInvoiceCode,
    date: inv.InvoiceDate,
    partyCode: inv.PartyCode,
    partyName: inv.Name,
    partyAddress: inv.Address || acc?.Address,
    partyCity: inv.City || acc?.City || '',
    partyTaxNo: inv.SaleTaxNo || acc?.SaleTaxNo,
    warehouseId: inv.LOCATIONID || 'WH-01',
    warehouseName: loc?.DESCRIPTION,
    costCenter: inv.GroupCode || 'CC-01',
    paymentMode: inv.PaymentMode || inv.SalesType,
    voucherId: inv.VoucherID || inv.SaleInvoiceCode,
    refNo: inv.so_Documentno || inv.BankReference,
    statusText: inv.Status === '1' ? 'Posted' : 'Draft',
    remarks: inv.Remarks,
    grossAmount: Number(inv.TotalAmount || 0),
    discountAmount: Number(inv.DiscountAmount || 0),
    taxAmount: Number(inv.SaleTaxAmount || 0),
    freightAmount: Number(inv.Freight || 0),
    netAmount: Number(inv.NetAmount || inv.TotalAmount || 0),
    cashAmount: inv.CashAmount,
    bankAmount: inv.BankAmount,
    cashAccountName: inv.CashAccountName,
    bankAccountName: inv.BankAccountName,
    bankReference: inv.BankReference,
    amountTendered: inv.AmountTendered,
    changeAmount: inv.ChangeAmount,
    customerPhone: inv.CustomerPhone,
    lines: (inv.items || []).map((it, idx) => {
      const qty = Number(it.Quantity || 0);
      const rate = Number(it.SaleRate || 0);
      return {
        seq: it.SeqNo || idx + 1,
        itemCode: it.ItemCode,
        itemName: it.ItemName,
        uom: it.MeasuringUnit || 'PCS',
        qty,
        rate,
        amount: Number(it.Amount ?? qty * rate),
        discount: Number(it.DiscountAmount || 0),
        tax: Number(it.SaleTaxAmount || 0),
        taxRate: Number(it.STRate || 0),
        net: Number(it.TotalAmount || 0),
      };
    }),
  };
}

export function normalizeSaleReturn(sr: SrHeader, state: ERPState): NormalizedInventoryDocument {
  const acc = state.chartOfAccounts.find((a) => a.AccountCode === sr.PartyCode);
  const loc = state.locations.find((l) => l.LOCATIONID === sr.LOCATIONID);
  return {
    formCode: 'SRTN',
    docNo: sr.SrNo,
    date: sr.SrDate,
    partyCode: sr.PartyCode,
    partyName: sr.Name,
    partyAddress: sr.Address || acc?.Address,
    partyCity: acc?.City || '',
    partyTaxNo: acc?.SaleTaxNo,
    warehouseId: sr.LOCATIONID || 'WH-01',
    warehouseName: loc?.DESCRIPTION,
    costCenter: sr.GroupCode || 'CC-01',
    paymentMode: sr.SrType,
    voucherId: sr.VoucherID || sr.SrNo,
    statusText: sr.Approved === '1' ? 'Approved' : 'Pending',
    remarks: sr.Remarks,
    grossAmount: Number(sr.GrossAmount || 0),
    discountAmount: Number(sr.DiscountAmount || 0),
    taxAmount: Number(sr.STAmount || 0),
    freightAmount: 0,
    netAmount: Number(sr.NetAmount || sr.GrossAmount || 0),
    lines: (sr.items || []).map((it, idx) => {
      const qty = Number(it.Quantity || 0);
      const rate = Number(it.SaleRate || 0);
      return {
        seq: it.SeqNo || idx + 1,
        itemCode: it.ItemCode,
        itemName: it.ItemName,
        uom: it.MeasuringUnit || 'PCS',
        qty,
        rate,
        amount: Number(it.Amount ?? qty * rate),
        discount: Number(it.DiscountAmount || 0),
        tax: Number(it.STAmount || 0),
        taxRate: Number(it.STRate || 0),
        net: Number(it.NetAmount || 0),
      };
    }),
  };
}

export function normalizePurchaseBill(pur: PurchaseHeader, state: ERPState): NormalizedInventoryDocument {
  const acc = state.chartOfAccounts.find((a) => a.AccountCode === pur.PartyCode);
  const loc = state.locations.find((l) => l.LOCATIONID === pur.LOCATIONID);
  return {
    formCode: 'PINV',
    docNo: pur.PurchaseInvoiceCode,
    date: pur.PurchaseInvoiceDate,
    partyCode: pur.PartyCode,
    partyName: pur.Name,
    partyAddress: pur.Address || acc?.Address,
    partyCity: pur.City || acc?.City || '',
    partyTaxNo: pur.SaleTaxNo || acc?.SaleTaxNo,
    warehouseId: pur.LOCATIONID || 'WH-01',
    warehouseName: loc?.DESCRIPTION,
    costCenter: pur.GroupCode || 'CC-01',
    paymentMode: pur.PurchaseType,
    voucherId: pur.VoucherID || pur.PurchaseInvoiceCode,
    refNo: pur.SupplierBillNo || pur.PONO,
    statusText: pur.Status === '1' ? 'Posted' : 'Draft',
    remarks: pur.Remarks,
    grossAmount: Number(pur.TotalAmount || 0),
    discountAmount: Number(pur.DiscountAmount || 0),
    taxAmount: Number(pur.SaleTaxAmount || 0),
    freightAmount: 0,
    netAmount: Number(pur.NetAmount || pur.TotalAmount || 0),
    lines: (pur.items || []).map((it, idx) => {
      const qty = Number(it.Quantity || 0);
      const rate = Number(it.PurchaseRate || 0);
      return {
        seq: it.SeqNo || idx + 1,
        itemCode: it.ItemCode,
        itemName: it.ItemName,
        uom: it.MeasuringUnit || 'PCS',
        qty,
        rate,
        amount: Number(it.Amount ?? qty * rate),
        discount: Number(it.DiscountAmount || 0),
        tax: Number(it.SaleTaxAmount || 0),
        taxRate: Number(it.STRate || 0),
        net: Number(it.TotalAmount || 0),
      };
    }),
  };
}

export function normalizePurchaseReturn(pr: PrHeader, state: ERPState): NormalizedInventoryDocument {
  const acc = state.chartOfAccounts.find((a) => a.AccountCode === pr.PartyCode);
  const loc = state.locations.find((l) => l.LOCATIONID === pr.LOCATIONID);
  return {
    formCode: 'PRTN',
    docNo: pr.PrNo,
    date: pr.PrDate,
    partyCode: pr.PartyCode,
    partyName: pr.Name,
    partyAddress: acc?.Address,
    partyCity: acc?.City || '',
    partyTaxNo: acc?.SaleTaxNo,
    warehouseId: pr.LOCATIONID || 'WH-01',
    warehouseName: loc?.DESCRIPTION,
    costCenter: pr.GroupCode || 'CC-01',
    paymentMode: 'Credit',
    voucherId: pr.VoucherID || pr.PrNo,
    statusText: pr.Approved === '1' ? 'Approved' : 'Pending',
    remarks: pr.Remarks,
    grossAmount: Number(pr.GrossAmount || 0),
    discountAmount: Number(pr.DiscountAmount || 0),
    taxAmount: Number(pr.SaleTaxAmount || 0),
    freightAmount: 0,
    netAmount: Number(pr.NetAmount || pr.GrossAmount || 0),
    lines: (pr.items || []).map((it, idx) => {
      const qty = Number(it.Quantity || 0);
      const rate = Number(it.PurchaseRate || 0);
      return {
        seq: it.SeqNo || idx + 1,
        itemCode: it.ItemCode,
        itemName: it.ItemName,
        uom: it.MeasuringUnit || 'PCS',
        qty,
        rate,
        amount: Number(it.Amount ?? qty * rate),
        discount: Number(it.DiscountAmount || 0),
        tax: Number(it.STAmount || 0),
        taxRate: Number(it.STRate || 0),
        net: Number(it.NetAmount || 0),
      };
    }),
  };
}

export function normalizeStockAdjustment(sa: SAHeader, state: ERPState): NormalizedInventoryDocument {
  const loc = state.locations.find((l) => l.LOCATIONID === sa.Locationid);
  const lines: NormalizedInventoryLine[] = (sa.items || []).map((it, idx) => {
    const qty = Number(it.Quantity || 0);
    const rate = Number(it.UnitCost || 0);
    const amt = Math.abs(qty * rate);
    return {
      seq: it.SeqNo || idx + 1,
      itemCode: it.ItemCode,
      itemName: it.ItemName,
      uom: it.MeasuringUnit || 'PCS',
      qty,
      rate,
      amount: amt,
      discount: 0,
      tax: 0,
      taxRate: 0,
      net: amt,
      note: it.AdjustmentType,
    };
  });
  const totalCost = lines.reduce((sum, l) => sum + l.net, 0);

  return {
    formCode: 'STAD',
    docNo: sa.Documentno,
    date: sa.DocumentDate,
    partyCode: sa.Locationid || 'WH-01',
    partyName: sa.IssueTo || sa.ReceivedBy || loc?.DESCRIPTION || 'Inventory Warehouse Control',
    partyCity: loc?.DESCRIPTION || 'Main Warehouse',
    warehouseId: sa.Locationid || 'WH-01',
    warehouseName: loc?.DESCRIPTION,
    costCenter: 'INV-ADJ',
    paymentMode: 'Stock',
    voucherId: sa.VoucherID || sa.Documentno,
    statusText: sa.Status === '1' ? 'Posted' : 'Draft',
    remarks: sa.Remarks,
    grossAmount: totalCost,
    discountAmount: 0,
    taxAmount: 0,
    freightAmount: 0,
    netAmount: totalCost,
    lines,
  };
}

function translateMode(mode: string, isUrdu: boolean): string {
  if (!isUrdu) {
    if (mode === 'Both') return 'Both (Cash + Bank)';
    return mode;
  }
  if (mode === 'Cash') return 'نقد (Cash)';
  if (mode === 'Bank') return 'بینک / کارڈ (Bank)';
  if (mode === 'Both') return 'نقد + بینک (Both)';
  if (mode === 'Credit') return 'ادھار (Credit)';
  if (mode === 'Stock') return 'اسٹاک ایڈجسٹمنٹ';
  return mode;
}

function translateStatus(status: string, isUrdu: boolean): string {
  if (!isUrdu) return status.toUpperCase();
  const s = status.toLowerCase();
  if (s === 'posted') return 'پوسٹ شدہ';
  if (s === 'approved') return 'منظور شدہ';
  if (s === 'pending') return 'زیر التواء';
  if (s === 'draft') return 'مسودہ';
  return status;
}

/**
 * Generates A4 Full Layout HTML (English or Urdu RTL)
 */
function renderA4Html(
  doc: NormalizedInventoryDocument,
  state: ERPState,
  lang: PrintLanguage
): { title: string; subtitle: string; htmlContent: string; hideDefaultHeader: boolean; hideDefaultSignatures: boolean } {
  const isUrdu = lang === 'ur';
  const isTaxEnabled = state.company?.TaxEnabled !== false;
  const theme = getFormTheme(doc.formCode);
  const comp = state.company;
  const titleText =
    (doc.formCode === 'SINV' || doc.formCode === 'POS') && !isTaxEnabled
      ? isUrdu
        ? doc.formCode === 'POS'
          ? 'پوائنٹ آف سیل رسید'
          : 'سیل انوائس (فروخت بل)'
        : doc.formCode === 'POS'
        ? 'POS SALES RECEIPT'
        : 'SALE INVOICE'
      : isUrdu
      ? theme.urTitle
      : theme.enTitle;
  const curSymbol = comp?.CurrencySymbol || erpStorage.getCurrencySymbol();

  const displayTaxAmount = isTaxEnabled ? doc.taxAmount : 0;
  const displayNetAmount = isTaxEnabled
    ? doc.netAmount
    : Math.max(0, doc.grossAmount - doc.discountAmount + doc.freightAmount);

  const amountWords = isUrdu
    ? urduNumberToWords(displayNetAmount, curSymbol)
    : englishNumberToWords(displayNetAmount, curSymbol);

  const totalQty = doc.lines.reduce((s, l) => s + Math.abs(l.qty), 0);

  const rowsHtml = doc.lines
    .map((line, idx) => {
      const displayLineNet = isTaxEnabled
        ? line.net
        : doc.formCode === 'STAD'
        ? line.net
        : line.amount - line.discount;
      return `
      <tr>
        <td class="text-center font-mono">${idx + 1}</td>
        <td class="font-mono"><strong>${escapeHtml(line.itemCode)}</strong></td>
        <td>
          <strong>${escapeHtml(line.itemName)}</strong>
          ${line.note ? `<div style="font-size:9px;color:#64748b;">${escapeHtml(line.note)}</div>` : ''}
        </td>
        <td class="text-center font-mono">${escapeHtml(line.uom)}</td>
        <td class="text-right font-mono">${line.qty.toLocaleString()}</td>
        <td class="text-right font-mono">${fmtMoney(line.rate)}</td>
        <td class="text-right font-mono">${fmtMoney(line.amount)}</td>
        <td class="text-right font-mono" style="color:#dc2626;">${line.discount > 0 ? fmtMoney(line.discount) : '—'}</td>
        ${
          isTaxEnabled
            ? `<td class="text-right font-mono">${
                line.tax > 0
                  ? `${fmtMoney(line.tax)}${line.taxRate ? ` <span style="font-size:8px;color:#64748b;">(${line.taxRate}%)</span>` : ''}`
                  : '—'
              }</td>`
            : ''
        }
        <td class="text-right font-mono"><strong>${fmtMoney(displayLineNet)}</strong></td>
      </tr>
    `;
    })
    .join('');

  const htmlContent = `
    <!-- Full Localized A4 Company + Document Letterhead -->
    <div style="border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-start;gap:14px;">
      <div>
        <h1 style="font-size:19px;font-weight:800;color:#020617;margin:0 0 4px 0;">
          ${escapeHtml(comp?.Name || 'APEX RETAIL & WHOLESALE MART')}
        </h1>
        <p style="font-size:10px;color:#475569;margin:0;">${escapeHtml(comp?.Address || 'Plot 42-B, Commercial Avenue')}</p>
        <p style="font-size:10px;color:#475569;margin:2px 0 0 0;">
          ${isUrdu ? 'شہر' : 'City'}: ${escapeHtml(comp?.City || 'Metropolitan')} |
          ${isUrdu ? 'فون' : 'Phone'}: <span class="ltr-num">${escapeHtml(comp?.PhoneNo || '+92-300-0000000')}</span>
        </p>
        <p style="font-size:10px;color:#475569;margin:2px 0 0 0;">
          ${
            isTaxEnabled
              ? `${isUrdu ? 'سیلز ٹیکس نمبر' : 'STN / NTN'}: <strong class="ltr-num">${escapeHtml(comp?.SaleTaxNo || 'ST-10029384-9')}</strong>${comp?.EMail ? ' | ' : ''}`
              : ''
          }${comp?.EMail ? `<span class="ltr-num">${escapeHtml(comp.EMail)}</span>` : ''}
        </p>
      </div>

      <div style="text-align:${isUrdu ? 'left' : 'right'};">
        <div style="display:inline-block;background:${theme.accent};color:#ffffff;padding:5px 14px;font-size:11.5px;font-weight:700;border-radius:4px;margin-bottom:5px;">
          ${escapeHtml(titleText)}
        </div>
        <div style="font-size:15px;font-weight:800;color:#0f172a;" class="ltr-num"># ${escapeHtml(doc.docNo)}</div>
        <div style="font-size:10px;color:#475569;margin-top:2px;">
          ${isUrdu ? 'تاریخ' : 'Date'}: <strong class="ltr-num">${escapeHtml(doc.date)}</strong>
        </div>
        <div style="font-size:9.5px;color:#64748b;">
          ${isUrdu ? 'پرنٹ فارمیٹ' : 'Format'}: <strong>A4 (${isUrdu ? 'اردو' : 'English'})</strong>
        </div>
      </div>
    </div>

    <!-- 3-Column Meta Information Strip -->
    <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:10px 14px;border-radius:4px;margin-bottom:14px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;font-size:10px;">
      <div>
        <div style="color:#64748b;font-size:9px;font-weight:700;margin-bottom:3px;">
          ${isUrdu ? 'دستاویز کی تفصیلات' : 'DOCUMENT DETAILS'}
        </div>
        <div>${isUrdu ? 'دستاویز نمبر' : 'Doc No'}: <strong class="ltr-num">${escapeHtml(doc.docNo)}</strong></div>
        <div>${isUrdu ? 'ادائیگی کی قسم' : 'Mode'}: <strong>${escapeHtml(translateMode(doc.paymentMode, isUrdu))}</strong></div>
        <div>${isUrdu ? 'حالت' : 'Status'}: <strong style="color:${theme.accent};">${escapeHtml(translateStatus(doc.statusText, isUrdu))}</strong></div>
        ${doc.refNo ? `<div>${isUrdu ? 'حوالہ نمبر' : 'Ref #'}: <strong class="ltr-num">${escapeHtml(doc.refNo)}</strong></div>` : ''}
      </div>

      <div>
        <div style="color:#64748b;font-size:9px;font-weight:700;margin-bottom:3px;">
          ${escapeHtml(isUrdu ? theme.urPartyLabel : theme.enPartyLabel)}
        </div>
        <div style="font-size:11.5px;font-weight:700;color:#0f172a;">${escapeHtml(doc.partyName)}</div>
        <div>${isUrdu ? 'اکاؤنٹ کوڈ' : 'Account Code'}: <strong class="ltr-num">${escapeHtml(doc.partyCode)}</strong></div>
        ${doc.partyCity ? `<div>${isUrdu ? 'شہر' : 'City'}: <strong>${escapeHtml(doc.partyCity)}</strong></div>` : ''}
        ${isTaxEnabled && doc.partyTaxNo ? `<div>${isUrdu ? 'ٹیکس نمبر' : 'Tax No'}: <span class="ltr-num">${escapeHtml(doc.partyTaxNo)}</span></div>` : ''}
      </div>

      <div>
        <div style="color:#64748b;font-size:9px;font-weight:700;margin-bottom:3px;">
          ${isUrdu ? 'گودام اور لیجر حوالہ' : 'WAREHOUSE & LEDGER'}
        </div>
        <div>${isUrdu ? 'گودام' : 'Warehouse'}: <strong class="ltr-num">${escapeHtml(doc.warehouseId)}</strong>${doc.warehouseName ? ` (${escapeHtml(doc.warehouseName)})` : ''}</div>
        <div>${isUrdu ? 'لاگت مرکز' : 'Cost Center'}: <strong class="ltr-num">${escapeHtml(doc.costCenter)}</strong></div>
        <div>${isUrdu ? 'واؤچر نمبر' : 'Voucher Ref'}: <strong class="ltr-num">${escapeHtml(doc.voucherId)}</strong></div>
        <div>${isUrdu ? 'مالی سال' : 'Fiscal Year'}: <strong class="ltr-num">FY ${escapeHtml(state.activeFiscalYear)}</strong></div>
      </div>
    </div>

    <!-- Full Line Items Table -->
    <table class="print-table">
      <thead>
        <tr>
          <th style="width:28px;" class="text-center">#</th>
          <th style="width:72px;">${isUrdu ? 'کوڈ' : 'SKU'}</th>
          <th>${isUrdu ? 'تفصیلِ شے' : 'Item Description'}</th>
          <th style="width:44px;" class="text-center">${isUrdu ? 'اکائی' : 'UOM'}</th>
          <th style="width:48px;" class="text-right">${isUrdu ? 'مقدار' : 'Qty'}</th>
          <th style="width:70px;" class="text-right">${isUrdu ? 'نرخ' : 'Rate'}</th>
          <th style="width:76px;" class="text-right">${isUrdu ? 'رقم' : 'Amount'}</th>
          <th style="width:66px;" class="text-right">${isUrdu ? 'رعایت رقم' : 'Disc. Amt'}</th>
          ${isTaxEnabled ? `<th style="width:72px;" class="text-right">${isUrdu ? 'ٹیکس' : 'Tax'}</th>` : ''}
          <th style="width:86px;" class="text-right">${isUrdu ? 'کل رقم' : 'Net Total'}</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || `<tr><td colspan="${isTaxEnabled ? 10 : 9}" class="text-center">${isUrdu ? 'کوئی آئٹم موجود نہیں' : 'No line items'}</td></tr>`}
      </tbody>
      <tfoot>
        <tr class="total-row">
          <td colspan="4" class="text-end-logical">${isUrdu ? 'کل مقدار / لائنز:' : 'Total Units:'}</td>
          <td class="text-right font-mono">${totalQty.toLocaleString()}</td>
          <td class="text-end-logical">${isUrdu ? 'مجموعی:' : 'Subtotals:'}</td>
          <td class="text-right font-mono">${fmtMoney(doc.grossAmount)}</td>
          <td class="text-right font-mono" style="color:#dc2626;">${doc.discountAmount > 0 ? `-${fmtMoney(doc.discountAmount)}` : '—'}</td>
          ${isTaxEnabled ? `<td class="text-right font-mono" style="color:#4f46e5;">${displayTaxAmount > 0 ? fmtMoney(displayTaxAmount) : '—'}</td>` : ''}
          <td class="text-right font-mono" style="color:${theme.accent};">${fmtMoney(displayNetAmount)}</td>
        </tr>
      </tfoot>
    </table>

    <!-- Summary & Amount in Words -->
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin-top:10px;">
      <div style="flex:1;background:#f8fafc;border:1px solid #cbd5e1;padding:10px 12px;border-radius:4px;">
        <div style="font-size:9px;font-weight:700;color:#64748b;">
          ${isUrdu ? 'لفظوں میں رقم' : 'AMOUNT IN WORDS'}
        </div>
        <div style="font-size:11.5px;font-weight:700;color:#0f172a;margin-top:4px;">
          ${escapeHtml(amountWords)}
        </div>
        ${
          doc.remarks
            ? `<div style="margin-top:6px;font-size:10px;color:#334155;"><strong>${isUrdu ? 'ریمارکس / نوٹ:' : 'Remarks:'}</strong> ${escapeHtml(doc.remarks)}</div>`
            : ''
        }
        <div style="margin-top:6px;font-size:9px;color:#64748b;">
          ${
            isUrdu
              ? 'یہ دستاویز SQL Anywhere 11 ڈبل انٹری سسٹم کے تحت خودکار لیجر اندراج کے ساتھ تیار کی گئی ہے۔'
              : 'Processed through SQL Anywhere 11 Double-Entry Engine with integrated inventory & ledger audit.'
          }
        </div>
      </div>

      <div style="width:245px;border:1px solid #cbd5e1;border-radius:4px;padding:8px 10px;background:#ffffff;">
        <table style="width:100%;font-size:10.5px;border-collapse:collapse;">
          <tr>
            <td style="padding:3px 0;color:#64748b;">${isUrdu ? 'مجموعی مالیت:' : 'Gross Amount:'}</td>
            <td class="text-right font-mono font-bold" style="padding:3px 0;">${fmtMoney(doc.grossAmount)}</td>
          </tr>
          ${
            doc.discountAmount > 0
              ? `<tr>
                  <td style="padding:3px 0;color:#dc2626;">${isUrdu ? 'رعایت (-):' : 'Discount (-):'}</td>
                  <td class="text-right font-mono" style="padding:3px 0;color:#dc2626;">-${fmtMoney(doc.discountAmount)}</td>
                </tr>`
              : ''
          }
          ${
            isTaxEnabled && displayTaxAmount > 0
              ? `<tr>
                  <td style="padding:3px 0;color:#4f46e5;">${isUrdu ? 'سیلز ٹیکس (+):' : 'Sales Tax (+):'}</td>
                  <td class="text-right font-mono font-bold" style="padding:3px 0;color:#4f46e5;">+${fmtMoney(displayTaxAmount)}</td>
                </tr>`
              : ''
          }
          ${
            doc.freightAmount > 0
              ? `<tr>
                  <td style="padding:3px 0;color:#64748b;">${isUrdu ? 'کرایہ / باربرداری (+):' : 'Freight (+):'}</td>
                  <td class="text-right font-mono" style="padding:3px 0;">+${fmtMoney(doc.freightAmount)}</td>
                </tr>`
              : ''
          }
          <tr style="border-top:2px solid #0f172a;">
            <td style="padding:6px 0 2px 0;font-weight:800;font-size:11.5px;color:#0f172a;">
              ${isUrdu ? 'خالص قابلِ ادائیگی:' : 'NET TOTAL:'}
            </td>
            <td class="text-right font-mono" style="padding:6px 0 2px 0;font-weight:800;font-size:13px;color:${theme.accent};">
              ${fmtMoney(displayNetAmount)}
            </td>
          </tr>
          ${
            doc.paymentMode === 'Both' || (doc.cashAmount && doc.cashAmount > 0) || (doc.bankAmount && doc.bankAmount > 0)
              ? `
                ${doc.cashAmount && doc.cashAmount > 0 ? `<tr><td style="padding:2px 0;color:#047857;font-size:9.5px;">${isUrdu ? 'نقد وصول:' : 'Paid Cash:'}</td><td class="text-right font-mono" style="padding:2px 0;color:#047857;font-size:9.5px;">${fmtMoney(doc.cashAmount)}</td></tr>` : ''}
                ${doc.bankAmount && doc.bankAmount > 0 ? `<tr><td style="padding:2px 0;color:#4338ca;font-size:9.5px;">${isUrdu ? 'بینک / کارڈ:' : 'Paid Bank:'}</td><td class="text-right font-mono" style="padding:2px 0;color:#4338ca;font-size:9.5px;">${fmtMoney(doc.bankAmount)}</td></tr>` : ''}
              `
              : ''
          }
          ${
            doc.amountTendered && doc.amountTendered > 0
              ? `<tr><td style="padding:2px 0;color:#475569;font-size:9.5px;">${isUrdu ? 'وصول رقم:' : 'Tendered:'}</td><td class="text-right font-mono" style="padding:2px 0;font-size:9.5px;">${fmtMoney(doc.amountTendered)}</td></tr>
                 <tr><td style="padding:2px 0;color:#0f172a;font-size:9.5px;font-weight:700;">${isUrdu ? 'بقایا واپسی:' : 'Change Due:'}</td><td class="text-right font-mono" style="padding:2px 0;font-size:9.5px;font-weight:700;">${fmtMoney(doc.changeAmount || 0)}</td></tr>`
              : ''
          }
        </table>
      </div>
    </div>

    <!-- 4-Party Signatures -->
    <div class="signature-grid" style="margin-top:30px;">
      <div class="signature-box">${isUrdu ? 'تیار کردہ (آپریٹر)' : 'Prepared By'}</div>
      <div class="signature-box">${isUrdu ? 'جانچ پڑتال (اکاؤنٹس)' : 'Checked By'}</div>
      <div class="signature-box">${isUrdu ? 'منظور شدہ (منیجر)' : 'Approved By'}</div>
      <div class="signature-box">${isUrdu ? 'وصول کنندہ / دستخط' : 'Received / Verified By'}</div>
    </div>
  `;

  return {
    title: `${titleText} #${doc.docNo}`,
    subtitle: `${doc.partyName} • ${doc.date}`,
    htmlContent,
    hideDefaultHeader: true,
    hideDefaultSignatures: true,
  };
}

/**
 * Generates A5 Half-Page Compact Slip HTML (English or Urdu RTL)
 */
function renderA5Html(
  doc: NormalizedInventoryDocument,
  state: ERPState,
  lang: PrintLanguage
): { title: string; subtitle: string; htmlContent: string; hideDefaultHeader: boolean; hideDefaultSignatures: boolean } {
  const isUrdu = lang === 'ur';
  const isTaxEnabled = state.company?.TaxEnabled !== false;
  const theme = getFormTheme(doc.formCode);
  const comp = state.company;
  const titleText = isUrdu ? theme.urShort : theme.enShort;
  const curSymbol = comp?.CurrencySymbol || erpStorage.getCurrencySymbol();

  const displayTaxAmount = isTaxEnabled ? doc.taxAmount : 0;
  const displayNetAmount = isTaxEnabled
    ? doc.netAmount
    : Math.max(0, doc.grossAmount - doc.discountAmount + doc.freightAmount);

  const amountWords = isUrdu
    ? urduNumberToWords(displayNetAmount, curSymbol)
    : englishNumberToWords(displayNetAmount, curSymbol);

  const rowsHtml = doc.lines
    .map((line, idx) => {
      const displayLineNet = isTaxEnabled
        ? line.net
        : doc.formCode === 'STAD'
        ? line.net
        : line.amount - line.discount;
      return `
      <tr>
        <td class="text-center font-mono">${idx + 1}</td>
        <td>
          <strong>${escapeHtml(line.itemName)}</strong>
          <span style="font-size:8px;color:#64748b;margin:0 4px;" class="ltr-num">[${escapeHtml(line.itemCode)}]</span>
        </td>
        <td class="text-right font-mono">${line.qty} ${escapeHtml(line.uom)}</td>
        <td class="text-right font-mono">${fmtMoney(line.rate)}</td>
        <td class="text-right font-mono">${fmtMoney(line.amount)}</td>
        <td class="text-right font-mono" style="color:#dc2626;">${line.discount > 0 ? fmtMoney(line.discount) : '—'}</td>
        ${isTaxEnabled ? `<td class="text-right font-mono">${line.tax > 0 ? fmtMoney(line.tax) : '—'}</td>` : ''}
        <td class="text-right font-mono"><strong>${fmtMoney(displayLineNet)}</strong></td>
      </tr>
    `;
    })
    .join('');

  const htmlContent = `
    <!-- A5 Compact Header -->
    <div style="border-bottom:2px solid #0f172a;padding-bottom:7px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
      <div>
        <div style="font-size:14px;font-weight:800;color:#020617;">${escapeHtml(comp?.Name || 'APEX RETAIL MART')}</div>
        <div style="font-size:8.5px;color:#475569;">${escapeHtml(comp?.Address || '')} ${comp?.PhoneNo ? `| <span class="ltr-num">${escapeHtml(comp.PhoneNo)}</span>` : ''}</div>
      </div>
      <div style="text-align:${isUrdu ? 'left' : 'right'};">
        <span style="display:inline-block;background:${theme.accent};color:#ffffff;padding:2px 8px;font-size:9.5px;font-weight:700;border-radius:3px;">
          ${escapeHtml(titleText)} (A5)
        </span>
        <div style="font-size:11.5px;font-weight:800;margin-top:2px;" class="ltr-num">#${escapeHtml(doc.docNo)}</div>
      </div>
    </div>

    <!-- Compact 2-Column Info Bar -->
    <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:6px 8px;border-radius:4px;margin-bottom:8px;display:grid;grid-template-columns:1.2fr 1fr;gap:8px;font-size:9px;">
      <div>
        <div><span style="color:#64748b;">${isUrdu ? 'پارٹی / کسٹمر:' : 'Party:'}</span> <strong>${escapeHtml(doc.partyName)}</strong> (<span class="ltr-num">${escapeHtml(doc.partyCode)}</span>)</div>
        <div><span style="color:#64748b;">${isUrdu ? 'گودام / مرکز:' : 'Warehouse / CC:'}</span> <strong class="ltr-num">${escapeHtml(doc.warehouseId)} · ${escapeHtml(doc.costCenter)}</strong></div>
      </div>
      <div style="text-align:${isUrdu ? 'left' : 'right'};">
        <div><span style="color:#64748b;">${isUrdu ? 'تاریخ:' : 'Date:'}</span> <strong class="ltr-num">${escapeHtml(doc.date)}</strong></div>
        <div><span style="color:#64748b;">${isUrdu ? 'قسم / واؤچر:' : 'Mode / Vch:'}</span> <strong>${escapeHtml(translateMode(doc.paymentMode, isUrdu))}</strong> (<span class="ltr-num">${escapeHtml(doc.voucherId)}</span>)</div>
      </div>
    </div>

    <!-- A5 Table -->
    <table class="print-table" style="margin:6px 0 8px 0;font-size:8.5px;">
      <thead>
        <tr>
          <th style="width:22px;" class="text-center">#</th>
          <th>${isUrdu ? 'تفصیل شے' : 'Item Description'}</th>
          <th style="width:46px;" class="text-right">${isUrdu ? 'مقدار' : 'Qty'}</th>
          <th style="width:54px;" class="text-right">${isUrdu ? 'نرخ' : 'Rate'}</th>
          <th style="width:60px;" class="text-right">${isUrdu ? 'رقم' : 'Amt'}</th>
          <th style="width:50px;" class="text-right">${isUrdu ? 'رعایت' : 'Disc'}</th>
          ${isTaxEnabled ? `<th style="width:48px;" class="text-right">${isUrdu ? 'ٹیکس' : 'Tax'}</th>` : ''}
          <th style="width:66px;" class="text-right">${isUrdu ? 'کل رقم' : 'Total'}</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <!-- A5 Totals Row -->
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-top:6px;">
      <div style="flex:1;font-size:8.5px;background:#f8fafc;border:1px solid #e2e8f0;padding:6px 8px;border-radius:3px;">
        <div style="color:#64748b;font-weight:700;">${isUrdu ? 'لفظوں میں رقم:' : 'In Words:'}</div>
        <div style="font-weight:700;color:#0f172a;margin-top:2px;">${escapeHtml(amountWords)}</div>
        ${doc.remarks ? `<div style="margin-top:3px;color:#475569;">${isUrdu ? 'نوٹ:' : 'Note:'} ${escapeHtml(doc.remarks)}</div>` : ''}
      </div>
      <div style="width:185px;font-size:9.5px;border:1px solid #cbd5e1;border-radius:3px;padding:5px 8px;">
        <div style="display:flex;justify-content:space-between;"><span>${isUrdu ? 'مجموعی:' : 'Gross:'}</span><strong class="ltr-num">${fmtMoney(doc.grossAmount)}</strong></div>
        ${doc.discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;color:#dc2626;"><span>${isUrdu ? 'رعایت:' : 'Disc:'}</span><span class="ltr-num">-${fmtMoney(doc.discountAmount)}</span></div>` : ''}
        ${isTaxEnabled && displayTaxAmount > 0 ? `<div style="display:flex;justify-content:space-between;color:#4f46e5;"><span>${isUrdu ? 'ٹیکس:' : 'Tax:'}</span><span class="ltr-num">+${fmtMoney(displayTaxAmount)}</span></div>` : ''}
        ${doc.freightAmount > 0 ? `<div style="display:flex;justify-content:space-between;"><span>${isUrdu ? 'کرایہ:' : 'Freight:'}</span><span class="ltr-num">+${fmtMoney(doc.freightAmount)}</span></div>` : ''}
        <div style="display:flex;justify-content:space-between;border-top:1.5px solid #0f172a;margin-top:3px;padding-top:3px;font-weight:800;font-size:11px;color:${theme.accent};">
          <span>${isUrdu ? 'خالص رقم:' : 'NET:'}</span>
          <span class="ltr-num">${fmtMoney(displayNetAmount)}</span>
        </div>
        ${
          doc.paymentMode === 'Both' || (doc.cashAmount && doc.cashAmount > 0) || (doc.bankAmount && doc.bankAmount > 0)
            ? `
              ${doc.cashAmount && doc.cashAmount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:8.5px;color:#047857;margin-top:2px;"><span>${isUrdu ? 'نقد:' : 'Cash:'}</span><span class="ltr-num">${fmtMoney(doc.cashAmount)}</span></div>` : ''}
              ${doc.bankAmount && doc.bankAmount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:8.5px;color:#4338ca;"><span>${isUrdu ? 'بینک:' : 'Bank:'}</span><span class="ltr-num">${fmtMoney(doc.bankAmount)}</span></div>` : ''}
            `
            : ''
        }
      </div>
    </div>

    <!-- 2-Column A5 Signatures -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:20px;">
      <div class="signature-box">${isUrdu ? 'تیار کردہ (آپریٹر)' : 'Prepared By'}</div>
      <div class="signature-box">${isUrdu ? 'وصول کنندہ / دستخط' : 'Authorized / Receiver'}</div>
    </div>
  `;

  return {
    title: `${titleText} #${doc.docNo}`,
    subtitle: `${doc.partyName} • ${doc.date}`,
    htmlContent,
    hideDefaultHeader: true,
    hideDefaultSignatures: true,
  };
}

/**
 * Generates Thermal 80mm POS Receipt HTML (English or Urdu RTL)
 */
function renderThermalHtml(
  doc: NormalizedInventoryDocument,
  state: ERPState,
  lang: PrintLanguage
): { title: string; subtitle: string; htmlContent: string; hideDefaultHeader: boolean; hideDefaultSignatures: boolean } {
  const isUrdu = lang === 'ur';
  const isTaxEnabled = state.company?.TaxEnabled !== false;
  const theme = getFormTheme(doc.formCode);
  const comp = state.company;
  const titleText = isUrdu ? theme.urShort : theme.enShort;
  const curSymbol = comp?.CurrencySymbol || erpStorage.getCurrencySymbol();

  const displayTaxAmount = isTaxEnabled ? doc.taxAmount : 0;
  const displayNetAmount = isTaxEnabled
    ? doc.netAmount
    : Math.max(0, doc.grossAmount - doc.discountAmount + doc.freightAmount);

  const totalQty = doc.lines.reduce((s, l) => s + Math.abs(l.qty), 0);

  const itemRowsHtml = doc.lines
    .map((line) => {
      const displayLineNet = isTaxEnabled
        ? line.net
        : doc.formCode === 'STAD'
        ? line.net
        : line.amount - line.discount;
      return `
      <tr style="border-bottom:1px dotted #cbd5e1;">
        <td style="padding:3px 2px;vertical-align:top;">
          <div style="font-weight:700;color:#0f172a;">${escapeHtml(line.itemName)}</div>
          <div style="font-size:8px;color:#475569;" class="ltr-num">
            ${escapeHtml(line.itemCode)} · ${isUrdu ? 'مالیت' : 'Amt'}: ${fmtMoney(line.amount)}${
              line.discount > 0 ? ` · ${isUrdu ? 'رعایت' : 'Disc'}: -${fmtMoney(line.discount)}` : ''
            }${isTaxEnabled && line.tax > 0 ? ` · GST ${line.taxRate}%` : ''}
          </div>
        </td>
        <td style="padding:3px 2px;text-align:center;vertical-align:top;" class="ltr-num">${line.qty}</td>
        <td style="padding:3px 2px;text-align:right;vertical-align:top;" class="ltr-num">${Number(line.rate).toFixed(0)}</td>
        <td style="padding:3px 2px;text-align:right;font-weight:700;vertical-align:top;" class="ltr-num">${Number(displayLineNet).toFixed(2)}</td>
      </tr>
    `;
    })
    .join('');

  const htmlContent = `
    <div style="width:100%;font-size:10px;color:#0f172a;">
      <!-- Centered POS Header -->
      <div style="text-align:center;border-bottom:1.5px dashed #334155;padding-bottom:6px;margin-bottom:6px;">
        <div style="font-size:13px;font-weight:800;letter-spacing:0.01em;">
          ${escapeHtml(comp?.Name || 'APEX RETAIL MART')}
        </div>
        <div style="font-size:8.5px;color:#334155;">${escapeHtml(comp?.Address || '')}</div>
        <div style="font-size:8.5px;color:#334155;" class="ltr-num">
          ${comp?.PhoneNo ? `Tel: ${escapeHtml(comp.PhoneNo)}` : ''}${isTaxEnabled && comp?.SaleTaxNo ? ` · STN: ${escapeHtml(comp.SaleTaxNo)}` : ''}
        </div>
        <div style="margin-top:5px;display:inline-block;background:#0f172a;color:#ffffff;padding:2px 10px;border-radius:3px;font-size:10px;font-weight:700;">
          ${escapeHtml(titleText)}
        </div>
      </div>

      <!-- Receipt Metadata -->
      <div style="font-size:9px;border-bottom:1px dashed #334155;padding-bottom:5px;margin-bottom:6px;line-height:1.55;">
        <div style="display:flex;justify-content:space-between;">
          <span>${isUrdu ? 'رسید نمبر:' : 'Doc No:'}</span>
          <strong class="ltr-num">#${escapeHtml(doc.docNo)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <span>${isUrdu ? 'تاریخ:' : 'Date:'}</span>
          <strong class="ltr-num">${escapeHtml(doc.date)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <span>${isUrdu ? 'پارٹی:' : 'Party:'}</span>
          <strong style="max-width:65%;text-align:${isUrdu ? 'left' : 'right'};">${escapeHtml(doc.partyName)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <span>${isUrdu ? 'ادائیگی / گودام:' : 'Mode / WH:'}</span>
          <span>${escapeHtml(translateMode(doc.paymentMode, isUrdu))} · <span class="ltr-num">${escapeHtml(doc.warehouseId)}</span></span>
        </div>
      </div>

      <!-- 4-Column POS Items Table -->
      <table style="width:100%;border-collapse:collapse;font-size:9px;margin-bottom:6px;">
        <thead>
          <tr style="border-bottom:1.5px solid #0f172a;border-top:1px solid #0f172a;background:#f1f5f9;">
            <th style="padding:3px 2px;text-align:${isUrdu ? 'right' : 'left'};">${isUrdu ? 'آئٹم' : 'Item'}</th>
            <th style="padding:3px 2px;text-align:center;width:28px;">${isUrdu ? 'تعداد' : 'Qty'}</th>
            <th style="padding:3px 2px;text-align:right;width:44px;">${isUrdu ? 'نرخ' : 'Rate'}</th>
            <th style="padding:3px 2px;text-align:right;width:54px;">${isUrdu ? 'رقم' : 'Amt'}</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
        </tbody>
      </table>

      <!-- Dashed Totals Section -->
      <div style="border-top:1.5px dashed #334155;padding-top:5px;font-size:9.5px;line-height:1.6;">
        <div style="display:flex;justify-content:space-between;">
          <span>${isUrdu ? 'کل اشیاء / تعداد:' : 'Items / Qty:'}</span>
          <span class="ltr-num">${doc.lines.length} / ${totalQty}</span>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <span>${isUrdu ? 'مجموعی بل:' : 'Sub Total:'}</span>
          <span class="ltr-num">${fmtMoney(doc.grossAmount)}</span>
        </div>
        ${
          doc.discountAmount > 0
            ? `<div style="display:flex;justify-content:space-between;">
                <span>${isUrdu ? 'رعایت:' : 'Discount:'}</span>
                <span class="ltr-num">-${fmtMoney(doc.discountAmount)}</span>
              </div>`
            : ''
        }
        ${
          isTaxEnabled && displayTaxAmount > 0
            ? `<div style="display:flex;justify-content:space-between;">
                <span>${isUrdu ? 'سیلز ٹیکس:' : 'Sales Tax:'}</span>
                <span class="ltr-num">+${fmtMoney(displayTaxAmount)}</span>
              </div>`
            : ''
        }
        ${
          doc.freightAmount > 0
            ? `<div style="display:flex;justify-content:space-between;">
                <span>${isUrdu ? 'کرایہ:' : 'Freight:'}</span>
                <span class="ltr-num">+${fmtMoney(doc.freightAmount)}</span>
              </div>`
            : ''
        }
        <div style="display:flex;justify-content:space-between;border-top:1.5px solid #0f172a;border-bottom:1.5px solid #0f172a;margin-top:4px;padding:4px 0;font-size:12px;font-weight:800;">
          <span>${isUrdu ? 'کل رقم:' : 'NET TOTAL:'}</span>
          <span class="ltr-num">${fmtMoney(displayNetAmount)}</span>
        </div>
        ${
          doc.paymentMode === 'Both' || (doc.cashAmount && doc.cashAmount > 0) || (doc.bankAmount && doc.bankAmount > 0)
            ? `
              ${doc.cashAmount && doc.cashAmount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:9px;margin-top:2px;"><span>${isUrdu ? 'نقد ادا:' : 'Paid Cash:'}</span><span class="ltr-num">${fmtMoney(doc.cashAmount)}</span></div>` : ''}
              ${doc.bankAmount && doc.bankAmount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:9px;"><span>${isUrdu ? 'بینک / کارڈ:' : 'Paid Bank:'}</span><span class="ltr-num">${fmtMoney(doc.bankAmount)}</span></div>` : ''}
              ${doc.bankReference ? `<div style="display:flex;justify-content:space-between;font-size:8.5px;color:#475569;"><span>${isUrdu ? 'حوالہ:' : 'Bank Ref:'}</span><span class="ltr-num">${escapeHtml(doc.bankReference)}</span></div>` : ''}
            `
            : ''
        }
        ${
          doc.amountTendered && doc.amountTendered > 0
            ? `<div style="display:flex;justify-content:space-between;font-size:9px;margin-top:2px;"><span>${isUrdu ? 'وصول نقد:' : 'Cash Tendered:'}</span><span class="ltr-num">${fmtMoney(doc.amountTendered)}</span></div>
               <div style="display:flex;justify-content:space-between;font-size:9.5px;font-weight:700;"><span>${isUrdu ? 'بقایا واپسی:' : 'Change Due:'}</span><span class="ltr-num">${fmtMoney(doc.changeAmount || 0)}</span></div>`
            : ''
        }
      </div>

      <div style="margin-top:5px;font-size:8.5px;text-align:center;color:#334155;">
        ${escapeHtml(isUrdu ? urduNumberToWords(displayNetAmount, curSymbol) : englishNumberToWords(displayNetAmount, curSymbol))}
      </div>

      ${
        doc.remarks
          ? `<div style="margin-top:4px;font-size:8.5px;border-top:1px dotted #94a3b8;padding-top:3px;"><strong>${isUrdu ? 'نوٹ:' : 'Note:'}</strong> ${escapeHtml(doc.remarks)}</div>`
          : ''
      }

      <!-- Receipt Footer -->
      <div style="margin-top:8px;border-top:1.5px dashed #334155;padding-top:6px;text-align:center;font-size:9px;">
        <div style="font-weight:700;">
          ${isUrdu ? 'آپ کی آمد کا شکریہ! دوبارہ تشریف لائیں۔' : 'Thank you for your business!'}
        </div>
        <div style="font-size:8px;color:#64748b;margin-top:2px;" class="ltr-num">
          VCH: ${escapeHtml(doc.voucherId)} • FY ${escapeHtml(state.activeFiscalYear)} • 80mm POS
        </div>
      </div>
    </div>
  `;

  return {
    title: `${titleText} #${doc.docNo}`,
    subtitle: `${doc.partyName} • ${doc.date}`,
    htmlContent,
    hideDefaultHeader: true,
    hideDefaultSignatures: true,
  };
}

/**
 * Generates dynamic HTML variant for any NormalizedInventoryDocument
 */
export function renderInventoryDocumentVariant(
  doc: NormalizedInventoryDocument,
  state: ERPState,
  paperFormat: PrintPaperFormat,
  language: PrintLanguage
) {
  if (paperFormat === 'THERMAL') {
    return renderThermalHtml(doc, state, language);
  }
  if (paperFormat === 'A5') {
    return renderA5Html(doc, state, language);
  }
  return renderA4Html(doc, state, language);
}

/**
 * Builds complete PrintDocumentOptions with live A4 / A5 / Thermal & English / Urdu switcher
 */
export function buildInventoryFormPrintOptions(
  doc: NormalizedInventoryDocument,
  state: ERPState,
  overrideFormat?: PrintPaperFormat,
  overrideLanguage?: PrintLanguage
): PrintDocumentOptions {
  const pref = getFormPrintPreference(doc.formCode);
  const paperFormat = overrideFormat || pref.paperFormat;
  const language = overrideLanguage || pref.language;
  const initialVariant = renderInventoryDocumentVariant(doc, state, paperFormat, language);

  return {
    title: initialVariant.title,
    subtitle: initialVariant.subtitle,
    landscape: false,
    paperFormat,
    language,
    hideDefaultHeader: initialVariant.hideDefaultHeader,
    hideDefaultSignatures: initialVariant.hideDefaultSignatures,
    htmlContent: initialVariant.htmlContent,
    renderVariant: (fmt, lang) => renderInventoryDocumentVariant(doc, state, fmt, lang),
    companyInfo: {
      name: state.company?.Name,
      address: state.company?.Address,
      city: state.company?.City,
      phone: state.company?.PhoneNo,
      email: state.company?.EMail,
      taxNo: state.company?.TaxEnabled !== false ? state.company?.SaleTaxNo : undefined,
    },
  };
}
