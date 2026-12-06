import React, { useState, useMemo } from 'react';
import {
  Tag,
  DollarSign,
  Plus,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Calendar,
  Layers,
  Edit2,
  Trash2,
  Percent,
  TrendingUp,
  Package,
  ArrowRight,
  Check,
  X,
  FileText,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { PricePolicyHeader, PricePolicyDetail, ItemInformation } from '../../types/erp';
import { MasterEntityTabsHeader } from './MasterEntityTabsHeader';

interface PricePolicyViewProps {
  state: ERPState;
  onNavigate?: (tab: string) => void;
}

export const PricePolicyView: React.FC<PricePolicyViewProps> = ({ state, onNavigate }) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  const minEntryDate = erpStorage.getMinAllowedEntryDate(state.currentUser);
  const clampEntryDate = (d: string) => (minEntryDate && (!d || d < minEntryDate) ? minEntryDate : d);
  const [formError, setFormError] = useState<string | null>(null);

  // Selected policy
  const [selectedPolicyDoc, setSelectedPolicyDoc] = useState<string>(
    state.pricePolicies[0]?.DOCUMENT_NO || ''
  );

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Modal State for New / Edit Policy
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<PricePolicyHeader | null>(null);

  // Form State
  const [formDocNo, setFormDocNo] = useState('');
  const [formNarration, setFormNarration] = useState('');
  const [formEffectedDate, setFormEffectedDate] = useState('');
  const [formApproved, setFormApproved] = useState<'1' | '0'>('1');
  const [formItems, setFormItems] = useState<
    Array<{
      ItemCode: string;
      ItemName: string;
      category?: string;
      PurchaseRate: number;
      BaseSaleRate: number;
      PolicyRate: number;
    }>
  >([]);

  // Active Policy Detail
  const activePolicy = useMemo(() => {
    return state.pricePolicies.find((p) => p.DOCUMENT_NO === selectedPolicyDoc) || state.pricePolicies[0];
  }, [state.pricePolicies, selectedPolicyDoc]);

  // Open Create Policy
  const handleOpenCreate = () => {
    const nextNum = state.pricePolicies.length + 1;
    const docNo = `PP-0${nextNum}`;
    const today = new Date().toISOString().split('T')[0];

    // Seed items from current catalog
    const initialLines = state.items.map((i) => ({
      ItemCode: i.ItemCode,
      ItemName: i.ItemName,
      category: i.category,
      PurchaseRate: i.PurchaseRate,
      BaseSaleRate: i.SaleRate,
      PolicyRate: i.SaleRate,
    }));

    setEditingPolicy(null);
    setFormError(null);
    setFormDocNo(docNo);
    setFormNarration('Wholesale & Preferred Distributor Price Policy');
    setFormEffectedDate(clampEntryDate(today));
    setFormApproved('1');
    setFormItems(initialLines);
    setIsModalOpen(true);
  };

  // Open Edit Policy
  const handleOpenEdit = (policy: PricePolicyHeader) => {
    setEditingPolicy(policy);
    setFormError(null);
    setFormDocNo(policy.DOCUMENT_NO);
    setFormNarration(policy.NARRATION);
    setFormEffectedDate(policy.EFFECTED_DATE);
    setFormApproved(policy.APPROVED);

    const mappedLines = state.items.map((i) => {
      const match = policy.items?.find((pi) => pi.ITEMCODE === i.ItemCode);
      return {
        ItemCode: i.ItemCode,
        ItemName: i.ItemName,
        category: i.category,
        PurchaseRate: i.PurchaseRate,
        BaseSaleRate: i.SaleRate,
        PolicyRate: match ? match.RATE : i.SaleRate,
      };
    });

    setFormItems(mappedLines);
    setIsModalOpen(true);
  };

  // Apply batch adjustment percentage to all form items
  const handleBatchAdjust = (pct: number, mode: 'markup_cost' | 'discount_sale') => {
    setFormItems((prev) =>
      prev.map((item) => {
        let newRate = item.PolicyRate;
        if (mode === 'markup_cost') {
          newRate = Math.round(item.PurchaseRate * (1 + pct / 100) * 100) / 100;
        } else {
          newRate = Math.round(item.BaseSaleRate * (1 - pct / 100) * 100) / 100;
        }
        return {
          ...item,
          PolicyRate: Math.max(0, newRate),
        };
      })
    );
  };

  // Save Policy
  const handleSavePolicy = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const dateCheck = erpStorage.validateEntryDate(formEffectedDate, 'Price Policy');
    if (!dateCheck.valid) {
      setFormError(dateCheck.message || 'Back-date entry is restricted.');
      return;
    }
    if (!formDocNo.trim() || !formNarration.trim()) {
      setFormError('Please fill Document No and Description.');
      return;
    }

    const details: PricePolicyDetail[] = formItems.map((item, idx) => ({
      DOCUMENT_NO: formDocNo,
      SEQ_NO: idx + 1,
      ITEMCODE: item.ItemCode,
      ITEMNAME: item.ItemName,
      RATE: Number(item.PolicyRate) || 0,
    }));

    const policyToSave: PricePolicyHeader = {
      DOCUMENT_NO: formDocNo,
      DOCUMENT_DATE: editingPolicy?.DOCUMENT_DATE || new Date().toISOString().split('T')[0],
      NARRATION: formNarration,
      EFFECTED_DATE: formEffectedDate || new Date().toISOString().split('T')[0],
      APPROVED: formApproved,
      USER_CODE: editingPolicy?.USER_CODE || 'ADMIN',
      items: details,
    };

    erpStorage.savePricePolicy(policyToSave);
    setSelectedPolicyDoc(formDocNo);
    setIsModalOpen(false);
  };

  // Delete Policy
  const handleDeletePolicy = (docNo: string) => {
    if (state.pricePolicies.length <= 1) {
      alert('System requires at least one active price policy.');
      return;
    }
    if (!confirm(`Are you sure you want to delete policy ${docNo}?`)) return;
    erpStorage.deletePricePolicy(docNo);
    setSelectedPolicyDoc(state.pricePolicies[0]?.DOCUMENT_NO || '');
  };

  // Filtered pricing matrix for active policy
  const matrixItems = useMemo(() => {
    return state.items.filter((item) => {
      const matchesSearch =
        item.ItemCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.ItemName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCat = categoryFilter === 'ALL' || item.category === categoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [state.items, searchTerm, categoryFilter]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Master Entities Directory Header (Separate Identity in List) */}
      <MasterEntityTabsHeader
        currentTab="price_policy"
        state={state}
        onNavigate={onNavigate}
      />

      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-purple-100 text-purple-800 border border-purple-200">
              [PRC]
            </span>
            <div className="p-1.5 rounded-lg bg-purple-50 text-purple-700">
              <Tag className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Price Policy Management (saller.PRICE_POLICY_HEADER & DETAIL)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Dynamic pricing schedules, wholesale margin controls, and customer classification rate matrices
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 text-[11px] block">Total Pricing Schedules</span>
          <span className="text-xl font-extrabold text-purple-700">{state.pricePolicies.length}</span>
          <span className="text-[10px] text-slate-400 block mt-0.5">Defined Policy Tiers</span>
        </div>
        <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 text-[11px] block">Active Counter Policy</span>
          <span className="text-xl font-extrabold text-emerald-700 font-mono">
            {activePolicy?.DOCUMENT_NO || 'PP-01'}
          </span>
          <span className="text-[10px] text-slate-400 block mt-0.5">
            Effective {activePolicy?.EFFECTED_DATE || '2025-07-01'}
          </span>
        </div>
        <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 text-[11px] block">Catalog Items Covered</span>
          <span className="text-xl font-extrabold text-blue-700">{state.items.length}</span>
          <span className="text-[10px] text-slate-400 block mt-0.5">100% SKU Coverage</span>
        </div>
        <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 text-[11px] block">Policy Status</span>
          <span className="text-xl font-extrabold text-indigo-700">
            {activePolicy?.APPROVED === '1' ? 'Enforced' : 'Draft'}
          </span>
          <span className="text-[10px] text-slate-400 block mt-0.5">Live at Counter Checkout</span>
        </div>
      </div>

      {/* Policy Selector & Control Ribbon */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <span className="text-xs font-bold text-slate-600 uppercase tracking-wider shrink-0">
            Policies:
          </span>
          {state.pricePolicies.map((p) => {
            const isSelected = p.DOCUMENT_NO === activePolicy?.DOCUMENT_NO;
            return (
              <button
                key={p.DOCUMENT_NO}
                onClick={() => setSelectedPolicyDoc(p.DOCUMENT_NO)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{p.DOCUMENT_NO}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                    isSelected ? 'bg-purple-700 text-purple-100' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {p.APPROVED === '1' ? 'Active' : 'Draft'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto">
          {activePolicy && (
            <button
              onClick={() => handleOpenEdit(activePolicy)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition-colors cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Schedule</span>
            </button>
          )}

          <button
            onClick={handleOpenCreate}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Price Policy</span>
          </button>
        </div>
      </div>

      {/* Selected Policy Overview Header Card */}
      {activePolicy && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono font-extrabold text-sm text-purple-700">
                {activePolicy.DOCUMENT_NO}
              </span>
              <span className="font-bold text-slate-900 text-sm">{activePolicy.NARRATION}</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                {activePolicy.APPROVED === '1' ? 'Approved & Enforced' : 'Pending Review'}
              </span>
            </div>
            <div className="flex items-center gap-4 text-slate-500 text-[11px]">
              <span>Effective Date: <strong>{activePolicy.EFFECTED_DATE}</strong></span>
              <span>•</span>
              <span>Author / Authorized By: <strong>{activePolicy.USER_CODE}</strong></span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleDeletePolicy(activePolicy.DOCUMENT_NO)}
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
              title="Delete this policy"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Rate Matrix Filter & Search */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search SKU or Item Name in Rate Matrix..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 focus:ring-1 focus:ring-purple-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-500 font-medium">Category:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-1 border border-slate-300 rounded bg-white outline-none font-medium"
          >
            <option value="ALL">All Categories</option>
            {state.categories.map((c) => (
              <option key={c.CATEGORYID} value={c.DESCRIPTION}>
                {c.DESCRIPTION}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Price Policy Rate Matrix Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
            Item Price Policy Rate Matrix ({activePolicy?.DOCUMENT_NO})
          </h3>
          <span className="text-xs text-slate-500 font-medium">
            {matrixItems.length} items shown
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-3.5 py-2.5 w-24">Item Code</th>
                <th className="px-3.5 py-2.5">Product Name</th>
                <th className="px-3.5 py-2.5 w-36">Category</th>
                <th className="px-3.5 py-2.5 text-right w-28">Cost Rate ({curSymbol})</th>
                <th className="px-3.5 py-2.5 text-right w-32">Standard Sale ({curSymbol})</th>
                <th className="px-3.5 py-2.5 text-right w-32">Policy Rate ({curSymbol})</th>
                <th className="px-3.5 py-2.5 text-right w-28">Margin %</th>
                <th className="px-3.5 py-2.5 text-center w-28">Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {matrixItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No items match the filter criteria.
                  </td>
                </tr>
              ) : (
                matrixItems.map((item) => {
                  const match = activePolicy?.items?.find((pi) => pi.ITEMCODE === item.ItemCode);
                  const effectivePolicyRate = match ? match.RATE : item.SaleRate;
                  const marginPct =
                    item.PurchaseRate > 0
                      ? Math.round(((effectivePolicyRate - item.PurchaseRate) / item.PurchaseRate) * 100)
                      : 0;
                  const diffFromBase = effectivePolicyRate - item.SaleRate;

                  return (
                    <tr key={item.ItemCode} className="hover:bg-slate-50 transition-colors">
                      <td className="px-3.5 py-2.5 font-mono font-bold text-slate-700">
                        {item.ItemCode}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className="font-semibold text-slate-900">{item.ItemName}</span>
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 font-medium">
                        {item.category || 'General'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                        {erpStorage.formatMoney(item.PurchaseRate)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-slate-500">
                        {erpStorage.formatMoney(item.SaleRate)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-purple-700">
                        {erpStorage.formatMoney(effectivePolicyRate)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono">
                        <span
                          className={`font-semibold ${
                            marginPct >= 20
                              ? 'text-emerald-700'
                              : marginPct > 0
                              ? 'text-blue-700'
                              : 'text-rose-600'
                          }`}
                        >
                          {marginPct > 0 ? `+${marginPct}%` : `${marginPct}%`}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        {diffFromBase === 0 ? (
                          <span className="text-[10px] text-slate-400 font-medium">Standard</span>
                        ) : diffFromBase > 0 ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-emerald-50 text-emerald-800">
                            +{erpStorage.formatMoney(diffFromBase)}
                          </span>
                        ) : (
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-amber-50 text-amber-800">
                            {erpStorage.formatMoney(diffFromBase)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Policy Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-4xl p-5 text-xs space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {editingPolicy ? `Edit Price Policy: ${editingPolicy.DOCUMENT_NO}` : 'Create New Price Policy'}
                </h3>
                <p className="text-slate-500 text-[11px]">
                  Specify document header details and item pricing schedule
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePolicy} className="space-y-4">
              {minEntryDate && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 text-xs font-semibold text-amber-800">
                  <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>
                    Back-date entry restricted: Effective date cannot be earlier than{' '}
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
              {/* Header Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Document No</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingPolicy}
                    value={formDocNo}
                    onChange={(e) => setFormDocNo(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono outline-none disabled:bg-slate-200"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Policy Description / Tier</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Wholesale B2B Tier 1, Festive Discount 10%..."
                    value={formNarration}
                    onChange={(e) => setFormNarration(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none font-medium"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Effective Date</label>
                  <input
                    type="date"
                    required
                    min={minEntryDate || undefined}
                    value={formEffectedDate}
                    onChange={(e) => {
                      setFormError(null);
                      setFormEffectedDate(e.target.value);
                    }}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono outline-none bg-white"
                  />
                </div>
              </div>

              {/* Batch Rates Adjustment Quick Bar */}
              <div className="bg-purple-50/60 border border-purple-200 p-3 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-purple-900">
                  <TrendingUp className="w-4 h-4 text-purple-600" />
                  <span>Quick Batch Adjustment:</span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleBatchAdjust(15, 'markup_cost')}
                    className="px-2.5 py-1 bg-white hover:bg-purple-100 text-purple-900 border border-purple-200 rounded font-semibold transition-colors cursor-pointer"
                  >
                    Cost + 15% Markup
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBatchAdjust(25, 'markup_cost')}
                    className="px-2.5 py-1 bg-white hover:bg-purple-100 text-purple-900 border border-purple-200 rounded font-semibold transition-colors cursor-pointer"
                  >
                    Cost + 25% Markup
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBatchAdjust(10, 'discount_sale')}
                    className="px-2.5 py-1 bg-white hover:bg-purple-100 text-purple-900 border border-purple-200 rounded font-semibold transition-colors cursor-pointer"
                  >
                    Retail - 10% Wholesale
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBatchAdjust(5, 'discount_sale')}
                    className="px-2.5 py-1 bg-white hover:bg-purple-100 text-purple-900 border border-purple-200 rounded font-semibold transition-colors cursor-pointer"
                  >
                    Retail - 5% Bulk Tier
                  </button>
                </div>
              </div>

              {/* Editable Rate Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[360px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 sticky top-0 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 w-24">Item Code</th>
                      <th className="px-3 py-2">Item Name</th>
                      <th className="px-3 py-2 text-right w-24">Cost Rate</th>
                      <th className="px-3 py-2 text-right w-28">Standard Sale</th>
                      <th className="px-3 py-2 text-right w-36">Policy Rate ({curSymbol})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {formItems.map((item, idx) => (
                      <tr key={item.ItemCode} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-bold text-slate-700">{item.ItemCode}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{item.ItemName}</td>
                        <td className="px-3 py-2 text-right font-mono text-slate-500">
                          {erpStorage.formatMoney(item.PurchaseRate)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-500">
                          {erpStorage.formatMoney(item.BaseSaleRate)}
                        </td>
                        <td className="px-3 py-1 text-right">
                          <input
                            type="number"
                            step="any"
                            value={item.PolicyRate}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              setFormItems((prev) => {
                                const copy = [...prev];
                                copy[idx].PolicyRate = val;
                                return copy;
                              });
                            }}
                            className="w-28 px-2 py-1 text-right border border-purple-300 rounded font-mono font-bold text-purple-900 bg-purple-50/50 outline-none focus:ring-1 focus:ring-purple-600"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Modal Action Buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <div className="flex items-center gap-2">
                  <label className="text-slate-600 font-semibold">Policy Status:</label>
                  <select
                    value={formApproved}
                    onChange={(e) => setFormApproved(e.target.value as '1' | '0')}
                    className="px-2 py-1 border border-slate-300 rounded bg-white font-medium"
                  >
                    <option value="1">Approved & Enforced</option>
                    <option value="0">Draft Only</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded font-bold shadow-xs cursor-pointer"
                  >
                    Save Price Policy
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
