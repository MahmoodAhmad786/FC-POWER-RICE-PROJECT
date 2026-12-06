import React, { useState, useMemo, useEffect } from 'react';
import {
  RotateCcw,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  FileText,
  DollarSign,
  Boxes,
  ShoppingCart,
  ShoppingBag,
  CreditCard,
  Landmark,
  Coins,
  BookOpen,
  ArrowRightLeft,
  Trash2,
  Eye,
  CheckSquare,
  Square,
  X,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownLeft,
  Edit3,
  ShieldAlert,
  Info,
  Lock,
} from 'lucide-react';
import { erpStorage, ERPState } from '../../services/storageService';
import {
  SaleInvoiceHeader,
  PurchaseHeader,
  SrHeader,
  PrHeader,
  SAHeader,
  VoucherRow,
} from '../../types/erp';

export type TUnpostFilterCategory =
  | 'ALL'
  | 'Cash'
  | 'Bank'
  | 'Journal'
  | 'Sale'
  | 'Sale Return'
  | 'Purchase'
  | 'Purchase Return'
  | 'Stock adjustment';

export interface UnpostableEntryItem {
  id: string; // Document / Voucher ID
  transNo?: number;
  category: TUnpostFilterCategory;
  typeCode: string; // 'CPV' | 'CRV' | 'BPV' | 'BRV' | 'JV' | 'SINV' | 'PINV' | 'SRTN' | 'PRTN' | 'STAD' | 'STKA'
  typeLabel: string;
  docNo: string;
  date: string;
  accountOrParty: string;
  accountCode?: string;
  locationId?: string;
  costCenter?: string;
  narrationOrRemarks: string;
  amount: number;
  systemVoucherCount: number;
  systemVouchers: VoucherRow[];
  targetTab: 'pos_entry' | 'sales' | 'purchases' | 'cashbook' | 'bankbook' | 'journal' | 'inventory';
  targetMode: 'new_invoice' | 'new_return' | 'new_voucher' | 'new_adjustment';
  rawDoc: any;
}

interface UnpostEntriesViewProps {
  state: ERPState;
  onNavigate: (tab: string) => void;
}

