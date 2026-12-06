import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { erpStorage, ERPState } from '../../services/storageService';
import { ChequeReceipt, ChequeIssue } from '../../types/erp';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';

interface ChequeProps {
  state: ERPState;
}

export const ChequeManagementView: React.FC<ChequeProps> = ({ state }) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  const minEntryDate = erpStorage.getMinAllowedEntryDate(state.currentUser);
  const clampEntryDate = (d: string) => (minEntryDate && (!d || d < minEntryDate) ? minEntryDate : d);
  const [activeTab, setActiveTab] = useState<'receipts' | 'issues' | 'new_cheque'>('receipts');
  const [searchTerm, setSearchTerm] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [clearError, setClearError] = useState<string | null>(null);

  // Clearing Modal State
  const [clearingModalOpen, setClearingModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<ChequeReceipt | null>(null);
  const [selectedIssue, setSelectedIssue] = useState<ChequeIssue | null>(null);
  const [depositBankCode, setDepositBankCode] = useState(
    state.chartOfAccounts.find((a) => a.AccountCategory === 'Bank')?.AccountCode || '01-001-0003'
  );
  const [clearDate, setClearDate] = useState(() =>
    clampEntryDate(new Date().toISOString().split('T')[0])
  );

  // New Cheque Form
  const [chequeType, setChequeType] = useState<'Received' | 'Issued'>('Received');
  const [chequeNo, setChequeNo] = useState('CHQ-9901');
  const [chequeDate, setChequeDate] = useState(() =>
    clampEntryDate(new Date().toISOString().split('T')[0])
  );
  const [bankName, setBankName] = useState('National Commercial Bank');
  const [bankAccountNo, setBankAccountNo] = useState('9921-001');
  const [partyCode, setPartyCode] = useState(
    state.chartOfAccounts.find((a) => a.MasterCode === '01-002')?.AccountCode || '01-002-0001'
  );
  const [amount, setAmount] = useState<number>(1500);
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    if (minEntryDate) {
      if (chequeDate < minEntryDate) setChequeDate(minEntryDate);
      if (clearDate < minEntryDate) setClearDate(minEntryDate);
    }
  }, [minEntryDate, chequeDate, clearDate]);

  const selectedParty = state.chartOfAccounts.find((a) => a.AccountCode === partyCode);

  // Filtered lists
  const filteredReceipts = state.chequeReceipts.filter(
    (c) =>
      c.CHEQUE_NO.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.BANK_NAME.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.NAME.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredIssues = state.chequeIssues.filter(
    (c) =>
      c.CHEQUE_NO.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.BANK_NAME.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.NAME.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openClearReceiptModal = (c: ChequeReceipt) => {
    setClearError(null);
    setSelectedReceipt(c);
    setSelectedIssue(null);
    setClearingModalOpen(true);
  };

  const openClearIssueModal = (c: ChequeIssue) => {
    setClearError(null);
    setSelectedIssue(c);
    setSelectedReceipt(null);
    setClearingModalOpen(true);
  };

  const handleConfirmClear = () => {
    setClearError(null);
    const dateCheck = erpStorage.validateEntryDate(clearDate, 'Cheque Clearing');
    if (!dateCheck.valid) {
      setClearError(dateCheck.message || 'Back-date entry is restricted.');
      return;
    }
    if (selectedReceipt) {
      erpStorage.clearChequeReceipt(selectedReceipt.DOCUMENT_NO, depositBankCode, clearDate);
    } else if (selectedIssue) {
      erpStorage.clearChequeIssue(selectedIssue.DOCUMENT_NO, clearDate);
    }
    setClearingModalOpen(false);
    setSelectedReceipt(null);
    setSelectedIssue(null);
  };

  const handleSaveCheque = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const dateCheck = erpStorage.validateEntryDate(chequeDate, 'Cheque Entry');
    if (!dateCheck.valid) {
      setFormError(dateCheck.message || 'Back-date entry is restricted.');
      return;
    }
    const docNo = erpStorage.getNextDocNo(chequeType === 'Received' ? 'CRV' : 'CPV', chequeDate);

    if (chequeType === 'Received') {
      const newChq: ChequeReceipt = {
        COMPANY_CODE: String(state.company.CompanyCode || '1001'),
        DOCUMENT_NO: docNo,
        DOCUMENT_DATE: chequeDate,
        GROUP_CODE: 'CC-01',
        ACCOUNT_CODE: partyCode,
        NAME: selectedParty?.AccountName || 'Customer',
        GL_ACCOUNT_CODE: state.productControl.ChequeAccount || '01-001-0005',
        GL_ACCOUNT_NAME: state.productControl.ChequeAccountName || 'Cheques in Hand / Clearing A/c',
        CHEQUE_NO: chequeNo,
        CHEQUE_DATE: chequeDate,
        CHEQUE_STATUS: 'Received',
        BANK_ACCOUNT_NO: bankAccountNo,
        BANK_NAME: bankName,
        TITLE_OF_ACCOUNT: selectedParty?.AccountName || 'Customer',
        AMOUNT: Number(amount) || 0,
        REMARKS: remarks || `Cheque received from ${selectedParty?.AccountName}`,
      };
      erpStorage.saveChequeReceipt(newChq);
      setActiveTab('receipts');
    } else {
      const ourBank = state.chartOfAccounts.find((a) => a.AccountCategory === 'Bank');
      const newChq: ChequeIssue = {
        COMPANY_CODE: String(state.company.CompanyCode || '1001'),
        DOCUMENT_NO: docNo,
        DOCUMENT_DATE: chequeDate,
        GROUP_CODE: 'CC-01',
        ACCOUNT_CODE: partyCode,
        NAME: selectedParty?.AccountName || 'Supplier',
        GL_ACCOUNT_CODE: ourBank?.AccountCode || '01-001-0003',
        GL_ACCOUNT_NAME: ourBank?.AccountName || 'National Commercial Bank',
        CHEQUE_NO: chequeNo,
        CHEQUE_DATE: chequeDate,
        CHEQUE_STATUS: 'Issued',
        BANK_ACCOUNT_NO: bankAccountNo,
        BANK_NAME: bankName,
        TITLE_OF_ACCOUNT: state.company.Name || 'Company Account',
        AMOUNT: Number(amount) || 0,
        REMARKS: remarks || `Cheque issued to ${selectedParty?.AccountName}`,
      };
      erpStorage.saveChequeIssue(newChq);
      setActiveTab('issues');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-indigo-600" />
            <h1 className="text-lg font-bold text-slate-900">
              Cheque Management & Clearing Register
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            SQL Anywhere 11 Cheque Receipts (saller.ChequeReceipt) & Issues (saller.ChequeIssue) with automated Bank Clearing Vouchers
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setActiveTab('receipts')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
                activeTab === 'receipts'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
              <span>Inward Cheques ({state.chequeReceipts.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('issues')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
                activeTab === 'issues'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5 text-rose-600" />
              <span>Outward Cheques ({state.chequeIssues.length})</span>
            </button>
          </div>

          <button
            onClick={() => setActiveTab('new_cheque')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record Cheque</span>
          </button>
        </div>
      </div>

      {/* REGISTER TABLES */}
      {activeTab !== 'new_cheque' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="relative min-w-[240px] max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search cheque #, issuing bank, or party..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 outline-none"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium">
              Total Recorded: {activeTab === 'receipts' ? filteredReceipts.length : filteredIssues.length} Cheques
            </span>
          </div>

          {activeTab === 'receipts' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="px-3.5 py-2.5">Doc #</th>
                    <th className="px-3.5 py-2.5">Cheque #</th>
                    <th className="px-3.5 py-2.5">Cheque Date</th>
                    <th className="px-3.5 py-2.5">Drawee Bank</th>
                    <th className="px-3.5 py-2.5">Customer Party</th>
                    <th className="px-3.5 py-2.5 text-right">Amount ({curSymbol})</th>
                    <th className="px-3.5 py-2.5 text-center">Status</th>
                    <th className="px-3.5 py-2.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReceipts.map((c) => (
                    <tr key={c.DOCUMENT_NO} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 font-mono text-slate-600">{c.DOCUMENT_NO}</td>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900">{c.CHEQUE_NO}</td>
                      <td className="px-3.5 py-2.5 text-slate-600">{c.CHEQUE_DATE}</td>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">{c.BANK_NAME}</td>
                      <td className="px-3.5 py-2.5 text-slate-800">{c.NAME}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-900">
                        {erpStorage.formatMoney(c.AMOUNT)}
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            c.CHEQUE_STATUS === 'Cleared'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {c.CHEQUE_STATUS === 'Cleared' ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Clock className="w-3 h-3 text-amber-600" />
                          )}
                          <span>{c.CHEQUE_STATUS}</span>
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        {c.CHEQUE_STATUS !== 'Cleared' ? (
                          <button
                            onClick={() => openClearReceiptModal(c)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold shadow-xs cursor-pointer"
                          >
                            Deposit & Clear
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-mono">
                            Cleared: {c.CHEQUE_CLEAR_DATE} ({c.VOUCHER_SEQ})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="px-3.5 py-2.5">Doc #</th>
                    <th className="px-3.5 py-2.5">Cheque #</th>
                    <th className="px-3.5 py-2.5">Cheque Date</th>
                    <th className="px-3.5 py-2.5">Our Bank</th>
                    <th className="px-3.5 py-2.5">Supplier / Payee</th>
                    <th className="px-3.5 py-2.5 text-right">Amount ({curSymbol})</th>
                    <th className="px-3.5 py-2.5 text-center">Status</th>
                    <th className="px-3.5 py-2.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredIssues.map((c) => (
                    <tr key={c.DOCUMENT_NO} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 font-mono text-slate-600">{c.DOCUMENT_NO}</td>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900">{c.CHEQUE_NO}</td>
                      <td className="px-3.5 py-2.5 text-slate-600">{c.CHEQUE_DATE}</td>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">{c.BANK_NAME}</td>
                      <td className="px-3.5 py-2.5 text-slate-800">{c.NAME}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-900">
                        {erpStorage.formatMoney(c.AMOUNT)}
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            c.CHEQUE_STATUS === 'Cleared'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}
                        >
                          {c.CHEQUE_STATUS === 'Cleared' ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Clock className="w-3 h-3 text-indigo-600" />
                          )}
                          <span>{c.CHEQUE_STATUS}</span>
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        {c.CHEQUE_STATUS !== 'Cleared' ? (
                          <button
                            onClick={() => openClearIssueModal(c)}
                            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[10px] font-bold shadow-xs cursor-pointer"
                          >
                            Mark Cleared
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-mono">
                            Cleared: {c.CHEQUE_CLEAR_DATE} ({c.VOUCHER_SEQ})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* NEW CHEQUE FORM */}
      {activeTab === 'new_cheque' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4 text-xs max-w-xl mx-auto">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h2 className="font-bold text-sm text-slate-900">Record New Cheque Transaction</h2>
            <button
              onClick={() => setActiveTab('receipts')}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSaveCheque} className="space-y-3.5">
            {minEntryDate && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 text-xs font-semibold text-amber-800">
                <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>
                  Back-date entry restricted: Cheque date cannot be earlier than{' '}
                  <strong className="font-mono">{minEntryDate}</strong>.
                </span>
              </div>
            )}
            {formError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs font-semibold text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cheque Nature</label>
                <select
                  value={chequeType}
                  onChange={(e) => {
                    const newType = e.target.value as 'Received' | 'Issued';
                    setChequeType(newType);
                    const defaultParty = state.chartOfAccounts.find(
                      (a) => a.MasterCode === (newType === 'Received' ? '01-002' : '02-001')
                    );
                    if (defaultParty) setPartyCode(defaultParty.AccountCode);
                  }}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white font-bold outline-none"
                >
                  <option value="Received">Received from Customer (Inward)</option>
                  <option value="Issued">Issued to Supplier (Outward)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cheque Number *</label>
                <input
                  type="text"
                  required
                  value={chequeNo}
                  onChange={(e) => setChequeNo(e.target.value)}
                  placeholder="e.g. 781920"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cheque Date</label>
                <input
                  type="date"
                  required
                  min={minEntryDate || undefined}
                  value={chequeDate}
                  onChange={(e) => {
                    setFormError(null);
                    setChequeDate(e.target.value);
                  }}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bank Account #</label>
                <input
                  type="text"
                  value={bankAccountNo}
                  onChange={(e) => setBankAccountNo(e.target.value)}
                  placeholder="Account No on Cheque"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Bank Name *</label>
              <input
                type="text"
                required
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. National Commercial Bank, Main Branch"
                className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {chequeType === 'Received' ? 'Customer Party *' : 'Supplier Party *'}
                </label>
                <AccountSearchCombobox
                  accounts={state.chartOfAccounts}
                  masterCodePrefix={chequeType === 'Received' ? '01-002' : '02-001'}
                  value={partyCode}
                  onChange={(acc) => setPartyCode(acc.AccountCode)}
                  placeholder={chequeType === 'Received' ? 'Search Customer by Code or Name...' : 'Search Supplier by Code or Name...'}
                  showBalance={true}
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cheque Amount ({curSymbol}) *</label>
                <div className="relative flex items-center">
                  <span className="absolute left-2.5 text-xs font-bold text-slate-500 pointer-events-none select-none font-mono">
                    {curSymbol}
                  </span>
                  <input
                    type="number"
                    required
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                    className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded font-bold font-mono outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Remarks / Reference</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Invoice reference or notes..."
                className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab('receipts')}
                className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold shadow-xs cursor-pointer"
              >
                Save Cheque & Post Voucher
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CLEARING MODAL */}
      {clearingModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="font-bold text-sm text-slate-900">
                Confirm Cheque Clearance & Bank Ledger Posting
              </h3>
              <button onClick={() => setClearingModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1 font-medium text-slate-700">
              <div>Cheque No: <span className="font-mono font-bold text-slate-900">{selectedReceipt?.CHEQUE_NO || selectedIssue?.CHEQUE_NO}</span></div>
              <div>Amount: <span className="font-mono font-bold text-emerald-700">{erpStorage.formatMoney(selectedReceipt?.AMOUNT || selectedIssue?.AMOUNT || 0)}</span></div>
              <div>Party: <span className="font-bold text-slate-900">{selectedReceipt?.NAME || selectedIssue?.NAME}</span></div>
            </div>

            {selectedReceipt && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Deposit To Bank Account</label>
                <select
                  value={depositBankCode}
                  onChange={(e) => setDepositBankCode(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white font-medium outline-none"
                >
                  {state.chartOfAccounts
                    .filter((a) => a.AccountCategory === 'Bank' && a.LevelNo === 3)
                    .map((b) => (
                      <option key={b.AccountCode} value={b.AccountCode}>
                        {b.AccountName} ({b.AccountCode})
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Clearance Date</label>
              <input
                type="date"
                required
                min={minEntryDate || undefined}
                value={clearDate}
                onChange={(e) => {
                  setClearError(null);
                  setClearDate(e.target.value);
                }}
                className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
              />
              {clearError && (
                <div className="mt-2 p-2 bg-rose-50 border border-rose-200 rounded text-[11px] font-semibold text-rose-800 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>{clearError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                onClick={() => setClearingModalOpen(false)}
                className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmClear}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold shadow-xs cursor-pointer"
              >
                Post Clearing Voucher
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
