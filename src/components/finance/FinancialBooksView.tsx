import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Landmark,
  Plus,
  CheckCircle2,
  AlertCircle,
  X,
  Trash2,
  ArrowRightLeft,
  Sparkles,
  Building,
  Wallet,
  Tag,
  Lock,
} from 'lucide-react';
import { erpStorage, ERPState } from '../../services/storageService';
import { VoucherRow } from '../../types/erp';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';
import { CashBankBookRegister } from './CashBankBookRegister';

interface FinancialBooksProps {
  state: ERPState;
  initialBook?:
    | 'cashbook'
    | 'bankbook'
    | 'journal'
    | 'cash_receipt'
    | 'cash_payment'
    | 'bank_receipt'
    | 'bank_payment';
}

interface CashBankDetailRow {
  id: string;
  accountCode: string;
  groupCode: string; // Cost Center
  narration: string;
  amount: number;
}

interface JVDetailRow {
  id: string;
  accountCode: string;
  groupCode: string; // Cost Center
  narration: string;
  debit: number;
  credit: number;
}

export const FinancialBooksView: React.FC<FinancialBooksProps> = ({ state, initialBook }) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  const [activeTab, setActiveTab] = useState<'cashbook' | 'bankbook' | 'journal' | 'new_voucher'>(
    initialBook === 'journal' ? 'journal' : initialBook === 'bankbook' ? 'bankbook' : 'cashbook'
  );
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const minEntryDate = erpStorage.getMinAllowedEntryDate(state.currentUser);
  const clampEntryDate = (d: string) => (minEntryDate && (!d || d < minEntryDate) ? minEntryDate : d);

  // New Voucher Form State
  const [newVoucherType, setNewVoucherType] = useState<string>('CPV'); // 'CPV' | 'CRV' | 'BPV' | 'BRV' | 'JV'
  const [headerAccountCode, setHeaderAccountCode] = useState<string>(
    state.productControl?.CashAccount || '01-001-0001'
  );
  const [voucherDate, setVoucherDate] = useState(() =>
    clampEntryDate(new Date().toISOString().split('T')[0])
  );
  const [voucherNarration, setVoucherNarration] = useState('');
  const [chequeNo, setChequeNo] = useState('');
  const [chequeDate, setChequeDate] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [defaultGroupCode, setDefaultGroupCode] = useState<string>('CC-01');
  const [editingDocNo, setEditingDocNo] = useState<string | null>(null);

  useEffect(() => {
    if (minEntryDate && voucherDate < minEntryDate) {
      setVoucherDate(minEntryDate);
    }
  }, [minEntryDate, voucherDate]);

  // Check for staged un-posted voucher draft
  useEffect(() => {
    const draft = erpStorage.getEditingDraft();
    if (!draft) return;
    const finTypes = ['CPV', 'CRV', 'BPV', 'BRV', 'JV'];
    if (finTypes.includes(draft.type) && Array.isArray(draft.data) && draft.data.length > 0) {
      const rows: VoucherRow[] = draft.data;
      setEditingDocNo(draft.docNo || rows[0].VoucherID || null);
      setNewVoucherType(draft.type);
      if (rows[0].VoucherDate) setVoucherDate(rows[0].VoucherDate);
      if (rows[0].ReferenceNo) setReferenceNo(rows[0].ReferenceNo);
      if (rows[0].ChequeNo) setChequeNo(rows[0].ChequeNo);
      if (rows[0].ChequeDate) setChequeDate(rows[0].ChequeDate);
      if (rows[0].Narration) setVoucherNarration(rows[0].Narration);

      if (draft.type === 'JV') {
        setJvRows(
          rows.map((r, i) => ({
            id: (i + 1).toString(),
            accountCode: r.AccountCode,
            groupCode: r.GroupCode || 'CC-01',
            narration: r.Narration || '',
            debit: r.Debit || 0,
            credit: r.Credit || 0,
          }))
        );
      } else {
        // CPV / BPV (credit is cash/bank) vs CRV / BRV (debit is cash/bank)
        let headerRow: VoucherRow | undefined;
        let detailRows: VoucherRow[] = [];
        if (draft.type === 'CPV' || draft.type === 'BPV') {
          headerRow = rows.find((r) => r.Credit > 0);
          detailRows = rows.filter((r) => r !== headerRow);
        } else {
          headerRow = rows.find((r) => r.Debit > 0);
          detailRows = rows.filter((r) => r !== headerRow);
        }

        if (headerRow) {
          setHeaderAccountCode(headerRow.AccountCode);
        }
        if (detailRows.length > 0) {
          setCashBankDetails(
            detailRows.map((r, i) => ({
              id: (i + 1).toString(),
              accountCode: r.AccountCode,
              groupCode: r.GroupCode || 'CC-01',
              narration: r.Narration || '',
              amount: r.Debit > 0 ? r.Debit : r.Credit,
            }))
          );
        }
      }
      setActiveTab('new_voucher');
    }
  }, []);

  // Cash / Bank Voucher Details (Single Amount per row)
  const [cashBankDetails, setCashBankDetails] = useState<CashBankDetailRow[]>([
    {
      id: '1',
      accountCode: '04-002-0003',
      groupCode: 'CC-01',
      narration: 'Office refreshment & guest tea expense',
      amount: 45,
    },
  ]);

  // General Journal Rows (Manual Double-Entry Dr/Cr)
  const [jvRows, setJvRows] = useState<JVDetailRow[]>([
    {
      id: '1',
      accountCode: '04-001-0001',
      groupCode: 'CC-01',
      narration: 'Expense allocation',
      debit: 100,
      credit: 0,
    },
    {
      id: '2',
      accountCode: '01-001-0001',
      groupCode: 'CC-01',
      narration: 'Cash adjustment',
      debit: 0,
      credit: 100,
    },
  ]);

  // Helper for Cost Center Name Lookup
  const getCostCenterName = (groupCode?: string) => {
    if (!groupCode) return '';
    const cc = state.costCentres.find((c) => c.GROUPCODE === groupCode);
    return cc ? cc.GROUPNAME : groupCode;
  };

  // Helper to trigger open voucher entry with specific preset
  const openNewVoucher = (type: 'CPV' | 'CRV' | 'BPV' | 'BRV' | 'JV') => {
    setNewVoucherType(type);
    if (type === 'CPV' || type === 'CRV') {
      const firstCash = state.chartOfAccounts.find(
        (a) => a.AccountCategory === 'Cash' && a.LevelNo === 3
      );
      setHeaderAccountCode(firstCash ? firstCash.AccountCode : '01-001-0001');
    } else if (type === 'BPV' || type === 'BRV') {
      const firstBank = state.chartOfAccounts.find(
        (a) => a.AccountCategory === 'Bank' && a.LevelNo === 3
      );
      setHeaderAccountCode(firstBank ? firstBank.AccountCode : '01-001-0003');
    }
    setActiveTab('new_voucher');
  };

  useEffect(() => {
    if (!initialBook) return;
    if (initialBook === 'cash_receipt') {
      openNewVoucher('CRV');
    } else if (initialBook === 'cash_payment') {
      openNewVoucher('CPV');
    } else if (initialBook === 'bank_receipt') {
      openNewVoucher('BRV');
    } else if (initialBook === 'bank_payment') {
      openNewVoucher('BPV');
    } else if (initialBook === 'cashbook' || initialBook === 'bankbook' || initialBook === 'journal') {
      setActiveTab(initialBook);
    }
  }, [initialBook]);

  // Group vouchers for Journal listing
  const voucherGroups = state.vouchers.reduce((acc, row) => {
    if (!acc[row.VoucherID]) {
      acc[row.VoucherID] = {
        VoucherID: row.VoucherID,
        VoucherType: row.VoucherType,
        VoucherDate: row.VoucherDate,
        Narration: row.Narration,
        rows: [],
        TotalAmount: 0,
        CreatedBy: row.UserCode || 'ADMIN',
      };
    }
    acc[row.VoucherID].rows.push(row);
    acc[row.VoucherID].TotalAmount += row.Debit;
    return acc;
  }, {} as Record<string, { VoucherID: string; VoucherType: string; VoucherDate: string; Narration: string; rows: VoucherRow[]; TotalAmount: number; CreatedBy: string }>);
  const voucherList = Object.values(voucherGroups);

  // Selected Header Cash/Bank Account Details
  const selectedHeaderAccount = state.chartOfAccounts.find(
    (a) => a.AccountCode === headerAccountCode
  );
  const headerAccountBalance = selectedHeaderAccount
    ? erpStorage.getAccountBalance(selectedHeaderAccount.AccountCode)
    : 0;

  // Cash / Bank Voucher Detail Calculations
  const isCashBankVoucher = ['CPV', 'CRV', 'BPV', 'BRV'].includes(newVoucherType);
  const totalCashBankAmount = cashBankDetails.reduce(
    (sum, row) => sum + (Number(row.amount) || 0),
    0
  );

  // JV Balance Calculations
  const totalJvDr = jvRows.reduce((s, r) => s + (Number(r.debit) || 0), 0);
  const totalJvCr = jvRows.reduce((s, r) => s + (Number(r.credit) || 0), 0);
  const isJvBalanced = Math.abs(totalJvDr - totalJvCr) < 0.01 && totalJvDr > 0;

  // Cash / Bank Detail Row Handlers
  const handleAddCashBankDetail = () => {
    setCashBankDetails((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        accountCode: '',
        groupCode: defaultGroupCode || 'CC-01',
        narration: '',
        amount: 0,
      },
    ]);
  };

  const handleRemoveCashBankDetail = (id: string) => {
    if (cashBankDetails.length <= 1) return;
    setCashBankDetails((prev) => prev.filter((r) => r.id !== id));
  };

  const updateCashBankDetail = (
    id: string,
    field: keyof CashBankDetailRow,
    value: string | number
  ) => {
    setCashBankDetails((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  // JV Row Handlers
  const handleAddJvRow = () => {
    setJvRows((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        accountCode: '',
        groupCode: defaultGroupCode || 'CC-01',
        narration: '',
        debit: 0,
        credit: 0,
      },
    ]);
  };

  const handleRemoveJvRow = (id: string) => {
    if (jvRows.length <= 2) return;
    setJvRows((prev) => prev.filter((r) => r.id !== id));
  };

  const updateJvRow = (
    id: string,
    field: keyof JVDetailRow,
    value: string | number
  ) => {
    setJvRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  // Handle Post Voucher (Cash, Bank, or JV)
  const handlePostVoucher = (e: React.FormEvent) => {
    e.preventDefault();

    const dateCheck = erpStorage.validateEntryDate(voucherDate, newVoucherType);
    if (!dateCheck.valid) {
      setNotification({
        message: dateCheck.message || 'Back-date entry is restricted.',
        type: 'error',
      });
      return;
    }

    if (isCashBankVoucher) {
      if (!headerAccountCode) {
        setNotification({
          message: 'Please select a Cash/Bank Account in the Header.',
          type: 'error',
        });
        return;
      }

      if (totalCashBankAmount <= 0) {
        setNotification({
          message: 'Total detail amount must be greater than zero.',
          type: 'error',
        });
        return;
      }

      const invalidDetail = cashBankDetails.find(
        (d) => !d.accountCode || Number(d.amount) <= 0
      );
      if (invalidDetail) {
        setNotification({
          message: 'All detail lines must have a valid Account and positive Amount.',
          type: 'error',
        });
        return;
      }

      const docNo = editingDocNo || erpStorage.getNextDocNo(newVoucherType, voucherDate);
      const transNo = Date.now();
      const generatedRows: VoucherRow[] = [];
      let seq = 1;

      const headerAcc = state.chartOfAccounts.find(
        (a) => a.AccountCode === headerAccountCode
      );
      const headerAccName = headerAcc ? headerAcc.AccountName : 'Cash/Bank Account';
      const commonGroupCode = cashBankDetails[0]?.groupCode || defaultGroupCode || 'CC-01';

      if (newVoucherType === 'CPV' || newVoucherType === 'BPV') {
        // PAYMENT VOUCHER:
        // 1. Detail rows are DEBITED for their entered amount
        cashBankDetails.forEach((detail) => {
          const detailAcc = state.chartOfAccounts.find(
            (a) => a.AccountCode === detail.accountCode
          );
          generatedRows.push({
            VoucherType: newVoucherType,
            TransactionNO: transNo,
            SeqNo: seq++,
            VoucherID: docNo,
            VoucherDate: voucherDate,
            AccountCode: detail.accountCode,
            AccountName: detailAcc ? detailAcc.AccountName : '',
            Narration:
              detail.narration ||
              voucherNarration ||
              `${newVoucherType === 'CPV' ? 'Cash' : 'Bank'} Payment Disbursement`,
            Debit: Number(detail.amount),
            Credit: 0,
            Status: '1',
            GroupCode: detail.groupCode || commonGroupCode,
            ChequeNo: chequeNo || undefined,
            ChequeDate: chequeDate || undefined,
            ReferenceNo: referenceNo || undefined,
          });
        });

        // 2. Automated Balancing CREDIT entry for the Header Cash/Bank Account
        generatedRows.push({
          VoucherType: newVoucherType,
          TransactionNO: transNo,
          SeqNo: seq++,
          VoucherID: docNo,
          VoucherDate: voucherDate,
          AccountCode: headerAccountCode,
          AccountName: headerAccName,
          Narration:
            voucherNarration ||
            `${newVoucherType === 'CPV' ? 'Cash' : 'Bank'} paid for voucher ${docNo}`,
          Debit: 0,
          Credit: totalCashBankAmount,
          Status: '1',
          GroupCode: commonGroupCode,
          ChequeNo: chequeNo || undefined,
          ChequeDate: chequeDate || undefined,
          ReferenceNo: referenceNo || undefined,
        });
      } else {
        // RECEIPT VOUCHER (CRV / BRV):
        // 1. Automated Balancing DEBIT entry for Header Cash/Bank Account
        generatedRows.push({
          VoucherType: newVoucherType,
          TransactionNO: transNo,
          SeqNo: seq++,
          VoucherID: docNo,
          VoucherDate: voucherDate,
          AccountCode: headerAccountCode,
          AccountName: headerAccName,
          Narration:
            voucherNarration ||
            `${newVoucherType === 'CRV' ? 'Cash' : 'Bank'} received for voucher ${docNo}`,
          Debit: totalCashBankAmount,
          Credit: 0,
          Status: '1',
          GroupCode: commonGroupCode,
          ChequeNo: chequeNo || undefined,
          ChequeDate: chequeDate || undefined,
          ReferenceNo: referenceNo || undefined,
        });

        // 2. Detail rows are CREDITED for their entered amount
        cashBankDetails.forEach((detail) => {
          const detailAcc = state.chartOfAccounts.find(
            (a) => a.AccountCode === detail.accountCode
          );
          generatedRows.push({
            VoucherType: newVoucherType,
            TransactionNO: transNo,
            SeqNo: seq++,
            VoucherID: docNo,
            VoucherDate: voucherDate,
            AccountCode: detail.accountCode,
            AccountName: detailAcc ? detailAcc.AccountName : '',
            Narration:
              detail.narration ||
              voucherNarration ||
              `${newVoucherType === 'CRV' ? 'Cash' : 'Bank'} Receipt Collection`,
            Debit: 0,
            Credit: Number(detail.amount),
            Status: '1',
            GroupCode: detail.groupCode || commonGroupCode,
            ChequeNo: chequeNo || undefined,
            ChequeDate: chequeDate || undefined,
            ReferenceNo: referenceNo || undefined,
          });
        });
      }

      erpStorage.postVoucher(generatedRows);
      erpStorage.clearEditingDraft();
      setEditingDocNo(null);
      setNotification({
        message: `Successfully posted ${newVoucherType} #${docNo} with automatic Double-Entry balancing to ${headerAccName}!`,
        type: 'success',
      });

      // Navigate to respective book
      setActiveTab(newVoucherType === 'CPV' || newVoucherType === 'CRV' ? 'cashbook' : 'bankbook');
    } else {
      // GENERAL JOURNAL VOUCHER (JV)
      if (!isJvBalanced) {
        setNotification({
          message: 'Journal Voucher must be balanced! Total Debits must equal Total Credits.',
          type: 'error',
        });
        return;
      }

      const docNo = editingDocNo || erpStorage.getNextDocNo('JV', voucherDate);
      const transNo = Date.now();
      const rows: VoucherRow[] = jvRows.map((r, idx) => {
        const acc = state.chartOfAccounts.find((a) => a.AccountCode === r.accountCode);
        return {
          VoucherType: 'JV',
          TransactionNO: transNo,
          SeqNo: idx + 1,
          VoucherID: docNo,
          VoucherDate: voucherDate,
          AccountCode: r.accountCode,
          AccountName: acc ? acc.AccountName : '',
          Narration: r.narration || voucherNarration,
          Debit: Number(r.debit) || 0,
          Credit: Number(r.credit) || 0,
          Status: '1',
          GroupCode: r.groupCode || defaultGroupCode,
          ReferenceNo: referenceNo || undefined,
        };
      });

      erpStorage.postVoucher(rows);
      erpStorage.clearEditingDraft();
      setEditingDocNo(null);
      setNotification({
        message: `Successfully posted Journal Voucher #${docNo} to General Ledger!`,
        type: 'success',
      });
      setActiveTab('journal');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-3 rounded-lg flex items-center justify-between text-xs font-semibold ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-600" />
            <h1 className="text-lg font-bold text-slate-900">
              Financial Books & Cash/Bank Register
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            SQL Anywhere saller.Voucher & VoucherDetail — Automated Double-Entry Ledger Posting with Cost Center Allocation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Tabs */}
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setActiveTab('cashbook')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer transition-colors ${
                activeTab === 'cashbook'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cash Book
            </button>
            <button
              onClick={() => setActiveTab('bankbook')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer transition-colors ${
                activeTab === 'bankbook'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bank Book
            </button>
            <button
              onClick={() => setActiveTab('journal')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer transition-colors ${
                activeTab === 'journal'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              General Journal
            </button>
          </div>

          <button
            onClick={() => setActiveTab('new_voucher')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Post Single Voucher</span>
          </button>
        </div>
      </div>

      {/* CASH BOOK VIEW */}
      {activeTab === 'cashbook' && (
        <CashBankBookRegister
          state={state}
          bookKind="cash"
          onSwitchBook={(book) => setActiveTab(book)}
        />
      )}

      {/* BANK BOOK VIEW */}
      {activeTab === 'bankbook' && (
        <CashBankBookRegister
          state={state}
          bookKind="bank"
          onSwitchBook={(book) => setActiveTab(book)}
        />
      )}

      {/* GENERAL JOURNAL VIEW */}
      {activeTab === 'journal' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold text-slate-900">General Journal Master & Detail Transactions</h2>
              <p className="text-[11px] text-slate-500">
                Full Double-Entry audit trail with Cost Center (GroupCode) mapping and automatic debit/credit verification
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-700">Total Vouchers: {voucherList.length}</span>
          </div>

          <div className="divide-y divide-slate-200">
            {voucherList.map((v) => (
              <div key={v.VoucherID} className="p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm bg-slate-100 text-slate-900 px-2 py-0.5 rounded border border-slate-300">
                      {v.VoucherID}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-800">
                      Type: {v.VoucherType}
                    </span>
                    <span className="text-slate-500">Date: {v.VoucherDate}</span>
                    <span className="text-slate-500">User: {v.CreatedBy || 'ADMIN'}</span>
                  </div>
                  <div className="font-mono font-bold text-slate-900 text-sm">
                    {erpStorage.formatMoney(v.TotalAmount)}
                  </div>
                </div>

                <p className="text-slate-700 font-medium italic">"{v.Narration}"</p>

                {/* Voucher Rows Table with Cost Center (GroupCode) column */}
                <div className="border border-slate-200 rounded overflow-hidden mt-2">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-1.5 w-12 text-center">#</th>
                        <th className="px-3 py-1.5">Account Code</th>
                        <th className="px-3 py-1.5">Account Title</th>
                        <th className="px-3 py-1.5">Cost Center (GroupCode)</th>
                        <th className="px-3 py-1.5">Line Narration</th>
                        <th className="px-3 py-1.5 text-right">Debit ({curSymbol})</th>
                        <th className="px-3 py-1.5 text-right">Credit ({curSymbol})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {v.rows.map((r, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50">
                          <td className="px-3 py-1.5 text-center text-slate-400 font-mono">{r.SeqNo || rIdx + 1}</td>
                          <td className="px-3 py-1.5 font-mono text-indigo-700 font-semibold">{r.AccountCode}</td>
                          <td className="px-3 py-1.5 font-semibold text-slate-800">{r.AccountName}</td>
                          {/* Cost Center / GroupCode Column */}
                          <td className="px-3 py-1.5">
                            {r.GroupCode ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-50 text-amber-900 border border-amber-200">
                                {r.GroupCode}
                                <span className="ml-1 text-slate-600 font-sans font-normal">
                                  ({getCostCenterName(r.GroupCode)})
                                </span>
                              </span>
                            ) : (
                              <span className="text-slate-400 font-mono">-</span>
                            )}
                          </td>
                          <td className="px-3 py-1.5 text-slate-500">{r.Narration}</td>
                          <td className="px-3 py-1.5 text-right font-mono text-emerald-700 font-bold">
                            {r.Debit > 0 ? erpStorage.formatMoney(r.Debit) : '-'}
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono text-rose-700 font-bold">
                            {r.Credit > 0 ? erpStorage.formatMoney(r.Credit) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* NEW VOUCHER FORM (Cash, Bank, or Journal Voucher) */}
      {activeTab === 'new_voucher' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-5 text-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <span>
                  {isCashBankVoucher
                    ? `${newVoucherType === 'CPV' ? 'Cash Payment Voucher (CPV)' : newVoucherType === 'CRV' ? 'Cash Receipt Voucher (CRV)' : newVoucherType === 'BPV' ? 'Bank Payment Voucher (BPV)' : 'Bank Receipt Voucher (BRV)'}`
                    : 'General Journal Voucher (JV - Double Entry)'}
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isCashBankVoucher
                  ? 'Select Cash/Bank Account in Header, enter detail Amount per line. System auto-generates balanced Debit/Credit entries upon save.'
                  : 'Manual double-entry adjustment with debit and credit balance enforcement.'}
              </p>
            </div>
            <button
              onClick={() => setActiveTab('journal')}
              className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handlePostVoucher} className="space-y-5">
            {editingDocNo && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg flex items-center justify-between gap-3 text-xs text-amber-900 shadow-xs">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-amber-200 text-amber-900 font-bold rounded text-[10px]">
                    EDITING UN-POSTED VOUCHER
                  </span>
                  <span>
                    You are editing un-posted voucher <strong>#{editingDocNo}</strong> ({newVoucherType}). Prior ledger entries were purged. Modify details and post to re-commit.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    erpStorage.clearEditingDraft();
                    setEditingDocNo(null);
                    setActiveTab(newVoucherType === 'JV' ? 'journal' : newVoucherType === 'CPV' || newVoucherType === 'CRV' ? 'cashbook' : 'bankbook');
                  }}
                  className="text-amber-800 hover:text-amber-950 font-semibold underline text-xs cursor-pointer"
                >
                  Discard Edits
                </button>
              </div>
            )}

            {minEntryDate && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 text-xs font-semibold text-amber-800">
                <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>
                  Back-date entry restricted: Voucher date cannot be earlier than{' '}
                  <strong className="font-mono">{minEntryDate}</strong>.
                </span>
              </div>
            )}

            {/* Voucher Type Selector Pills */}
            <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100 rounded-lg border border-slate-200 w-fit">
              <button
                type="button"
                onClick={() => {
                  setNewVoucherType('CPV');
                  const firstCash = state.chartOfAccounts.find(
                    (a) => a.AccountCategory === 'Cash' && a.LevelNo === 3
                  );
                  if (firstCash) setHeaderAccountCode(firstCash.AccountCode);
                }}
                className={`px-3 py-1.5 rounded-md font-bold text-xs cursor-pointer transition-all ${
                  newVoucherType === 'CPV'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                CPV - Cash Payment
              </button>

              <button
                type="button"
                onClick={() => {
                  setNewVoucherType('CRV');
                  const firstCash = state.chartOfAccounts.find(
                    (a) => a.AccountCategory === 'Cash' && a.LevelNo === 3
                  );
                  if (firstCash) setHeaderAccountCode(firstCash.AccountCode);
                }}
                className={`px-3 py-1.5 rounded-md font-bold text-xs cursor-pointer transition-all ${
                  newVoucherType === 'CRV'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                CRV - Cash Receipt
              </button>

              <button
                type="button"
                onClick={() => {
                  setNewVoucherType('BPV');
                  const firstBank = state.chartOfAccounts.find(
                    (a) => a.AccountCategory === 'Bank' && a.LevelNo === 3
                  );
                  if (firstBank) setHeaderAccountCode(firstBank.AccountCode);
                }}
                className={`px-3 py-1.5 rounded-md font-bold text-xs cursor-pointer transition-all ${
                  newVoucherType === 'BPV'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                BPV - Bank Payment
              </button>

              <button
                type="button"
                onClick={() => {
                  setNewVoucherType('BRV');
                  const firstBank = state.chartOfAccounts.find(
                    (a) => a.AccountCategory === 'Bank' && a.LevelNo === 3
                  );
                  if (firstBank) setHeaderAccountCode(firstBank.AccountCode);
                }}
                className={`px-3 py-1.5 rounded-md font-bold text-xs cursor-pointer transition-all ${
                  newVoucherType === 'BRV'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                BRV - Bank Receipt
              </button>

              <button
                type="button"
                onClick={() => setNewVoucherType('JV')}
                className={`px-3 py-1.5 rounded-md font-bold text-xs cursor-pointer transition-all ${
                  newVoucherType === 'JV'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                JV - Journal Voucher
              </button>
            </div>

            {/* HEADER SECTION: Cash/Bank Account, Date, Narration, Cost Center */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <span className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Voucher Header Details</span>
                </span>
                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-[11px] font-mono text-slate-600">
                    Voucher No:{' '}
                    <strong className="text-indigo-700 font-bold">
                      {editingDocNo || erpStorage.getNextDocNo(newVoucherType, voucherDate)}
                    </strong>
                  </span>
                  {isCashBankVoucher && selectedHeaderAccount && (
                    <span className="text-[11px] font-mono text-slate-600">
                      Live Book Balance:{' '}
                      <strong className="text-slate-900 font-bold">
                        {erpStorage.formatMoney(headerAccountBalance)}
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Cash / Bank Account Selector in Header (MANDATORY REQUIREMENT) */}
                {isCashBankVoucher && (
                  <div className="space-y-1 md:col-span-2">
                    <label className="block font-bold text-slate-800 text-xs">
                      {newVoucherType === 'CPV' || newVoucherType === 'CRV' ? (
                        <span className="flex items-center gap-1">
                          <Wallet className="w-3.5 h-3.5 text-amber-600" />
                          <span>Cash Account (Header Account) *</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <Landmark className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Bank Account (Header Account) *</span>
                        </span>
                      )}
                    </label>
                    <AccountSearchCombobox
                      accounts={state.chartOfAccounts}
                      filterCategory={
                        newVoucherType === 'CPV' || newVoucherType === 'CRV' ? 'Cash' : 'Bank'
                      }
                      levelNo={3}
                      value={headerAccountCode}
                      onChange={(acc) => setHeaderAccountCode(acc.AccountCode)}
                      placeholder={
                        newVoucherType === 'CPV' || newVoucherType === 'CRV'
                          ? 'Select Cash Drawer / Till Account...'
                          : 'Select Bank Checking / Operating Account...'
                      }
                      showBalance={true}
                    />
                    <p className="text-[10px] text-slate-500">
                      {newVoucherType === 'CPV' || newVoucherType === 'BPV'
                        ? 'This account will be automatically CREDITED on post.'
                        : 'This account will be automatically DEBITED on post.'}
                    </p>
                  </div>
                )}

                {/* Voucher Date */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Voucher Date *</label>
                  <input
                    type="date"
                    required
                    min={minEntryDate || undefined}
                    value={voucherDate}
                    onChange={(e) => setVoucherDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white font-mono text-xs outline-none"
                  />
                </div>

                {/* Default Cost Center / GroupCode */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Default Cost Center (GroupCode)
                  </label>
                  <select
                    value={defaultGroupCode}
                    onChange={(e) => setDefaultGroupCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs outline-none font-medium"
                  >
                    {state.costCentres.map((cc) => (
                      <option key={cc.GROUPCODE} value={cc.GROUPCODE}>
                        {cc.GROUPCODE} - {cc.GROUPNAME}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Bank Voucher Specific Fields */}
                {(newVoucherType === 'BPV' || newVoucherType === 'BRV') && (
                  <>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Cheque / Online Ref No
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. CHQ-99021 or IBFT-4412"
                        value={chequeNo}
                        onChange={(e) => setChequeNo(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Cheque Due Date</label>
                      <input
                        type="date"
                        value={chequeDate}
                        onChange={(e) => setChequeDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white font-mono text-xs outline-none"
                      />
                    </div>
                  </>
                )}

                {/* Master Narration */}
                <div className={isCashBankVoucher ? 'md:col-span-3' : 'md:col-span-2'}>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Master Voucher Narration / Remarks
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={
                      newVoucherType === 'CPV'
                        ? 'e.g. Office petty cash replenishment & administrative expenses'
                        : newVoucherType === 'CRV'
                        ? 'e.g. Cash received from retail counter sales / customer recovery'
                        : newVoucherType === 'BPV'
                        ? 'e.g. Supplier invoice payment via online bank IBFT'
                        : newVoucherType === 'BRV'
                        ? 'e.g. Customer bank deposit / online wire collection'
                        : 'e.g. End of month accrual & prepaid adjustment'
                    }
                    value={voucherNarration}
                    onChange={(e) => setVoucherNarration(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            {/* DETAIL SECTION FOR CASH / BANK VOUCHERS: User enters AMOUNT, selects Cost Center (GroupCode) */}
            {isCashBankVoucher && (
              <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div>
                    <span className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Voucher Detail Rows (Amount in {curSymbol})</span>
                    </span>
                    <p className="text-[11px] text-slate-500">
                      Select payee/expense account, choose Cost Center (GroupCode), and enter Amount in local currency ({curSymbol}).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCashBankDetail}
                    className="flex items-center gap-1 text-xs bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-2.5 py-1 rounded font-semibold cursor-pointer border border-indigo-200 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Detail Row</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="p-2 w-10 text-center">#</th>
                        <th className="p-2 min-w-[260px]">
                          Chart of Account (Payee / Expense / Customer / Supplier) *
                        </th>
                        <th className="p-2 min-w-[180px]">Cost Center (GroupCode) *</th>
                        <th className="p-2 min-w-[200px]">Line Narration</th>
                        <th className="p-2 w-36 text-right">Amount ({curSymbol}) *</th>
                        <th className="p-2 w-10 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cashBankDetails.map((row, idx) => (
                        <tr key={row.id} className="hover:bg-slate-50/50">
                          <td className="p-2 text-center text-slate-400 font-mono">{idx + 1}</td>
                          <td className="p-2 min-w-[260px]">
                            <AccountSearchCombobox
                              accounts={state.chartOfAccounts}
                              levelNo={3}
                              value={row.accountCode || ''}
                              onChange={(acc) =>
                                updateCashBankDetail(row.id, 'accountCode', acc.AccountCode)
                              }
                              compact={true}
                              placeholder="Search Account Code or Title..."
                              showBalance={true}
                            />
                          </td>
                          {/* Cost Center / GroupCode Dropdown */}
                          <td className="p-2">
                            <select
                              value={row.groupCode || defaultGroupCode}
                              onChange={(e) =>
                                updateCashBankDetail(row.id, 'groupCode', e.target.value)
                              }
                              className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs font-mono outline-none"
                            >
                              {state.costCentres.map((cc) => (
                                <option key={cc.GROUPCODE} value={cc.GROUPCODE}>
                                  {cc.GROUPCODE} - {cc.GROUPNAME}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              placeholder="Specific line detail or memo..."
                              value={row.narration}
                              onChange={(e) =>
                                updateCashBankDetail(row.id, 'narration', e.target.value)
                              }
                              className="w-full px-2 py-1 border border-slate-300 rounded outline-none text-xs"
                            />
                          </td>
                          {/* Detail user should enter Amount in Local Currency */}
                          <td className="p-2 text-right">
                            <div className="relative flex items-center">
                              <span className="absolute left-2.5 text-xs font-bold text-slate-500 pointer-events-none select-none font-mono">
                                {curSymbol}
                              </span>
                              <input
                                type="number"
                                step="any"
                                min="0"
                                required
                                placeholder="0.00"
                                value={row.amount || ''}
                                onChange={(e) =>
                                  updateCashBankDetail(
                                    row.id,
                                    'amount',
                                    parseFloat(e.target.value) || 0
                                  )
                                }
                                className="w-full pl-9 pr-2.5 py-1 border border-slate-300 rounded text-right font-mono font-bold text-slate-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                          </td>
                          <td className="p-2 text-center">
                            {cashBankDetails.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveCashBankDetail(row.id)}
                                className="text-slate-400 hover:text-rose-600 cursor-pointer p-1"
                                title="Delete row"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Automated Double-Entry Rule Banner */}
                <div className="p-3 rounded-lg bg-indigo-50/70 border border-indigo-200 text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-indigo-900 flex items-center gap-1.5">
                      <ArrowRightLeft className="w-4 h-4 text-indigo-600" />
                      <span>Automated Double-Entry Ledger Posting Preview</span>
                    </span>
                    <span className="font-mono text-sm text-indigo-950">
                      Total Amount: {erpStorage.formatMoney(totalCashBankAmount)}
                    </span>
                  </div>
                  <p className="text-indigo-800 text-[11px]">
                    {newVoucherType === 'CPV' && (
                      <>
                        <strong>Debit Entry:</strong> Detail accounts will be debited ($
                        {erpStorage.formatMoney(totalCashBankAmount)}) with Cost Centers.{' '}
                        <strong>Credit Entry:</strong> Cash Account (
                        <span className="font-mono">{headerAccountCode}</span>) will be automatically
                        credited for ${erpStorage.formatMoney(totalCashBankAmount)}.
                      </>
                    )}
                    {newVoucherType === 'CRV' && (
                      <>
                        <strong>Debit Entry:</strong> Cash Account (
                        <span className="font-mono">{headerAccountCode}</span>) will be automatically
                        debited for ${erpStorage.formatMoney(totalCashBankAmount)}.{' '}
                        <strong>Credit Entry:</strong> Detail accounts will be credited ($
                        {erpStorage.formatMoney(totalCashBankAmount)}) with Cost Centers.
                      </>
                    )}
                    {newVoucherType === 'BPV' && (
                      <>
                        <strong>Debit Entry:</strong> Detail accounts will be debited ($
                        {erpStorage.formatMoney(totalCashBankAmount)}) with Cost Centers.{' '}
                        <strong>Credit Entry:</strong> Bank Account (
                        <span className="font-mono">{headerAccountCode}</span>) will be automatically
                        credited for ${erpStorage.formatMoney(totalCashBankAmount)}.
                      </>
                    )}
                    {newVoucherType === 'BRV' && (
                      <>
                        <strong>Debit Entry:</strong> Bank Account (
                        <span className="font-mono">{headerAccountCode}</span>) will be automatically
                        debited for ${erpStorage.formatMoney(totalCashBankAmount)}.{' '}
                        <strong>Credit Entry:</strong> Detail accounts will be credited ($
                        {erpStorage.formatMoney(totalCashBankAmount)}) with Cost Centers.
                      </>
                    )}
                  </p>
                </div>
              </div>
            )}

            {/* DETAIL SECTION FOR GENERAL JOURNAL (JV): Manual Double-Entry Dr/Cr */}
            {!isCashBankVoucher && (
              <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                    General Journal Rows (Double-Entry in {curSymbol})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddJvRow}
                    className="flex items-center gap-1 text-xs bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-2.5 py-1 rounded font-semibold cursor-pointer border border-indigo-200 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Journal Row</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="p-2 min-w-[260px]">Chart of Account (Level 3) *</th>
                        <th className="p-2 min-w-[160px]">Cost Center (GroupCode) *</th>
                        <th className="p-2 min-w-[180px]">Line Narration</th>
                        <th className="p-2 w-32 text-right">Debit ({curSymbol})</th>
                        <th className="p-2 w-32 text-right">Credit ({curSymbol})</th>
                        <th className="p-2 w-10 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {jvRows.map((row) => (
                        <tr key={row.id}>
                          <td className="p-2 min-w-[260px]">
                            <AccountSearchCombobox
                              accounts={state.chartOfAccounts}
                              levelNo={3}
                              value={row.accountCode || ''}
                              onChange={(acc) =>
                                updateJvRow(row.id, 'accountCode', acc.AccountCode)
                              }
                              compact={true}
                              placeholder="Search Account..."
                              showBalance={true}
                            />
                          </td>
                          <td className="p-2">
                            <select
                              value={row.groupCode || defaultGroupCode}
                              onChange={(e) =>
                                updateJvRow(row.id, 'groupCode', e.target.value)
                              }
                              className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs font-mono outline-none"
                            >
                              {state.costCentres.map((cc) => (
                                <option key={cc.GROUPCODE} value={cc.GROUPCODE}>
                                  {cc.GROUPCODE} - {cc.GROUPNAME}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              placeholder="Line narration..."
                              value={row.narration}
                              onChange={(e) => updateJvRow(row.id, 'narration', e.target.value)}
                              className="w-full px-2 py-1 border border-slate-300 rounded outline-none text-xs"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <div className="relative flex items-center">
                              <span className="absolute left-2 text-[11px] font-bold text-slate-500 pointer-events-none select-none font-mono">
                                {curSymbol}
                              </span>
                              <input
                                type="number"
                                step="any"
                                min="0"
                                placeholder="0.00"
                                value={row.debit || ''}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || 0;
                                  updateJvRow(row.id, 'debit', val);
                                  if (val > 0) updateJvRow(row.id, 'credit', 0);
                                }}
                                className="w-full pl-8 pr-2 py-1 border border-slate-300 rounded text-right font-mono font-bold outline-none focus:border-indigo-500"
                              />
                            </div>
                          </td>
                          <td className="p-2 text-right">
                            <div className="relative flex items-center">
                              <span className="absolute left-2 text-[11px] font-bold text-slate-500 pointer-events-none select-none font-mono">
                                {curSymbol}
                              </span>
                              <input
                                type="number"
                                step="any"
                                min="0"
                                placeholder="0.00"
                                value={row.credit || ''}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || 0;
                                  updateJvRow(row.id, 'credit', val);
                                  if (val > 0) updateJvRow(row.id, 'debit', 0);
                                }}
                                className="w-full pl-8 pr-2 py-1 border border-slate-300 rounded text-right font-mono font-bold outline-none focus:border-indigo-500"
                              />
                            </div>
                          </td>
                          <td className="p-2 text-center">
                            {jvRows.length > 2 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveJvRow(row.id)}
                                className="text-slate-400 hover:text-rose-600 cursor-pointer p-1"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Total & Balance Status */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                  <div className="flex items-center gap-2">
                    {isJvBalanced ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Voucher is Balanced (Dr === Cr)</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>
                          Unbalanced Difference:{' '}
                          {erpStorage.formatMoney(Math.abs(totalJvDr - totalJvCr))}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-xs font-mono font-bold">
                    <div>
                      Total Debit:{' '}
                      <span className="text-emerald-700">{erpStorage.formatMoney(totalJvDr)}</span>
                    </div>
                    <div>
                      Total Credit:{' '}
                      <span className="text-rose-700">{erpStorage.formatMoney(totalJvCr)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Form Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  setActiveTab(
                    newVoucherType === 'CPV' || newVoucherType === 'CRV'
                      ? 'cashbook'
                      : newVoucherType === 'BPV' || newVoucherType === 'BRV'
                      ? 'bankbook'
                      : 'journal'
                  )
                }
                className="px-4 py-2 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  isCashBankVoucher
                    ? totalCashBankAmount <= 0 || !headerAccountCode
                    : !isJvBalanced
                }
                className={`px-6 py-2.5 rounded-lg font-bold text-white shadow-xs cursor-pointer transition-all flex items-center gap-2 ${
                  (isCashBankVoucher
                    ? totalCashBankAmount > 0 && !!headerAccountCode
                    : isJvBalanced)
                    ? 'bg-indigo-600 hover:bg-indigo-700'
                    : 'bg-slate-400 cursor-not-allowed opacity-70'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Commit & Post {newVoucherType} Voucher
                  {isCashBankVoucher && ` (${erpStorage.formatMoney(totalCashBankAmount)})`}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
