import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  RefreshCw,
  Save,
  Plus,
  Trash2,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Printer,
  Calendar as CalendarIcon,
  MoreHorizontal,
  CheckCircle2,
  AlertCircle,
  X,
  Lock,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { VoucherRow } from '../../types/erp';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';
import { UniversalPrintModal } from '../common/UniversalPrintModal';
import { PrintDocumentOptions } from '../../services/printService';

export interface CashBankBookRegisterProps {
  state: ERPState;
  bookKind: 'cash' | 'bank';
  onSwitchBook?: (book: 'cashbook' | 'bankbook') => void;
}

interface BookGridRow {
  rowKey: string;
  existingVoucherId?: string;
  voucherId: string;
  counterAccountCode: string;
  groupCode: string;
  chequeNo: string;
  chequeDate: string;
  narration: string;
  amount: string; // string input for clean typing
  isSaved: boolean;
  isReadOnly?: boolean;
  sourceVoucherType?: string;
}

const MIN_BOOK_ROWS = 5;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatMoneyNumber(val: number): string {
  return Number(val || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatAsOfDisplayDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: '2-digit',
  });
}

function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const CashBankBookRegister: React.FC<CashBankBookRegisterProps> = ({
  state,
  bookKind,
  onSwitchBook,
}) => {
  const isBank = bookKind === 'bank';
  const curCode = state.selectedCurrency || 'PKR';

  // Eligible Level-3 Cash or Bank Accounts
  const bookAccounts = useMemo(() => {
    const targetCategory = isBank ? 'Bank' : 'Cash';
    return state.chartOfAccounts.filter(
      (a) => a.AccountCategory === targetCategory && a.LevelNo === 3 && a.Active !== '0'
    );
  }, [state.chartOfAccounts, isBank]);

  const cashCount = useMemo(
    () =>
      state.chartOfAccounts.filter(
        (a) => a.AccountCategory === 'Cash' && a.LevelNo === 3 && a.Active !== '0'
      ).length,
    [state.chartOfAccounts]
  );

  const bankCount = useMemo(
    () =>
      state.chartOfAccounts.filter(
        (a) => a.AccountCategory === 'Bank' && a.LevelNo === 3 && a.Active !== '0'
      ).length,
    [state.chartOfAccounts]
  );

  const defaultAccountCode = useMemo(() => {
    if (!isBank && state.productControl?.CashAccount) {
      const match = bookAccounts.find((a) => a.AccountCode === state.productControl.CashAccount);
      if (match) return match.AccountCode;
    }
    return bookAccounts[0]?.AccountCode || '';
  }, [bookAccounts, isBank, state.productControl?.CashAccount]);

  const [selectedAccountCode, setSelectedAccountCode] = useState<string>(defaultAccountCode);

  const minEntryDate = erpStorage.getMinAllowedEntryDate(state.currentUser);
  const clampEntryDate = (d: string): string => {
    if (!minEntryDate) return d;
    if (!d || d < minEntryDate) return minEntryDate;
    return d;
  };

  // Determine default date: latest transaction date for the selected book account, or today's date (clamped to minEntryDate)
  const findInitialDateForAccount = (accCode: string): string => {
    const matching = state.vouchers
      .filter(
        (v) =>
          v.AccountCode === accCode &&
          v.Status === '1' &&
          (!minEntryDate || (v.VoucherDate || '') >= minEntryDate)
      )
      .map((v) => v.VoucherDate)
      .filter(Boolean)
      .sort();
    if (matching.length > 0) {
      return clampEntryDate(matching[matching.length - 1]);
    }
    return clampEntryDate(new Date().toISOString().split('T')[0]);
  };

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    findInitialDateForAccount(defaultAccountCode)
  );
  const [receiptRows, setReceiptRows] = useState<BookGridRow[]>([]);
  const [paymentRows, setPaymentRows] = useState<BookGridRow[]>([]);
  const [deletedVoucherIds, setDeletedVoucherIds] = useState<string[]>([]);
  const [activeSelection, setActiveSelection] = useState<{
    section: 'receipt' | 'payment';
    rowKey: string;
  } | null>(null);
  const [openSignalMap, setOpenSignalMap] = useState<Record<string, number>>({});
  const [isAccountBrowserOpen, setIsAccountBrowserOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printOptions, setPrintOptions] = useState<PrintDocumentOptions | null>(null);

  // Sync account code when switching between Cash Book and Bank Book
  useEffect(() => {
    const valid = bookAccounts.some((a) => a.AccountCode === selectedAccountCode);
    if (!valid && defaultAccountCode) {
      setSelectedAccountCode(defaultAccountCode);
      setSelectedDate(findInitialDateForAccount(defaultAccountCode));
    } else if (selectedAccountCode) {
      setSelectedDate(findInitialDateForAccount(selectedAccountCode));
    }
  }, [bookKind]);

  // Clamp selectedDate whenever back-date cutoff is active
  useEffect(() => {
    if (minEntryDate && selectedDate < minEntryDate) {
      setSelectedDate(minEntryDate);
    }
  }, [minEntryDate, selectedDate]);

  // Parse selectedDate parts
  const [selYear, selMonthIndex0, selDay] = useMemo(() => {
    const parts = (selectedDate || '').split('-').map(Number);
    if (parts.length === 3 && !parts.some(isNaN)) {
      return [parts[0], parts[1] - 1, parts[2]];
    }
    const now = new Date();
    return [now.getFullYear(), now.getMonth(), now.getDate()];
  }, [selectedDate]);

  const activeMonthPrefix = `${selYear}-${String(selMonthIndex0 + 1).padStart(2, '0')}`;
  const defaultCostCenter = state.costCentres[0]?.GROUPCODE || 'CC-01';

  const getCostCenterLabel = (code?: string) => {
    if (!code) return '-';
    const cc = state.costCentres.find((c) => c.GROUPCODE === code);
    return cc ? `${cc.GROUPCODE} · ${cc.GROUPNAME}` : code;
  };

  // Helper to generate YYMM0001-based voucher ID for unsaved rows
  const generateNextVoucherId = (
    vType: 'CRV' | 'CPV' | 'BRV' | 'BPV',
    dateStr: string,
    existingIdsInGrid?: Set<string>
  ): string => {
    let offset = 0;
    let candidate = erpStorage.getNextDocNo(vType, dateStr, offset);
    if (existingIdsInGrid) {
      while (existingIdsInGrid.has(candidate)) {
        offset += 1;
        candidate = erpStorage.getNextDocNo(vType, dateStr, offset);
      }
      existingIdsInGrid.add(candidate);
    }
    return candidate;
  };

  const createEmptyRow = (
    kind: 'receipt' | 'payment',
    dateStr: string = selectedDate,
    existingIdsInGrid?: Set<string>
  ): BookGridRow => {
    const vType = isBank
      ? kind === 'receipt'
        ? 'BRV'
        : 'BPV'
      : kind === 'receipt'
      ? 'CRV'
      : 'CPV';
    return {
      rowKey: `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      voucherId: generateNextVoucherId(vType, dateStr, existingIdsInGrid),
      counterAccountCode: '',
      groupCode: defaultCostCenter,
      chequeNo: '',
      chequeDate: dateStr,
      narration: '',
      amount: '',
      isSaved: false,
    };
  };

  // Load Receipt & Payment rows from state.vouchers for (selectedAccountCode, selectedDate)
  const loadDayEntries = (accCode: string, dateStr: string) => {
    if (!accCode || !dateStr) return;

    const bookTypes = isBank ? ['BRV', 'BPV'] : ['CRV', 'CPV'];
    const dayBookRows = state.vouchers.filter(
      (v) => v.AccountCode === accCode && v.VoucherDate === dateStr && v.Status === '1'
    );

    const loadedReceipts: BookGridRow[] = [];
    const loadedPayments: BookGridRow[] = [];

    // Group by VoucherID + TransactionNO to avoid duplicates
    const seenKeys = new Set<string>();

    dayBookRows.forEach((bookRow) => {
      const groupKey = `${bookRow.VoucherID}::${bookRow.TransactionNO}`;
      if (seenKeys.has(groupKey)) return;
      seenKeys.add(groupKey);

      const isReceipt = bookRow.Debit > 0;
      const isEditableBookVoucher = bookTypes.includes(bookRow.VoucherType);

      // Find counter account lines in the same VoucherID & TransactionNO
      const sameVoucherRows = state.vouchers.filter(
        (v) =>
          v.VoucherID === bookRow.VoucherID &&
          v.TransactionNO === bookRow.TransactionNO &&
          v.AccountCode !== accCode
      );

      if (isEditableBookVoucher && sameVoucherRows.length > 0) {
        const matchingCounters = sameVoucherRows.filter((r) =>
          isReceipt ? r.Credit > 0 : r.Debit > 0
        );
        const lines = matchingCounters.length > 0 ? matchingCounters : sameVoucherRows;
        lines.forEach((counter, idx) => {
          const rowItem: BookGridRow = {
            rowKey: `saved-${bookRow.VoucherID}-${bookRow.TransactionNO}-${idx}`,
            existingVoucherId: bookRow.VoucherID,
            voucherId: bookRow.VoucherID,
            counterAccountCode: counter.AccountCode,
            groupCode: counter.GroupCode || bookRow.GroupCode || defaultCostCenter,
            chequeNo: counter.ChequeNo || bookRow.ChequeNo || '',
            chequeDate: counter.ChequeDate || bookRow.ChequeDate || dateStr,
            narration: counter.Narration || bookRow.Narration || '',
            amount: (isReceipt ? counter.Credit || bookRow.Debit : counter.Debit || bookRow.Credit).toFixed(2),
            isSaved: true,
            isReadOnly: false,
            sourceVoucherType: bookRow.VoucherType,
          };
          if (isReceipt) {
            loadedReceipts.push(rowItem);
          } else {
            loadedPayments.push(rowItem);
          }
        });
      } else {
        // Automated or JV entry touching Cash/Bank account (shown as read-only)
        const primaryCounter =
          sameVoucherRows.find((r) => (isReceipt ? r.Credit > 0 : r.Debit > 0)) ||
          sameVoucherRows[0];
        const rowItem: BookGridRow = {
          rowKey: `readonly-${bookRow.VoucherID}-${bookRow.TransactionNO}`,
          existingVoucherId: bookRow.VoucherID,
          voucherId: bookRow.VoucherID,
          counterAccountCode: primaryCounter?.AccountCode || '',
          groupCode: bookRow.GroupCode || primaryCounter?.GroupCode || defaultCostCenter,
          chequeNo: bookRow.ChequeNo || primaryCounter?.ChequeNo || '',
          chequeDate: bookRow.ChequeDate || primaryCounter?.ChequeDate || dateStr,
          narration: bookRow.Narration || '',
          amount: (isReceipt ? bookRow.Debit : bookRow.Credit).toFixed(2),
          isSaved: true,
          isReadOnly: true,
          sourceVoucherType: bookRow.VoucherType,
        };
        if (isReceipt) {
          loadedReceipts.push(rowItem);
        } else {
          loadedPayments.push(rowItem);
        }
      }
    });

    const usedReceiptIds = new Set(loadedReceipts.map((r) => r.voucherId));
    while (loadedReceipts.length < MIN_BOOK_ROWS) {
      loadedReceipts.push(createEmptyRow('receipt', dateStr, usedReceiptIds));
    }

    const usedPaymentIds = new Set(loadedPayments.map((r) => r.voucherId));
    while (loadedPayments.length < MIN_BOOK_ROWS) {
      loadedPayments.push(createEmptyRow('payment', dateStr, usedPaymentIds));
    }

    setReceiptRows(loadedReceipts);
    setPaymentRows(loadedPayments);
    setDeletedVoucherIds([]);
    setActiveSelection({ section: 'receipt', rowKey: loadedReceipts[0].rowKey });
  };

  useEffect(() => {
    loadDayEntries(selectedAccountCode, selectedDate);
  }, [selectedAccountCode, selectedDate, state.vouchers, bookKind]);

  // Selected Account Metadata
  const selectedAccount = useMemo(
    () => state.chartOfAccounts.find((a) => a.AccountCode === selectedAccountCode),
    [state.chartOfAccounts, selectedAccountCode]
  );

  // Opening Balance before selectedDate + Live Day Totals + Closing Balance
  const openingBalance = useMemo(
    () => erpStorage.getAccountOpeningBalanceAsOf(selectedAccountCode, selectedDate),
    [selectedAccountCode, selectedDate, state.vouchers]
  );

  const dayTotalReceipts = useMemo(
    () => receiptRows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0),
    [receiptRows]
  );

  const dayTotalPayments = useMemo(
    () => paymentRows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0),
    [paymentRows]
  );

  const closingBalance = openingBalance + dayTotalReceipts - dayTotalPayments;

  const liveAccountBalance = useMemo(
    () => erpStorage.getAccountBalance(selectedAccountCode),
    [selectedAccountCode, state.vouchers]
  );

  // Monthly totals for selected account & active month
  const { monthReceiptsTotal, monthPaymentsTotal, activeDaysInMonth } = useMemo(() => {
    let rec = 0;
    let pay = 0;
    const daysSet = new Set<number>();
    state.vouchers.forEach((v) => {
      if (
        v.AccountCode === selectedAccountCode &&
        v.Status === '1' &&
        v.VoucherDate?.startsWith(activeMonthPrefix)
      ) {
        rec += v.Debit || 0;
        pay += v.Credit || 0;
        const d = Number(v.VoucherDate.split('-')[2]);
        if (!isNaN(d)) daysSet.add(d);
      }
    });
    return {
      monthReceiptsTotal: rec,
      monthPaymentsTotal: pay,
      activeDaysInMonth: daysSet,
    };
  }, [state.vouchers, selectedAccountCode, activeMonthPrefix]);

  // Sorted unique transaction dates for First / Prior / Next / Last navigation
  const sortedTransactionDates = useMemo(() => {
    const dates = Array.from(
      new Set(
        state.vouchers
          .filter((v) => v.AccountCode === selectedAccountCode && v.Status === '1' && v.VoucherDate)
          .map((v) => v.VoucherDate)
      )
    ).sort();
    return dates;
  }, [state.vouchers, selectedAccountCode]);

  const stepDateByDays = (delta: number) => {
    const d = new Date(selYear, selMonthIndex0, selDay + delta);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const nextDate = `${yyyy}-${mm}-${dd}`;
    if (minEntryDate && nextDate < minEntryDate) {
      setStatusBanner({
        message: `Back-date entry restricted: Cannot navigate earlier than ${minEntryDate}.`,
        type: 'error',
      });
      return;
    }
    setSelectedDate(nextDate);
  };

  const handleNavFirst = () => {
    const eligible = minEntryDate
      ? sortedTransactionDates.filter((d) => d >= minEntryDate)
      : sortedTransactionDates;
    if (eligible.length > 0) {
      setSelectedDate(eligible[0]);
    } else {
      setSelectedDate(clampEntryDate(`${selYear}-${String(selMonthIndex0 + 1).padStart(2, '0')}-01`));
    }
  };

  const handleNavLast = () => {
    const eligible = minEntryDate
      ? sortedTransactionDates.filter((d) => d >= minEntryDate)
      : sortedTransactionDates;
    if (eligible.length > 0) {
      setSelectedDate(eligible[eligible.length - 1]);
    } else {
      const lastDay = getDaysInMonth(selYear, selMonthIndex0);
      setSelectedDate(
        clampEntryDate(
          `${selYear}-${String(selMonthIndex0 + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
        )
      );
    }
  };

  const handleNavPrior = () => {
    const earlier = sortedTransactionDates.filter(
      (d) => d < selectedDate && (!minEntryDate || d >= minEntryDate)
    );
    if (earlier.length > 0) {
      setSelectedDate(earlier[earlier.length - 1]);
    } else {
      stepDateByDays(-1);
    }
  };

  const handleNavNext = () => {
    const later = sortedTransactionDates.filter((d) => d > selectedDate);
    if (later.length > 0) {
      setSelectedDate(later[0]);
    } else {
      stepDateByDays(1);
    }
  };

  const handleMonthSelect = (monthIdx0: number) => {
    const maxDays = getDaysInMonth(selYear, monthIdx0);
    const targetDay = Math.min(selDay, maxDays);
    const newPrefix = `${selYear}-${String(monthIdx0 + 1).padStart(2, '0')}`;
    const monthEnd = `${newPrefix}-${String(maxDays).padStart(2, '0')}`;
    if (minEntryDate && monthEnd < minEntryDate) {
      setStatusBanner({
        message: `Back-date entry restricted: ${MONTH_NAMES[monthIdx0]} ${selYear} is earlier than your allowed cutoff date (${minEntryDate}).`,
        type: 'error',
      });
      return;
    }
    // Jump to first active transaction in that month if one exists, otherwise keep day
    const monthTx = sortedTransactionDates.find(
      (d) => d.startsWith(newPrefix) && (!minEntryDate || d >= minEntryDate)
    );
    if (monthTx) {
      setSelectedDate(monthTx);
    } else {
      setSelectedDate(clampEntryDate(`${newPrefix}-${String(targetDay).padStart(2, '0')}`));
    }
  };

  const handleDaySelect = (dayNum: number) => {
    const maxDays = getDaysInMonth(selYear, selMonthIndex0);
    if (dayNum > maxDays) return;
    const candidate = `${selYear}-${String(selMonthIndex0 + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    if (minEntryDate && candidate < minEntryDate) {
      setStatusBanner({
        message: `Back-date entry restricted: ${candidate} is earlier than your allowed cutoff date (${minEntryDate}).`,
        type: 'error',
      });
      return;
    }
    setSelectedDate(candidate);
  };

  // Grid Row Mutators
  const handleAddRow = (section: 'receipt' | 'payment') => {
    if (section === 'receipt') {
      const usedIds = new Set(receiptRows.map((r) => r.voucherId));
      const newRow = createEmptyRow('receipt', selectedDate, usedIds);
      setReceiptRows((prev) => [...prev, newRow]);
      setActiveSelection({ section: 'receipt', rowKey: newRow.rowKey });
    } else {
      const usedIds = new Set(paymentRows.map((r) => r.voucherId));
      const newRow = createEmptyRow('payment', selectedDate, usedIds);
      setPaymentRows((prev) => [...prev, newRow]);
      setActiveSelection({ section: 'payment', rowKey: newRow.rowKey });
    }
  };

  const handleDeleteActiveRow = () => {
    if (!activeSelection) return;
    const { section, rowKey } = activeSelection;
    const list = section === 'receipt' ? receiptRows : paymentRows;
    const target = list.find((r) => r.rowKey === rowKey);
    if (!target) return;

    if (target.isReadOnly) {
      setStatusBanner({
        message: `Voucher ${target.voucherId} (${target.sourceVoucherType}) is an automated system entry. Use Un-Post Entries to modify it.`,
        type: 'error',
      });
      return;
    }

    if (target.existingVoucherId) {
      setDeletedVoucherIds((prev) => Array.from(new Set([...prev, target.existingVoucherId!])));
    }

    const nextList = list.filter((r) => r.rowKey !== rowKey);
    const usedIds = new Set(nextList.map((r) => r.voucherId));
    while (nextList.length < MIN_BOOK_ROWS) {
      nextList.push(createEmptyRow(section, selectedDate, usedIds));
    }

    if (section === 'receipt') {
      setReceiptRows(nextList);
    } else {
      setPaymentRows(nextList);
    }
    setActiveSelection({ section, rowKey: nextList[0].rowKey });
  };

  const updateRowField = (
    section: 'receipt' | 'payment',
    rowKey: string,
    field: keyof BookGridRow,
    value: string
  ) => {
    const updater = (prev: BookGridRow[]) =>
      prev.map((row) => (row.rowKey === rowKey ? { ...row, [field]: value } : row));
    if (section === 'receipt') {
      setReceiptRows(updater);
    } else {
      setPaymentRows(updater);
    }
  };

  const triggerRowAccountBrowse = (rowKey: string) => {
    setOpenSignalMap((prev) => ({ ...prev, [rowKey]: (prev[rowKey] || 0) + 1 }));
  };

  // Save all Receipt & Payment rows for selected date & book account
  const handleSaveDay = () => {
    setStatusBanner(null);
    if (!selectedAccountCode) {
      setStatusBanner({
        message: `Please select a ${isBank ? 'Bank' : 'Cash'} account before saving.`,
        type: 'error',
      });
      return;
    }

    const dateCheck = erpStorage.validateEntryDate(
      selectedDate,
      isBank ? 'Bank Book' : 'Cash Book'
    );
    if (!dateCheck.valid) {
      setStatusBanner({
        message: dateCheck.message || 'Back-date entry is restricted for your account.',
        type: 'error',
      });
      return;
    }

    const editableReceipts = receiptRows.filter((r) => !r.isReadOnly);
    const editablePayments = paymentRows.filter((r) => !r.isReadOnly);

    const incompleteRow = [...editableReceipts, ...editablePayments].find((r) => {
      const amt = parseFloat(r.amount) || 0;
      const hasAnyData = Boolean(r.counterAccountCode || r.narration.trim() || amt > 0);
      return hasAnyData && (!r.counterAccountCode || amt <= 0);
    });

    if (incompleteRow) {
      setStatusBanner({
        message: `Voucher ${incompleteRow.voucherId}: Select a Counter Account and enter a positive Amount.`,
        type: 'error',
      });
      return;
    }

    const entriesToSave = [
      ...editableReceipts
        .filter((r) => r.counterAccountCode && (parseFloat(r.amount) || 0) > 0)
        .map((r) => ({
          existingVoucherId: r.existingVoucherId,
          kind: 'receipt' as const,
          voucherId: r.voucherId,
          counterAccountCode: r.counterAccountCode,
          groupCode: r.groupCode || defaultCostCenter,
          chequeNo: isBank ? r.chequeNo : undefined,
          chequeDate: isBank ? r.chequeDate : undefined,
          narration: r.narration,
          amount: parseFloat(r.amount) || 0,
        })),
      ...editablePayments
        .filter((r) => r.counterAccountCode && (parseFloat(r.amount) || 0) > 0)
        .map((r) => ({
          existingVoucherId: r.existingVoucherId,
          kind: 'payment' as const,
          voucherId: r.voucherId,
          counterAccountCode: r.counterAccountCode,
          groupCode: r.groupCode || defaultCostCenter,
          chequeNo: isBank ? r.chequeNo : undefined,
          chequeDate: isBank ? r.chequeDate : undefined,
          narration: r.narration,
          amount: parseFloat(r.amount) || 0,
        })),
    ];

    if (entriesToSave.length === 0 && deletedVoucherIds.length === 0) {
      setStatusBanner({
        message: 'Enter at least one Receipt or Payment line with Account and Amount before saving.',
        type: 'error',
      });
      return;
    }

    const res = erpStorage.saveBookDayVouchers({
      bookAccountCode: selectedAccountCode,
      bookDate: selectedDate,
      bookKind,
      deletedVoucherIds,
      entries: entriesToSave,
    });

    setStatusBanner({
      message: `${isBank ? 'Bank' : 'Cash'} Book saved for ${selectedDate}: ${res.savedCount} voucher(s) posted to General Ledger.`,
      type: 'success',
    });
  };

  // Print Daily Cash / Bank Book Register
  const handlePrintBook = () => {
    const validReceipts = receiptRows.filter((r) => r.counterAccountCode && parseFloat(r.amount) > 0);
    const validPayments = paymentRows.filter((r) => r.counterAccountCode && parseFloat(r.amount) > 0);

    const buildRowsHtml = (rows: BookGridRow[], emptyMsg: string) => {
      if (rows.length === 0) {
        return `<tr><td colspan="${isBank ? 8 : 6}" class="text-center" style="color:#64748b;padding:12px;">${emptyMsg}</td></tr>`;
      }
      return rows
        .map((r, i) => {
          const counterAcc = erpStorage.getAccount(r.counterAccountCode);
          return `
            <tr>
              <td class="text-center font-mono">${i + 1}</td>
              <td class="font-mono"><strong>${escapeHtml(r.voucherId)}</strong></td>
              <td><span class="font-mono">${escapeHtml(r.counterAccountCode)}</span> · ${escapeHtml(
            counterAcc?.AccountName || ''
          )}</td>
              <td>${escapeHtml(getCostCenterLabel(r.groupCode))}</td>
              ${
                isBank
                  ? `<td class="font-mono">${escapeHtml(r.chequeNo || '-')}</td>
                     <td class="font-mono">${escapeHtml(r.chequeDate || '-')}</td>`
                  : ''
              }
              <td>${escapeHtml(r.narration || '-')}</td>
              <td class="text-right font-mono"><strong>${formatMoneyNumber(
                parseFloat(r.amount) || 0
              )}</strong></td>
            </tr>
          `;
        })
        .join('');
    };

    const htmlContent = `
      <div class="metric-grid">
        <div class="metric-card">
          <div class="metric-label">${isBank ? 'Bank Account' : 'Cash Account'}</div>
          <div class="metric-value" style="font-size:11px;">${escapeHtml(
            selectedAccountCode
          )} · ${escapeHtml(selectedAccount?.AccountName || '')}</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Opening Balance</div>
          <div class="metric-value font-mono">${curCode} ${formatMoneyNumber(openingBalance)}</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Day Receipts / Payments</div>
          <div class="metric-value font-mono" style="font-size:12px;">+${formatMoneyNumber(
            dayTotalReceipts
          )} / -${formatMoneyNumber(dayTotalPayments)}</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Closing Balance</div>
          <div class="metric-value font-mono">${curCode} ${formatMoneyNumber(closingBalance)}</div>
        </div>
      </div>

      <h3 style="font-size:12px;margin:12px 0 6px;text-transform:uppercase;letter-spacing:0.04em;">Receipts</h3>
      <table class="print-table">
        <thead>
          <tr>
            <th style="width:32px;" class="text-center">#</th>
            <th>Voucher #</th>
            <th>Account</th>
            <th>Cost Center</th>
            ${isBank ? '<th>Cheque No</th><th>Cheque Date</th>' : ''}
            <th>Narration</th>
            <th class="text-right">Amount (${curCode})</th>
          </tr>
        </thead>
        <tbody>
          ${buildRowsHtml(validReceipts, 'No receipt entries on this date.')}
          <tr class="total-row">
            <td colspan="${isBank ? 7 : 5}" class="text-right">Total Receipts</td>
            <td class="text-right font-mono">${curCode} ${formatMoneyNumber(dayTotalReceipts)}</td>
          </tr>
        </tbody>
      </table>

      <h3 style="font-size:12px;margin:16px 0 6px;text-transform:uppercase;letter-spacing:0.04em;">Payments</h3>
      <table class="print-table">
        <thead>
          <tr>
            <th style="width:32px;" class="text-center">#</th>
            <th>Voucher #</th>
            <th>Account</th>
            <th>Cost Center</th>
            ${isBank ? '<th>Cheque No</th><th>Cheque Date</th>' : ''}
            <th>Narration</th>
            <th class="text-right">Amount (${curCode})</th>
          </tr>
        </thead>
        <tbody>
          ${buildRowsHtml(validPayments, 'No payment entries on this date.')}
          <tr class="total-row">
            <td colspan="${isBank ? 7 : 5}" class="text-right">Total Payments</td>
            <td class="text-right font-mono">${curCode} ${formatMoneyNumber(dayTotalPayments)}</td>
          </tr>
        </tbody>
      </table>
    `;

    setPrintOptions({
      title: `${isBank ? 'BANK BOOK REGISTER' : 'CASH BOOK REGISTER'} — ${selectedDate}`,
      subtitle: `${selectedAccountCode} - ${selectedAccount?.AccountName || ''} | As Of ${formatAsOfDisplayDate(selectedDate)}`,
      landscape: isBank,
      htmlContent,
      companyInfo: {
        name: state.company?.Name,
        address: state.company?.Address,
        city: state.company?.City,
        phone: state.company?.PhoneNo,
        email: state.company?.EMail,
        taxNo: state.company?.SaleTaxNo,
      },
    });
    setPrintModalOpen(true);
  };

  // Print Single Receipt or Payment Voucher
  const handlePrintSingleVoucher = (params: {
    voucherId: string;
    date: string;
    kind: 'receipt' | 'payment';
    counterAccountCode: string;
    groupCode: string;
    chequeNo?: string;
    chequeDate?: string;
    narration: string;
    amount: number;
  }) => {
    const counterAcc = erpStorage.getAccount(params.counterAccountCode);
    const titleLabel = isBank
      ? params.kind === 'receipt'
        ? 'BANK RECEIPT VOUCHER'
        : 'BANK PAYMENT VOUCHER'
      : params.kind === 'receipt'
      ? 'CASH RECEIPT VOUCHER'
      : 'CASH PAYMENT VOUCHER';

    const htmlContent = `
      <div class="metric-grid">
        <div class="metric-card">
          <div class="metric-label">Voucher Number</div>
          <div class="metric-value font-mono">${escapeHtml(params.voucherId)}</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Voucher Date</div>
          <div class="metric-value font-mono">${escapeHtml(params.date)}</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Cost Center</div>
          <div class="metric-value" style="font-size:11px;">${escapeHtml(
            getCostCenterLabel(params.groupCode)
          )}</div>
        </div>
        <div class="metric-card">
          <div class="metric-label">Amount (${curCode})</div>
          <div class="metric-value font-mono">${curCode} ${formatMoneyNumber(params.amount)}</div>
        </div>
      </div>

      <table class="print-table">
        <thead>
          <tr>
            <th>${isBank ? 'Bank Account' : 'Cash Account'}</th>
            <th>Counter Account</th>
            <th>Cost Center</th>
            ${isBank ? '<th>Cheque No</th><th>Cheque Date</th>' : ''}
            <th>Particulars / Narration</th>
            <th class="text-right">Amount (${curCode})</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><span class="font-mono">${escapeHtml(selectedAccountCode)}</span><br/>${escapeHtml(
      selectedAccount?.AccountName || ''
    )}</td>
            <td><span class="font-mono">${escapeHtml(params.counterAccountCode)}</span><br/>${escapeHtml(
      counterAcc?.AccountName || ''
    )}</td>
            <td>${escapeHtml(getCostCenterLabel(params.groupCode))}</td>
            ${
              isBank
                ? `<td class="font-mono">${escapeHtml(params.chequeNo || '-')}</td>
                   <td class="font-mono">${escapeHtml(params.chequeDate || '-')}</td>`
                : ''
            }
            <td>${escapeHtml(params.narration || '-')}</td>
            <td class="text-right font-mono"><strong>${formatMoneyNumber(params.amount)}</strong></td>
          </tr>
          <tr class="total-row">
            <td colspan="${isBank ? 6 : 4}" class="text-right">Net Voucher Total</td>
            <td class="text-right font-mono">${curCode} ${formatMoneyNumber(params.amount)}</td>
          </tr>
        </tbody>
      </table>
    `;

    setPrintOptions({
      title: `${titleLabel} #${params.voucherId}`,
      subtitle: `${selectedAccountCode} · ${selectedAccount?.AccountName || ''}`,
      landscape: false,
      htmlContent,
      companyInfo: {
        name: state.company?.Name,
        address: state.company?.Address,
        city: state.company?.City,
        phone: state.company?.PhoneNo,
        email: state.company?.EMail,
        taxNo: state.company?.SaleTaxNo,
      },
    });
    setPrintModalOpen(true);
  };

  const activeReceiptIndex = activeSelection?.section === 'receipt'
    ? Math.max(
        1,
        receiptRows.findIndex((r) => r.rowKey === activeSelection.rowKey) + 1
      )
    : 1;

  const activePaymentIndex = activeSelection?.section === 'payment'
    ? Math.max(
        1,
        paymentRows.findIndex((r) => r.rowKey === activeSelection.rowKey) + 1
      )
    : 1;

  const daysInSelectedMonth = getDaysInMonth(selYear, selMonthIndex0);

  // Reusable split-grid renderer for Receipts and Payments
  const renderBookSection = (
    section: 'receipt' | 'payment',
    rows: BookGridRow[],
    sectionTotal: number
  ) => {
    const isReceipt = section === 'receipt';
    const activeRowNum = isReceipt ? activeReceiptIndex : activePaymentIndex;

    return (
      <div className="flex border-t border-slate-200">
        {/* Vertical Rotated Section Rail */}
        <div className="w-8 shrink-0 bg-slate-50/90 border-r border-slate-200 flex items-center justify-center select-none">
          <span
            className="text-[11px] font-semibold text-slate-600 tracking-wide whitespace-nowrap"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            {isReceipt ? 'Receipts' : 'Payments'}
          </span>
        </div>

        {/* Grid Area + Section Footer */}
        <div className="flex-1 min-w-0 flex flex-col justify-between bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50/70 text-slate-700 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-2.5 py-2 w-10 text-center">#</th>
                  <th className="px-2.5 py-2 w-32 whitespace-nowrap">Voucher #</th>
                  <th className="px-2.5 py-2 w-36 whitespace-nowrap">Account ID</th>
                  <th className="px-2.5 py-2 min-w-[210px] whitespace-nowrap">
                    Name / Title of Account
                  </th>
                  <th className="px-2.5 py-2 min-w-[145px] whitespace-nowrap">Cost Center</th>
                  {isBank && (
                    <>
                      <th className="px-2.5 py-2 w-32 whitespace-nowrap">Cheque No</th>
                      <th className="px-2.5 py-2 w-34 whitespace-nowrap">Cheque Date</th>
                    </>
                  )}
                  <th className="px-2.5 py-2 min-w-[180px] whitespace-nowrap">Narration</th>
                  <th className="px-2.5 py-2 w-32 text-right whitespace-nowrap">
                    Amount ({curCode})
                  </th>
                  <th className="px-2.5 py-2 w-24 text-center whitespace-nowrap">
                    {isReceipt ? 'Receipt' : 'Voucher'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => {
                  const isFocused =
                    activeSelection?.section === section && activeSelection?.rowKey === row.rowKey;

                  return (
                    <tr
                      key={row.rowKey}
                      onClick={() => setActiveSelection({ section, rowKey: row.rowKey })}
                      className={`transition-colors ${
                        isFocused ? 'bg-indigo-50/40' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="px-2.5 py-2 text-center font-mono tabular-nums text-slate-500">
                        {idx + 1}.
                      </td>

                      <td className="px-2.5 py-2 font-mono font-semibold text-slate-800 whitespace-nowrap">
                        {row.isReadOnly ? (
                          <span title="Automated ledger entry">{row.voucherId}</span>
                        ) : (
                          <input
                            type="text"
                            value={row.voucherId}
                            onChange={(e) =>
                              updateRowField(section, row.rowKey, 'voucherId', e.target.value)
                            }
                            className="w-28 px-1.5 py-1 rounded border border-transparent hover:border-slate-200 focus:border-indigo-500 bg-transparent focus:bg-white font-mono text-xs text-slate-800 outline-none"
                          />
                        )}
                      </td>

                      {/* Account ID + ... Browse Button */}
                      <td className="px-2.5 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs text-slate-700 min-w-[76px]">
                            {row.counterAccountCode || '- -'}
                          </span>
                          {!row.isReadOnly && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveSelection({ section, rowKey: row.rowKey });
                                triggerRowAccountBrowse(row.rowKey);
                              }}
                              className="px-1.5 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-semibold cursor-pointer"
                              title="Browse Chart of Accounts"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Name / Title of Account Combobox */}
                      <td className="px-2.5 py-2 min-w-[210px]">
                        {row.isReadOnly ? (
                          <span className="text-xs font-medium text-slate-700">
                            {erpStorage.getAccount(row.counterAccountCode)?.AccountName ||
                              'System Account'}
                          </span>
                        ) : (
                          <AccountSearchCombobox
                            accounts={state.chartOfAccounts}
                            levelNo={3}
                            value={row.counterAccountCode}
                            onChange={(acc) =>
                              updateRowField(section, row.rowKey, 'counterAccountCode', acc.AccountCode)
                            }
                            onValueChange={(code) =>
                              updateRowField(section, row.rowKey, 'counterAccountCode', code)
                            }
                            compact={true}
                            showBalance={false}
                            placeholder="Account Description"
                            openSignal={openSignalMap[row.rowKey]}
                          />
                        )}
                      </td>

                      {/* Cost Center Dropdown (Shown in BOTH Cash Book & Bank Book) */}
                      <td className="px-2.5 py-2 min-w-[145px]">
                        <select
                          disabled={row.isReadOnly}
                          value={row.groupCode || defaultCostCenter}
                          onChange={(e) =>
                            updateRowField(section, row.rowKey, 'groupCode', e.target.value)
                          }
                          className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs text-slate-700 focus:border-indigo-500 outline-none cursor-pointer disabled:bg-slate-50"
                        >
                          {state.costCentres.map((cc) => (
                            <option key={cc.GROUPCODE} value={cc.GROUPCODE}>
                              {cc.GROUPCODE} - {cc.GROUPNAME}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Cheque No & Cheque Date (Shown in Bank Book) */}
                      {isBank && (
                        <>
                          <td className="px-2.5 py-2">
                            <input
                              type="text"
                              disabled={row.isReadOnly}
                              value={row.chequeNo}
                              onChange={(e) =>
                                updateRowField(section, row.rowKey, 'chequeNo', e.target.value)
                              }
                              placeholder="Cheque #"
                              className="w-28 px-2 py-1 rounded border border-slate-200 focus:border-indigo-500 bg-white text-xs font-mono text-slate-800 outline-none disabled:bg-slate-50"
                            />
                          </td>
                          <td className="px-2.5 py-2">
                            <input
                              type="date"
                              disabled={row.isReadOnly}
                              value={row.chequeDate}
                              onChange={(e) =>
                                updateRowField(section, row.rowKey, 'chequeDate', e.target.value)
                              }
                              className="w-32 px-2 py-1 rounded border border-slate-200 focus:border-indigo-500 bg-white text-xs font-mono text-slate-700 outline-none disabled:bg-slate-50"
                            />
                          </td>
                        </>
                      )}

                      {/* Narration */}
                      <td className="px-2.5 py-2">
                        <input
                          type="text"
                          disabled={row.isReadOnly}
                          value={row.narration}
                          onChange={(e) =>
                            updateRowField(section, row.rowKey, 'narration', e.target.value)
                          }
                          placeholder={
                            isReceipt ? 'Receipt narration...' : 'Payment narration...'
                          }
                          className="w-full min-w-[160px] px-2 py-1 rounded border border-transparent hover:border-slate-200 focus:border-indigo-500 bg-transparent focus:bg-white text-xs text-slate-800 placeholder-slate-400 outline-none disabled:text-slate-600"
                        />
                      </td>

                      {/* Amount */}
                      <td className="px-2.5 py-2 text-right">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          disabled={row.isReadOnly}
                          value={row.amount}
                          onChange={(e) =>
                            updateRowField(section, row.rowKey, 'amount', e.target.value)
                          }
                          placeholder="0.00"
                          className="w-28 px-2 py-1 rounded border border-transparent hover:border-slate-200 focus:border-indigo-500 bg-transparent focus:bg-white text-right font-mono tabular-nums font-semibold text-slate-900 outline-none disabled:text-slate-700"
                        />
                      </td>

                      {/* Receipt / Voucher Print Action */}
                      <td className="px-2.5 py-2 text-center whitespace-nowrap">
                        {row.isSaved && parseFloat(row.amount) > 0 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePrintSingleVoucher({
                                voucherId: row.voucherId,
                                date: selectedDate,
                                kind: section,
                                counterAccountCode: row.counterAccountCode,
                                groupCode: row.groupCode,
                                chequeNo: row.chequeNo,
                                chequeDate: row.chequeDate,
                                narration: row.narration,
                                amount: parseFloat(row.amount) || 0,
                              });
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" />
                            <span>Print</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Save first</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Section Bottom Action & Total Bar */}
          <div className="px-3.5 py-2 bg-slate-50/50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px] text-rose-700 font-semibold tabular-nums">
                Row {activeRowNum} of {rows.length}
              </span>
              <button
                type="button"
                onClick={() => handleAddRow(section)}
                className="text-xs font-semibold text-slate-700 hover:text-indigo-700 cursor-pointer transition-colors"
              >
                + Add {isReceipt ? 'Receipt' : 'Payment'} Row
              </button>
            </div>

            <div className="flex items-center gap-2 font-semibold text-slate-800">
              <span>Total {isReceipt ? 'Receipts' : 'Payments'}:</span>
              <span className="font-mono tabular-nums text-slate-900">
                {curCode} {formatMoneyNumber(sectionTotal)}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Status Banner */}
      {statusBanner && (
        <div
          className={`px-4 py-2.5 rounded-lg border flex items-center justify-between gap-3 text-xs font-semibold ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{statusBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Action Toolbar (Matches Reference Image) */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-slate-700 shrink-0" />
          <h2 className="text-sm font-bold text-slate-900 whitespace-nowrap">
            {isBank ? 'Bank Book Register' : 'Cash Book Register'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => loadDayEntries(selectedAccountCode, selectedDate)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            <span>Retrieve</span>
          </button>

          <button
            type="button"
            onClick={handleSaveDay}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={() => handleAddRow(activeSelection?.section || 'receipt')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-slate-600" />
            <span>Add Item</span>
          </button>

          <button
            type="button"
            onClick={handleDeleteActiveRow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-600 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Item</span>
          </button>

          <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" />

          <button
            type="button"
            onClick={handleNavFirst}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronsLeft className="w-3.5 h-3.5 text-slate-500" />
            <span>First</span>
          </button>
          <button
            type="button"
            onClick={handleNavPrior}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5 text-slate-500" />
            <span>Prior</span>
          </button>
          <button
            type="button"
            onClick={handleNavNext}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
          </button>
          <button
            type="button"
            onClick={handleNavLast}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Last</span>
            <ChevronsRight className="w-3.5 h-3.5 text-slate-500" />
          </button>

          <button
            type="button"
            onClick={handlePrintBook}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-slate-600" />
            <span>Print Book</span>
          </button>
        </div>
      </div>

      {/* Main Register Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Book As-Of Header */}
        <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-bold text-slate-900">
              {isBank ? 'Bank Book As Of' : 'Cash Book As Of'} - {formatAsOfDisplayDate(selectedDate)}
            </span>
            {minEntryDate && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                <Lock className="w-3 h-3 text-amber-600" />
                Back-date restricted before {minEntryDate}
              </span>
            )}
          </div>
          <div className="text-slate-500 font-mono">
            Currency: <strong className="text-slate-700">{curCode}</strong>
          </div>
        </div>

        {/* Month Selector Strip + Exact Date Picker */}
        <div className="px-4 py-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-1 overflow-x-auto py-0.5">
            {MONTH_NAMES.map((mName, idx) => {
              const isActiveMonth = idx === selMonthIndex0;
              const maxDays = getDaysInMonth(selYear, idx);
              const monthEnd = `${selYear}-${String(idx + 1).padStart(2, '0')}-${String(maxDays).padStart(2, '0')}`;
              const isMonthRestricted = Boolean(minEntryDate && monthEnd < minEntryDate);
              return (
                <button
                  key={mName}
                  type="button"
                  onClick={() => handleMonthSelect(idx)}
                  disabled={isMonthRestricted}
                  className={`px-2.5 py-1 rounded-md text-xs transition-colors whitespace-nowrap shrink-0 ${
                    isActiveMonth
                      ? 'bg-white border border-slate-300 font-bold text-slate-900 shadow-2xs cursor-pointer'
                      : isMonthRestricted
                      ? 'text-slate-300 cursor-not-allowed'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium cursor-pointer'
                  }`}
                >
                  {mName}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 border border-slate-200 rounded-lg px-2.5 py-1 bg-white shrink-0">
            <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              min={minEntryDate || undefined}
              value={selectedDate}
              onChange={(e) => {
                const next = e.target.value;
                if (!next) return;
                if (minEntryDate && next < minEntryDate) {
                  setStatusBanner({
                    message: `Back-date entry restricted: Date cannot be earlier than ${minEntryDate}.`,
                    type: 'error',
                  });
                  setSelectedDate(minEntryDate);
                  return;
                }
                setSelectedDate(next);
              }}
              className="text-xs font-mono text-slate-800 outline-none bg-transparent cursor-pointer"
            />
          </div>
        </div>

        {/* Account Selector + Opening & Closing Balance Boxes */}
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2 min-w-0 flex-1 max-w-2xl">
            <label
              htmlFor="book-account-select"
              className="text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0"
            >
              {isBank ? 'Bank A/C:' : 'Cash A/C:'}
            </label>
            <select
              id="book-account-select"
              value={selectedAccountCode}
              onChange={(e) => setSelectedAccountCode(e.target.value)}
              className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 outline-none focus:border-indigo-500 cursor-pointer"
            >
              {bookAccounts.map((acc) => (
                <option key={acc.AccountCode} value={acc.AccountCode}>
                  {acc.AccountCode} - {acc.AccountName}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setIsAccountBrowserOpen(!isAccountBrowserOpen)}
              className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer shrink-0"
              title={`Search ${isBank ? 'Bank' : 'Cash'} Accounts`}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-700">Opening:</span>
              <div className="px-3 py-1 rounded-md border border-teal-400 bg-teal-50/40 font-mono tabular-nums font-bold text-xs text-slate-900 min-w-[130px] text-right">
                {curCode} {formatMoneyNumber(openingBalance)}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-700">Closing:</span>
              <div className="px-3 py-1 rounded-md border border-teal-400 bg-teal-50/40 font-mono tabular-nums font-bold text-xs text-slate-900 min-w-[130px] text-right">
                {curCode} {formatMoneyNumber(closingBalance)}
              </div>
            </div>
          </div>
        </div>

        {/* Optional Quick Account Search Drawer when ... is clicked */}
        {isAccountBrowserOpen && (
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
              Find {isBank ? 'Bank' : 'Cash'} Account:
            </span>
            <div className="max-w-md flex-1">
              <AccountSearchCombobox
                accounts={state.chartOfAccounts}
                filterCategory={isBank ? 'Bank' : 'Cash'}
                levelNo={3}
                value={selectedAccountCode}
                onChange={(acc) => {
                  setSelectedAccountCode(acc.AccountCode);
                  setIsAccountBrowserOpen(false);
                }}
                compact={true}
                showBalance={true}
                placeholder={`Search ${isBank ? 'Bank' : 'Cash'} account code or title...`}
              />
            </div>
            <button
              type="button"
              onClick={() => setIsAccountBrowserOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        {/* 5-Column Summary Strip (Matches Reference Image) */}
        <div className="px-4 py-3 bg-slate-50/40 border-b border-slate-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500 font-medium">Selected Ledger Account</div>
              <div className="text-xs font-bold text-slate-900 mt-1 truncate">
                {selectedAccountCode} · {selectedAccount?.AccountName || '-'}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500 font-medium">Current Live Balance</div>
              <div className="text-xs font-bold text-slate-900 font-mono tabular-nums mt-1">
                {curCode} {formatMoneyNumber(liveAccountBalance)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500 font-medium">
                {MONTH_NAMES[selMonthIndex0]} Receipts
              </div>
              <div className="text-xs font-bold text-emerald-700 font-mono tabular-nums mt-1">
                {curCode} {formatMoneyNumber(monthReceiptsTotal)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500 font-medium">
                {MONTH_NAMES[selMonthIndex0]} Payments
              </div>
              <div className="text-xs font-bold text-rose-600 font-mono tabular-nums mt-1">
                {curCode} {formatMoneyNumber(monthPaymentsTotal)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500 font-medium">Cash &amp; Bank Accounts</div>
              <div className="text-xs font-bold text-slate-900 mt-1 flex items-center gap-2 tabular-nums">
                <button
                  type="button"
                  onClick={() => onSwitchBook?.('cashbook')}
                  className={`cursor-pointer hover:underline ${
                    !isBank ? 'text-indigo-700' : 'text-slate-700'
                  }`}
                >
                  {cashCount} Cash
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onSwitchBook?.('bankbook')}
                  className={`cursor-pointer hover:underline ${
                    isBank ? 'text-indigo-700' : 'text-slate-700'
                  }`}
                >
                  {bankCount} Bank
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Receipts Split Table */}
        {renderBookSection('receipt', receiptRows, dayTotalReceipts)}

        {/* Payments Split Table */}
        {renderBookSection('payment', paymentRows, dayTotalPayments)}

        {/* Day-of-Month Strip (1..31) */}
        <div className="px-3 py-2 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-1 overflow-x-auto">
          {Array.from({ length: 31 }, (_, i) => i + 1).map((dayNum) => {
            const isSelectedDay = dayNum === selDay;
            const dayIso = `${activeMonthPrefix}-${String(dayNum).padStart(2, '0')}`;
            const isRestrictedDay = Boolean(minEntryDate && dayIso < minEntryDate);
            const isDisabled = dayNum > daysInSelectedMonth || isRestrictedDay;
            const hasEntries = activeDaysInMonth.has(dayNum);

            return (
              <button
                key={dayNum}
                type="button"
                disabled={isDisabled}
                onClick={() => handleDaySelect(dayNum)}
                className={`relative min-w-[28px] h-7 px-1.5 rounded text-xs font-mono tabular-nums transition-colors ${
                  isSelectedDay
                    ? 'bg-slate-900 text-white font-bold cursor-pointer'
                    : isDisabled
                    ? 'text-slate-300 cursor-not-allowed'
                    : hasEntries
                    ? 'text-indigo-700 font-bold hover:bg-indigo-50 cursor-pointer'
                    : 'text-slate-600 hover:bg-slate-200/70 cursor-pointer'
                }`}
              >
                {dayNum}
                {hasEntries && !isSelectedDay && !isDisabled && (
                  <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-3 h-0.5 bg-indigo-500 rounded-full" />
                )}
              </button>
            );
          })}
        </div>

      </div>

      {/* Print Modal */}
      <UniversalPrintModal
        isOpen={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        options={printOptions}
      />
    </div>
  );
};
