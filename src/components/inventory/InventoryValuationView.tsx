import React, { useState, useEffect } from 'react';
import {
  Boxes,
  TrendingUp,
  AlertTriangle,
  ArrowRightLeft,
  Plus,
  CheckCircle2,
  Warehouse,
  FileSpreadsheet,
  AlertCircle,
  Lock,
  Printer,
} from 'lucide-react';
import { erpStorage, ERPState } from '../../services/storageService';
import { ItemInformation, SAHeader, VoucherRow } from '../../types/erp';
import { ItemSearchCombobox } from '../common/ItemSearchCombobox';
import { UniversalPrintModal } from '../common/UniversalPrintModal';
import { FormPrintSelector } from '../common/FormPrintSelector';
import { PrintDocumentOptions, PrintLanguage, PrintPaperFormat } from '../../services/printService';
import {
  FormPrintPreference,
  buildInventoryFormPrintOptions,
  getFormPrintPreference,
  normalizeStockAdjustment,
  saveFormPrintPreference,
} from '../../services/inventoryPrintTemplates';

interface InventoryValuationProps {
  state: ERPState;
  initialTab?: 'valuation' | 'adjustments' | 'new_adjustment';
}

export const InventoryValuationView: React.FC<InventoryValuationProps> = ({
  state,
  initialTab = 'valuation',
}) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  const [activeTab, setActiveTab] = useState<'valuation' | 'adjustments' | 'new_adjustment'>(
    initialTab
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const minEntryDate = erpStorage.getMinAllowedEntryDate(state.currentUser);
  const clampEntryDate = (d: string) => (minEntryDate && (!d || d < minEntryDate) ? minEntryDate : d);

  const [stadPrintPref, setStadPrintPref] = useState<FormPrintPreference>(() =>
    getFormPrintPreference('STAD')
  );
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printOptions, setPrintOptions] = useState<PrintDocumentOptions | null>(null);

  // New Stock Adjustment Form
  const [adjDate, setAdjDate] = useState(() =>
    clampEntryDate(new Date().toISOString().split('T')[0])
  );
  const [formError, setFormError] = useState<string | null>(null);
  const nextAdjNo = erpStorage.getNextDocNo('STAD', adjDate);
  const [adjItemCode, setAdjItemCode] = useState(state.items[0]?.ItemCode || 'ITM-001');
  const [adjLocation, setAdjLocation] = useState(state.locations[0]?.LOCATIONID || 'WH-01');
  const [adjType, setAdjType] = useState<'Addition' | 'Deduction'>('Deduction');
  const [adjQty, setAdjQty] = useState<number>(1);
  const [adjReason, setAdjReason] = useState('Damaged during retail shelf display');
  const [editingDocNo, setEditingDocNo] = useState<string | null>(null);

  const handlePrintStockAdjustment = (sa: SAHeader) => {
    const normalized = normalizeStockAdjustment(sa, state);
    const opts = buildInventoryFormPrintOptions(
      normalized,
      state,
      stadPrintPref.paperFormat,
      stadPrintPref.language
    );
    setPrintOptions(opts);
    setPrintModalOpen(true);
  };

  const handleModalPrefChange = (paperFormat: PrintPaperFormat, language: PrintLanguage) => {
    const next = { paperFormat, language };
    saveFormPrintPreference('STAD', next);
    setStadPrintPref(next);
  };

  useEffect(() => {
    if (minEntryDate && adjDate < minEntryDate) {
      setAdjDate(minEntryDate);
    }
  }, [minEntryDate, adjDate]);

  useEffect(() => {
    const draft = erpStorage.getEditingDraft();
    if (draft && draft.type === 'STKA') {
      setEditingDocNo(draft.docNo || null);
      if (draft.data?.date) setAdjDate(clampEntryDate(draft.data.date));
      if (draft.data?.itemCode) setAdjItemCode(draft.data.itemCode);
      if (draft.data?.qty) setAdjQty(draft.data.qty);
      if (draft.data?.reason) setAdjReason(draft.data.reason);
      if (draft.data?.type) setAdjType(draft.data.type);
      setActiveTab('new_adjustment');
    }
  }, []);

  const selectedItem = state.items.find((i) => i.ItemCode === adjItemCode);

  // Totals
  const totalCostValuation = state.items.reduce((sum, i) => sum + i.CurrentStock * i.PurchaseRate, 0);
  const totalRetailValuation = state.items.reduce((sum, i) => sum + i.CurrentStock * i.SaleRate, 0);
  const potentialProfit = totalRetailValuation - totalCostValuation;
  const marginPct = totalRetailValuation > 0 ? (potentialProfit / totalRetailValuation) * 100 : 0;

  const lowStockItems = state.items.filter((i) => i.ReorderLevel && i.CurrentStock <= i.ReorderLevel);

  const handlePostAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedItem) return;

    const dateCheck = erpStorage.validateEntryDate(adjDate, 'Stock Adjustment');
    if (!dateCheck.valid) {
      setFormError(dateCheck.message || 'Back-date entry is restricted.');
      return;
    }

    const adjDocNo = editingDocNo || nextAdjNo;
    const signedQty = adjType === 'Addition' ? Math.abs(adjQty) : -Math.abs(adjQty);

    const newSa: SAHeader = {
      Documentno: adjDocNo,
      DocumentDate: adjDate,
      Remarks: adjReason,
      Status: '1',
      Locationid: adjLocation,
      VoucherID: adjDocNo,
      items: [
        {
          Documentno: adjDocNo,
          SeqNo: 1,
          ItemCode: selectedItem.ItemCode,
          ItemName: selectedItem.ItemName,
          Quantity: signedQty,
          MeasuringUnit: selectedItem.MeasuringUnit || 'PCS',
          UnitCost: selectedItem.PurchaseRate,
          AdjustmentType: adjType === 'Addition' ? 'Surplus' : 'Damage',
        },
      ],
    };

    erpStorage.postStockAdjustment(newSa);
    erpStorage.clearEditingDraft();
    setEditingDocNo(null);
    setActiveTab('adjustments');
    handlePrintStockAdjustment(newSa);
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Boxes className="w-5 h-5 text-indigo-600" />
            <h1 className="text-lg font-bold text-slate-900">
              Inventory Valuation & Perpetual Stock Adjustments
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            SQL Anywhere 11 weighted average / cost valuation with automatic shrinkage ledger posting
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setActiveTab('valuation')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer transition-colors ${
                activeTab === 'valuation'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Stock Valuation Sheet
            </button>
            <button
              onClick={() => setActiveTab('adjustments')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer transition-colors ${
                activeTab === 'adjustments'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Adjustments Register ({state.stockAdjustments.length})
            </button>
            <button
              onClick={() => setActiveTab('new_adjustment')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer transition-colors ${
                activeTab === 'new_adjustment'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              + Stock Adjustment
            </button>
          </div>
        </div>
      </div>

      {/* Form-Wise Print Format Selector Bar for Stock Adjustment */}
      <div className="bg-white px-4 py-2.5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">
          Stock Adjustment (STAD) Report Print Options:
        </span>
        <FormPrintSelector
          formCode="STAD"
          value={stadPrintPref}
          onChange={setStadPrintPref}
          label="STAD Print"
          compact
        />
      </div>

      {/* METRICS ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total Stock at Cost (Valuation)
          </span>
          <div className="text-lg font-bold text-slate-900 font-mono">
            {erpStorage.formatMoney(totalCostValuation)}
          </div>
          <p className="text-[10px] text-slate-400">Merchandise inventory asset on Balance Sheet</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total Potential Retail Value
          </span>
          <div className="text-lg font-bold text-emerald-700 font-mono">
            {erpStorage.formatMoney(totalRetailValuation)}
          </div>
          <p className="text-[10px] text-slate-400">At standard retail price list</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Unrealized Gross Margin
          </span>
          <div className="text-lg font-bold text-indigo-700 font-mono">
            {erpStorage.formatMoney(potentialProfit)} ({marginPct.toFixed(1)}%)
          </div>
          <p className="text-[10px] text-slate-400">Gross markup on present inventory holdings</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Low Stock Alerts
          </span>
          <div className="text-lg font-bold text-amber-600 font-mono flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            <span>{lowStockItems.length} Products Low</span>
          </div>
          <p className="text-[10px] text-slate-400">Below minimum reorder threshold</p>
        </div>
      </div>

      {/* TAB 1: VALUATION SHEET */}
      {activeTab === 'valuation' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-900">Perpetual Stock Valuation Register</h2>
            <span className="text-xs text-slate-500">Method: Weighted Average / Standard Cost</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-3.5 py-2.5">Item Code</th>
                  <th className="px-3.5 py-2.5">Product Title</th>
                  <th className="px-3.5 py-2.5">Warehouse</th>
                  <th className="px-3.5 py-2.5 text-right">In-Stock Qty</th>
                  <th className="px-3.5 py-2.5 text-right">Cost Rate ({curSymbol})</th>
                  <th className="px-3.5 py-2.5 text-right">Valuation at Cost ({curSymbol})</th>
                  <th className="px-3.5 py-2.5 text-right">Retail Rate ({curSymbol})</th>
                  <th className="px-3.5 py-2.5 text-right">Retail Value ({curSymbol})</th>
                  <th className="px-3.5 py-2.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.items.map((it) => {
                  const costVal = it.CurrentStock * it.PurchaseRate;
                  const retVal = it.CurrentStock * it.SaleRate;
                  const isLow = it.ReorderLevel && it.CurrentStock <= it.ReorderLevel;

                  return (
                    <tr key={it.ItemCode} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900">{it.ItemCode}</td>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">
                        {it.ItemName}
                        <span className="text-[10px] text-slate-400 font-normal ml-1">({it.category})</span>
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-600">{it.LocationID}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-900">
                        {it.CurrentStock} {it.MeasuringUnit}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                        {erpStorage.formatMoney(it.PurchaseRate)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-indigo-900">
                        {erpStorage.formatMoney(costVal)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                        {erpStorage.formatMoney(it.SaleRate)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-emerald-800">
                        {erpStorage.formatMoney(retVal)}
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        {isLow ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                            Reorder (Min: {it.ReorderLevel})
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800">
                            Optimal
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: STOCK ADJUSTMENTS HISTORY REGISTER */}
      {activeTab === 'adjustments' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-purple-600" />
                <span>Stock Adjustment Vouchers Register (saller.SAHeader)</span>
              </h2>
              <p className="text-xs text-slate-500">
                Print individual Stock Adjustment notes in A4, A5, or Thermal 80mm (English or اردو)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('new_adjustment')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer flex items-center gap-1.5 shadow-xs self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Stock Adjustment</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-3.5 py-2.5">Doc #</th>
                  <th className="px-3.5 py-2.5">Date</th>
                  <th className="px-3.5 py-2.5">Warehouse</th>
                  <th className="px-3.5 py-2.5">Item / Remarks</th>
                  <th className="px-3.5 py-2.5 text-right">Net Qty</th>
                  <th className="px-3.5 py-2.5 text-right">Cost Value ({curSymbol})</th>
                  <th className="px-3.5 py-2.5 text-center">Status</th>
                  <th className="px-3.5 py-2.5 text-center">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.stockAdjustments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                      No stock adjustments recorded yet.
                    </td>
                  </tr>
                ) : (
                  state.stockAdjustments.map((sa) => {
                    const totalQty = (sa.items || []).reduce((s, it) => s + (it.Quantity || 0), 0);
                    const totalVal = (sa.items || []).reduce(
                      (s, it) => s + Math.abs((it.Quantity || 0) * (it.UnitCost || 0)),
                      0
                    );
                    const itemSummary = (sa.items || [])
                      .map((it) => `${it.ItemName} (${it.Quantity > 0 ? `+${it.Quantity}` : it.Quantity})`)
                      .join(', ');

                    return (
                      <tr key={sa.Documentno} className="hover:bg-slate-50 transition-colors">
                        <td className="px-3.5 py-2.5 font-mono font-bold text-purple-700">
                          {sa.Documentno}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">{sa.DocumentDate}</td>
                        <td className="px-3.5 py-2.5 font-mono text-slate-700">{sa.Locationid}</td>
                        <td className="px-3.5 py-2.5 text-slate-800">
                          <div className="font-semibold">{itemSummary || 'Inventory Adjustment'}</div>
                          {sa.Remarks && <div className="text-[11px] text-slate-500">{sa.Remarks}</div>}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 text-right font-mono font-bold ${
                            totalQty >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {totalQty > 0 ? `+${totalQty}` : totalQty}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-900">
                          {erpStorage.formatMoney(totalVal)}
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>{sa.Status === '1' ? 'Posted' : 'Draft'}</span>
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => handlePrintStockAdjustment(sa)}
                            className="p-1.5 rounded hover:bg-purple-50 text-slate-600 hover:text-purple-700 transition cursor-pointer"
                            title={`Print Stock Adjustment (${stadPrintPref.paperFormat} · ${stadPrintPref.language === 'ur' ? 'اردو' : 'EN'})`}
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: STOCK ADJUSTMENT FORM */}
      {activeTab === 'new_adjustment' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4 text-xs max-w-2xl mx-auto">
          {editingDocNo && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg flex items-center justify-between gap-3 text-xs text-amber-900 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-amber-200 text-amber-900 font-bold rounded text-[10px]">
                  EDITING UN-POSTED STOCK ADJUSTMENT
                </span>
                <span>
                  You are editing un-posted adjustment <strong>#{editingDocNo}</strong>. System stock voucher was purged. Make adjustments and post to re-commit.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  erpStorage.clearEditingDraft();
                  setEditingDocNo(null);
                  setActiveTab('valuation');
                }}
                className="text-amber-800 hover:text-amber-950 font-semibold underline text-xs cursor-pointer"
              >
                Discard Edits
              </button>
            </div>
          )}
          <div className="pb-3 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-sm text-slate-900">Physical Stock Adjustment Entry</h2>
              <p className="text-[11px] text-slate-500">
                Corrects physical stock count discrepancies, damaged goods, theft or found inventory
              </p>
            </div>
            <span className="font-mono font-bold bg-indigo-50 text-indigo-800 px-2 py-0.5 rounded border border-indigo-200">
              {editingDocNo || nextAdjNo}
            </span>
          </div>

          <form onSubmit={handlePostAdjustment} className="space-y-4">
            {minEntryDate && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 text-xs font-semibold text-amber-800">
                <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>
                  Back-date entry restricted: Adjustment date cannot be earlier than{' '}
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Adjustment Date *</label>
                <input
                  type="date"
                  required
                  min={minEntryDate || undefined}
                  value={adjDate}
                  onChange={(e) => {
                    setFormError(null);
                    setAdjDate(e.target.value);
                  }}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white font-mono outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Adjustment Type *</label>
                <select
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value as 'Addition' | 'Deduction')}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white font-bold outline-none"
                >
                  <option value="Deduction">Deduction (Damage / Spoilage / Lost / Theft)</option>
                  <option value="Addition">Addition (Found Stock / Physical Surplus Count)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Warehouse *</label>
                <select
                  value={adjLocation}
                  onChange={(e) => setAdjLocation(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white outline-none"
                >
                  {state.locations.map((l) => (
                    <option key={l.LOCATIONID} value={l.LOCATIONID}>
                      {l.LOCATIONID} - {l.DESCRIPTION}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Select Item to Adjust *</label>
              <ItemSearchCombobox
                items={state.items}
                value={adjItemCode}
                onChange={(it) => setAdjItemCode(it.ItemCode)}
                rateType="purchase"
                showStock={true}
                placeholder="Search item by code, name, or category..."
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Quantity to Adjust *</label>
                <input
                  type="number"
                  min={1}
                  value={adjQty}
                  onChange={(e) => setAdjQty(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded font-bold outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cost Impact Value</label>
                <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded font-mono font-bold text-slate-800">
                  {selectedItem ? erpStorage.formatMoney(selectedItem.PurchaseRate * adjQty) : '$0.00'}
                </div>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reason / Narration *</label>
              <input
                type="text"
                required
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="e.g. Broken in transit or missing during monthly audit"
                className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
              />
            </div>

            <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-lg text-indigo-900 space-y-1">
              <span className="font-bold">Automated Ledger Integration:</span>
              <p className="text-[11px] text-indigo-800">
                This adjustment will automatically post a balanced journal voucher debiting/crediting{' '}
                <strong>Inventory Shrinkage (04-001-0004)</strong> and updating the Balance Sheet Merchandise Inventory asset.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab('valuation')}
                className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold shadow-xs cursor-pointer"
              >
                Post Stock Adjustment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Universal Print Modal (A4 / A5 / Thermal + English / Urdu) */}
      <UniversalPrintModal
        isOpen={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        options={printOptions}
        onPreferenceChange={handleModalPrefChange}
      />
    </div>
  );
};
