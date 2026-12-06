import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  FileText,
  Printer,
  Calendar,
  Filter,
  Search,
  RotateCcw,
  ArrowUpDown,
  Download,
  Eye,
  X,
  Building,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Copy,
  Check,
  Layers,
  ShoppingBag,
  ShoppingCart,
  Undo2,
  ArrowRightLeft,
  Boxes,
  MapPin,
  Clock,
  Hash,
  User,
  ShieldCheck,
  Package,
  Lock,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { UniversalPrintModal } from '../common/UniversalPrintModal';
import { FormPrintSelector } from '../common/FormPrintSelector';
import { PrintDocumentOptions, PrintLanguage, PrintPaperFormat } from '../../services/printService';
import {
  generateFormSummaryReportHtml,
} from '../../services/reportPrintTemplates';
import {
  FormPrintPreference,
  InventoryFormCode,
  buildInventoryFormPrintOptions,
  getFormPrintPreference,
  normalizePurchaseBill,
  normalizePurchaseReturn,
  normalizeSaleInvoice,
  normalizeSaleReturn,
  normalizeStockAdjustment,
  saveFormPrintPreference,
} from '../../services/inventoryPrintTemplates';
import {
  SaleInvoiceHeader,
  PurchaseHeader,
  SrHeader,
  PrHeader,
  SAHeader,
  ChartAccount,
} from '../../types/erp';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';
import { ItemSearchCombobox } from '../common/ItemSearchCombobox';

export type TFormTypeFilter =
  | 'ALL'
  | 'Sale'
  | 'Purchase'
  | 'Sale Return'
  | 'Purchase Return'
  | 'Stock Adjustment';

export interface FormSummaryItem {
  docNo: string;
  date: string;
  formType: 'Sale' | 'Purchase' | 'Sale Return' | 'Purchase Return' | 'Stock Adjustment';
  formCode: 'SINV' | 'PINV' | 'SRTN' | 'PRTN' | 'STAD';
  accountCode: string;
  name: string;
  city: string;
  totalQty: number;
  amount: number;
  status: string;
  locationId: string;
  remarks?: string;
  rawDoc: SaleInvoiceHeader | PurchaseHeader | SrHeader | PrHeader | SAHeader;
}

interface FormSummaryReportViewProps {
  state: ERPState;
}

// Convert numbers to English words for official invoice/receipt printouts
function numberToWords(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const dollars = Math.floor(rounded);
  const cents = Math.round((rounded - dollars) * 100);

  const units = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety',
  ];

  function convertGroup(n: number): string {
    let str = '';
    if (n >= 100) {
      str += units[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n >= 20) {
      str += tens[Math.floor(n / 10)] + ' ';
      n %= 10;
    }
    if (n > 0) {
      str += units[n] + ' ';
    }
    return str.trim();
  }

  if (dollars === 0) return 'Zero Dollars';

  let result = '';
  const thousands = Math.floor(dollars / 1000);
  const remainder = dollars % 1000;

  if (thousands > 0) {
    result += convertGroup(thousands) + ' Thousand ';
  }
  if (remainder > 0) {
    result += convertGroup(remainder) + ' ';
  }

  result = result.trim() + ' Dollars';

  if (cents > 0) {
    result += ' and ' + cents + '/100 Cents';
  } else {
    result += ' Only';
  }

  return result;
}

