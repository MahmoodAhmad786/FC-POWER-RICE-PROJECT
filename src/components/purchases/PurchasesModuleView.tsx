import React, { useState, useEffect, useRef } from 'react';
import {
  Truck,
  Plus,
  Trash2,
  FileText,
  Printer,
  CheckCircle2,
  Receipt,
  RotateCcw,
  Building,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { erpStorage, ERPState } from '../../services/storageService';
import { PurchaseHeader, PurchaseDetail, PrHeader, PrDetail } from '../../types/erp';
import { ItemSearchCombobox } from '../common/ItemSearchCombobox';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';
import { UniversalPrintModal } from '../common/UniversalPrintModal';
import { FormPrintSelector } from '../common/FormPrintSelector';
import { PrintDocumentOptions, PrintLanguage, PrintPaperFormat } from '../../services/printService';
import {
  FormPrintPreference,
  InventoryFormCode,
  buildInventoryFormPrintOptions,
  getFormPrintPreference,
  normalizePurchaseBill,
  normalizePurchaseReturn,
  saveFormPrintPreference,
} from '../../services/inventoryPrintTemplates';

interface PurchasesModuleProps {
  state: ERPState;
  initialTab?: 'invoices' | 'new_invoice' | 'returns' | 'new_return';
  onNavigate?: (tab: string) => void;
}

export const PurchasesModuleView: React.FC<PurchasesModuleProps> = ({ state, initialTab, onNavigate }) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  const isTaxEnabled = state.company?.TaxEnabled !== false;
  const companyTaxRate = isTaxEnabled ? (state.company?.DefaultTaxRate ?? 17) : 0;
  const [activeTab, setActiveTab] = useState<'invoices' | 'new_invoice' | 'returns' | 'new_return'>(
    initialTab || 'invoices'
  );

  const minEntryDate = erpStorage.getMinAllowedEntryDate(state.currentUser);
  const clampEntryDate = (d: string) => (minEntryDate && (!d || d < minEntryDate) ? minEntryDate : d);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setFormError(null);
  }, [activeTab]);

  useEffect(() => {
    if (initialTab && initialTab !== activeTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const [pinvPrintPref, setPinvPrintPref] = useState<FormPrintPreference>(() =>
    getFormPrintPreference('PINV')
  );
  const [prtnPrintPref, setPrtnPrintPref] = useState<FormPrintPreference>(() =>
    getFormPrintPreference('PRTN')
  );
  const [activePrintFormCode, setActivePrintFormCode] = useState<InventoryFormCode>('PINV');
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printOptions, setPrintOptions] = useState<PrintDocumentOptions | null>(null);

  const handlePrintPurchaseBill = (bill: PurchaseHeader) => {
    const normalized = normalizePurchaseBill(bill, state);
    const opts = buildInventoryFormPrintOptions(
      normalized,
      state,
      pinvPrintPref.paperFormat,
      pinvPrintPref.language
    );
    setActivePrintFormCode('PINV');
    setPrintOptions(opts);
    setPrintModalOpen(true);
  };

  const handlePrintPurchaseReturn = (pr: PrHeader) => {
    const normalized = normalizePurchaseReturn(pr, state);
    const opts = buildInventoryFormPrintOptions(
      normalized,
      state,
      prtnPrintPref.paperFormat,
      prtnPrintPref.language
    );
    setActivePrintFormCode('PRTN');
    setPrintOptions(opts);
    setPrintModalOpen(true);
  };

  const handleModalPrintPrefChange = (paperFormat: PrintPaperFormat, language: PrintLanguage) => {
    const next = { paperFormat, language };
    saveFormPrintPreference(activePrintFormCode, next);
    if (activePrintFormCode === 'PINV') {
      setPinvPrintPref(next);
    } else if (activePrintFormCode === 'PRTN') {
      setPrtnPrintPref(next);
    }
  };

  // New Purchase Bill State
  const [billDate, setBillDate] = useState(() =>
    clampEntryDate(new Date().toISOString().split('T')[0])
  );
  const nextBillNo = erpStorage.getNextDocNo('PINV', billDate);
  const [purchaseType, setPurchaseType] = useState<'Cash' | 'Credit'>('Credit');
  const [supplierCode, setSupplierCode] = useState(
    state.chartOfAccounts.find((a) => a.MasterCode === '02-001')?.AccountCode || '02-001-0001'
  );
  const [locationId, setLocationId] = useState(state.locations[0]?.LOCATIONID || 'WH-01');
  const [costCenter, setCostCenter] = useState<string>(
    state.costCentres[0]?.GROUPCODE || state.costCentres[0]?.GroupCode || 'CC-01'
  );
  const [freight, setFreight] = useState<number>(0);
  const [supplierBillNo, setSupplierBillNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [editingDocNo, setEditingDocNo] = useState<string | null>(null);

  useEffect(() => {
    const draft = erpStorage.getEditingDraft();
    if (!draft) return;
    if (draft.type === 'PINV' && draft.data) {
      const pur: PurchaseHeader = draft.data;
      setEditingDocNo(pur.PurchaseInvoiceCode || draft.docNo || null);
      if (pur.PurchaseInvoiceDate) setBillDate(pur.PurchaseInvoiceDate);
      if (pur.PurchaseType) setPurchaseType(pur.PurchaseType);
      if (pur.PartyCode) setSupplierCode(pur.PartyCode);
      if (pur.LOCATIONID) setLocationId(pur.LOCATIONID);
      if (pur.GroupCode) setCostCenter(pur.GroupCode);
      if (pur.SupplierBillNo) setSupplierBillNo(pur.SupplierBillNo);
      if (pur.Remarks) setRemarks(pur.Remarks);
      if (Array.isArray(pur.items) && pur.items.length > 0) {
        setLines(pur.items);
      }
      setActiveTab('new_invoice');
    } else if (draft.type === 'PRTN' && draft.data) {
      const ret: PrHeader = draft.data;
      setEditingDocNo(ret.PrNo || draft.docNo || null);
      if (ret.PrDate) setReturnDate(ret.PrDate);
      if (ret.PartyCode) setReturnSupplierCode(ret.PartyCode);
      if (ret.LOCATIONID) setReturnLocationId(ret.LOCATIONID);
      if (ret.GroupCode) setReturnCostCenter(ret.GroupCode);
      if (ret.Remarks) setReturnRemarks(ret.Remarks);
      if (Array.isArray(ret.items) && ret.items.length > 0) {
        setReturnLines(ret.items);
      }
      setActiveTab('new_return');
    }
  }, []);

  const resolveItemTaxRate = (item?: typeof state.items[number]) => {
    if (!isTaxEnabled) return 0;
    if (item && item.taxable === 'N') return 0;
    return companyTaxRate;
  };

  // Line items
  const initialPurItem = state.items[0];
  const initialPurRate = initialPurItem?.PurchaseRate || 80;
  const initialPurTaxRate =
    isTaxEnabled && initialPurItem?.taxable !== 'N' ? companyTaxRate : 0;
  const initialPurBillAmt = initialPurRate * 10;
  const initialPurBillTax = (initialPurBillAmt * initialPurTaxRate) / 100;

  const [lines, setLines] = useState<PurchaseDetail[]>([
    {
      PurchaseInvoiceCode: nextBillNo,
      SeqNo: 1,
      ItemCode: initialPurItem?.ItemCode || 'ITM-001',
      ItemName: initialPurItem?.ItemName || 'Item',
      MeasuringUnit: initialPurItem?.MeasuringUnit || 'PCS',
      Quantity: 10,
      PurchaseRate: initialPurRate,
      Amount: initialPurBillAmt,
      DiscountRate: 0,
      DiscountAmount: 0,
      STRate: initialPurTaxRate,
      SaleTaxAmount: initialPurBillTax,
      TotalAmount: initialPurBillAmt + initialPurBillTax,
      GroupCode: state.costCentres[0]?.GROUPCODE || state.costCentres[0]?.GroupCode || 'CC-01',
    },
  ]);

  const selectedSupplier = state.chartOfAccounts.find((a) => a.AccountCode === supplierCode);
  const supplierBalance = erpStorage.getAccountBalance(supplierCode);

  // Totals
  const grossSubtotal = lines.reduce((sum, l) => sum + l.Amount, 0);
  const totalDiscount = lines.reduce((sum, l) => sum + (l.DiscountAmount || 0), 0);
  const totalTax = isTaxEnabled ? lines.reduce((sum, l) => sum + l.SaleTaxAmount, 0) : 0;
  const netPayable = grossSubtotal - totalDiscount + totalTax + Number(freight || 0);

  // Purchase Return State
  const [returnDate, setReturnDate] = useState(() =>
    clampEntryDate(new Date().toISOString().split('T')[0])
  );
  const nextReturnNo = erpStorage.getNextDocNo('PRTN', returnDate);

  useEffect(() => {
    if (minEntryDate) {
      if (billDate < minEntryDate) setBillDate(minEntryDate);
      if (returnDate < minEntryDate) setReturnDate(minEntryDate);
    }
  }, [minEntryDate, billDate, returnDate]);
  const [returnSupplierCode, setReturnSupplierCode] = useState(
    state.chartOfAccounts.find((a) => a.MasterCode === '02-001')?.AccountCode || '02-001-0001'
  );
  const [returnLocationId, setReturnLocationId] = useState(state.locations[0]?.LOCATIONID || 'WH-01');
  const [returnCostCenter, setReturnCostCenter] = useState<string>(
    state.costCentres[0]?.GROUPCODE || state.costCentres[0]?.GroupCode || 'CC-01'
  );
  const [returnRemarks, setReturnRemarks] = useState('');

  const initialPrAmt = initialPurRate * 2;
  const initialPrTax = (initialPrAmt * initialPurTaxRate) / 100;

  const [returnLines, setReturnLines] = useState<PrDetail[]>([
    {
      PrNo: nextReturnNo,
      SeqNo: 1,
      ItemCode: initialPurItem?.ItemCode || 'ITM-001',
      ItemName: initialPurItem?.ItemName || 'Item',
      MeasuringUnit: initialPurItem?.MeasuringUnit || 'PCS',
      Quantity: 2,
      PurchaseRate: initialPurRate,
      Amount: initialPrAmt,
      DiscountRate: 0,
      DiscountAmount: 0,
      STRate: initialPurTaxRate,
      STAmount: initialPrTax,
      NetAmount: initialPrAmt + initialPrTax,
      GroupCode: state.costCentres[0]?.GROUPCODE || state.costCentres[0]?.GroupCode || 'CC-01',
    },
  ]);

  // Keep active lines synchronized if Company Tax setting changes
  const prevTaxCfgRef = useRef({ enabled: isTaxEnabled, rate: companyTaxRate });
  useEffect(() => {
    const prev = prevTaxCfgRef.current;
    if (prev.enabled === isTaxEnabled && prev.rate === companyTaxRate) return;
    prevTaxCfgRef.current = { enabled: isTaxEnabled, rate: companyTaxRate };

    setLines((prevLines) =>
      prevLines.map((l) => {
        const itm = state.items.find((i) => i.ItemCode === l.ItemCode);
        const nextTaxRate = !isTaxEnabled ? 0 : itm?.taxable === 'N' ? 0 : companyTaxRate;
        const taxableBase = (l.Amount || 0) - (l.DiscountAmount || 0);
        const nextTaxAmt = (taxableBase * nextTaxRate) / 100;
        return {
          ...l,
          STRate: nextTaxRate,
          SaleTaxAmount: nextTaxAmt,
          TotalAmount: taxableBase + nextTaxAmt,
        };
      })
    );

    setReturnLines((prevLines) =>
      prevLines.map((l) => {
        const itm = state.items.find((i) => i.ItemCode === l.ItemCode);
        const nextTaxRate = !isTaxEnabled ? 0 : itm?.taxable === 'N' ? 0 : companyTaxRate;
        const taxableBase = (l.Amount || 0) - (l.DiscountAmount || 0);
        const nextTaxAmt = (taxableBase * nextTaxRate) / 100;
        return {
          ...l,
          STRate: nextTaxRate,
          STAmount: nextTaxAmt,
          NetAmount: taxableBase + nextTaxAmt,
        };
      })
    );
  }, [isTaxEnabled, companyTaxRate, state.items]);

  const selectedReturnSupplier = state.chartOfAccounts.find((a) => a.AccountCode === returnSupplierCode);
  const returnGrossSubtotal = returnLines.reduce((sum, l) => sum + l.Amount, 0);
  const returnTotalTax = isTaxEnabled ? returnLines.reduce((sum, l) => sum + l.STAmount, 0) : 0;
  const returnTotalDiscount = returnLines.reduce((sum, l) => sum + (l.DiscountAmount || 0), 0);
  const returnNetTotal = returnGrossSubtotal - returnTotalDiscount + returnTotalTax;

  const handleItemSelect = (index: number, itemCode: string) => {
    const item = state.items.find((i) => i.ItemCode === itemCode);
    if (!item) return;

    setLines((prev) => {
      const updated = [...prev];
      const qty = updated[index].Quantity;
      const rate = item.PurchaseRate;
      const amount = qty * rate;
      const discRate = updated[index].DiscountRate || 0;
      const discAmt = (amount * discRate) / 100;
      const taxRate = resolveItemTaxRate(item);
      const taxAmt = ((amount - discAmt) * taxRate) / 100;

      updated[index] = {
        ...updated[index],
        ItemCode: item.ItemCode,
        ItemName: item.ItemName,
        MeasuringUnit: item.MeasuringUnit,
        PurchaseRate: rate,
        Amount: amount,
        DiscountAmount: discAmt,
        STRate: taxRate,
        SaleTaxAmount: taxAmt,
        TotalAmount: amount - discAmt + taxAmt,
        GroupCode: costCenter,
      };
      return updated;
    });
  };

  const handleQtyOrRateChange = (
    index: number,
    field: 'Quantity' | 'PurchaseRate' | 'DiscountRate',
    val: number
  ) => {
    setLines((prev) => {
      const updated = [...prev];
      const cur = updated[index];
      const qty = field === 'Quantity' ? Math.max(1, val) : cur.Quantity;
      const rate = field === 'PurchaseRate' ? val : cur.PurchaseRate;
      const discRate = field === 'DiscountRate' ? val : (cur.DiscountRate || 0);
      const amount = qty * rate;
      const discAmt = (amount * discRate) / 100;
      const effTaxRate = isTaxEnabled ? cur.STRate : 0;
      const taxAmt = ((amount - discAmt) * effTaxRate) / 100;

      updated[index] = {
        ...cur,
        Quantity: qty,
        PurchaseRate: rate,
        Amount: amount,
        DiscountRate: discRate,
        DiscountAmount: discAmt,
        STRate: effTaxRate,
        SaleTaxAmount: taxAmt,
        TotalAmount: amount - discAmt + taxAmt,
      };
      return updated;
    });
  };

  const handleAddLine = () => {
    const item = state.items[0];
    if (!item) return;
    const taxRate = resolveItemTaxRate(item);
    const amount = item.PurchaseRate * 5;
    const taxAmt = (amount * taxRate) / 100;
    setLines((prev) => [
      ...prev,
      {
        PurchaseInvoiceCode: nextBillNo,
        SeqNo: prev.length + 1,
        ItemCode: item.ItemCode,
        ItemName: item.ItemName,
        MeasuringUnit: item.MeasuringUnit,
        Quantity: 5,
        PurchaseRate: item.PurchaseRate,
        Amount: amount,
        DiscountRate: 0,
        DiscountAmount: 0,
        STRate: taxRate,
        SaleTaxAmount: taxAmt,
        TotalAmount: amount + taxAmt,
        GroupCode: costCenter,
      },
    ]);
  };

  const handleRemoveLine = (index: number) => {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  const handlePostPurchase = () => {
    setFormError(null);
    const dateCheck = erpStorage.validateEntryDate(billDate, 'Purchase Bill');
    if (!dateCheck.valid) {
      setFormError(dateCheck.message || 'Back-date entry is restricted.');
      return;
    }
    if (lines.length === 0) {
      setFormError('Please add at least one line item.');
      return;
    }

    const billCodeToUse = editingDocNo || nextBillNo;

    const newBill: PurchaseHeader = {
      PurchaseInvoiceCode: billCodeToUse,
      PurchaseInvoiceDate: billDate,
      PartyCode: supplierCode,
      Name: selectedSupplier?.AccountName || 'Supplier',
      PurchaseType: purchaseType,
      TotalAmount: grossSubtotal,
      DiscountAmount: totalDiscount,
      SaleTaxAmount: totalTax,
      NetAmount: netPayable,
      Status: '1',
      Remarks: remarks || `Supplier Bill Ref: ${supplierBillNo}`,
      VoucherType: 'PINV',
      VoucherID: billCodeToUse,
      LOCATIONID: locationId,
      GroupCode: costCenter,
      items: lines.map((l) => ({
        ...l,
        PurchaseInvoiceCode: billCodeToUse,
        GroupCode: costCenter,
        STRate: isTaxEnabled ? l.STRate : 0,
        SaleTaxAmount: isTaxEnabled ? l.SaleTaxAmount : 0,
        TotalAmount: isTaxEnabled ? l.TotalAmount : l.Amount - (l.DiscountAmount || 0),
      })),
    };

    erpStorage.postPurchaseInvoice(newBill);
    erpStorage.clearEditingDraft();
    setEditingDocNo(null);
    setActiveTab('invoices');
    handlePrintPurchaseBill(newBill);
  };

  // Purchase Return Handlers
  const handleItemSelectReturn = (index: number, itemCode: string) => {
    const item = state.items.find((i) => i.ItemCode === itemCode);
    if (!item) return;

    setReturnLines((prev) => {
      const updated = [...prev];
      const qty = updated[index].Quantity;
      const rate = item.PurchaseRate;
      const amount = qty * rate;
      const discRate = updated[index].DiscountRate || 0;
      const discAmt = (amount * discRate) / 100;
      const taxRate = resolveItemTaxRate(item);
      const taxAmt = ((amount - discAmt) * taxRate) / 100;

      updated[index] = {
        ...updated[index],
        ItemCode: item.ItemCode,
        ItemName: item.ItemName,
        MeasuringUnit: item.MeasuringUnit,
        PurchaseRate: rate,
        Amount: amount,
        DiscountAmount: discAmt,
        STRate: taxRate,
        STAmount: taxAmt,
        NetAmount: amount - discAmt + taxAmt,
        GroupCode: returnCostCenter,
      };
      return updated;
    });
  };

  const handleQtyOrRateChangeReturn = (
    index: number,
    field: 'Quantity' | 'PurchaseRate' | 'DiscountRate',
    val: number
  ) => {
    setReturnLines((prev) => {
      const updated = [...prev];
      const cur = updated[index];
      const qty = field === 'Quantity' ? Math.max(1, val) : cur.Quantity;
      const rate = field === 'PurchaseRate' ? val : cur.PurchaseRate;
      const discRate = field === 'DiscountRate' ? val : (cur.DiscountRate || 0);
      const amount = qty * rate;
      const discAmt = (amount * discRate) / 100;
      const effTaxRate = isTaxEnabled ? cur.STRate : 0;
      const taxAmt = ((amount - discAmt) * effTaxRate) / 100;

      updated[index] = {
        ...cur,
        Quantity: qty,
        PurchaseRate: rate,
        Amount: amount,
        DiscountRate: discRate,
        DiscountAmount: discAmt,
        STRate: effTaxRate,
        STAmount: taxAmt,
        NetAmount: amount - discAmt + taxAmt,
      };
      return updated;
    });
  };

  const handleAddReturnLine = () => {
    const item = state.items[0];
    if (!item) return;
    const taxRate = resolveItemTaxRate(item);
    const amount = item.PurchaseRate * 2;
    const taxAmt = (amount * taxRate) / 100;
    setReturnLines((prev) => [
      ...prev,
      {
        PrNo: nextReturnNo,
        SeqNo: prev.length + 1,
        ItemCode: item.ItemCode,
        ItemName: item.ItemName,
        MeasuringUnit: item.MeasuringUnit,
        Quantity: 2,
        PurchaseRate: item.PurchaseRate,
        Amount: amount,
        DiscountRate: 0,
        DiscountAmount: 0,
        STRate: taxRate,
        STAmount: taxAmt,
        NetAmount: amount + taxAmt,
        GroupCode: returnCostCenter,
      },
    ]);
  };

  const handleRemoveReturnLine = (index: number) => {
    if (returnLines.length <= 1) return;
    setReturnLines((prev) => prev.filter((_, i) => i !== index));
  };

  const handlePostReturn = () => {
    setFormError(null);
    const dateCheck = erpStorage.validateEntryDate(returnDate, 'Purchase Return');
    if (!dateCheck.valid) {
      setFormError(dateCheck.message || 'Back-date entry is restricted.');
      return;
    }
    if (returnLines.length === 0) {
      setFormError('Please add at least one line item.');
      return;
    }

    const returnCodeToUse = editingDocNo || nextReturnNo;

    const newPr: PrHeader = {
      PrNo: returnCodeToUse,
      PrDate: returnDate,
      PartyCode: returnSupplierCode,
      Name: selectedReturnSupplier?.AccountName || 'Supplier',
      GrossAmount: returnGrossSubtotal,
      DiscountAmount: returnTotalDiscount,
      SaleTaxAmount: returnTotalTax,
      NetAmount: returnNetTotal,
      Approved: '1',
      Remarks: returnRemarks,
      VoucherType: 'PRTN',
      VoucherID: returnCodeToUse,
      LOCATIONID: returnLocationId,
      GroupCode: returnCostCenter,
      items: returnLines.map((l) => ({
        ...l,
        PrNo: returnCodeToUse,
        GroupCode: returnCostCenter,
        STRate: isTaxEnabled ? l.STRate : 0,
        STAmount: isTaxEnabled ? l.STAmount : 0,
        NetAmount: isTaxEnabled ? l.NetAmount : l.Amount - (l.DiscountAmount || 0),
      })),
    };

    erpStorage.postPurchaseReturn(newPr);
    erpStorage.clearEditingDraft();
    setEditingDocNo(null);
    setActiveTab('returns');
    handlePrintPurchaseReturn(newPr);
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-indigo-600" />
            <h1 className="text-lg font-bold text-slate-900">
              Purchases & Supplier Bills (saller.PurchaseHeader)
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Automated inventory inward restocking, supplier payables tracking, and input tax ledger posting
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('invoices')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              activeTab === 'invoices'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Bills History ({state.purchases.length})
          </button>
          <button
            onClick={() => setActiveTab('new_invoice')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
              activeTab === 'new_invoice'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Supplier Bill</span>
          </button>
          <button
            onClick={() => setActiveTab('returns')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
              activeTab === 'returns'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Purchase Returns ({state.purchaseReturns.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('new_return')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
              activeTab === 'new_return'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Purchase Return</span>
          </button>
        </div>
      </div>

      {/* Form-Wise Print Format Selector Bar */}
      <div className="bg-white px-4 py-2.5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">
          {activeTab === 'returns' || activeTab === 'new_return'
            ? 'Purchase Return (PRTN) Report Print Options:'
            : 'Purchase Bill (PINV) Report Print Options:'}
        </span>
        {activeTab === 'returns' || activeTab === 'new_return' ? (
          <FormPrintSelector
            formCode="PRTN"
            value={prtnPrintPref}
            onChange={setPrtnPrintPref}
            label="PRTN Print"
            compact
          />
        ) : (
          <FormPrintSelector
            formCode="PINV"
            value={pinvPrintPref}
            onChange={setPinvPrintPref}
            label="PINV Print"
            compact
          />
        )}
      </div>

      {/* NEW BILL FORM */}
      {activeTab === 'new_invoice' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-5 text-xs">
          {editingDocNo && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg flex items-center justify-between gap-3 text-xs text-amber-900 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-amber-200 text-amber-900 font-bold rounded text-[10px]">
                  EDITING UN-POSTED PURCHASE BILL
                </span>
                <span>
                  You are editing un-posted bill <strong>#{editingDocNo}</strong>. System GL vouchers were purged and inventory adjusted. Modify details and click &quot;Post Purchase Bill&quot; to re-save.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  erpStorage.clearEditingDraft();
                  setEditingDocNo(null);
                  setActiveTab('invoices');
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
                Back-date entry restricted: Bill date cannot be earlier than{' '}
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
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-slate-900">Bill Document No:</span>
              <span className="font-mono font-bold text-sm bg-indigo-50 text-indigo-800 px-2 py-0.5 rounded border border-indigo-200">
                {editingDocNo || nextBillNo}
              </span>
            </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-500 font-medium">Payment Mode:</span>
                <select
                  value={purchaseType}
                  onChange={(e) => setPurchaseType(e.target.value as 'Cash' | 'Credit')}
                  className="px-2.5 py-1 border border-slate-300 rounded font-bold outline-none"
                >
                  <option value="Credit">Credit (Pay Later)</option>
                  <option value="Cash">Cash (Paid Immediately)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bill Date</label>
                <input
                  type="date"
                  min={minEntryDate || undefined}
                  value={billDate}
                  onChange={(e) => {
                    setFormError(null);
                    setBillDate(e.target.value);
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Supplier Party (A/P) *</label>
                <AccountSearchCombobox
                  accounts={state.chartOfAccounts}
                  masterCodePrefix="02-001"
                  value={supplierCode}
                  onChange={(acc) => setSupplierCode(acc.AccountCode)}
                  placeholder="Search Supplier by Code or Name..."
                  showBalance={true}
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Receiving Warehouse</label>
                <select
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white outline-none font-medium"
                >
                  {state.locations.map((l) => (
                    <option key={l.LOCATIONID} value={l.LOCATIONID}>
                      {l.LOCATIONID} - {l.DESCRIPTION}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  <span className="flex items-center gap-1">
                    <Building className="w-3.5 h-3.5 text-amber-600" />
                    <span>Cost Center *</span>
                  </span>
                </label>
                <select
                  value={costCenter}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCostCenter(val);
                    setLines((prev) => prev.map((l) => ({ ...l, GroupCode: val })));
                  }}
                  className="w-full px-2.5 py-1.5 border border-amber-300 rounded bg-amber-50/50 outline-none font-semibold text-amber-900"
                >
                  {state.costCentres.map((cc) => {
                    const code = cc.GROUPCODE || cc.GroupCode || '';
                    const name = cc.GROUPNAME || cc.GroupName || '';
                    return (
                      <option key={code} value={code}>
                        {code} - {name}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {selectedSupplier && (
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building className="w-4 h-4 text-slate-500 shrink-0" />
                  <div>
                    <span className="font-bold text-slate-900">{selectedSupplier.AccountName}</span> • Current Payable
                    Balance:{' '}
                    <strong className="text-rose-700">
                      {erpStorage.formatMoney(Math.abs(supplierBalance))}
                    </strong>
                  </div>
                </div>
              </div>
            )}

            {/* Line items table */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-slate-800 text-xs">Purchased Items (saller.PurchaseInvoiceDetail)</span>
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Product Row</span>
                </button>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg shadow-2xs">
                <table className="w-full text-left text-xs min-w-[1050px]">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5 w-12 min-w-[48px] text-center">#</th>
                      <th className="px-3 py-2.5 min-w-[290px]">Item / Product</th>
                      <th className="px-3 py-2.5 w-24 min-w-[95px] text-right">Inward Qty</th>
                      <th className="px-3 py-2.5 w-32 min-w-[120px] text-right">Cost Rate ({curSymbol})</th>
                      <th className="px-3 py-2.5 w-32 min-w-[115px] text-right">Amount ({curSymbol})</th>
                      <th className="px-3 py-2.5 w-24 min-w-[85px] text-right">Disc %</th>
                      <th className="px-3 py-2.5 w-28 min-w-[110px] text-right">Disc. Amt ({curSymbol})</th>
                      {isTaxEnabled && <th className="px-3 py-2.5 w-20 min-w-[75px] text-right">Tax %</th>}
                      <th className="px-3 py-2.5 w-32 min-w-[125px] text-right">Total ({curSymbol})</th>
                      <th className="px-3 py-2.5 w-12 min-w-[48px] text-center"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lines.map((line, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-3 py-2 text-center text-slate-400 font-medium">{idx + 1}</td>
                        <td className="px-3 py-2 min-w-[290px]">
                          <ItemSearchCombobox
                            items={state.items}
                            value={line.ItemCode}
                            onChange={(it) => handleItemSelect(idx, it.ItemCode)}
                            compact={true}
                            rateType="purchase"
                            showStock={true}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={1}
                            value={line.Quantity}
                            onChange={(e) =>
                              handleQtyOrRateChange(idx, 'Quantity', parseFloat(e.target.value) || 1)
                            }
                            className="w-full min-w-[80px] px-2.5 py-1.5 border border-slate-300 rounded text-right font-bold font-mono text-sm outline-none bg-white focus:ring-2 focus:ring-indigo-500"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="any"
                            value={line.PurchaseRate}
                            onChange={(e) =>
                              handleQtyOrRateChange(idx, 'PurchaseRate', parseFloat(e.target.value) || 0)
                            }
                            className="w-full min-w-[100px] px-2.5 py-1.5 border border-slate-300 rounded text-right font-mono font-bold text-sm outline-none bg-white focus:ring-2 focus:ring-indigo-500"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-700 font-semibold text-xs">
                          {erpStorage.formatMoney(line.Amount)}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.DiscountRate || 0}
                            onChange={(e) =>
                              handleQtyOrRateChange(idx, 'DiscountRate', parseFloat(e.target.value) || 0)
                            }
                            className="w-full min-w-[72px] px-2.5 py-1.5 border border-slate-300 rounded text-right font-mono text-sm outline-none bg-white focus:ring-2 focus:ring-indigo-500"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-rose-600 font-semibold text-xs">
                          {erpStorage.formatMoney(line.DiscountAmount || 0)}
                        </td>
                        {isTaxEnabled && (
                          <td className="px-3 py-2 text-right font-mono text-slate-700 font-semibold text-xs">
                            {line.STRate}%
                          </td>
                        )}
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 text-sm">
                          {erpStorage.formatMoney(isTaxEnabled ? line.TotalAmount : line.Amount - (line.DiscountAmount || 0))}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(idx)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer p-1.5 rounded hover:bg-rose-50 transition-colors"
                            title="Remove row"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Supplier Ref and Freight Inward (Full Width Grid) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Supplier Original Invoice Ref #</label>
                <input
                  type="text"
                  placeholder="e.g. SUP-INV-8821"
                  value={supplierBillNo}
                  onChange={(e) => setSupplierBillNo(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono outline-none bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Freight Inward / Carriage ({curSymbol})</label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-xs font-bold text-slate-500 pointer-events-none select-none font-mono">
                    {curSymbol}
                  </span>
                  <input
                    type="number"
                    value={freight}
                    onChange={(e) => setFreight(parseFloat(e.target.value) || 0)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg font-mono outline-none bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Bottom Summary & Automated General Ledger Impact */}
            <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Purchase Bill Summary */}
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
                <h3 className="font-bold text-sm text-slate-900 flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-indigo-600" />
                    <span>Purchase Bill Summary</span>
                  </span>
                  <span className="text-xs font-normal text-slate-500">{lines.length} Items</span>
                </h3>

                <div className="space-y-2 text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Gross Cost:</span>
                    <span className="font-mono font-semibold">{erpStorage.formatMoney(grossSubtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Discount Received:</span>
                    <span className="font-mono text-rose-600 font-semibold">-{erpStorage.formatMoney(totalDiscount)}</span>
                  </div>
                  {isTaxEnabled && (
                    <div className="flex items-center justify-between">
                      <span>Input Sales Tax ({companyTaxRate}%):</span>
                      <span className="font-mono text-indigo-600 font-semibold">+{erpStorage.formatMoney(totalTax)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span>Freight Inward:</span>
                    <span className="font-mono">+{erpStorage.formatMoney(freight)}</span>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-sm">
                    <span className="font-bold text-slate-900">Total Bill Payable:</span>
                    <span className="font-mono font-extrabold text-indigo-900 text-lg">
                      {erpStorage.formatMoney(netPayable)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePostPurchase}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-sm transition-colors text-sm cursor-pointer mt-3"
                >
                  Post Inward Bill & Update Stock
                </button>
              </div>

              {/* Ledger Posting Explanation */}
              <div className="bg-slate-900 text-slate-100 rounded-xl border border-slate-800 p-5 space-y-3 text-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-1.5 font-bold text-indigo-400 uppercase tracking-wider text-[11px]">
                      <Receipt className="w-4 h-4" />
                      <span>Automated Purchase Ledger Rule</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">CC: {costCenter}</span>
                  </div>

                  <div className="space-y-1.5 text-[11px] font-mono mt-3">
                    <div className="flex justify-between text-emerald-300">
                      <span>Dr. Merchandise Inventory ({state.productControl.InventoryAccountCode})</span>
                      <span>{erpStorage.formatMoney(grossSubtotal)}</span>
                    </div>
                    {totalTax > 0 && (
                      <div className="flex justify-between text-indigo-300">
                        <span>Dr. Input Sales Tax ({state.productControl.SaleTaxAccountCode})</span>
                        <span>{erpStorage.formatMoney(totalTax)}</span>
                      </div>
                    )}
                    {freight > 0 && (
                      <div className="flex justify-between text-amber-300">
                        <span>Dr. Freight Inward ({state.productControl.FreightAccountCode})</span>
                        <span>{erpStorage.formatMoney(freight)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-rose-300 pt-1.5 border-t border-slate-800">
                      <span>Cr. {purchaseType === 'Cash' ? 'Cash Account' : 'Supplier Account'}</span>
                      <span>{erpStorage.formatMoney(netPayable)}</span>
                    </div>
                    {totalDiscount > 0 && (
                      <div className="flex justify-between text-rose-200">
                        <span>Cr. Discount Received (03-002-0001)</span>
                        <span>{erpStorage.formatMoney(totalDiscount)}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 flex justify-between">
                  <span>Ledger Voucher:</span>
                  <span className="text-slate-300">Auto Generated & Reconciled</span>
                </div>
              </div>
            </div>
        </div>
      )}

      {/* BILLS HISTORY TABLE */}
      {activeTab === 'invoices' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-3.5 py-2.5">Bill #</th>
                  <th className="px-3.5 py-2.5">Date</th>
                  <th className="px-3.5 py-2.5">Supplier</th>
                  <th className="px-3.5 py-2.5">Warehouse</th>
                  <th className="px-3.5 py-2.5">Cost Center</th>
                  <th className="px-3.5 py-2.5">Mode</th>
                  <th className="px-3.5 py-2.5 text-right">Cost</th>
                  {isTaxEnabled && <th className="px-3.5 py-2.5 text-right">Tax</th>}
                  <th className="px-3.5 py-2.5 text-right">Net Bill</th>
                  <th className="px-3.5 py-2.5 text-center">Ledger Voucher</th>
                  <th className="px-3.5 py-2.5 text-center">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.purchases.map((bill) => (
                  <tr key={bill.PurchaseInvoiceCode} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900">
                      {bill.PurchaseInvoiceCode}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{bill.PurchaseInvoiceDate}</td>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-800">{bill.Name}</td>
                    <td className="px-3.5 py-2.5 text-slate-600 font-mono">{bill.LOCATIONID}</td>
                    <td className="px-3.5 py-2.5 font-mono font-medium text-amber-700 bg-amber-50/50">
                      {bill.GroupCode || 'CC-01'}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-800">
                        {bill.PurchaseType}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                      {erpStorage.formatMoney(bill.TotalAmount)}
                    </td>
                    {isTaxEnabled && (
                      <td className="px-3.5 py-2.5 text-right font-mono text-indigo-700">
                        {erpStorage.formatMoney(bill.SaleTaxAmount)}
                      </td>
                    )}
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-900">
                      {erpStorage.formatMoney(bill.NetAmount)}
                    </td>
                    <td className="px-3.5 py-2.5 text-center">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3 text-indigo-600" />
                        <span>{bill.VoucherID}</span>
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => handlePrintPurchaseBill(bill)}
                        className="p-1.5 rounded hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 transition cursor-pointer"
                        title={`Print Purchase Bill (${pinvPrintPref.paperFormat} · ${pinvPrintPref.language === 'ur' ? 'اردو' : 'EN'})`}
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PURCHASE RETURNS HISTORY TABLE */}
      {activeTab === 'returns' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-rose-600" />
              <h2 className="text-sm font-bold text-slate-800">Purchase Returns & Supplier Debit Notes</h2>
            </div>
            <span className="text-xs text-slate-500">
              Total Records: <strong>{state.purchaseReturns.length}</strong>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-3.5 py-2.5">Return #</th>
                  <th className="px-3.5 py-2.5">Date</th>
                  <th className="px-3.5 py-2.5">Supplier Party</th>
                  <th className="px-3.5 py-2.5">Warehouse</th>
                  <th className="px-3.5 py-2.5">Cost Center</th>
                  <th className="px-3.5 py-2.5 text-right">Gross Cost</th>
                  {isTaxEnabled && <th className="px-3.5 py-2.5 text-right">Tax Reversal</th>}
                  <th className="px-3.5 py-2.5 text-right">Net Debit Note</th>
                  <th className="px-3.5 py-2.5 text-center">Ledger Voucher</th>
                  <th className="px-3.5 py-2.5 text-center">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.purchaseReturns.length === 0 ? (
                  <tr>
                    <td colSpan={isTaxEnabled ? 10 : 9} className="text-center py-8 text-slate-400">
                      No purchase returns recorded yet.
                    </td>
                  </tr>
                ) : (
                  state.purchaseReturns.map((pr) => (
                    <tr key={pr.PrNo} className="hover:bg-slate-50 transition-colors">
                      <td className="px-3.5 py-2.5 font-mono font-bold text-rose-700">{pr.PrNo}</td>
                      <td className="px-3.5 py-2.5 text-slate-600">{pr.PrDate}</td>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">{pr.Name}</td>
                      <td className="px-3.5 py-2.5 text-slate-600 font-mono">{pr.LOCATIONID}</td>
                      <td className="px-3.5 py-2.5 font-mono font-medium text-amber-700 bg-amber-50/50">
                        {pr.GroupCode || 'CC-01'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                        {erpStorage.formatMoney(pr.GrossAmount)}
                      </td>
                      {isTaxEnabled && (
                        <td className="px-3.5 py-2.5 text-right font-mono text-rose-600">
                          {erpStorage.formatMoney(pr.SaleTaxAmount)}
                        </td>
                      )}
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-rose-900">
                        {erpStorage.formatMoney(pr.NetAmount)}
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3 text-rose-600" />
                          <span>{pr.VoucherID}</span>
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handlePrintPurchaseReturn(pr)}
                          className="p-1.5 rounded hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition cursor-pointer"
                          title={`Print Purchase Return (${prtnPrintPref.paperFormat} · ${prtnPrintPref.language === 'ur' ? 'اردو' : 'EN'})`}
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* NEW PURCHASE RETURN FORM */}
      {activeTab === 'new_return' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-5 text-xs">
          {editingDocNo && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg flex items-center justify-between gap-3 text-xs text-amber-900 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-amber-200 text-amber-900 font-bold rounded text-[10px]">
                  EDITING UN-POSTED DEBIT NOTE
                </span>
                <span>
                  You are editing un-posted return <strong>#{editingDocNo}</strong>. System GL vouchers were purged and inventory adjusted. Modify details and click &quot;Post Return&quot; to re-save.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  erpStorage.clearEditingDraft();
                  setEditingDocNo(null);
                  setActiveTab('returns');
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
                Back-date entry restricted: Return date cannot be earlier than{' '}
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
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-slate-900">Debit Note No:</span>
              <span className="font-mono font-bold text-sm bg-rose-50 text-rose-800 px-2.5 py-1 rounded border border-rose-200">
                {editingDocNo || nextReturnNo}
              </span>
            </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                Outward Stock Return
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Return Date</label>
                <input
                  type="date"
                  min={minEntryDate || undefined}
                  value={returnDate}
                  onChange={(e) => {
                    setFormError(null);
                    setReturnDate(e.target.value);
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Supplier Party (A/P) *</label>
                <AccountSearchCombobox
                  accounts={state.chartOfAccounts}
                  masterCodePrefix="02-001"
                  value={returnSupplierCode}
                  onChange={(acc) => setReturnSupplierCode(acc.AccountCode)}
                  placeholder="Search Supplier..."
                  showBalance={true}
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Dispatching Warehouse</label>
                <select
                  value={returnLocationId}
                  onChange={(e) => setReturnLocationId(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white outline-none font-medium"
                >
                  {state.locations.map((l) => (
                    <option key={l.LOCATIONID} value={l.LOCATIONID}>
                      {l.LOCATIONID} - {l.DESCRIPTION}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  <span className="flex items-center gap-1">
                    <Building className="w-3.5 h-3.5 text-amber-600" />
                    <span>Cost Center *</span>
                  </span>
                </label>
                <select
                  value={returnCostCenter}
                  onChange={(e) => {
                    const val = e.target.value;
                    setReturnCostCenter(val);
                    setReturnLines((prev) => prev.map((l) => ({ ...l, GroupCode: val })));
                  }}
                  className="w-full px-2.5 py-1.5 border border-amber-300 rounded bg-amber-50/50 outline-none font-semibold text-amber-900"
                >
                  {state.costCentres.map((cc) => {
                    const code = cc.GROUPCODE || cc.GroupCode || '';
                    const name = cc.GROUPNAME || cc.GroupName || '';
                    return (
                      <option key={code} value={code}>
                        {code} - {name}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Line items table */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-slate-800 text-xs">Returned Items (saller.PrDetail)</span>
                <button
                  type="button"
                  onClick={handleAddReturnLine}
                  className="flex items-center gap-1 text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Return Row</span>
                </button>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg shadow-2xs">
                <table className="w-full text-left text-xs min-w-[1050px]">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5 w-12 min-w-[48px] text-center">#</th>
                      <th className="px-3 py-2.5 min-w-[290px]">Item / Product</th>
                      <th className="px-3 py-2.5 w-24 min-w-[95px] text-right">Return Qty</th>
                      <th className="px-3 py-2.5 w-32 min-w-[120px] text-right">Cost Rate ({curSymbol})</th>
                      <th className="px-3 py-2.5 w-32 min-w-[115px] text-right">Amount ({curSymbol})</th>
                      <th className="px-3 py-2.5 w-24 min-w-[85px] text-right">Disc %</th>
                      <th className="px-3 py-2.5 w-28 min-w-[110px] text-right">Disc. Amt ({curSymbol})</th>
                      {isTaxEnabled && <th className="px-3 py-2.5 w-20 min-w-[75px] text-right">Tax %</th>}
                      <th className="px-3 py-2.5 w-32 min-w-[125px] text-right">Total ({curSymbol})</th>
                      <th className="px-3 py-2.5 w-12 min-w-[48px] text-center"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {returnLines.map((line, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-3 py-2 text-center text-slate-400 font-medium">{idx + 1}</td>
                        <td className="px-3 py-2 min-w-[290px]">
                          <ItemSearchCombobox
                            items={state.items}
                            value={line.ItemCode}
                            onChange={(it) => handleItemSelectReturn(idx, it.ItemCode)}
                            compact={true}
                            rateType="purchase"
                            showStock={true}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={1}
                            value={line.Quantity}
                            onChange={(e) =>
                              handleQtyOrRateChangeReturn(idx, 'Quantity', parseFloat(e.target.value) || 1)
                            }
                            className="w-full min-w-[80px] px-2.5 py-1.5 border border-slate-300 rounded text-right font-bold font-mono text-sm outline-none bg-white focus:ring-2 focus:ring-rose-500"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="any"
                            value={line.PurchaseRate}
                            onChange={(e) =>
                              handleQtyOrRateChangeReturn(idx, 'PurchaseRate', parseFloat(e.target.value) || 0)
                            }
                            className="w-full min-w-[100px] px-2.5 py-1.5 border border-slate-300 rounded text-right font-mono font-bold text-sm outline-none bg-white focus:ring-2 focus:ring-rose-500"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-700 font-semibold text-xs">
                          {erpStorage.formatMoney(line.Amount)}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.DiscountRate || 0}
                            onChange={(e) =>
                              handleQtyOrRateChangeReturn(idx, 'DiscountRate', parseFloat(e.target.value) || 0)
                            }
                            className="w-full min-w-[72px] px-2.5 py-1.5 border border-slate-300 rounded text-right font-mono text-sm outline-none bg-white focus:ring-2 focus:ring-rose-500"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-rose-600 font-semibold text-xs">
                          {erpStorage.formatMoney(line.DiscountAmount || 0)}
                        </td>
                        {isTaxEnabled && (
                          <td className="px-3 py-2 text-right font-mono text-slate-700 font-semibold text-xs">
                            {line.STRate}%
                          </td>
                        )}
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 text-sm">
                          {erpStorage.formatMoney(isTaxEnabled ? line.NetAmount : line.Amount - (line.DiscountAmount || 0))}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveReturnLine(idx)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer p-1.5 rounded hover:bg-rose-50 transition-colors"
                            title="Remove return row"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Return Remarks - Full Width */}
            <div className="pt-1">
              <label className="block font-semibold text-slate-700 mb-1">Reason for Return / Remarks</label>
              <input
                type="text"
                placeholder="e.g. Defective batch, expired goods, or damaged packaging"
                value={returnRemarks}
                onChange={(e) => setReturnRemarks(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none bg-white"
              />
            </div>

            {/* Bottom Summary & Purchase Return Ledger Rule */}
            <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Purchase Return Summary */}
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
                <h3 className="font-bold text-sm text-slate-900 flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-rose-600" />
                    <span>Purchase Return Summary</span>
                  </span>
                  <span className="text-xs font-normal text-slate-500">{returnLines.length} Items</span>
                </h3>

                <div className="space-y-2 text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Gross Cost Returned:</span>
                    <span className="font-mono font-semibold">{erpStorage.formatMoney(returnGrossSubtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Discount Reversed:</span>
                    <span className="font-mono text-rose-600 font-semibold">-{erpStorage.formatMoney(returnTotalDiscount)}</span>
                  </div>
                  {isTaxEnabled && (
                    <div className="flex items-center justify-between">
                      <span>Input Sales Tax Reversal ({companyTaxRate}%):</span>
                      <span className="font-mono text-rose-600 font-semibold">+{erpStorage.formatMoney(returnTotalTax)}</span>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-sm">
                    <span className="font-bold text-slate-900">Total Debit Note Amount:</span>
                    <span className="font-mono font-extrabold text-rose-900 text-lg">
                      {erpStorage.formatMoney(returnNetTotal)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePostReturn}
                  className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg shadow-sm transition-colors text-sm cursor-pointer mt-3"
                >
                  Post Debit Note & Deduct Stock
                </button>
              </div>

              {/* Ledger Posting Explanation */}
              <div className="bg-slate-900 text-slate-100 rounded-xl border border-slate-800 p-5 space-y-3 text-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-1.5 font-bold text-rose-400 uppercase tracking-wider text-[11px]">
                      <Receipt className="w-4 h-4" />
                      <span>Purchase Return Ledger Rule</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">CC: {returnCostCenter}</span>
                  </div>

                  <div className="space-y-1.5 text-[11px] font-mono mt-3">
                    <div className="flex justify-between text-emerald-300">
                      <span>Dr. Supplier Account ({returnSupplierCode})</span>
                      <span>{erpStorage.formatMoney(returnNetTotal)}</span>
                    </div>
                    <div className="flex justify-between text-rose-300">
                      <span>Cr. Merchandise Inventory ({state.productControl.InventoryAccountCode})</span>
                      <span>{erpStorage.formatMoney(returnGrossSubtotal)}</span>
                    </div>
                    {returnTotalTax > 0 && (
                      <div className="flex justify-between text-amber-300">
                        <span>Cr. Input Sales Tax Reversed ({state.productControl.SaleTaxAccountCode})</span>
                        <span>{erpStorage.formatMoney(returnTotalTax)}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 flex justify-between">
                  <span>Stock Reversal:</span>
                  <span className="text-slate-300">Inventory Reduced & Supplier Debited</span>
                </div>
              </div>
            </div>
        </div>
      )}

      {/* Universal Print Modal (A4 / A5 / Thermal + English / Urdu) */}
      <UniversalPrintModal
        isOpen={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        options={printOptions}
        onPreferenceChange={handleModalPrintPrefChange}
      />
    </div>
  );
};