export const UnpostEntriesView: React.FC<UnpostEntriesViewProps> = ({ state, onNavigate }) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  const minEntryDate = erpStorage.getMinAllowedEntryDate(state.currentUser);
  const minReportDate = erpStorage.getMinAllowedReportDate(state.currentUser);

  // Filters State
  const [selectedCategory, setSelectedCategory] = useState<TUnpostFilterCategory>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState(minReportDate || '');
  const [dateTo, setDateTo] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('ALL');

  useEffect(() => {
    if (minReportDate && (!dateFrom || dateFrom < minReportDate)) {
      setDateFrom(minReportDate);
    }
  }, [minReportDate, dateFrom]);

  // Selection & Modal State
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [inspectEntry, setInspectEntry] = useState<UnpostableEntryItem | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
    details?: string;
  } | null>(null);

  // --- 1. COMPILE ALL POSTED ENTRIES ACROSS MODULES ---
  const allEntries = useMemo(() => {
    const list: UnpostableEntryItem[] = [];

    // A. Sale Invoices & POS Bills
    state.saleInvoices.forEach((inv) => {
      const sysVouchers = erpStorage.getSystemVouchersForDoc('SINV', inv.SaleInvoiceCode);
      list.push({
        id: `SINV-${inv.SaleInvoiceCode}`,
        category: 'Sale',
        typeCode: inv.IsPOS ? 'POS' : 'SINV',
        typeLabel: inv.IsPOS ? 'POS Receipt' : 'Sale Invoice',
        docNo: inv.SaleInvoiceCode,
        date: inv.InvoiceDate,
        accountOrParty: inv.Name || 'Walk-in Customer',
        accountCode: inv.PartyCode,
        locationId: inv.LOCATIONID || 'WH-01',
        costCenter: inv.GroupCode || 'CC-01',
        narrationOrRemarks: inv.Remarks || `${inv.IsPOS ? 'POS Receipt' : 'Sale Invoice'} [${inv.PaymentMode || inv.SalesType}]`,
        amount: inv.NetAmount,
        systemVoucherCount: sysVouchers.length,
        systemVouchers: sysVouchers,
        targetTab: inv.IsPOS ? 'pos_entry' : 'sales',
        targetMode: 'new_invoice',
        rawDoc: inv,
      });
    });

    // B. Sale Returns
    state.saleReturns.forEach((sr) => {
      const sysVouchers = erpStorage.getSystemVouchersForDoc('SRTN', sr.SrNo);
      list.push({
        id: `SRTN-${sr.SrNo}`,
        category: 'Sale Return',
        typeCode: 'SRTN',
        typeLabel: 'Sale Return Note',
        docNo: sr.SrNo,
        date: sr.SrDate,
        accountOrParty: sr.Name || 'Customer Return',
        accountCode: sr.PartyCode,
        locationId: sr.LOCATIONID || 'WH-01',
        costCenter: sr.GroupCode || 'CC-01',
        narrationOrRemarks: sr.Remarks || `Sale Return Note #${sr.SrNo}`,
        amount: sr.NetAmount,
        systemVoucherCount: sysVouchers.length,
        systemVouchers: sysVouchers,
        targetTab: 'sales',
        targetMode: 'new_return',
        rawDoc: sr,
      });
    });

    // C. Purchases
    state.purchases.forEach((pur) => {
      const sysVouchers = erpStorage.getSystemVouchersForDoc('PINV', pur.PurchaseInvoiceCode);
      list.push({
        id: `PINV-${pur.PurchaseInvoiceCode}`,
        category: 'Purchase',
        typeCode: 'PINV',
        typeLabel: 'Purchase Bill',
        docNo: pur.PurchaseInvoiceCode,
        date: pur.PurchaseInvoiceDate,
        accountOrParty: pur.Name || 'Supplier',
        accountCode: pur.PartyCode,
        locationId: pur.LOCATIONID || 'WH-01',
        costCenter: pur.GroupCode || 'CC-01',
        narrationOrRemarks: pur.Remarks || `Purchase Bill #${pur.PurchaseInvoiceCode}`,
        amount: pur.NetAmount,
        systemVoucherCount: sysVouchers.length,
        systemVouchers: sysVouchers,
        targetTab: 'purchases',
        targetMode: 'new_invoice',
        rawDoc: pur,
      });
    });

    // D. Purchase Returns
    state.purchaseReturns.forEach((pr) => {
      const sysVouchers = erpStorage.getSystemVouchersForDoc('PRTN', pr.PrNo);
      list.push({
        id: `PRTN-${pr.PrNo}`,
        category: 'Purchase Return',
        typeCode: 'PRTN',
        typeLabel: 'Purchase Return Note',
        docNo: pr.PrNo,
        date: pr.PrDate,
        accountOrParty: pr.Name || 'Supplier Return',
        accountCode: pr.PartyCode,
        locationId: pr.LOCATIONID || 'WH-01',
        costCenter: pr.GroupCode || 'CC-01',
        narrationOrRemarks: pr.Remarks || `Purchase Return Note #${pr.PrNo}`,
        amount: pr.NetAmount,
        systemVoucherCount: sysVouchers.length,
        systemVouchers: sysVouchers,
        targetTab: 'purchases',
        targetMode: 'new_return',
        rawDoc: pr,
      });
    });

    // E. Stock Adjustments (from state.stockAdjustments or STKA/STAD in vouchers)
    const processedAdjDocs = new Set<string>();
    state.stockAdjustments.forEach((sa) => {
      processedAdjDocs.add(sa.Documentno);
      const sysVouchers = erpStorage.getSystemVouchersForDoc('STAD', sa.Documentno);
      const totalCost = (sa.items || []).reduce((sum, it) => sum + Math.abs(it.Quantity * it.UnitCost), 0);
      list.push({
        id: `STAD-${sa.Documentno}`,
        category: 'Stock adjustment',
        typeCode: 'STAD',
        typeLabel: 'Stock Adjustment',
        docNo: sa.Documentno,
        date: sa.DocumentDate,
        accountOrParty: sa.Locationid ? `Warehouse: ${sa.Locationid}` : 'Inventory Valuation',
        locationId: sa.Locationid || 'WH-01',
        narrationOrRemarks: sa.Remarks || `Physical stock count adjustment #${sa.Documentno}`,
        amount: totalCost,
        systemVoucherCount: sysVouchers.length,
        systemVouchers: sysVouchers,
        targetTab: 'inventory',
        targetMode: 'new_adjustment',
        rawDoc: sa,
      });
    });

    // Standalone STKA vouchers from inventory valuation
    const stkaVouchers = state.vouchers.filter(
      (v) => (v.VoucherType === 'STKA' || v.VoucherType === 'STAD') && !processedAdjDocs.has(v.VoucherID)
    );
    const stkaGrouped = stkaVouchers.reduce((acc, row) => {
      if (!acc[row.VoucherID]) {
        acc[row.VoucherID] = [];
      }
      acc[row.VoucherID].push(row);
      return acc;
    }, {} as Record<string, VoucherRow[]>);

    Object.entries(stkaGrouped).forEach(([docNo, rows]) => {
      const debitRow = rows.find((r) => r.Debit > 0) || rows[0];
      list.push({
        id: `STKA-${docNo}`,
        category: 'Stock adjustment',
        typeCode: debitRow.VoucherType || 'STKA',
        typeLabel: 'Stock Adjustment (Physical)',
        docNo: docNo,
        date: debitRow.VoucherDate,
        accountOrParty: debitRow.AccountName || 'Inventory Adjustment',
        accountCode: debitRow.AccountCode,
        narrationOrRemarks: debitRow.Narration || `Stock Adjustment Voucher #${docNo}`,
        amount: debitRow.Debit || debitRow.Credit || 0,
        systemVoucherCount: rows.length,
        systemVouchers: rows,
        targetTab: 'inventory',
        targetMode: 'new_adjustment',
        rawDoc: { Documentno: docNo, rows },
      });
    });

    // F. Cash Vouchers (CPV, CRV)
    const cashVouchers = state.vouchers.filter(
      (v) => v.VoucherType === 'CPV' || v.VoucherType === 'CRV'
    );
    const cashGrouped = cashVouchers.reduce((acc, row) => {
      const key = `${row.VoucherType}-${row.VoucherID}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(row);
      return acc;
    }, {} as Record<string, VoucherRow[]>);

    Object.entries(cashGrouped).forEach(([key, rows]) => {
      const vType = rows[0].VoucherType as 'CPV' | 'CRV';
      const docNo = rows[0].VoucherID;
      const transNo = rows[0].TransactionNO;
      const partyRow =
        vType === 'CPV'
          ? rows.find((r) => r.Debit > 0) || rows[0]
          : rows.find((r) => r.Credit > 0) || rows[0];
      const totalAmount = rows
        .filter((r) => (vType === 'CPV' ? r.Debit > 0 : r.Credit > 0))
        .reduce((sum, r) => sum + (vType === 'CPV' ? r.Debit : r.Credit), 0);

      list.push({
        id: `CASH-${key}`,
        transNo,
        category: 'Cash',
        typeCode: vType,
        typeLabel: vType === 'CPV' ? 'Cash Payment (CPV)' : 'Cash Receipt (CRV)',
        docNo: docNo,
        date: rows[0].VoucherDate,
        accountOrParty: partyRow.AccountName || partyRow.AccountCode,
        accountCode: partyRow.AccountCode,
        costCenter: rows[0].GroupCode,
        narrationOrRemarks: rows[0].Narration || `${vType} Voucher #${docNo}`,
        amount: totalAmount,
        systemVoucherCount: rows.length,
        systemVouchers: rows,
        targetTab: 'cashbook',
        targetMode: 'new_voucher',
        rawDoc: rows,
      });
    });

    // G. Bank Vouchers (BPV, BRV)
    const bankVouchers = state.vouchers.filter(
      (v) => v.VoucherType === 'BPV' || v.VoucherType === 'BRV'
    );
    const bankGrouped = bankVouchers.reduce((acc, row) => {
      const key = `${row.VoucherType}-${row.VoucherID}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(row);
      return acc;
    }, {} as Record<string, VoucherRow[]>);

    Object.entries(bankGrouped).forEach(([key, rows]) => {
      const vType = rows[0].VoucherType as 'BPV' | 'BRV';
      const docNo = rows[0].VoucherID;
      const transNo = rows[0].TransactionNO;
      const partyRow =
        vType === 'BPV'
          ? rows.find((r) => r.Debit > 0) || rows[0]
          : rows.find((r) => r.Credit > 0) || rows[0];
      const totalAmount = rows
        .filter((r) => (vType === 'BPV' ? r.Debit > 0 : r.Credit > 0))
        .reduce((sum, r) => sum + (vType === 'BPV' ? r.Debit : r.Credit), 0);

      list.push({
        id: `BANK-${key}`,
        transNo,
        category: 'Bank',
        typeCode: vType,
        typeLabel: vType === 'BPV' ? 'Bank Payment (BPV)' : 'Bank Receipt (BRV)',
        docNo: docNo,
        date: rows[0].VoucherDate,
        accountOrParty: partyRow.AccountName || partyRow.AccountCode,
        accountCode: partyRow.AccountCode,
        costCenter: rows[0].GroupCode,
        narrationOrRemarks:
          rows[0].Narration ||
          (rows[0].ChequeNo ? `Cheque #${rows[0].ChequeNo}` : `${vType} Voucher #${docNo}`),
        amount: totalAmount,
        systemVoucherCount: rows.length,
        systemVouchers: rows,
        targetTab: 'bankbook',
        targetMode: 'new_voucher',
        rawDoc: rows,
      });
    });

    // H. General Journal Vouchers (JV)
    const jvVouchers = state.vouchers.filter((v) => v.VoucherType === 'JV');
    const jvGrouped = jvVouchers.reduce((acc, row) => {
      const key = `JV-${row.VoucherID}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(row);
      return acc;
    }, {} as Record<string, VoucherRow[]>);

    Object.entries(jvGrouped).forEach(([key, rows]) => {
      const docNo = rows[0].VoucherID;
      const transNo = rows[0].TransactionNO;
      const totalDebit = rows.reduce((s, r) => s + r.Debit, 0);

      list.push({
        id: `JV-${key}`,
        transNo,
        category: 'Journal',
        typeCode: 'JV',
        typeLabel: 'Journal Voucher (JV)',
        docNo: docNo,
        date: rows[0].VoucherDate,
        accountOrParty: `${rows.length} Split Lines (Double-Entry)`,
        costCenter: rows[0].GroupCode,
        narrationOrRemarks: rows[0].Narration || `Journal Voucher #${docNo}`,
        amount: totalDebit,
        systemVoucherCount: rows.length,
        systemVouchers: rows,
        targetTab: 'journal',
        targetMode: 'new_voucher',
        rawDoc: rows,
      });
    });

    // Filter out transactions older than minReportDate if historical report visibility is restricted, then sort latest first
    const scoped = minReportDate
      ? list.filter((item) => (item.date || '') >= minReportDate)
      : list;
    return scoped.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [state, minReportDate]);

  // --- 2. FILTERING LOGIC ---
  const filteredEntries = useMemo(() => {
    return allEntries.filter((item) => {
      // Category Combobox filter
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) {
        return false;
      }
      // Date range filter
      if (dateFrom && item.date < dateFrom) return false;
      if (dateTo && item.date > dateTo) return false;
      // Location / Warehouse filter
      if (selectedLocation !== 'ALL' && item.locationId && item.locationId !== selectedLocation) {
        return false;
      }
      // Search term (Doc #, Party, Account, Remarks)
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchDoc = item.docNo.toLowerCase().includes(q);
        const matchParty = item.accountOrParty.toLowerCase().includes(q);
        const matchCode = item.accountCode?.toLowerCase().includes(q);
        const matchNarr = item.narrationOrRemarks.toLowerCase().includes(q);
        const matchType = item.typeLabel.toLowerCase().includes(q);
        return matchDoc || matchParty || matchCode || matchNarr || matchType;
      }
      return true;
    });
  }, [allEntries, selectedCategory, dateFrom, dateTo, selectedLocation, searchTerm]);

  // Totals & Selection Metrics
  const totalFilteredAmount = useMemo(
    () => filteredEntries.reduce((sum, item) => sum + item.amount, 0),
    [filteredEntries]
  );
  const totalSystemVouchersCount = useMemo(
    () => filteredEntries.reduce((sum, item) => sum + item.systemVoucherCount, 0),
    [filteredEntries]
  );

  const isAllSelected =
    filteredEntries.length > 0 && filteredEntries.every((e) => selectedIds.has(e.id));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      const next = new Set<string>();
      filteredEntries.forEach((e) => next.add(e.id));
      setSelectedIds(next);
    }
  };

  const handleToggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // --- 3. UN-POST INDIVIDUAL ENTRY ---
  const executeUnpostSingle = (
    entry: UnpostableEntryItem,
    andEdit: boolean = true
  ): { docNo: string; vouchersPurged: number } => {
    let unpostedPayload: any = null;
    let purgedCount = entry.systemVoucherCount;

    if (entry.category === 'Sale') {
      unpostedPayload = erpStorage.unpostSaleInvoice(entry.docNo);
    } else if (entry.category === 'Sale Return') {
      unpostedPayload = erpStorage.unpostSaleReturn(entry.docNo);
    } else if (entry.category === 'Purchase') {
      unpostedPayload = erpStorage.unpostPurchaseInvoice(entry.docNo);
    } else if (entry.category === 'Purchase Return') {
      unpostedPayload = erpStorage.unpostPurchaseReturn(entry.docNo);
    } else if (entry.category === 'Stock adjustment') {
      unpostedPayload = erpStorage.unpostStockAdjustment(entry.docNo);
    } else {
      // Cash, Bank, Journal
      const removed = erpStorage.unpostFinancialVoucher(entry.docNo, entry.transNo);
      unpostedPayload = removed;
      purgedCount = removed.length;
    }

    if (andEdit) {
      // Stage editing draft in ERP Storage
      erpStorage.setEditingDraft({
        type: entry.typeCode,
        data: unpostedPayload || entry.rawDoc,
        mode: entry.targetMode,
        docNo: entry.docNo,
      });

      // Navigate directly to the corresponding module entry form for editing!
      onNavigate(entry.targetTab);
    }

    return { docNo: entry.docNo, vouchersPurged: purgedCount };
  };

  const handleUnpostAndEdit = (entry: UnpostableEntryItem) => {
    if (minEntryDate && (entry.date || '') < minEntryDate) {
      setNotification({
        type: 'error',
        message: `Back-date entry restricted: ${entry.typeLabel} #${entry.docNo} (${entry.date}) is earlier than your allowed cutoff date (${minEntryDate}) and cannot be un-posted or edited.`,
      });
      return;
    }
    const result = executeUnpostSingle(entry, true);
    setNotification({
      type: 'success',
      message: `Un-posted ${entry.typeLabel} #${result.docNo}!`,
      details: `${result.vouchersPurged} system GL vouchers purged & inventory restocked. Form loaded for editing.`,
    });
  };

  const handleUnpostOnly = (entry: UnpostableEntryItem) => {
    if (minEntryDate && (entry.date || '') < minEntryDate) {
      setNotification({
        type: 'error',
        message: `Back-date entry restricted: ${entry.typeLabel} #${entry.docNo} (${entry.date}) is earlier than your allowed cutoff date (${minEntryDate}) and cannot be un-posted.`,
      });
      return;
    }
    const result = executeUnpostSingle(entry, false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(entry.id);
      return next;
    });
    setNotification({
      type: 'success',
      message: `Successfully un-posted ${entry.typeLabel} #${result.docNo}!`,
      details: `Purged ${result.vouchersPurged} system GL ledger rows. Inventory stock levels updated.`,
    });
  };

  // --- 4. BATCH UN-POST HANDLER ---
  const handleExecuteBatchUnpost = () => {
    const entriesToUnpost = filteredEntries.filter((e) => selectedIds.has(e.id));
    if (entriesToUnpost.length === 0) return;

    if (minEntryDate) {
      const blocked = entriesToUnpost.find((item) => (item.date || '') < minEntryDate);
      if (blocked) {
        setBatchModalOpen(false);
        setNotification({
          type: 'error',
          message: `Back-date entry restricted: Cannot batch un-post ${blocked.typeLabel} #${blocked.docNo} (${blocked.date}) dated before ${minEntryDate}.`,
        });
        return;
      }
    }

    let totalVouchersPurged = 0;

    entriesToUnpost.forEach((item) => {
      const res = executeUnpostSingle(item, false);
      totalVouchersPurged += res.vouchersPurged;
    });

    setBatchModalOpen(false);
    setSelectedIds(new Set());

    setNotification({
      type: 'success',
      message: `Successfully un-posted ${entriesToUnpost.length} entries in batch!`,
      details: `Purged ${totalVouchersPurged} system-generated GL vouchers and reversed all associated inventory stock adjustments.`,
    });
  };

  // Helper Badge Color
  const getCategoryBadgeClass = (cat: TUnpostFilterCategory) => {
    switch (cat) {
      case 'Sale':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Sale Return':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'Purchase':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Purchase Return':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'Cash':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Bank':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'Journal':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Stock adjustment':
        return 'bg-teal-50 text-teal-700 border-teal-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  const getCategoryIcon = (cat: TUnpostFilterCategory) => {
    switch (cat) {
      case 'Sale':
        return ShoppingCart;
      case 'Sale Return':
        return RotateCcw;
      case 'Purchase':
        return ShoppingBag;
      case 'Purchase Return':
        return ArrowDownLeft;
      case 'Cash':
        return Coins;
      case 'Bank':
        return Landmark;
      case 'Journal':
        return BookOpen;
      case 'Stock adjustment':
        return Boxes;
      default:
        return FileText;
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 shadow-xs ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : notification.type === 'error'
              ? 'bg-rose-50 text-rose-900 border-rose-200'
              : 'bg-indigo-50 text-indigo-900 border-indigo-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                notification.type === 'success' ? 'text-emerald-600' : 'text-rose-600'
              }`}
            />
            <div>
              <p className="font-semibold text-xs">{notification.message}</p>
              {notification.details && (
                <p className="text-[11px] opacity-80 mt-0.5">{notification.details}</p>
              )}
            </div>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Form Header Banner */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                Un-Post Transactions & Entries
                <span className="text-[11px] font-mono px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-semibold border border-amber-200">
                  SQL Anywhere Audit Engine
                </span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Un-post any posted entry, automatically purge system-generated GL vouchers, revert inventory stock, and return to the entry form for editing.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Stats Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <span className="text-slate-500 block text-[10px] uppercase font-semibold">Total Entries</span>
            <span className="font-bold text-slate-800 font-mono">{filteredEntries.length} Records</span>
          </div>
          <div className="px-3 py-1.5 bg-rose-50 border border-rose-200 rounded-lg text-xs">
            <span className="text-rose-600 block text-[10px] uppercase font-semibold">System GL Vouchers</span>
            <span className="font-bold text-rose-800 font-mono">{totalSystemVouchersCount} Linked</span>
          </div>
          <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs">
            <span className="text-emerald-600 block text-[10px] uppercase font-semibold">Total Value</span>
            <span className="font-bold text-emerald-800 font-mono">
              {erpStorage.formatMoney(totalFilteredAmount)}
            </span>
          </div>
        </div>
      </div>

      {(minEntryDate || minReportDate) && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-amber-800">
          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Date Security Active:
            {minEntryDate ? ` Un-posting/editing entries before ${minEntryDate} is restricted.` : ''}
            {minReportDate ? ` Entries prior to ${minReportDate} are hidden.` : ''}
          </span>
        </div>
      )}

      {/* FILTER CONTROL BAR: Combobox & Inputs */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* 1. REQUIRED FILTER COMBOBOX: Cash, Bank, Journal, Sale, Sale Return, Purchase Return, Purchase, Stock adjustment */}
          <div className="flex-1 max-w-md">
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-indigo-600" />
              Filter by Entry Type (Combobox)
            </label>
            <div className="relative">
              <select
                id="unpost-type-combobox"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as TUnpostFilterCategory)}
                className="w-full bg-slate-50 hover:bg-slate-100/80 focus:bg-white border-2 border-indigo-200 focus:border-indigo-600 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 outline-hidden transition cursor-pointer appearance-none pr-8"
              >
                <option value="ALL">All Entry Types (Everything)</option>
                <option value="Cash">Cash (CPV / CRV - Payment & Receipt Vouchers)</option>
                <option value="Bank">Bank (BPV / BRV - Payment & Receipt Vouchers)</option>
                <option value="Journal">Journal (JV - General Journal Double-Entry)</option>
                <option value="Sale">Sale (SINV - Customer Tax Invoices)</option>
                <option value="Sale Return">Sale Return (SRTN - Customer Credit Notes)</option>
                <option value="Purchase">Purchase (PINV - Vendor Bills / Receipts)</option>
                <option value="Purchase Return">Purchase Return (PRTN - Vendor Debit Notes)</option>
                <option value="Stock adjustment">Stock adjustment (STAD / STKA - Loss / Surplus)</option>
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                ▼
              </div>
            </div>
          </div>

          {/* 2. Text Search Input */}
          <div className="flex-1">
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
              Search Document / Party / Remarks
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="unpost-search-input"
                type="text"
                placeholder="Search by Doc #, party name, account code, narration..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-hidden focus:bg-white focus:border-indigo-500 transition"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 3. Location / Warehouse Filter */}
          <div className="w-full sm:w-48">
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
              Location / Warehouse
            </label>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs outline-hidden focus:bg-white focus:border-indigo-500 cursor-pointer"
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

        {/* Date Filter & Fast Category Chips */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400 font-semibold mr-1">Quick Filter:</span>
            {(
              [
                'ALL',
                'Cash',
                'Bank',
                'Journal',
                'Sale',
                'Sale Return',
                'Purchase',
                'Purchase Return',
                'Stock adjustment',
              ] as TUnpostFilterCategory[]
            ).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400 font-medium">Dates:</span>
            <input
              type="date"
              min={minReportDate || undefined}
              value={dateFrom}
              onChange={(e) => {
                const v = e.target.value;
                setDateFrom(minReportDate && v && v < minReportDate ? minReportDate : v);
              }}
              className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs outline-hidden"
              placeholder="From"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              min={minReportDate || undefined}
              value={dateTo}
              onChange={(e) => {
                const v = e.target.value;
                setDateTo(minReportDate && v && v < minReportDate ? minReportDate : v);
              }}
              className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs outline-hidden"
              placeholder="To"
            />
            {(dateFrom !== (minReportDate || '') || dateTo || searchTerm || selectedCategory !== 'ALL' || selectedLocation !== 'ALL') && (
              <button
                onClick={() => {
                  setSelectedCategory('ALL');
                  setSearchTerm('');
                  setDateFrom(minReportDate || '');
                  setDateTo('');
                  setSelectedLocation('ALL');
                }}
                className="text-xs text-rose-600 hover:text-rose-700 font-semibold cursor-pointer ml-1"
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* BATCH ACTION BAR (When rows selected) */}
      {selectedIds.size > 0 && (
        <div className="bg-amber-50 border border-amber-300 p-3 rounded-xl flex flex-wrap items-center justify-between gap-3 shadow-xs animate-in fade-in">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-amber-500 text-white font-bold text-xs flex items-center justify-center">
              {selectedIds.size}
            </span>
            <div>
              <p className="text-xs font-bold text-amber-900">
                {selectedIds.size} {selectedIds.size === 1 ? 'entry' : 'entries'} selected for un-posting
              </p>
              <p className="text-[11px] text-amber-700">
                All associated system-generated vouchers will be purged from the General Ledger and inventory stock will be restored.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedIds(new Set())}
              className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800 font-semibold cursor-pointer"
            >
              Deselect All
            </button>
            <button
              id="batch-unpost-btn"
              onClick={() => setBatchModalOpen(true)}
              className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-lg shadow-xs flex items-center gap-2 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Un-Post Selected ({selectedIds.size})
            </button>
          </div>
        </div>
      )}

      {/* MAIN ENTRIES TABLE */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleSelectAll}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              {isAllSelected ? (
                <CheckSquare className="w-4 h-4 text-indigo-600" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              <span>Select All</span>
            </button>
            <span className="text-slate-300">|</span>
            <span className="text-xs text-slate-500 font-medium">
              Showing <strong className="text-slate-800">{filteredEntries.length}</strong> posted entries
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Info className="w-3.5 h-3.5 text-slate-400" />
            <span>Click &quot;Un-Post &amp; Edit&quot; to unpost and immediately open entry form</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/75 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3 w-8">#</th>
                <th className="py-2.5 px-3">Entry Type</th>
                <th className="py-2.5 px-3 font-mono">Doc / Voucher #</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Account / Party</th>
                <th className="py-2.5 px-3">Warehouse / CC</th>
                <th className="py-2.5 px-3">Narration / Remarks</th>
                <th className="py-2.5 px-3 text-right">Net Amount</th>
                <th className="py-2.5 px-3 text-center">System GL Vouchers</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <RotateCcw className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-600">No posted entries match the current filter</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Try selecting another combobox type or clearing search criteria.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredEntries.map((item) => {
                  const isSelected = selectedIds.has(item.id);
                  const IconComp = getCategoryIcon(item.category);
                  const badgeClass = getCategoryBadgeClass(item.category);

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-slate-50 transition-colors ${
                        isSelected ? 'bg-amber-50/60' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-3">
                        <button
                          onClick={() => handleToggleSelectOne(item.id)}
                          className="text-slate-400 hover:text-slate-600 cursor-pointer block"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-indigo-600" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>

                      {/* Type Badge */}
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${badgeClass}`}
                        >
                          <IconComp className="w-3 h-3 shrink-0" />
                          <span>{item.typeLabel}</span>
                        </span>
                      </td>

                      {/* Document / Voucher # */}
                      <td className="py-3 px-3 font-mono font-bold text-slate-900">
                        {item.docNo}
                      </td>

                      {/* Date */}
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {item.date}
                      </td>

                      {/* Account / Party */}
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 truncate max-w-[180px]">
                          {item.accountOrParty}
                        </div>
                        {item.accountCode && (
                          <div className="text-[10px] font-mono text-slate-400">
                            {item.accountCode}
                          </div>
                        )}
                      </td>

                      {/* Warehouse / Cost Center */}
                      <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                        <div>{item.locationId || '—'}</div>
                        {item.costCenter && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            {item.costCenter}
                          </span>
                        )}
                      </td>

                      {/* Remarks */}
                      <td className="py-3 px-3 text-slate-600 truncate max-w-[200px]" title={item.narrationOrRemarks}>
                        {item.narrationOrRemarks || '—'}
                      </td>

                      {/* Net Amount */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                        {erpStorage.formatMoney(item.amount)}
                      </td>

                      {/* System GL Vouchers linked */}
                      <td className="py-3 px-3 text-center">
                        {item.systemVoucherCount > 0 ? (
                          <button
                            onClick={() => setInspectEntry(item)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition cursor-pointer"
                            title="Click to inspect system-generated GL vouchers that will be removed"
                          >
                            <ShieldAlert className="w-3 h-3" />
                            <span>{item.systemVoucherCount} GL Rows</span>
                          </button>
                        ) : (
                          <span className="text-slate-400 text-[11px]">—</span>
                        )}
                      </td>

                      {/* Action Buttons */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* UN-POST & EDIT: Primary Action required by user */}
                          <button
                            id={`unpost-edit-${item.docNo}`}
                            onClick={() => handleUnpostAndEdit(item)}
                            className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white font-semibold text-[11px] rounded flex items-center gap-1 shadow-xs cursor-pointer transition"
                            title="Un-post entry, remove system GL vouchers, and open in editing form"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Un-Post &amp; Edit</span>
                          </button>

                          {/* Quick Un-post Only */}
                          <button
                            onClick={() => handleUnpostOnly(item)}
                            className="px-2 py-1 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 font-medium text-[11px] rounded border border-slate-200 cursor-pointer transition"
                            title="Un-post and purge GL vouchers without switching to edit form"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>

                          {/* Inspect GL Vouchers modal */}
                          {item.systemVoucherCount > 0 && (
                            <button
                              onClick={() => setInspectEntry(item)}
                              className="p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
                              title="Inspect system vouchers"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* INSPECT SYSTEM GL VOUCHERS MODAL */}
      {inspectEntry && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="text-sm font-bold">
                    System-Generated GL Vouchers for #{inspectEntry.docNo}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Document Type: {inspectEntry.typeLabel} • {inspectEntry.date}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setInspectEntry(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-xs text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block">Automated Ledger Rollback Warning:</strong>
                  The {inspectEntry.systemVouchers.length} double-entry voucher rows below were automatically generated by the SQL Anywhere posting engine. On un-posting, these will be completely <strong>purged from the General Ledger</strong> and inventory quantities will be restored.
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden max-h-60 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase font-semibold text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Type</th>
                      <th className="py-2 px-3">Account Code</th>
                      <th className="py-2 px-3">Account Name</th>
                      <th className="py-2 px-3">Narration</th>
                      <th className="py-2 px-3 text-right">Debit</th>
                      <th className="py-2 px-3 text-right">Credit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inspectEntry.systemVouchers.map((v, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono font-bold text-slate-700">{v.VoucherType}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">{v.AccountCode}</td>
                        <td className="py-2 px-3 font-medium text-slate-800">{v.AccountName || '—'}</td>
                        <td className="py-2 px-3 text-slate-500 text-[11px] truncate max-w-[150px]">{v.Narration}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                          {v.Debit > 0 ? erpStorage.formatMoney(v.Debit) : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                          {v.Credit > 0 ? erpStorage.formatMoney(v.Credit) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                onClick={() => setInspectEntry(null)}
                className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const target = inspectEntry;
                  setInspectEntry(null);
                  handleUnpostAndEdit(target);
                }}
                className="px-4 py-1.5 bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs rounded flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Un-Post &amp; Edit Document
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BATCH UNPOST CONFIRMATION MODAL */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-rose-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-300" />
                <h3 className="text-sm font-bold">Confirm Batch Un-Post</h3>
              </div>
              <button
                onClick={() => setBatchModalOpen(false)}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-xs text-slate-700">
                You are about to un-post <strong>{selectedIds.size} selected entries</strong>. This operation will perform the following actions:
              </p>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Selected Entries:</span>
                  <span className="font-bold text-slate-800">{selectedIds.size} documents</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">System GL Vouchers to Purge:</span>
                  <span className="font-bold text-rose-600">
                    {filteredEntries
                      .filter((e) => selectedIds.has(e.id))
                      .reduce((s, e) => s + e.systemVoucherCount, 0)}{' '}
                    ledger rows
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Inventory Stock Action:</span>
                  <span className="font-bold text-indigo-600">Automatic Stock Reversal</span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500">
                All records will be reverted from the posted ledgers. You can re-open any of them later to modify and re-post.
              </p>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                onClick={() => setBatchModalOpen(false)}
                className="px-3 py-1.5 border border-slate-300 text-xs font-semibold rounded text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="confirm-batch-unpost-btn"
                onClick={handleExecuteBatchUnpost}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Yes, Un-Post All Selected
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
