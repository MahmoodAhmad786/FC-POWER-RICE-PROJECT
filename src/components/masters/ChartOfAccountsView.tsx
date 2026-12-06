import React, { useState, useEffect } from 'react';
import {
  FolderTree,
  Plus,
  Search,
  RefreshCw,
  X,
  Sparkles,
  Layers,
  ChevronRight,
  Info,
} from 'lucide-react';
import { ChartAccount, TAccountClass } from '../../types/erp';
import { erpStorage, ERPState } from '../../services/storageService';
import {
  ACCOUNT_CLASSES,
  ACCOUNT_CATEGORIES,
  ACCOUNT_CATEGORY_META,
  getAccountTypeClass,
  suggestLevel1Code,
  suggestLevel2Code,
  suggestLevel3Code,
  parseAccountCode,
  formatWithHyphens,
} from '../../utils/coaHelpers';

interface COAProps {
  state: ERPState;
}

export const ChartOfAccountsView: React.FC<COAProps> = ({ state }) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAccountType, setSelectedAccountType] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedLevel, setSelectedLevel] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<ChartAccount | null>(null);

  // Modal hierarchy state
  const [modalLevel, setModalLevel] = useState<1 | 2 | 3>(3);
  const [modalAccountType, setModalAccountType] = useState<TAccountClass>('Assets A');
  const [selectedL1Code, setSelectedL1Code] = useState<string>('');
  const [selectedL2Code, setSelectedL2Code] = useState<string>('');
  const [codeMode, setCodeMode] = useState<'9digit' | 'hyphenated'>('9digit');
  const [suggestionNote, setSuggestionNote] = useState<string>('');

  // Form state
  const [formData, setFormData] = useState<Partial<ChartAccount>>({
    AccountCode: '',
    AccountName: '',
    AccountCategory: 'Assets',
    AccountType: 'Assets A',
    BSPL: 'B',
    LevelNo: 3,
    MasterCode: '',
    OpeningDr: 0,
    OpeningCr: 0,
    CreditLimit: 0,
    Salesman: '',
    Phone: '',
    SaleTaxNo: '',
    Remarks: '',
  });

  // Available Level 1 & Level 2 accounts for parent selection
  const level1Accounts = state.chartOfAccounts.filter((acc) => acc.LevelNo === 1);
  const level2Accounts = state.chartOfAccounts.filter((acc) => acc.LevelNo === 2);

  // Recalculate auto-suggested account code based on hierarchy selections
  const updateSuggestedCode = (
    lvl: 1 | 2 | 3,
    accType: TAccountClass,
    l1Code: string,
    l2Code: string,
    isManualEdit = false
  ) => {
    let suggested = '';
    let note = '';

    if (lvl === 1) {
      suggested = suggestLevel1Code(accType, state.chartOfAccounts);
      note = `Suggested Level-1 Max ID for ${accType}: ${suggested}`;
    } else if (lvl === 2) {
      const parentL1 = l1Code || (level1Accounts[0]?.AccountCode ?? '01');
      suggested = suggestLevel2Code(parentL1, state.chartOfAccounts);
      const parentName = level1Accounts.find((a) => a.AccountCode === parentL1)?.AccountName || parentL1;
      note = `Suggested Next Group ID under Level-1 [${parentName}]: ${suggested}`;
    } else {
      const parentL2 = l2Code || (level2Accounts[0]?.AccountCode ?? '01-001');
      suggested = suggestLevel3Code(parentL2, state.chartOfAccounts);
      const parentName = level2Accounts.find((a) => a.AccountCode === parentL2)?.AccountName || parentL2;
      note = `Suggested Next Ledger ID (Max + 1) under Level-2 [${parentName}]: ${suggested}`;
    }

    setSuggestionNote(note);

    if (!isManualEdit) {
      const finalCode = codeMode === 'hyphenated' ? formatWithHyphens(suggested) : suggested;
      setFormData((prev) => ({
        ...prev,
        AccountCode: finalCode,
      }));
    }
  };

  // Open Add Account modal with clean defaults
  const handleOpenAdd = () => {
    setEditingAccount(null);
    const defaultL1 = level1Accounts[0]?.AccountCode || '01';
    const defaultL2 = level2Accounts[0]?.AccountCode || '01-001';
    const defaultType: TAccountClass = 'Assets A';

    setModalLevel(3);
    setModalAccountType(defaultType);
    setSelectedL1Code(defaultL1);
    setSelectedL2Code(defaultL2);

    const initialCode = suggestLevel3Code(defaultL2, state.chartOfAccounts);
    const parentL2Obj = level2Accounts.find((a) => a.AccountCode === defaultL2);
    const initialType = parentL2Obj ? getAccountTypeClass(parentL2Obj) : defaultType;

    setFormData({
      AccountCode: initialCode,
      AccountName: '',
      AccountCategory: 'Assets',
      AccountType: initialType,
      BSPL: 'B',
      LevelNo: 3,
      MasterCode: defaultL2,
      OpeningDr: 0,
      OpeningCr: 0,
      CreditLimit: 25000,
      Salesman: '',
      Phone: '',
      SaleTaxNo: '',
      Remarks: '',
      Active: '1',
    });

    const parentName = parentL2Obj?.AccountName || defaultL2;
    setSuggestionNote(`Suggested Next Ledger ID (Max + 1) under Level-2 [${parentName}]: ${initialCode}`);
    setIsModalOpen(true);
  };

  // Open Edit Account modal
  const handleOpenEdit = (acc: ChartAccount) => {
    setEditingAccount(acc);
    const accType = getAccountTypeClass(acc);
    setModalLevel(acc.LevelNo);
    setModalAccountType(accType);
    setSelectedL1Code(acc.LevelNo === 2 ? acc.MasterCode || '' : '');
    setSelectedL2Code(acc.LevelNo === 3 ? acc.MasterCode || '' : '');
    setSuggestionNote(`Editing Account: ${acc.AccountCode}`);
    setFormData({
      ...acc,
      AccountType: accType,
    });
    setIsModalOpen(true);
  };

  // Level selector in modal handler
  const handleLevelChange = (newLevel: 1 | 2 | 3) => {
    setModalLevel(newLevel);

    if (newLevel === 1) {
      const code = suggestLevel1Code(modalAccountType, state.chartOfAccounts);
      setSuggestionNote(`Suggested Level-1 Max ID for ${modalAccountType}: ${code}`);
      setFormData((prev) => ({
        ...prev,
        LevelNo: 1,
        MasterCode: '',
        AccountCode: codeMode === 'hyphenated' ? formatWithHyphens(code) : code,
        AccountType: modalAccountType,
        BSPL: modalAccountType === 'Revenue R' || modalAccountType === 'Expenses E' ? 'P' : 'B',
      }));
    } else if (newLevel === 2) {
      const targetL1 = selectedL1Code || level1Accounts[0]?.AccountCode || '01';
      setSelectedL1Code(targetL1);
      const parentAcc = level1Accounts.find((a) => a.AccountCode === targetL1);
      const inheritedType = parentAcc ? getAccountTypeClass(parentAcc) : modalAccountType;
      setModalAccountType(inheritedType);

      const code = suggestLevel2Code(targetL1, state.chartOfAccounts);
      const parentName = parentAcc?.AccountName || targetL1;
      setSuggestionNote(`Suggested Next Group ID under Level-1 [${parentName}]: ${code}`);

      setFormData((prev) => ({
        ...prev,
        LevelNo: 2,
        MasterCode: targetL1,
        AccountCode: codeMode === 'hyphenated' ? formatWithHyphens(code) : code,
        AccountType: inheritedType,
        BSPL: inheritedType === 'Revenue R' || inheritedType === 'Expenses E' ? 'P' : 'B',
      }));
    } else {
      const targetL2 = selectedL2Code || level2Accounts[0]?.AccountCode || '01-001';
      setSelectedL2Code(targetL2);
      const parentAcc = level2Accounts.find((a) => a.AccountCode === targetL2);
      const inheritedType = parentAcc ? getAccountTypeClass(parentAcc) : modalAccountType;
      setModalAccountType(inheritedType);

      const code = suggestLevel3Code(targetL2, state.chartOfAccounts);
      const parentName = parentAcc?.AccountName || targetL2;
      setSuggestionNote(`Suggested Next Ledger ID (Max + 1) under Level-2 [${parentName}]: ${code}`);

      setFormData((prev) => ({
        ...prev,
        LevelNo: 3,
        MasterCode: targetL2,
        AccountCode: codeMode === 'hyphenated' ? formatWithHyphens(code) : code,
        AccountType: inheritedType,
        BSPL: inheritedType === 'Revenue R' || inheritedType === 'Expenses E' ? 'P' : 'B',
      }));
    }
  };

  // Level 1 Parent change (for Level 2)
  const handleL1Change = (l1Code: string) => {
    setSelectedL1Code(l1Code);
    const parentAcc = level1Accounts.find((a) => a.AccountCode === l1Code);
    const inheritedType = parentAcc ? getAccountTypeClass(parentAcc) : modalAccountType;
    setModalAccountType(inheritedType);

    const code = suggestLevel2Code(l1Code, state.chartOfAccounts);
    const parentName = parentAcc?.AccountName || l1Code;
    setSuggestionNote(`Suggested Next Group ID under Level-1 [${parentName}]: ${code}`);

    setFormData((prev) => ({
      ...prev,
      MasterCode: l1Code,
      AccountCode: codeMode === 'hyphenated' ? formatWithHyphens(code) : code,
      AccountType: inheritedType,
      BSPL: inheritedType === 'Revenue R' || inheritedType === 'Expenses E' ? 'P' : 'B',
    }));
  };

  // Level 2 Parent change (for Level 3)
  const handleL2Change = (l2Code: string) => {
    setSelectedL2Code(l2Code);
    const parentAcc = level2Accounts.find((a) => a.AccountCode === l2Code);
    const inheritedType = parentAcc ? getAccountTypeClass(parentAcc) : modalAccountType;
    setModalAccountType(inheritedType);

    const code = suggestLevel3Code(l2Code, state.chartOfAccounts);
    const parentName = parentAcc?.AccountName || l2Code;
    setSuggestionNote(`Suggested Next Ledger ID (Max + 1) under Level-2 [${parentName}]: ${code}`);

    setFormData((prev) => ({
      ...prev,
      MasterCode: l2Code,
      AccountCode: codeMode === 'hyphenated' ? formatWithHyphens(code) : code,
      AccountType: inheritedType,
      BSPL: inheritedType === 'Revenue R' || inheritedType === 'Expenses E' ? 'P' : 'B',
    }));
  };

  // Account Type change (when on Level 1)
  const handleAccountTypeChange = (newType: TAccountClass) => {
    setModalAccountType(newType);
    if (modalLevel === 1) {
      const code = suggestLevel1Code(newType, state.chartOfAccounts);
      setSuggestionNote(`Suggested Level-1 Max ID for ${newType}: ${code}`);
      setFormData((prev) => ({
        ...prev,
        AccountType: newType,
        AccountCode: codeMode === 'hyphenated' ? formatWithHyphens(code) : code,
        BSPL: newType === 'Revenue R' || newType === 'Expenses E' ? 'P' : 'B',
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        AccountType: newType,
        BSPL: newType === 'Revenue R' || newType === 'Expenses E' ? 'P' : 'B',
      }));
    }
  };

  // Re-generate ID button click
  const handleRegenerateId = () => {
    updateSuggestedCode(modalLevel, modalAccountType, selectedL1Code, selectedL2Code, false);
  };

  // Save account
  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.AccountCode || !formData.AccountName) {
      alert('Please fill in Account Code and Account Name');
      return;
    }

    const accType = formData.AccountType || modalAccountType;

    const accountToSave: ChartAccount = {
      AccountCode: formData.AccountCode.trim(),
      AccountName: formData.AccountName.trim(),
      AccountCategory: formData.AccountCategory as any,
      AccountType: accType as any,
      BSPL: formData.BSPL as any,
      LevelNo: Number(modalLevel) as 1 | 2 | 3,
      MasterCode: formData.MasterCode || undefined,
      OpeningDr: Number(formData.OpeningDr) || 0,
      OpeningCr: Number(formData.OpeningCr) || 0,
      TotalDebit: Number(formData.OpeningDr) || 0,
      TotalCredit: Number(formData.OpeningCr) || 0,
      CreditLimit: Number(formData.CreditLimit) || 0,
      Salesman: formData.Salesman || '',
      Phone: formData.Phone || '',
      SaleTaxNo: formData.SaleTaxNo || '',
      Remarks: formData.Remarks || '',
      Active: '1',
    };

    erpStorage.saveChartAccount(accountToSave);
    setIsModalOpen(false);
  };

  // Filter accounts
  const filteredAccounts = state.chartOfAccounts.filter((acc) => {
    const accType = getAccountTypeClass(acc);

    const matchesSearch =
      acc.AccountCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      acc.AccountName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (acc.Salesman && acc.Salesman.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesType =
      selectedAccountType === 'ALL' || accType === selectedAccountType;

    const matchesLevel =
      selectedLevel === 'ALL' || String(acc.LevelNo) === selectedLevel;

    const matchesCategory =
      selectedCategory === 'ALL' ||
      acc.AccountCategory === selectedCategory ||
      (selectedCategory === 'Assets' && acc.AccountCategory === 'Asset');

    return matchesSearch && matchesType && matchesLevel && matchesCategory;
  });

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <FolderTree className="w-5 h-5 text-indigo-600" />
            <h1 className="text-lg font-bold text-slate-900">
              Chart of Accounts (Level 1: 010000000, Level 2: 010010000, Level 3: 010010001)
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Account Types: Assets (A), Liabilities (L), Capital (C), Revenue (R), Expenses (E) • 9 Categories: Cash, Bank, Customer, Vendor, Director, Payroll, Other, Inventory, Assets
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Account</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Search */}
        <div className="relative min-w-[220px] flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by code, title, or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs">
          {/* Account Type Filter */}
          <span className="text-slate-500 font-medium">Type:</span>
          <div className="flex items-center gap-1 overflow-x-auto">
            <button
              onClick={() => setSelectedAccountType('ALL')}
              className={`px-2 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                selectedAccountType === 'ALL'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Types
            </button>
            {ACCOUNT_CLASSES.map((cls) => (
              <button
                key={cls.id}
                onClick={() => setSelectedAccountType(cls.id)}
                className={`px-2 py-1 rounded text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  selectedAccountType === cls.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cls.id}
              </button>
            ))}
          </div>

          <span className="text-slate-300">|</span>

          {/* Account Category Filter */}
          <span className="text-slate-500 font-medium">Category:</span>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="border border-slate-300 rounded px-2 py-1 bg-white text-xs outline-none font-semibold text-slate-700"
          >
            <option value="ALL">All Categories</option>
            {ACCOUNT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <span className="text-slate-300">|</span>

          {/* Level Filter */}
          <span className="text-slate-500 font-medium">Level:</span>
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="border border-slate-300 rounded px-2 py-1 bg-white text-xs outline-none"
          >
            <option value="ALL">All Levels</option>
            <option value="1">Level 1 (Major Class)</option>
            <option value="2">Level 2 (Group)</option>
            <option value="3">Level 3 (Postable Ledger)</option>
          </select>
        </div>
      </div>

      {/* Accounts Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-3.5 py-2.5">Account Code</th>
                <th className="px-3.5 py-2.5">Account Title</th>
                <th className="px-3.5 py-2.5">AccountType</th>
                <th className="px-3.5 py-2.5">Level</th>
                <th className="px-3.5 py-2.5">Category</th>
                <th className="px-3.5 py-2.5">Statement</th>
                <th className="px-3.5 py-2.5 text-right">Credit Limit</th>
                <th className="px-3.5 py-2.5 text-right">Current Balance</th>
                <th className="px-3.5 py-2.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAccounts.map((acc) => {
                const liveBalance = erpStorage.getAccountBalance(acc.AccountCode);
                const isLevel1 = acc.LevelNo === 1;
                const isLevel2 = acc.LevelNo === 2;
                const accType = getAccountTypeClass(acc);
                const classMeta = ACCOUNT_CLASSES.find((c) => c.id === accType);

                return (
                  <tr
                    key={acc.AccountCode}
                    className={`hover:bg-slate-50 transition-colors ${
                      isLevel1
                        ? 'bg-slate-100/70 font-bold'
                        : isLevel2
                        ? 'bg-slate-50/40 font-semibold'
                        : ''
                    }`}
                  >
                    {/* Account Code */}
                    <td className="px-3.5 py-2.5 font-mono">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[11px] ${
                          isLevel1
                            ? 'bg-slate-800 text-white font-bold'
                            : isLevel2
                            ? 'bg-indigo-100 text-indigo-800 font-semibold'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {acc.AccountCode}
                      </span>
                    </td>

                    {/* Account Title */}
                    <td className="px-3.5 py-2.5">
                      <div
                        style={{
                          paddingLeft: isLevel1 ? '0' : isLevel2 ? '1rem' : '2rem',
                        }}
                      >
                        <span className="text-slate-900">{acc.AccountName}</span>
                        {acc.Salesman && (
                          <span className="ml-2 text-[10px] text-slate-500 font-normal">
                            (Rep: {acc.Salesman})
                          </span>
                        )}
                        {acc.Remarks && (
                          <span className="block text-[10px] text-slate-400 font-normal">
                            {acc.Remarks}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* AccountType Column: Assets A, Liabilities L, Capital C, Revenue R, Expenses E */}
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          classMeta?.color || 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {accType}
                      </span>
                    </td>

                    {/* Level */}
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          isLevel1
                            ? 'bg-purple-100 text-purple-800'
                            : isLevel2
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        L{acc.LevelNo}
                      </span>
                    </td>

                    {/* Category */}
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      {(() => {
                        const meta = ACCOUNT_CATEGORY_META[acc.AccountCategory] || {
                          bg: 'bg-slate-100',
                          text: 'text-slate-700',
                          border: 'border-slate-200',
                        };
                        return (
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${meta.bg} ${meta.text} ${meta.border}`}
                          >
                            {acc.AccountCategory}
                          </span>
                        );
                      })()}
                    </td>

                    {/* Statement */}
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className="text-[11px] text-slate-500">
                        {acc.BSPL === 'B' ? 'Balance Sheet' : 'Profit & Loss'}
                      </span>
                    </td>

                    {/* Credit Limit */}
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                      {acc.CreditLimit ? erpStorage.formatMoney(acc.CreditLimit) : '-'}
                    </td>

                    {/* Current Balance */}
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold">
                      <span
                        className={
                          liveBalance >= 0 ? 'text-slate-900' : 'text-rose-600'
                        }
                      >
                        {erpStorage.formatMoney(liveBalance)}
                      </span>
                    </td>

                    {/* Action */}
                    <td className="px-3.5 py-2.5 text-center">
                      <button
                        onClick={() => handleOpenEdit(acc)}
                        className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Account Modal with Hierarchical Auto-Suggestion */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderTree className="w-4 h-4 text-indigo-400" />
                <h3 className="font-bold text-sm">
                  {editingAccount
                    ? `Edit Account: ${editingAccount.AccountCode}`
                    : `New Account (Level-${modalLevel})`}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs max-h-[85vh] overflow-y-auto">
              {/* Level Selector Tabs */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Select Account Level *</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleLevelChange(1)}
                    className={`py-2 px-3 rounded-lg border text-left transition-all cursor-pointer ${
                      modalLevel === 1
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 font-bold ring-1 ring-indigo-500'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="text-xs">Level 1 (Major Class)</div>
                    <div className="text-[10px] text-slate-500 font-mono mt-0.5">e.g. 010000000</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLevelChange(2)}
                    className={`py-2 px-3 rounded-lg border text-left transition-all cursor-pointer ${
                      modalLevel === 2
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 font-bold ring-1 ring-indigo-500'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="text-xs">Level 2 (Group Header)</div>
                    <div className="text-[10px] text-slate-500 font-mono mt-0.5">e.g. 010010000</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLevelChange(3)}
                    className={`py-2 px-3 rounded-lg border text-left transition-all cursor-pointer ${
                      modalLevel === 3
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 font-bold ring-1 ring-indigo-500'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="text-xs">Level 3 (Postable Ledger)</div>
                    <div className="text-[10px] text-slate-500 font-mono mt-0.5">e.g. 010010001</div>
                  </button>
                </div>
              </div>

              {/* LEVEL-SPECIFIC HIERARCHY SELECTORS */}

              {/* Case 1: Level 1 - Select Account Type */}
              {modalLevel === 1 && (
                <div className="p-3 bg-indigo-50/40 border border-indigo-100 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-indigo-900 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Account Type (Level 1 Major Head) *</span>
                    </label>
                    <span className="text-[10px] text-indigo-600 font-medium">Auto-suggests 010000000 format</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {ACCOUNT_CLASSES.map((cls) => (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => handleAccountTypeChange(cls.id)}
                        className={`py-2 px-1.5 rounded-lg border text-center transition-all cursor-pointer ${
                          modalAccountType === cls.id
                            ? 'border-indigo-600 bg-indigo-600 text-white font-bold shadow-xs'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="text-[11px] font-semibold">{cls.id}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Case 2: Level 2 - Select First Level Account */}
              {modalLevel === 2 && (
                <div className="p-3 bg-blue-50/40 border border-blue-100 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-blue-900 flex items-center gap-1">
                      <ChevronRight className="w-3.5 h-3.5 text-blue-600" />
                      <span>Select First Level Account (Level-1 Parent) *</span>
                    </label>
                    <span className="text-[10px] text-blue-600 font-medium">Suggests next ID like 010010000</span>
                  </div>
                  <select
                    value={selectedL1Code}
                    onChange={(e) => handleL1Change(e.target.value)}
                    className="w-full px-3 py-2 border border-blue-200 rounded-lg bg-white font-semibold text-slate-800 outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    {level1Accounts.map((l1) => {
                      const l1Type = getAccountTypeClass(l1);
                      return (
                        <option key={l1.AccountCode} value={l1.AccountCode}>
                          {l1.AccountCode} - {l1.AccountName} ({l1Type})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Case 3: Level 3 - Select Second Level Account */}
              {modalLevel === 3 && (
                <div className="p-3 bg-purple-50/40 border border-purple-100 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-purple-900 flex items-center gap-1">
                      <ChevronRight className="w-3.5 h-3.5 text-purple-600" />
                      <span>Select Second Level Account (Level-2 Parent) *</span>
                    </label>
                    <span className="text-[10px] text-purple-600 font-medium">Suggests max no of this level account</span>
                  </div>
                  <select
                    value={selectedL2Code}
                    onChange={(e) => handleL2Change(e.target.value)}
                    className="w-full px-3 py-2 border border-purple-200 rounded-lg bg-white font-semibold text-slate-800 outline-none focus:ring-1 focus:ring-purple-500"
                  >
                    {level2Accounts.map((l2) => {
                      const l2Type = getAccountTypeClass(l2);
                      return (
                        <option key={l2.AccountCode} value={l2.AccountCode}>
                          {l2.AccountCode} - {l2.AccountName} ({l2Type})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Account Code & Auto-Suggestion Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">Account ID / Code *</label>
                    <button
                      type="button"
                      onClick={handleRegenerateId}
                      className="text-[10px] text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1 cursor-pointer"
                      title="Regenerate suggested code based on parent and level"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Auto-Generate Max ID</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      required
                      value={formData.AccountCode}
                      onChange={(e) => setFormData({ ...formData, AccountCode: e.target.value })}
                      placeholder={
                        modalLevel === 1 ? '010000000' : modalLevel === 2 ? '010010000' : '010010001'
                      }
                      className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono font-bold text-slate-900 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                </div>

                {/* Account Type Display / Override */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">AccountType *</label>
                  <select
                    value={formData.AccountType}
                    onChange={(e) => handleAccountTypeChange(e.target.value as TAccountClass)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white font-medium outline-none"
                  >
                    {ACCOUNT_CLASSES.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.id}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dynamic suggestion status message */}
              {suggestionNote && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-600">
                  <Info className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span className="font-mono text-slate-700">{suggestionNote}</span>
                </div>
              )}

              {/* Account Title / Name */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Account Title / Name *</label>
                <input
                  type="text"
                  required
                  value={formData.AccountName}
                  onChange={(e) => setFormData({ ...formData, AccountName: e.target.value })}
                  placeholder={
                    modalLevel === 1
                      ? 'e.g. ASSETS'
                      : modalLevel === 2
                      ? 'e.g. Current Assets / Cash Balances'
                      : 'e.g. Walk-In Retail Customer / Main Store Cash'
                  }
                  className="w-full px-3 py-1.5 border border-slate-300 rounded focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                />
              </div>

              {/* Category, Statement, and Parent Code */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category *</label>
                  <select
                    value={formData.AccountCategory}
                    onChange={(e) => {
                      const cat = e.target.value;
                      const meta = ACCOUNT_CATEGORY_META[cat];
                      setFormData({
                        ...formData,
                        AccountCategory: cat,
                        BSPL: meta ? meta.defaultBSPL : formData.BSPL || 'B',
                      });
                    }}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white outline-none text-xs font-semibold"
                  >
                    {ACCOUNT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Financial Report</label>
                  <select
                    value={formData.BSPL}
                    onChange={(e) => setFormData({ ...formData, BSPL: e.target.value as 'B' | 'P' })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white outline-none text-xs"
                  >
                    <option value="B">Balance Sheet</option>
                    <option value="P">Profit & Loss</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Parent Code</label>
                  <input
                    type="text"
                    value={formData.MasterCode || ''}
                    onChange={(e) => setFormData({ ...formData, MasterCode: e.target.value })}
                    placeholder={modalLevel === 1 ? 'None (Root)' : 'e.g. 010010000'}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono outline-none text-xs bg-slate-50"
                  />
                </div>
              </div>

              {/* Extra details for postable accounts (Level 3) */}
              {modalLevel === 3 && (
                <>
                  <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Credit Limit ({curSymbol})</label>
                      <div className="relative flex items-center">
                        <span className="absolute left-2.5 text-xs font-bold text-slate-500 pointer-events-none select-none font-mono">
                          {curSymbol}
                        </span>
                        <input
                          type="number"
                          value={formData.CreditLimit || 0}
                          onChange={(e) =>
                            setFormData({ ...formData, CreditLimit: parseFloat(e.target.value) || 0 })
                          }
                          className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded font-mono outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Assigned Salesman</label>
                      <input
                        type="text"
                        value={formData.Salesman || ''}
                        onChange={(e) => setFormData({ ...formData, Salesman: e.target.value })}
                        placeholder="e.g. Alex Turner"
                        className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Phone / Mobile</label>
                      <input
                        type="text"
                        value={formData.Phone || ''}
                        onChange={(e) => setFormData({ ...formData, Phone: e.target.value })}
                        placeholder="e.g. 555-0122"
                        className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Sales Tax No (GST/VAT)</label>
                      <input
                        type="text"
                        value={formData.SaleTaxNo || ''}
                        onChange={(e) => setFormData({ ...formData, SaleTaxNo: e.target.value })}
                        placeholder="e.g. STR-99211"
                        className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Remarks */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Remarks / Notes</label>
                <input
                  type="text"
                  value={formData.Remarks || ''}
                  onChange={(e) => setFormData({ ...formData, Remarks: e.target.value })}
                  placeholder="Optional description or reference notes"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
                />
              </div>

              {/* Modal Actions */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                <div className="text-[11px] text-slate-500 font-mono">
                  Level {modalLevel} • Type: {formData.AccountType || modalAccountType}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-semibold shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <span>Save Account</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