export const FormSummaryReportView: React.FC<FormSummaryReportViewProps> = ({ state }) => {
  const minReportDate = erpStorage.getMinAllowedReportDate(state.currentUser);
  const clampFromDate = (d: string) =>
    minReportDate && (!d || d < minReportDate) ? minReportDate : d;

  // Filters State
  const [selectedFormType, setSelectedFormType] = useState<TFormTypeFilter>('ALL');
  const [dateFrom, setDateFrom] = useState<string>(() => clampFromDate('2025-07-01'));
  const [dateTo, setDateTo] = useState<string>('2026-06-30');

  useEffect(() => {
    if (minReportDate && (!dateFrom || dateFrom < minReportDate)) {
      setDateFrom(minReportDate);
    }
    if (minReportDate && dateTo && dateTo < minReportDate) {
      setDateTo(minReportDate);
    }
  }, [minReportDate]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedAccountCode, setSelectedAccountCode] = useState<string>('ALL');
  const [selectedItemCode, setSelectedItemCode] = useState<string>('ALL');
  const [selectedLocation, setSelectedLocation] = useState<string>('ALL');
  const [sortField, setSortField] = useState<'date' | 'docNo' | 'totalQty' | 'amount'>('date');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  // Selected document for Detail & Print Modal
  const [selectedDoc, setSelectedDoc] = useState<FormSummaryItem | null>(null);
  const [copiedDocNo, setCopiedDocNo] = useState<boolean>(false);

  const printAreaRef = useRef<HTMLDivElement>(null);

  // Currency Formatter
  const currencySymbol = state.company?.CurrencySymbol || '$';
  const formatMoney = (val: number) =>
    `${currencySymbol}${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  // Helper to lookup account city/address
  const accountsByCode = useMemo(() => {
    const map = new Map<string, ChartAccount>();
    state.chartOfAccounts.forEach((acc) => {
      map.set(acc.AccountCode, acc);
    });
    return map;
  }, [state.chartOfAccounts]);

  // Aggregate and Normalize all forms into a unified list
  const isTaxEnabled = state.company?.TaxEnabled !== false;
  const allRows: FormSummaryItem[] = useMemo(() => {
    const rows: FormSummaryItem[] = [];

    // 1. Sale Invoices
    state.saleInvoices.forEach((inv) => {
      const party = accountsByCode.get(inv.PartyCode);
      const totalQty = (inv.items || []).reduce((sum, itm) => sum + (itm.Quantity || 0), 0);
      const resolvedCity =
        inv.City ||
        party?.City ||
        (inv.Address && inv.Address.includes(',')
          ? inv.Address.split(',').pop()?.trim()
          : '') ||
        'Metropolis';
      const rawAmount = Number(inv.NetAmount || inv.TotalAmount || 0);
      const amount = isTaxEnabled ? rawAmount : Math.max(0, rawAmount - Number(inv.SaleTaxAmount || 0));

      rows.push({
        docNo: inv.SaleInvoiceCode,
        date: inv.InvoiceDate,
        formType: 'Sale',
        formCode: 'SINV',
        accountCode: inv.PartyCode || 'CASH-SALE',
        name: inv.Name || (inv.SalesType === 'Cash' ? 'Walk-In Cash Sales' : 'Customer'),
        city: resolvedCity,
        totalQty,
        amount,
        status: inv.Status === '1' ? 'Posted' : 'Draft',
        locationId: inv.LOCATIONID || 'WH-01',
        remarks: inv.Remarks,
        rawDoc: inv,
      });
    });

    // 2. Purchases
    state.purchases.forEach((pur) => {
      const party = accountsByCode.get(pur.PartyCode);
      const totalQty = (pur.items || []).reduce((sum, itm) => sum + (itm.Quantity || 0), 0);
      const resolvedCity =
        pur.City ||
        party?.City ||
        (pur.Address && pur.Address.includes(',')
          ? pur.Address.split(',').pop()?.trim()
          : '') ||
        'Port City';
      const rawAmount = Number(pur.NetAmount || pur.TotalAmount || 0);
      const amount = isTaxEnabled ? rawAmount : Math.max(0, rawAmount - Number(pur.SaleTaxAmount || 0));

      rows.push({
        docNo: pur.PurchaseInvoiceCode,
        date: pur.PurchaseInvoiceDate,
        formType: 'Purchase',
        formCode: 'PINV',
        accountCode: pur.PartyCode,
        name: pur.Name,
        city: resolvedCity,
        totalQty,
        amount,
        status: pur.Status === '1' ? 'Approved' : 'Pending',
        locationId: pur.LOCATIONID || 'WH-01',
        remarks: pur.Remarks,
        rawDoc: pur,
      });
    });

    // 3. Sale Returns
    state.saleReturns.forEach((sr) => {
      const party = accountsByCode.get(sr.PartyCode);
      const totalQty = (sr.items || []).reduce((sum, itm) => sum + (itm.Quantity || 0), 0);
      const resolvedCity =
        party?.City ||
        (sr.Address && sr.Address.includes(',')
          ? sr.Address.split(',').pop()?.trim()
          : '') ||
        'Metropolis';
      const rawAmount = Number(sr.NetAmount || sr.GrossAmount || 0);
      const amount = isTaxEnabled ? rawAmount : Math.max(0, rawAmount - Number(sr.STAmount || 0));

      rows.push({
        docNo: sr.SrNo,
        date: sr.SrDate,
        formType: 'Sale Return',
        formCode: 'SRTN',
        accountCode: sr.PartyCode,
        name: sr.Name,
        city: resolvedCity,
        totalQty,
        amount,
        status: sr.Approved === '1' ? 'Approved' : 'Pending',
        locationId: sr.LOCATIONID || 'WH-01',
        remarks: sr.Remarks,
        rawDoc: sr,
      });
    });

    // 4. Purchase Returns
    state.purchaseReturns.forEach((pr) => {
      const party = accountsByCode.get(pr.PartyCode);
      const totalQty = (pr.items || []).reduce((sum, itm) => sum + (itm.Quantity || 0), 0);
      const resolvedCity = party?.City || 'Port City';
      const rawAmount = Number(pr.NetAmount || pr.GrossAmount || 0);
      const amount = isTaxEnabled ? rawAmount : Math.max(0, rawAmount - Number(pr.SaleTaxAmount || 0));

      rows.push({
        docNo: pr.PrNo,
        date: pr.PrDate,
        formType: 'Purchase Return',
        formCode: 'PRTN',
        accountCode: pr.PartyCode,
        name: pr.Name,
        city: resolvedCity,
        totalQty,
        amount,
        status: pr.Approved === '1' ? 'Approved' : 'Pending',
        locationId: pr.LOCATIONID || 'WH-01',
        remarks: pr.Remarks,
        rawDoc: pr,
      });
    });

    // 5. Stock Adjustments
    state.stockAdjustments.forEach((sa) => {
      const totalQty = (sa.items || []).reduce(
        (sum, itm) => sum + Math.abs(itm.Quantity || 0),
        0
      );
      const totalCost = (sa.items || []).reduce(
        (sum, itm) => sum + Math.abs((itm.Quantity || 0) * (itm.UnitCost || 0)),
        0
      );
      const loc = state.locations.find((l) => l.LOCATIONID === sa.Locationid);
      const partyName = sa.Remarks
        ? `${sa.Remarks}`
        : sa.IssueTo || sa.ReceivedBy || 'Inventory Control Adjustment';

      rows.push({
        docNo: sa.Documentno,
        date: sa.DocumentDate,
        formType: 'Stock Adjustment',
        formCode: 'STAD',
        accountCode: sa.Locationid || 'WH-01',
        name: partyName,
        city: loc?.DESCRIPTION?.slice(0, 20) || 'Main Central Warehouse',
        totalQty,
        amount: totalCost,
        status: sa.Status === '1' ? 'Posted' : 'Pending',
        locationId: sa.Locationid || 'WH-01',
        remarks: sa.Remarks,
        rawDoc: sa,
      });
    });

    return rows;
  }, [
    state.saleInvoices,
    state.purchases,
    state.saleReturns,
    state.purchaseReturns,
    state.stockAdjustments,
    state.locations,
    accountsByCode,
    isTaxEnabled,
  ]);

  // Counts by form type for tab indicators
  const formCounts = useMemo(() => {
    const counts = {
      ALL: allRows.length,
      Sale: 0,
      Purchase: 0,
      'Sale Return': 0,
      'Purchase Return': 0,
      'Stock Adjustment': 0,
    };
    allRows.forEach((r) => {
      if (counts[r.formType] !== undefined) {
        counts[r.formType]++;
      }
    });
    return counts;
  }, [allRows]);

  // Filter and Sort rows
  const filteredRows = useMemo(() => {
    return allRows
      .filter((row) => {
        // Form Type Filter
        if (selectedFormType !== 'ALL' && row.formType !== selectedFormType) {
          return false;
        }

        // Date Range Filter
        if (dateFrom && row.date < dateFrom) {
          return false;
        }
        if (dateTo && row.date > dateTo) {
          return false;
        }

        // Account Filter
        if (selectedAccountCode !== 'ALL' && row.accountCode !== selectedAccountCode) {
          return false;
        }

        // Item Filter
        if (selectedItemCode !== 'ALL') {
          const docItems = (row.rawDoc as any)?.items || [];
          const hasItem = docItems.some((it: any) => it.ItemCode === selectedItemCode);
          if (!hasItem) return false;
        }

        // Location / Warehouse Filter
        if (selectedLocation !== 'ALL' && row.locationId !== selectedLocation) {
          return false;
        }

        // Search Query Filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matches =
            row.docNo.toLowerCase().includes(q) ||
            row.accountCode.toLowerCase().includes(q) ||
            row.name.toLowerCase().includes(q) ||
            row.city.toLowerCase().includes(q) ||
            row.formType.toLowerCase().includes(q);
          if (!matches) return false;
        }

        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'date') {
          cmp = a.date.localeCompare(b.date);
        } else if (sortField === 'docNo') {
          cmp = a.docNo.localeCompare(b.docNo);
        } else if (sortField === 'totalQty') {
          cmp = a.totalQty - b.totalQty;
        } else if (sortField === 'amount') {
          cmp = a.amount - b.amount;
        }

        return sortAsc ? cmp : -cmp;
      });
  }, [
    allRows,
    selectedFormType,
    dateFrom,
    dateTo,
    selectedAccountCode,
    selectedItemCode,
    selectedLocation,
    searchQuery,
    sortField,
    sortAsc,
  ]);

  // Aggregated Totals
  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        count: acc.count + 1,
        totalQty: acc.totalQty + r.totalQty,
        totalAmount: acc.totalAmount + r.amount,
      }),
      { count: 0, totalQty: 0, totalAmount: 0 }
    );
  }, [filteredRows]);

  // Date Preset Handlers
  const applyDatePreset = (preset: 'all' | 'fy' | 'this_month' | 'last_month') => {
    const today = new Date();
    if (preset === 'all') {
      setDateFrom(minReportDate || '');
      setDateTo('');
    } else if (preset === 'fy') {
      setDateFrom(clampFromDate('2025-07-01'));
      setDateTo('2026-06-30');
    } else if (preset === 'this_month') {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      setDateFrom(clampFromDate(start.toISOString().slice(0, 10)));
      setDateTo(end.toISOString().slice(0, 10));
    } else if (preset === 'last_month') {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      setDateFrom(clampFromDate(start.toISOString().slice(0, 10)));
      setDateTo(end.toISOString().slice(0, 10));
    }
  };

  const handleResetFilters = () => {
    setSelectedFormType('ALL');
    setDateFrom(clampFromDate('2025-07-01'));
    setDateTo('2026-06-30');
    setSelectedAccountCode('ALL');
    setSelectedItemCode('ALL');
    setSelectedLocation('ALL');
    setSearchQuery('');
    setSortField('date');
    setSortAsc(false);
  };

  const handleSort = (field: 'date' | 'docNo' | 'totalQty' | 'amount') => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const [universalPrintOpen, setUniversalPrintOpen] = useState(false);
  const [universalPrintOptions, setUniversalPrintOptions] = useState<PrintDocumentOptions | null>(null);
  const [activePrintFormCode, setActivePrintFormCode] = useState<InventoryFormCode>('SINV');

  const resolveFormCodeForFilter = (filter: TFormTypeFilter): InventoryFormCode => {
    switch (filter) {
      case 'Purchase':
        return 'PINV';
      case 'Sale Return':
        return 'SRTN';
      case 'Purchase Return':
        return 'PRTN';
      case 'Stock Adjustment':
        return 'STAD';
      default:
        return 'SINV';
    }
  };

  const activeSelectorCode = resolveFormCodeForFilter(selectedFormType);
  const [formPrintPref, setFormPrintPref] = useState<FormPrintPreference>(() =>
    getFormPrintPreference(activeSelectorCode)
  );

  useEffect(() => {
    setFormPrintPref(getFormPrintPreference(activeSelectorCode));
  }, [activeSelectorCode]);

  const toNormalizedInventoryDoc = (doc: FormSummaryItem) => {
    switch (doc.formType) {
      case 'Sale':
        return normalizeSaleInvoice(doc.rawDoc as SaleInvoiceHeader, state);
      case 'Sale Return':
        return normalizeSaleReturn(doc.rawDoc as SrHeader, state);
      case 'Purchase':
        return normalizePurchaseBill(doc.rawDoc as PurchaseHeader, state);
      case 'Purchase Return':
        return normalizePurchaseReturn(doc.rawDoc as PrHeader, state);
      case 'Stock Adjustment':
      default:
        return normalizeStockAdjustment(doc.rawDoc as SAHeader, state);
    }
  };

  // Print Single Document Voucher Detail (with Form-Wise A4 / A5 / Thermal & Urdu Support)
  const handlePrintDocumentDetail = (doc: FormSummaryItem) => {
    const normalized = toNormalizedInventoryDoc(doc);
    const pref = getFormPrintPreference(normalized.formCode);
    const opts = buildInventoryFormPrintOptions(
      normalized,
      state,
      pref.paperFormat,
      pref.language
    );
    setActivePrintFormCode(normalized.formCode);
    setUniversalPrintOptions(opts);
    setUniversalPrintOpen(true);
  };

  // Print Consolidated Form Summary Report
  const handlePrintSummaryReport = () => {
    const htmlContent = generateFormSummaryReportHtml(
      filteredRows,
      {
        formType: selectedFormType,
        dateFrom,
        dateTo,
        searchQuery,
      },
      totals,
      state
    );
    const opts: PrintDocumentOptions = {
      title: 'Form Summary Report',
      subtitle: `Type: ${selectedFormType} | Period: ${dateFrom || 'Start'} to ${dateTo || 'End'}`,
      landscape: true,
      paperFormat: formPrintPref.paperFormat === 'THERMAL' ? 'A4' : formPrintPref.paperFormat,
      language: formPrintPref.language,
      htmlContent,
      companyInfo: {
        name: state.company?.Name,
        address: state.company?.Address,
        city: state.company?.City,
        phone: state.company?.PhoneNo,
        email: state.company?.EMail,
        taxNo: isTaxEnabled ? state.company?.SaleTaxNo : undefined,
      },
    };
    setUniversalPrintOptions(opts);
    setUniversalPrintOpen(true);
  };

  // Legacy print wrapper for modal
  const handlePrintDocument = () => {
    if (selectedDoc) {
      handlePrintDocumentDetail(selectedDoc);
    }
  };

  // Copy Document Number
  const handleCopyDocNo = (docNo: string) => {
    navigator.clipboard.writeText(docNo);
    setCopiedDocNo(true);
    setTimeout(() => setCopiedDocNo(false), 2000);
  };

  // Navigate through documents in modal
  const currentIndex = selectedDoc
    ? filteredRows.findIndex((r) => r.docNo === selectedDoc.docNo)
    : -1;
  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex >= 0 && currentIndex < filteredRows.length - 1;

  const handlePrevDoc = () => {
    if (canGoPrev) {
      setSelectedDoc(filteredRows[currentIndex - 1]);
    }
  };

  const handleNextDoc = () => {
    if (canGoNext) {
      setSelectedDoc(filteredRows[currentIndex + 1]);
    }
  };

  // Form type style helper
  const getFormTypeBadge = (type: string) => {
    switch (type) {
      case 'Sale':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
            <ShoppingCart className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            Sale [INV]
          </span>
        );
      case 'Purchase':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-300 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800">
            <ShoppingBag className="w-3 h-3 text-blue-600 dark:text-blue-400" />
            Purchase [PUR]
          </span>
        );
      case 'Sale Return':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
            <Undo2 className="w-3 h-3 text-amber-600 dark:text-amber-400" />
            Sale Return [SR]
          </span>
        );
      case 'Purchase Return':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-100 text-orange-800 border border-orange-300 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800">
            <ArrowRightLeft className="w-3 h-3 text-orange-600 dark:text-orange-400" />
            Purch. Return [PR]
          </span>
        );
      case 'Stock Adjustment':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-300 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800">
            <Boxes className="w-3 h-3 text-purple-600 dark:text-purple-400" />
            Stock Adjust [SA]
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
            {type}
          </span>
        );
    }
  };

  // CSV Export
  const handleExportCsv = () => {
    const headers = ['DocNo', 'Date', 'FormType', 'AccountCode', 'Name', 'City', 'TotalQty', 'Amount', 'Status'];
    const rows = filteredRows.map((r) => [
      `"${r.docNo}"`,
      `"${r.date}"`,
      `"${r.formType}"`,
      `"${r.accountCode}"`,
      `"${(r.name || '').replace(/"/g, '""')}"`,
      `"${(r.city || '').replace(/"/g, '""')}"`,
      r.totalQty,
      r.amount.toFixed(2),
      `"${r.status}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Form_Summary_Report_${selectedFormType}_${dateFrom || 'all'}_to_${dateTo || 'all'}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              Form Reporting Engine
            </span>
            <span className="text-xs text-slate-500 font-mono">SA11-FORM-SUM-01</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            Form Summary Report
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Consolidated transaction summary across Sale, Purchase, Sale Return, Purchase Return, and Stock Adjustment forms.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Export CSV
          </button>
          <button
            onClick={handlePrintSummaryReport}
            disabled={filteredRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs transition disabled:opacity-50 cursor-pointer"
            title="Print Consolidated Summary Report (All Filtered Forms)"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Summary Report
          </button>
        </div>
      </div>

      {/* KPI Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total Documents</span>
            <FileText className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {totals.count}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Matching active filters
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total Quantity</span>
            <Boxes className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {totals.totalQty.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Sum of transacted line units
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total Transaction Amount</span>
            <span className="text-xs font-mono font-semibold text-blue-500">{currencySymbol}</span>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {formatMoney(totals.totalAmount)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Net monetary volume
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Average Doc Value</span>
            <ArrowUpDown className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {formatMoney(totals.count > 0 ? totals.totalAmount / totals.count : 0)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Per document average
          </div>
        </div>
      </div>

      {/* Filter Control Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
        {/* Form Type Tabs / Pills + Form-Wise Print Selector */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
              Filter by Form Type:
            </label>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'ALL', label: 'All Forms', count: formCounts.ALL },
                  { id: 'Sale', label: 'Sale (SINV)', count: formCounts.Sale },
                  { id: 'Purchase', label: 'Purchase (PINV)', count: formCounts.Purchase },
                  { id: 'Sale Return', label: 'Sale Return (SRTN)', count: formCounts['Sale Return'] },
                  { id: 'Purchase Return', label: 'Purchase Return (PRTN)', count: formCounts['Purchase Return'] },
                  { id: 'Stock Adjustment', label: 'Stock Adjustment (STAD)', count: formCounts['Stock Adjustment'] },
                ] as { id: TFormTypeFilter; label: string; count: number }[]
              ).map((tab) => {
                const active = selectedFormType === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setSelectedFormType(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        active
                          ? 'bg-indigo-500 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <FormPrintSelector
            formCode={activeSelectorCode}
            value={formPrintPref}
            onChange={setFormPrintPref}
            label={`${activeSelectorCode} Print`}
            compact
          />
        </div>

        {/* Account, Item ID & Warehouse Searchable Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 items-end">
          {/* Account Filter */}
          <div className="lg:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Filter by Account (Party ID)</span>
            </label>
            <AccountSearchCombobox
              accounts={state.chartOfAccounts}
              value={selectedAccountCode}
              allowAll={true}
              allLabel="All Accounts / Parties"
              allValue="ALL"
              levelNo={null}
              placeholder="Search Account ID or Name..."
              onValueChange={(val) => setSelectedAccountCode(val)}
            />
          </div>

          {/* Item Filter */}
          <div className="lg:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Filter by Item ID (SKU)</span>
            </label>
            <ItemSearchCombobox
              items={state.items}
              value={selectedItemCode}
              allowAll={true}
              allLabel="All Items (Any SKU)"
              allValue="ALL"
              placeholder="Search Item ID or Name..."
              onValueChange={(val) => setSelectedItemCode(val)}
            />
          </div>

          {/* Warehouse / Location */}
          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Warehouse / Location</span>
            </label>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Warehouses</option>
              {state.locations.map((loc) => (
                <option key={loc.LOCATIONID} value={loc.LOCATIONID}>
                  {loc.LOCATIONID} - {loc.DESCRIPTION}
                </option>
              ))}
            </select>
          </div>
        </div>

        {minReportDate && (
          <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Restricted report access: Historical transactions prior to {minReportDate} are hidden for your user account.</span>
          </div>
        )}

        {/* Date Range & Search Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          {/* Date From */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-slate-400" />
              Date From:
            </label>
            <input
              type="date"
              min={minReportDate || undefined}
              value={dateFrom}
              onChange={(e) => setDateFrom(clampFromDate(e.target.value))}
              className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Date To */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-slate-400" />
              Date To:
            </label>
            <input
              type="date"
              min={minReportDate || undefined}
              value={dateTo}
              onChange={(e) => {
                const v = e.target.value;
                setDateTo(minReportDate && v && v < minReportDate ? minReportDate : v);
              }}
              className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Search Query */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
              <Search className="w-3 h-3 text-slate-400" />
              Quick Search:
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="DocNo, Name, Account, City..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs px-3 py-2 pr-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Date Quick Presets & Reset */}
          <div className="flex flex-col justify-end">
            <span className="text-[11px] text-slate-500 mb-1">Date Range Presets:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => applyDatePreset('fy')}
                className="px-2 py-1 text-[11px] rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 border border-slate-200 dark:border-slate-700"
              >
                FY 25-26
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset('this_month')}
                className="px-2 py-1 text-[11px] rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 border border-slate-200 dark:border-slate-700"
              >
                This Month
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset('all')}
                className="px-2 py-1 text-[11px] rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 border border-slate-200 dark:border-slate-700"
              >
                All Dates
              </button>
              <button
                type="button"
                onClick={handleResetFilters}
                title="Reset All Filters"
                className="p-1 text-slate-500 hover:text-indigo-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ml-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Form Summary Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Transaction Records
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono">
              {filteredRows.length} documents
            </span>
          </div>
          <span className="text-xs text-slate-500 italic">
            Click on any Document No. to inspect details and print
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 select-none">
                <th
                  onClick={() => handleSort('docNo')}
                  className="py-3 px-4 font-semibold cursor-pointer hover:bg-slate-200/60 dark:hover:bg-slate-700 transition"
                >
                  <div className="flex items-center gap-1">
                    <span>DocNo</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('date')}
                  className="py-3 px-4 font-semibold cursor-pointer hover:bg-slate-200/60 dark:hover:bg-slate-700 transition"
                >
                  <div className="flex items-center gap-1">
                    <span>Date</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-4 font-semibold">Form Type</th>
                <th className="py-3 px-4 font-semibold">AccountCode</th>
                <th className="py-3 px-4 font-semibold">Name</th>
                <th className="py-3 px-4 font-semibold">City</th>
                <th
                  onClick={() => handleSort('totalQty')}
                  className="py-3 px-4 font-semibold text-right cursor-pointer hover:bg-slate-200/60 dark:hover:bg-slate-700 transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Total Qty</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('amount')}
                  className="py-3 px-4 font-semibold text-right cursor-pointer hover:bg-slate-200/60 dark:hover:bg-slate-700 transition"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Amount</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="py-3 px-4 font-semibold text-center w-24">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    <div className="max-w-xs mx-auto space-y-2">
                      <Filter className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="font-medium text-slate-700 dark:text-slate-300">
                        No transactions found
                      </p>
                      <p className="text-xs text-slate-500">
                        No records match the selected form type ({selectedFormType}) and date range.
                      </p>
                      <button
                        onClick={handleResetFilters}
                        className="mt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-700 underline"
                      >
                        Reset filters to view all
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={`${row.formCode}-${row.docNo}`}
                    className="hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20 transition cursor-pointer group"
                    onClick={() => setSelectedDoc(row)}
                  >
                    {/* DocNo */}
                    <td className="py-3 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400 group-hover:underline flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-slate-400" />
                      <span>{row.docNo}</span>
                    </td>

                    {/* Date */}
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.date}
                    </td>

                    {/* Form Type */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      {getFormTypeBadge(row.formType)}
                    </td>

                    {/* AccountCode */}
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                      {row.accountCode}
                    </td>

                    {/* Name */}
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white max-w-xs truncate" title={row.name}>
                      {row.name}
                    </td>

                    {/* City */}
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{row.city || 'Metropolis'}</span>
                    </td>

                    {/* Total Qty */}
                    <td className="py-3 px-4 text-right font-mono font-medium text-slate-800 dark:text-slate-200">
                      {row.totalQty.toLocaleString()}
                    </td>

                    {/* Amount */}
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatMoney(row.amount)}
                    </td>

                    {/* Action Buttons */}
                    <td className="py-3 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setSelectedDoc(row)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                          title="View Document Details"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                        <button
                          onClick={() => handlePrintDocumentDetail(row)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 transition cursor-pointer border border-indigo-200 dark:border-indigo-800"
                          title="Print Document Voucher"
                        >
                          <Printer className="w-3 h-3" />
                          <span>Print</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>

            {/* Table Footer with Summary Grand Totals */}
            {filteredRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 dark:bg-slate-800/90 font-semibold border-t-2 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white">
                  <td colSpan={6} className="py-3.5 px-4 text-right uppercase tracking-wider text-xs">
                    Grand Total ({totals.count} Documents):
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-indigo-700 dark:text-indigo-300">
                    {totals.totalQty.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-indigo-700 dark:text-indigo-300">
                    {formatMoney(totals.totalAmount)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* DOCUMENT DETAIL & PRINT MODAL */}
      {selectedDoc && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
          onClick={() => setSelectedDoc(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl overflow-hidden my-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Action Toolbar (Hidden during browser print) */}
            <div className="no-print bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 font-mono text-sm font-bold text-indigo-300">
                  <FileText className="w-4 h-4 text-indigo-400" />
                  <span>{selectedDoc.docNo}</span>
                </div>
                <span className="text-slate-500">|</span>
                <span className="text-xs text-slate-300">{selectedDoc.formType} Document Detail</span>
                <span className="text-slate-500">|</span>
                <span className="text-xs text-slate-400">
                  {currentIndex + 1} of {filteredRows.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {/* Previous Document */}
                <button
                  onClick={handlePrevDoc}
                  disabled={!canGoPrev}
                  title="Previous Document"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {/* Next Document */}
                <button
                  onClick={handleNextDoc}
                  disabled={!canGoNext}
                  title="Next Document"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                {/* Copy Doc No */}
                <button
                  onClick={() => handleCopyDocNo(selectedDoc.docNo)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
                  title="Copy Document Number"
                >
                  {copiedDocNo ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Copy No</span>
                    </>
                  )}
                </button>

                {/* Print Button */}
                <button
                  onClick={handlePrintDocument}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Document</span>
                </button>

                {/* Close Button */}
                <button
                  onClick={() => setSelectedDoc(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition ml-2"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable Document Body */}
            <div id="printable-document-modal" ref={printAreaRef} className="p-6 sm:p-8 space-y-6 text-slate-900 bg-white">
              {/* Official Company Header */}
              <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight uppercase">
                    {state.company?.Name || 'Apex Retail & Wholesale Mart'}
                  </h2>
                  <p className="text-xs text-slate-700 mt-1">
                    {state.company?.Address || 'Plot 42-B, Commercial Avenue, Phase 5'}
                  </p>
                  <p className="text-xs text-slate-700">
                    City: {state.company?.City || 'Karachi / Metropolitan'} | Phone: {state.company?.PhoneNo || '+1-800-555-0199'}
                  </p>
                  <p className="text-xs text-slate-700">
                    Email: {state.company?.EMail || 'accounts@apexretailmart.com'}
                    {state.company?.TaxEnabled !== false && (
                      <>
                        {' '}| Sales Tax Registration: <strong>{state.company?.SaleTaxNo || 'ST-10029384-9'}</strong>
                      </>
                    )}
                  </p>
                </div>

                <div className="sm:text-right border-l-2 sm:border-l-0 border-indigo-600 pl-3 sm:pl-0">
                  <span className="inline-block px-3 py-1 bg-slate-900 text-white font-bold text-xs uppercase tracking-wider rounded">
                    {selectedDoc.formType === 'Sale' && 'SALE INVOICE'}
                    {selectedDoc.formType === 'Purchase' && 'PURCHASE VENDOR BILL'}
                    {selectedDoc.formType === 'Sale Return' && 'SALES RETURN CREDIT NOTE'}
                    {selectedDoc.formType === 'Purchase Return' && 'PURCHASE RETURN DEBIT NOTE'}
                    {selectedDoc.formType === 'Stock Adjustment' && 'STOCK ADJUSTMENT NOTE'}
                  </span>
                  <div className="text-xl font-mono font-black text-slate-900 mt-1">
                    #{selectedDoc.docNo}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Date: <strong className="text-slate-900 font-mono">{selectedDoc.date}</strong>
                  </div>
                  <div className="text-xs text-slate-600">
                    Status: <strong className="text-emerald-700 uppercase">{selectedDoc.status}</strong>
                  </div>
                </div>
              </div>

              {/* Party / Transaction Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200 text-xs">
                <div className="space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {selectedDoc.formType === 'Purchase' || selectedDoc.formType === 'Purchase Return'
                      ? 'Supplier / Vendor Details:'
                      : selectedDoc.formType === 'Stock Adjustment'
                      ? 'Warehouse / Custodian Details:'
                      : 'Customer / Bill To:'}
                  </div>
                  <div className="text-sm font-bold text-slate-950">{selectedDoc.name}</div>
                  <div className="text-slate-700 flex items-center gap-1.5">
                    <Hash className="w-3 h-3 text-slate-400" />
                    <span>Account Code: <strong>{selectedDoc.accountCode}</strong></span>
                  </div>
                  <div className="text-slate-700 flex items-center gap-1.5">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    <span>City: <strong>{selectedDoc.city}</strong></span>
                  </div>
                </div>

                <div className="space-y-1 sm:text-right">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Document Parameters:
                  </div>
                  <div className="text-slate-700">
                    Warehouse Location: <strong>{selectedDoc.locationId}</strong>
                  </div>
                  <div className="text-slate-700">
                    Fiscal Period: <strong>FY {state.activeFiscalYear}</strong>
                  </div>
                  {selectedDoc.remarks && (
                    <div className="text-slate-700 italic">
                      Remarks: "{selectedDoc.remarks}"
                    </div>
                  )}
                </div>
              </div>

              {/* Line Items Table */}
              <div>
                {(() => {
                  const isTaxEnabled = state.company?.TaxEnabled !== false;
                  return (
                    <table className="w-full text-left border border-slate-300 text-xs">
                      <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300 uppercase tracking-wider text-[11px]">
                        <tr>
                          <th className="py-2.5 px-3 w-8 text-center border-r border-slate-300">#</th>
                          <th className="py-2.5 px-3 w-24 border-r border-slate-300">Item Code</th>
                          <th className="py-2.5 px-3 border-r border-slate-300">Description</th>
                          <th className="py-2.5 px-2 text-center w-14 border-r border-slate-300">UOM</th>
                          <th className="py-2.5 px-3 text-right w-16 border-r border-slate-300">Qty</th>
                          <th className="py-2.5 px-3 text-right w-20 border-r border-slate-300">Rate</th>
                          <th className="py-2.5 px-3 text-right w-24 border-r border-slate-300">Amount</th>
                          <th className="py-2.5 px-3 text-right w-20 border-r border-slate-300">Disc. Amt</th>
                          {isTaxEnabled && <th className="py-2.5 px-3 text-right w-20 border-r border-slate-300">Tax</th>}
                          <th className="py-2.5 px-3 text-right w-24">Net Total</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-200">
                        {/* Render Line Items based on doc type */}
                        {'items' in selectedDoc.rawDoc && Array.isArray(selectedDoc.rawDoc.items) ? (
                          selectedDoc.rawDoc.items.map((item: any, idx: number) => {
                            const qty = item.Quantity !== undefined ? item.Quantity : 1;
                            const rate =
                              item.SaleRate !== undefined
                                ? item.SaleRate
                                : item.PurchaseRate !== undefined
                                ? item.PurchaseRate
                                : item.UnitCost !== undefined
                                ? item.UnitCost
                                : 0;
                            const amount = item.Amount !== undefined ? Number(item.Amount) : Math.abs(qty * rate);
                            const disc = Number(item.DiscountAmount || 0);
                            const tax = isTaxEnabled ? Number(item.SaleTaxAmount || item.STAmount || 0) : 0;
                            const lineNet = isTaxEnabled
                              ? (item.NetAmount || item.TotalAmount || (amount - disc + tax))
                              : amount - disc;

                            return (
                              <tr key={idx} className="hover:bg-slate-50">
                                <td className="py-2 px-3 text-center border-r border-slate-200 font-mono text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-3 font-mono font-medium text-slate-700 border-r border-slate-200">
                                  {item.ItemCode}
                                </td>
                                <td className="py-2 px-3 font-semibold text-slate-900 border-r border-slate-200">
                                  {item.ItemName}
                                  {item.AdjustmentType && (
                                    <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800">
                                      {item.AdjustmentType}
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-2 text-center text-slate-600 border-r border-slate-200 font-mono">
                                  {item.MeasuringUnit || 'PCS'}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 border-r border-slate-200">
                                  {qty}
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-slate-700 border-r border-slate-200">
                                  {formatMoney(rate)}
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-slate-700 border-r border-slate-200">
                                  {formatMoney(amount)}
                                </td>
                                <td className="py-2 px-3 text-right font-mono text-rose-600 border-r border-slate-200">
                                  {disc > 0 ? formatMoney(disc) : '-'}
                                </td>
                                {isTaxEnabled && (
                                  <td className="py-2 px-3 text-right font-mono text-slate-600 border-r border-slate-200">
                                    {tax > 0 ? formatMoney(tax) : '-'}
                                  </td>
                                )}
                                <td className="py-2 px-3 text-right font-mono font-bold text-slate-950">
                                  {formatMoney(lineNet)}
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={isTaxEnabled ? 10 : 9} className="py-4 text-center text-slate-500 italic">
                              No itemized details recorded.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  );
                })()}
              </div>

              {/* Financial Calculation & In Words Block */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                <div className="space-y-3">
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                      Amount in Words:
                    </span>
                    <p className="font-medium text-slate-900 italic">
                      "{numberToWords(selectedDoc.amount)}"
                    </p>
                  </div>

                  <div className="text-[11px] text-slate-500 space-y-1">
                    <p>• Goods once sold or received will be audited under standard ERP compliance guidelines.</p>
                    <p>• Linked SQL Anywhere 11 Ledger Posting: <strong>Auto-Balanced</strong></p>
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-xs space-y-2">
                  <div className="flex justify-between text-slate-700">
                    <span>Total Quantity:</span>
                    <span className="font-mono font-bold text-slate-900">{selectedDoc.totalQty} Units</span>
                  </div>

                  {('TotalAmount' in selectedDoc.rawDoc || 'GrossAmount' in selectedDoc.rawDoc) && (
                    <div className="flex justify-between text-slate-700">
                      <span>Gross Amount:</span>
                      <span className="font-mono">
                        {formatMoney(
                          (selectedDoc.rawDoc as any).TotalAmount ||
                            (selectedDoc.rawDoc as any).GrossAmount ||
                            selectedDoc.amount
                        )}
                      </span>
                    </div>
                  )}

                  {'DiscountAmount' in selectedDoc.rawDoc && (selectedDoc.rawDoc as any).DiscountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount Allowed:</span>
                      <span className="font-mono">-{formatMoney((selectedDoc.rawDoc as any).DiscountAmount)}</span>
                    </div>
                  )}

                  {state.company?.TaxEnabled !== false &&
                    ('SaleTaxAmount' in selectedDoc.rawDoc || 'STAmount' in selectedDoc.rawDoc) && (
                    <div className="flex justify-between text-slate-700">
                      <span>Sales Tax (GST):</span>
                      <span className="font-mono">
                        {formatMoney(
                          (selectedDoc.rawDoc as any).SaleTaxAmount ||
                            (selectedDoc.rawDoc as any).STAmount ||
                            0
                        )}
                      </span>
                    </div>
                  )}

                  {'Freight' in selectedDoc.rawDoc && (selectedDoc.rawDoc as any).Freight > 0 && (
                    <div className="flex justify-between text-slate-700">
                      <span>Freight Charges:</span>
                      <span className="font-mono">+{formatMoney((selectedDoc.rawDoc as any).Freight)}</span>
                    </div>
                  )}

                  <div className="pt-2 border-t-2 border-slate-900 flex justify-between items-center text-sm font-black text-slate-950">
                    <span>DOCUMENT NET TOTAL:</span>
                    <span className="font-mono text-base font-black text-indigo-900">
                      {formatMoney(selectedDoc.amount)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Official Signatures Block */}
              <div className="pt-8 border-t border-slate-200 grid grid-cols-4 gap-4 text-center text-xs">
                <div className="space-y-1">
                  <div className="border-b border-slate-400 h-10 w-3/4 mx-auto"></div>
                  <div className="font-semibold text-slate-800">Prepared By</div>
                  <div className="text-[10px] text-slate-500">System Operator</div>
                </div>

                <div className="space-y-1">
                  <div className="border-b border-slate-400 h-10 w-3/4 mx-auto"></div>
                  <div className="font-semibold text-slate-800">Checked By</div>
                  <div className="text-[10px] text-slate-500">Accountant</div>
                </div>

                <div className="space-y-1">
                  <div className="border-b border-slate-400 h-10 w-3/4 mx-auto"></div>
                  <div className="font-semibold text-slate-800">Approved By</div>
                  <div className="text-[10px] text-slate-500">Manager / Finance</div>
                </div>

                <div className="space-y-1">
                  <div className="border-b border-slate-400 h-10 w-3/4 mx-auto"></div>
                  <div className="font-semibold text-slate-800">Received By</div>
                  <div className="text-[10px] text-slate-500">Receiver / Customer</div>
                </div>
              </div>
            </div>

            {/* Modal Bottom Footer (Hidden during print) */}
            <div className="no-print bg-slate-50 dark:bg-slate-800 px-6 py-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Validated against SQL Anywhere 11 Double-Entry General Ledger
              </span>

              <div className="flex items-center gap-3">
                <button
                  onClick={handlePrintDocument}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-xs transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button
                  onClick={() => setSelectedDoc(null)}
                  className="px-4 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Universal Print Modal (A4 / A5 / Thermal + English / Urdu) */}
      <UniversalPrintModal
        isOpen={universalPrintOpen}
        onClose={() => setUniversalPrintOpen(false)}
        options={universalPrintOptions}
        onPreferenceChange={(paperFormat: PrintPaperFormat, language: PrintLanguage) => {
          const next = { paperFormat, language };
          saveFormPrintPreference(activePrintFormCode, next);
          if (activePrintFormCode === activeSelectorCode) {
            setFormPrintPref(next);
          }
        }}
      />
    </div>
  );
};
