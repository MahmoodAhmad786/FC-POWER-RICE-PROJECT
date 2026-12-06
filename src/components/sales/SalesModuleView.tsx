import React, { useState, useEffect, useRef } from 'react';
import {
  ShoppingCart,
  Plus,
  Trash2,
  FileText,
  Printer,
  AlertTriangle,
  CheckCircle2,
  Receipt,
  ArrowDownLeft,
  DollarSign,
  Barcode,
  Search,
  Building,
  RotateCcw,
  Tag,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { erpStorage, ERPState } from '../../services/storageService';
import { SaleInvoiceHeader, SaleInvoiceDetail, SrHeader, SrDetail } from '../../types/erp';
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
  normalizeSaleInvoice,
  normalizeSaleReturn,
  saveFormPrintPreference,
} from '../../services/inventoryPrintTemplates';

interface SalesModuleProps {
  state: ERPState;
  initialTab?: 'invoices' | 'new_invoice' | 'returns' | 'new_return';
  onNavigate?: (tab: string) => void;
}

export const SalesModuleView: React.FC<SalesModuleProps> = ({ state, initialTab, onNavigate }) => {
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
  const [sinvPrintPref, setSinvPrintPref] = useState<FormPrintPreference>(() =>
    getFormPrintPreference('SINV')
  );
  const [srtnPrintPref, setSrtnPrintPref] = useState<FormPrintPreference>(() =>
    getFormPrintPreference('SRTN')
  );
  const [activePrintFormCode, setActivePrintFormCode] = useState<InventoryFormCode>('SINV');
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printOptions, setPrintOptions] = useState<PrintDocumentOptions | null>(null);

  const handlePrintInvoice = (inv: SaleInvoiceHeader) => {
    const normalized = normalizeSaleInvoice(inv, state);
    const opts = buildInventoryFormPrintOptions(
      normalized,
      state,
      sinvPrintPref.paperFormat,
      sinvPrintPref.language
    );
    setActivePrintFormCode('SINV');
    setPrintOptions(opts);
    setPrintModalOpen(true);
  };

  const handlePrintSaleReturn = (sr: SrHeader) => {
    const normalized = normalizeSaleReturn(sr, state);
    const opts = buildInventoryFormPrintOptions(
      normalized,
      state,
      srtnPrintPref.paperFormat,
      srtnPrintPref.language
    );
    setActivePrintFormCode('SRTN');
    setPrintOptions(opts);
    setPrintModalOpen(true);
  };

  const handleModalPrintPrefChange = (paperFormat: PrintPaperFormat, language: PrintLanguage) => {
    const next = { paperFormat, language };
    saveFormPrintPreference(activePrintFormCode, next);
    if (activePrintFormCode === 'SINV') {
      setSinvPrintPref(next);
    } else if (activePrintFormCode === 'SRTN') {
      setSrtnPrintPref(next);
    }
  };

  // New Invoice Form State
  const [invoiceDate, setInvoiceDate] = useState(() =>
    clampEntryDate(new Date().toISOString().split('T')[0])
  );
  const nextInvoiceNo = erpStorage.getNextDocNo('SINV', invoiceDate);
  const [salesType, setSalesType] = useState<'Cash' | 'Credit'>('Credit');
  const [customerCode, setCustomerCode] = useState(state.chartOfAccounts.find((a) => a.MasterCode === '01-002')?.AccountCode || '01-002-0001');
  const [locationId, setLocationId] = useState(state.locations[0]?.LOCATIONID || 'WH-01');
  const [costCenter, setCostCenter] = useState<string>(
    state.costCentres[0]?.GROUPCODE || state.costCentres[0]?.GroupCode || 'CC-01'
  );
  const [freight, setFreight] = useState<number>(0);
  const [remarks, setRemarks] = useState('');
  const [editingDocNo, setEditingDocNo] = useState<string | null>(null);

  // Check for staged un-posted draft to edit
  useEffect(() => {
    const draft = erpStorage.getEditingDraft();
    if (!draft) return;
    if (draft.type === 'SINV' && draft.data) {
      const inv: SaleInvoiceHeader = draft.data;
      setEditingDocNo(inv.SaleInvoiceCode || draft.docNo || null);
      if (inv.InvoiceDate) setInvoiceDate(inv.InvoiceDate);
      if (inv.SalesType) setSalesType(inv.SalesType);
      if (inv.PartyCode) setCustomerCode(inv.PartyCode);
      if (inv.LOCATIONID) setLocationId(inv.LOCATIONID);
      if (inv.GroupCode) setCostCenter(inv.GroupCode);
      if (inv.Freight !== undefined) setFreight(Number(inv.Freight));
      if (inv.Remarks) setRemarks(inv.Remarks);
      if (Array.isArray(inv.items) && inv.items.length > 0) {
        setLines(inv.items);
      }
      setActiveTab('new_invoice');
    } else if (draft.type === 'SRTN' && draft.data) {
      const ret: SrHeader = draft.data;
      setEditingDocNo(ret.SrNo || draft.docNo || null);
      if (ret.SrDate) setReturnDate(ret.SrDate);
      if (ret.SrType) setReturnType(ret.SrType);
      if (ret.PartyCode) setReturnCustomerCode(ret.PartyCode);
      if (ret.LOCATIONID) setReturnLocationId(ret.LOCATIONID);
      if (ret.GroupCode) setReturnCostCenter(ret.GroupCode);
      if (ret.Remarks) setReturnRemarks(ret.Remarks);
      if (Array.isArray(ret.items) && ret.items.length > 0) {
        setReturnLines(ret.items);
      }
      setActiveTab('new_return');
    }
  }, []);

  // Helper for resolving line tax rate from company settings
  const resolveItemTaxRate = (item?: typeof state.items[number]) => {
    if (!isTaxEnabled) return 0;
    if (item && item.taxable === 'N') return 0;
    return companyTaxRate;
  };

  // Invoice line items
  const initialSaleItem = state.items[0];
  const initialSaleRate = initialSaleItem?.SaleRate || 100;
  const initialSaleTaxRate =
    isTaxEnabled && initialSaleItem?.taxable !== 'N' ? companyTaxRate : 0;
  const initialSaleTaxAmt = (initialSaleRate * initialSaleTaxRate) / 100;

  const [lines, setLines] = useState<SaleInvoiceDetail[]>([
    {
      SaleInvoiceCode: nextInvoiceNo,
      SeqNo: 1,
      ItemCode: initialSaleItem?.ItemCode || 'ITM-001',
      ItemName: initialSaleItem?.ItemName || 'Item',
      MeasuringUnit: initialSaleItem?.MeasuringUnit || 'PCS',
      Quantity: 1,
      SaleRate: initialSaleRate,
      Amount: initialSaleRate,
      DiscountRate: 0,
      DiscountAmount: 0,
      STRate: initialSaleTaxRate,
      SaleTaxAmount: initialSaleTaxAmt,
      TotalAmount: initialSaleRate + initialSaleTaxAmt,
      CostRate: initialSaleItem?.PurchaseRate || 80,
      GroupCode: state.costCentres[0]?.GROUPCODE || state.costCentres[0]?.GroupCode || 'CC-01',
    },
  ]);

  // Selected Customer Details
  const selectedCustomer = state.chartOfAccounts.find((a) => a.AccountCode === customerCode);
  const customerCurrentBalance = erpStorage.getAccountBalance(customerCode);
  const creditLimit = selectedCustomer?.CreditLimit || 0;

  // Calculate totals
  const grossSubtotal = lines.reduce((sum, l) => sum + l.Amount, 0);
  const totalDiscount = lines.reduce((sum, l) => sum + l.DiscountAmount, 0);
  const totalTax = isTaxEnabled ? lines.reduce((sum, l) => sum + l.SaleTaxAmount, 0) : 0;
  const netPayable = grossSubtotal - totalDiscount + totalTax + Number(freight || 0);

  // Credit limit check
  const isCreditLimitExceeded =
    salesType === 'Credit' &&
    creditLimit > 0 &&
    customerCurrentBalance + netPayable > creditLimit;

  // New Sale Return Form State
  const [returnDate, setReturnDate] = useState(() =>
    clampEntryDate(new Date().toISOString().split('T')[0])
  );
  const nextReturnNo = erpStorage.getNextDocNo('SRTN', returnDate);

  useEffect(() => {
    if (minEntryDate) {
      if (invoiceDate < minEntryDate) setInvoiceDate(minEntryDate);
      if (returnDate < minEntryDate) setReturnDate(minEntryDate);
    }
  }, [minEntryDate, invoiceDate, returnDate]);
  const [returnType, setReturnType] = useState<'Cash' | 'Credit'>('Credit');
  const [returnCustomerCode, setReturnCustomerCode] = useState(
    state.chartOfAccounts.find((a) => a.MasterCode === '01-002')?.AccountCode || '01-002-0001'
  );
  const [returnLocationId, setReturnLocationId] = useState(state.locations[0]?.LOCATIONID || 'WH-01');
  const [returnCostCenter, setReturnCostCenter] = useState<string>(
    state.costCentres[0]?.GROUPCODE || state.costCentres[0]?.GroupCode || 'CC-01'
  );
  const [returnRemarks, setReturnRemarks] = useState('');

  const [returnLines, setReturnLines] = useState<SrDetail[]>([
    {
      SrNo: nextReturnNo,
      SeqNo: 1,
      ItemCode: initialSaleItem?.ItemCode || 'ITM-001',
      ItemName: initialSaleItem?.ItemName || 'Item',
      MeasuringUnit: initialSaleItem?.MeasuringUnit || 'PCS',
      Quantity: 1,
      SaleRate: initialSaleRate,
      Amount: initialSaleRate,
      DiscountRate: 0,
      DiscountAmount: 0,
      STRate: initialSaleTaxRate,
      STAmount: initialSaleTaxAmt,
      NetAmount: initialSaleRate + initialSaleTaxAmt,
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

  const selectedReturnCustomer = state.chartOfAccounts.find((a) => a.AccountCode === returnCustomerCode);
  const returnGrossSubtotal = returnLines.reduce((sum, l) => sum + l.Amount, 0);
  const returnTotalTax = isTaxEnabled ? returnLines.reduce((sum, l) => sum + l.STAmount, 0) : 0;
  const returnTotalDiscount = returnLines.reduce((sum, l) => sum + l.DiscountAmount, 0);
  const returnNetTotal = returnGrossSubtotal - returnTotalDiscount + returnTotalTax;

  // Line item handlers
  const handleItemSelect = (index: number, itemCode: string) => {
    const item = state.items.find((i) => i.ItemCode === itemCode);
    if (!item) return;

    setLines((prev) => {
      const updated = [...prev];
      const qty = updated[index].Quantity;
      const rate = item.SaleRate;
      const amount = qty * rate;
      const discRate = updated[index].DiscountRate || 0;
      const discAmt = (amount * discRate) / 100;
      const taxRate = resolveItemTaxRate(item);
      const taxAmt = ((amount - discAmt) * taxRate) / 100;
      const total = amount - discAmt + taxAmt;

      updated[index] = {
        ...updated[index],
        ItemCode: item.ItemCode,
        ItemName: item.ItemName,
        MeasuringUnit: item.MeasuringUnit,
        SaleRate: rate,
        Amount: amount,
        DiscountAmount: discAmt,
        STRate: taxRate,
        SaleTaxAmount: taxAmt,
        TotalAmount: total,
        CostRate: item.PurchaseRate,
        GroupCode: costCenter,
      };
      return updated;
    });
  };

  const handleQtyOrRateChange = (
    index: number,
    field: 'Quantity' | 'SaleRate' | 'DiscountRate',
    val: number
  ) => {
    setLines((prev) => {
      const updated = [...prev];
      const cur = updated[index];
      const qty = field === 'Quantity' ? Math.max(1, val) : cur.Quantity;
      const rate = field === 'SaleRate' ? val : cur.SaleRate;
      const discRate = field === 'DiscountRate' ? val : cur.DiscountRate;

      const amount = qty * rate;
      const discAmt = (amount * discRate) / 100;
      const effTaxRate = isTaxEnabled ? cur.STRate : 0;
      const taxAmt = ((amount - discAmt) * effTaxRate) / 100;
      const total = amount - discAmt + taxAmt;

      updated[index] = {
        ...cur,
        Quantity: qty,
        SaleRate: rate,
        Amount: amount,
        DiscountRate: discRate,
        DiscountAmount: discAmt,
        STRate: effTaxRate,
        SaleTaxAmount: taxAmt,
        TotalAmount: total,
      };
      return updated;
    });
  };

  const handleAddLine = () => {
    const item = state.items[0];
    if (!item) return;
    const taxRate = resolveItemTaxRate(item);
    const taxAmt = (item.SaleRate * taxRate) / 100;
    setLines((prev) => [
      ...prev,
      {
        SaleInvoiceCode: nextInvoiceNo,
        SeqNo: prev.length + 1,
        ItemCode: item.ItemCode,
        ItemName: item.ItemName,
        MeasuringUnit: item.MeasuringUnit,
        Quantity: 1,
        SaleRate: item.SaleRate,
        Amount: item.SaleRate,
        DiscountRate: 0,
        DiscountAmount: 0,
        STRate: taxRate,
        SaleTaxAmount: taxAmt,
        TotalAmount: item.SaleRate + taxAmt,
        CostRate: item.PurchaseRate,
        GroupCode: costCenter,
      },
    ]);
  };

  const handleRemoveLine = (index: number) => {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  // Post Invoice Handler
  const handlePostInvoice = () => {
    setFormError(null);
    const dateCheck = erpStorage.validateEntryDate(invoiceDate, 'Sale Invoice');
    if (!dateCheck.valid) {
      setFormError(dateCheck.message || 'Back-date entry is restricted.');
      return;
    }
    if (lines.length === 0) {
      setFormError('Please add at least one line item.');
      return;
    }

    const belowCostLine = lines.find((l) => {
      const itm = state.items.find((i) => i.ItemCode === l.ItemCode);
      const purRate = Number(itm?.PurchaseRate ?? l.CostRate ?? 0);
      return l.SaleRate < purRate;
    });
    if (belowCostLine) {
      const itm = state.items.find((i) => i.ItemCode === belowCostLine.ItemCode);
      const purRate = Number(itm?.PurchaseRate ?? belowCostLine.CostRate ?? 0);
      setFormError(
        `Sale Rate for "${belowCostLine.ItemName}" (${erpStorage.formatMoney(belowCostLine.SaleRate)}) cannot be less than Purchase Rate (${erpStorage.formatMoney(purRate)}).`
      );
      return;
    }

    const invoiceCodeToUse = editingDocNo || nextInvoiceNo;

    const newInvoice: SaleInvoiceHeader = {
      SaleInvoiceCode: invoiceCodeToUse,
      InvoiceDate: invoiceDate,
      PartyCode: customerCode,
      Name: salesType === 'Cash' ? 'Walk-In Cash Customer' : selectedCustomer?.AccountName || 'Customer',
      SalesType: salesType,
      TotalAmount: grossSubtotal,
      DiscountAmount: totalDiscount,
      SaleTaxAmount: totalTax,
      Freight: Number(freight || 0),
      NetAmount: netPayable,
      Status: '1',
      Remarks: remarks,
      VoucherType: 'SINV',
      VoucherID: invoiceCodeToUse,
      LOCATIONID: locationId,
      GroupCode: costCenter,
      items: lines.map((l) => ({
        ...l,
        SaleInvoiceCode: invoiceCodeToUse,
        GroupCode: costCenter,
        STRate: isTaxEnabled ? l.STRate : 0,
        SaleTaxAmount: isTaxEnabled ? l.SaleTaxAmount : 0,
        TotalAmount: isTaxEnabled ? l.TotalAmount : l.Amount - l.DiscountAmount,
      })),
    };

    erpStorage.postSaleInvoice(newInvoice);
    erpStorage.clearEditingDraft();
    setEditingDocNo(null);
    setActiveTab('invoices');
    handlePrintInvoice(newInvoice);
  };

  // Sale Return Handlers
  const handleItemSelectReturn = (index: number, itemCode: string) => {
    const item = state.items.find((i) => i.ItemCode === itemCode);
    if (!item) return;

    setReturnLines((prev) => {
      const updated = [...prev];
      const qty = updated[index].Quantity;
      const rate = item.SaleRate;
      const amount = qty * rate;
      const discRate = updated[index].DiscountRate || 0;
      const discAmt = (amount * discRate) / 100;
      const taxRate = resolveItemTaxRate(item);
      const taxAmt = ((amount - discAmt) * taxRate) / 100;
      const total = amount - discAmt + taxAmt;

      updated[index] = {
        ...updated[index],
        ItemCode: item.ItemCode,
        ItemName: item.ItemName,
        MeasuringUnit: item.MeasuringUnit,
        SaleRate: rate,
        Amount: amount,
        DiscountAmount: discAmt,
        STRate: taxRate,
        STAmount: taxAmt,
        NetAmount: total,
        GroupCode: returnCostCenter,
      };
      return updated;
    });
  };

  const handleQtyOrRateChangeReturn = (
    index: number,
    field: 'Quantity' | 'SaleRate' | 'DiscountRate',
    val: number
  ) => {
    setReturnLines((prev) => {
      const updated = [...prev];
      const cur = updated[index];
      const qty = field === 'Quantity' ? Math.max(1, val) : cur.Quantity;
      const rate = field === 'SaleRate' ? val : cur.SaleRate;
      const discRate = field === 'DiscountRate' ? val : cur.DiscountRate;

      const amount = qty * rate;
      const discAmt = (amount * discRate) / 100;
      const effTaxRate = isTaxEnabled ? cur.STRate : 0;
      const taxAmt = ((amount - discAmt) * effTaxRate) / 100;
      const total = amount - discAmt + taxAmt;

      updated[index] = {
        ...cur,
        Quantity: qty,
        SaleRate: rate,
        Amount: amount,
        DiscountRate: discRate,
        DiscountAmount: discAmt,
        STRate: effTaxRate,
        STAmount: taxAmt,
        NetAmount: total,
      };
      return updated;
    });
  };

  const handleAddReturnLine = () => {
    const item = state.items[0];
    if (!item) return;
    const taxRate = resolveItemTaxRate(item);
    const taxAmt = (item.SaleRate * taxRate) / 100;
    setReturnLines((prev) => [
      ...prev,
      {
        SrNo: nextReturnNo,
        SeqNo: prev.length + 1,
        ItemCode: item.ItemCode,
        ItemName: item.ItemName,
        MeasuringUnit: item.MeasuringUnit,
        Quantity: 1,
        SaleRate: item.SaleRate,
        Amount: item.SaleRate,
        DiscountRate: 0,
        DiscountAmount: 0,
        STRate: taxRate,
        STAmount: taxAmt,
        NetAmount: item.SaleRate + taxAmt,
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
    const dateCheck = erpStorage.validateEntryDate(returnDate, 'Sale Return');
    if (!dateCheck.valid) {
      setFormError(dateCheck.message || 'Back-date entry is restricted.');
      return;
    }
    if (returnLines.length === 0) {
      setFormError('Please add at least one line item.');
      return;
    }

    const returnCodeToUse = editingDocNo || nextReturnNo;

    const newSr: SrHeader = {
      SrNo: returnCodeToUse,
      SrDate: returnDate,
      SrType: returnType,
      PartyCode: returnCustomerCode,
      Name: returnType === 'Cash' ? 'Walk-In Cash Customer' : selectedReturnCustomer?.AccountName || 'Customer',
      GrossAmount: returnGrossSubtotal,
      DiscountAmount: returnTotalDiscount,
      STAmount: returnTotalTax,
      NetAmount: returnNetTotal,
      Approved: '1',
      Remarks: returnRemarks,
      VoucherType: 'SRTN',
      VoucherID: returnCodeToUse,
      LOCATIONID: returnLocationId,
      GroupCode: returnCostCenter,
      items: returnLines.map((l) => ({
        ...l,
        SrNo: returnCodeToUse,
        GroupCode: returnCostCenter,
        STRate: isTaxEnabled ? l.STRate : 0,
        STAmount: isTaxEnabled ? l.STAmount : 0,
        NetAmount: isTaxEnabled ? l.NetAmount : l.Amount - l.DiscountAmount,
      })),
    };

    erpStorage.postSaleReturn(newSr);
    erpStorage.clearEditingDraft();
    setEditingDocNo(null);
    setActiveTab('returns');
    handlePrintSaleReturn(newSr);
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Top Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-emerald-600" />
            <h1 className="text-lg font-bold text-slate-900">
              Sales, Point-of-Sale & Invoicing (saller.SaleInvoiceHeader)
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Automated double-entry general ledger posting, credit limit enforcement, and tax calculations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('invoices')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              activeTab === 'invoices'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Invoice History ({state.saleInvoices.length})
          </button>
          <button
            onClick={() => setActiveTab('new_invoice')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
              activeTab === 'new_invoice'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Sale POS</span>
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
            <span>Sale Returns ({state.saleReturns.length})</span>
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
            <span>New Sale Return</span>
          </button>
        </div>
      </div>

      {/* Form-Wise Print Format Selector Bar */}
      <div className="bg-white px-4 py-2.5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">
          {activeTab === 'returns' || activeTab === 'new_return'
            ? 'Sale Return (SRTN) Report Print Options:'
            : 'Sale Invoice (SINV) Report Print Options:'}
        </span>
        {activeTab === 'returns' || activeTab === 'new_return' ? (
          <FormPrintSelector
            formCode="SRTN"
            value={srtnPrintPref}
            onChange={setSrtnPrintPref}
            label="SRTN Print"
            compact
          />
        ) : (
          <FormPrintSelector
            formCode="SINV"
            value={sinvPrintPref}
            onChange={setSinvPrintPref}
            label="SINV Print"
            compact
          />
        )}
      </div>

      {/* TAB 1: NEW SALE INVOICE POS FORM */}
      {activeTab === 'new_invoice' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-5 text-xs">
          {editingDocNo && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg flex items-center justify-between gap-3 text-xs text-amber-900 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-amber-200 text-amber-900 font-bold rounded text-[10px]">
                  EDITING UN-POSTED SALE INVOICE
                </span>
                <span>
                  You are editing un-posted invoice <strong>#{editingDocNo}</strong>. System GL vouchers were purged and stock was restored. Modify details and click &quot;Post Invoice&quot; to re-save.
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
                Back-date entry restricted: Invoice date cannot be earlier than{' '}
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
              <span className="text-sm font-bold text-slate-900">Document No:</span>
              <span className="font-mono font-bold text-sm bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-200">
                {editingDocNo || nextInvoiceNo}
              </span>
            </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-500 font-medium">Sale Mode:</span>
                <button
                  type="button"
                  onClick={() => setSalesType('Credit')}
                  className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition-colors ${
                    salesType === 'Credit'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Credit Sale
                </button>
                <button
                  type="button"
                  onClick={() => setSalesType('Cash')}
                  className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition-colors ${
                    salesType === 'Cash'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Cash Sale
                </button>
              </div>
            </div>

            {/* Header Fields: Customer, Date, Warehouse, Cost Center */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Invoice Date</label>
                <input
                  type="date"
                  min={minEntryDate || undefined}
                  value={invoiceDate}
                  onChange={(e) => {
                    setFormError(null);
                    setInvoiceDate(e.target.value);
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {salesType === 'Cash' ? 'Cash Account' : 'Customer Account *'}
                </label>
                {salesType === 'Cash' ? (
                  <input
                    type="text"
                    readOnly
                    value="Walk-In Cash Customer (01-001-0001)"
                    className="w-full px-2.5 py-1.5 border border-slate-200 bg-slate-50 rounded text-slate-600 outline-none text-xs"
                  />
                ) : (
                  <AccountSearchCombobox
                    accounts={state.chartOfAccounts}
                    masterCodePrefix="01-002"
                    value={customerCode}
                    onChange={(acc) => setCustomerCode(acc.AccountCode)}
                    placeholder="Search Customer by Code or Name..."
                    showBalance={true}
                    showCreditLimit={true}
                  />
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Dispatch Warehouse</label>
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

            {/* Credit Limit Alert Banner */}
            {salesType === 'Credit' && selectedCustomer && (
              <div
                className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                  isCreditLimitExceeded
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-blue-50 border-blue-200 text-blue-900'
                }`}
              >
                <div className="flex items-center gap-2">
                  {isCreditLimitExceeded ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : (
                    <Building className="w-4 h-4 text-blue-600 shrink-0" />
                  )}
                  <div>
                    <span className="font-bold">{selectedCustomer.AccountName}</span> • Current Balance:{' '}
                    <strong>{erpStorage.formatMoney(customerCurrentBalance)}</strong> • Approved Credit Limit:{' '}
                    <strong>{creditLimit ? erpStorage.formatMoney(creditLimit) : 'No Limit'}</strong>
                  </div>
                </div>
                {isCreditLimitExceeded && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-200 text-rose-900">
                    EXCEEDS LIMIT
                  </span>
                )}
              </div>
            )}

            {/* Line Items Table */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-slate-800 text-xs">Product Items (saller.SaleInvoiceDetail)</span>
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Line Item</span>
                </button>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg shadow-2xs">
                <table className="w-full text-left text-xs min-w-[1050px]">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5 w-12 min-w-[48px] text-center">#</th>
                      <th className="px-3 py-2.5 min-w-[290px]">Item / Product</th>
                      <th className="px-3 py-2.5 w-24 min-w-[95px] text-right">Quantity</th>
                      <th className="px-3 py-2.5 w-32 min-w-[120px] text-right">Sale Rate ({curSymbol})</th>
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
                            rateType="sale"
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
                            className="w-full min-w-[80px] px-2.5 py-1.5 border border-slate-300 rounded text-right font-bold font-mono text-sm outline-none bg-white focus:ring-2 focus:ring-emerald-500"
                          />
                        </td>
                        <td className="px-3 py-2">
                          {(() => {
                            const matchedItm = state.items.find((i) => i.ItemCode === line.ItemCode);
                            const minPurRate = Number(matchedItm?.PurchaseRate ?? line.CostRate ?? 0);
                            const isBelowCost = line.SaleRate < minPurRate;
                            return (
                              <div>
                                <input
                                  type="number"
                                  step="any"
                                  min={minPurRate}
                                  value={line.SaleRate}
                                  onChange={(e) =>
                                    handleQtyOrRateChange(idx, 'SaleRate', parseFloat(e.target.value) || 0)
                                  }
                                  onBlur={() => {
                                    if (line.SaleRate < minPurRate) {
                                      setFormError(
                                        `Sale Rate for "${line.ItemName}" cannot be less than Purchase Rate (${erpStorage.formatMoney(minPurRate)}).`
                                      );
                                      handleQtyOrRateChange(idx, 'SaleRate', minPurRate);
                                    }
                                  }}
                                  className={`w-full min-w-[105px] px-2.5 py-1.5 border rounded text-right font-mono font-bold text-sm outline-none bg-white focus:ring-2 ${
                                    isBelowCost
                                      ? 'border-rose-500 text-rose-700 bg-rose-50 focus:ring-rose-500'
                                      : 'border-slate-300 focus:ring-emerald-500'
                                  }`}
                                />
                                {isBelowCost && (
                                  <div className="text-[10px] font-semibold text-rose-600 text-right mt-0.5">
                                    Min: {erpStorage.formatMoney(minPurRate)}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-700 font-semibold text-xs">
                          {erpStorage.formatMoney(line.Amount)}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.DiscountRate}
                            onChange={(e) =>
                              handleQtyOrRateChange(idx, 'DiscountRate', parseFloat(e.target.value) || 0)
                            }
                            className="w-full min-w-[72px] px-2.5 py-1.5 border border-slate-300 rounded text-right font-mono text-sm outline-none bg-white focus:ring-2 focus:ring-emerald-500"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-rose-600 font-semibold text-xs">
                          {erpStorage.formatMoney(line.DiscountAmount)}
                        </td>
                        {isTaxEnabled && (
                          <td className="px-3 py-2 text-right font-mono text-slate-700 font-semibold text-xs">
                            {line.STRate}%
                          </td>
                        )}
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 text-sm">
                          {erpStorage.formatMoney(isTaxEnabled ? line.TotalAmount : line.Amount - line.DiscountAmount)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(idx)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer p-1.5 rounded hover:bg-rose-50 transition-colors"
                            title="Remove item row"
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

            {/* Remarks and Freight - Full Width Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Invoice Remarks</label>
                <input
                  type="text"
                  placeholder="Notes, delivery instructions, reference order..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Freight / Delivery Charges ({curSymbol})</label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-xs font-bold text-slate-500 pointer-events-none select-none font-mono">
                    {curSymbol}
                  </span>
                  <input
                    type="number"
                    value={freight}
                    onChange={(e) => setFreight(parseFloat(e.target.value) || 0)}
                    className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg font-mono outline-none bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Bottom Section: Invoice Total Summary & Automated Ledger Posting */}
            <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Bill Summary Card */}
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
                <h3 className="font-bold text-sm text-slate-900 pb-2 border-b border-slate-200 flex items-center justify-between">
                  <span>Invoice Total Summary</span>
                  <span className="text-xs font-normal text-slate-500">{lines.length} Line Items</span>
                </h3>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Gross Subtotal:</span>
                    <span className="font-mono font-semibold">{erpStorage.formatMoney(grossSubtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Discount Allowed:</span>
                    <span className="font-mono text-rose-600">
                      -{erpStorage.formatMoney(totalDiscount)}
                    </span>
                  </div>
                  {isTaxEnabled && (
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Sales Tax ({companyTaxRate}% GST/VAT):</span>
                      <span className="font-mono text-indigo-600">
                        +{erpStorage.formatMoney(totalTax)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Freight & Carriage:</span>
                    <span className="font-mono">+{erpStorage.formatMoney(freight)}</span>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-sm">
                    <span className="font-bold text-slate-900">Net Payable Amount:</span>
                    <span className="font-mono font-extrabold text-emerald-700 text-lg">
                      {erpStorage.formatMoney(netPayable)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePostInvoice}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-sm transition-colors text-sm cursor-pointer mt-3"
                >
                  Confirm & Post Sale Invoice
                </button>
              </div>

              {/* Automated Ledger Posting Preview */}
              <div className="bg-slate-900 text-slate-100 rounded-xl border border-slate-800 p-5 space-y-3 text-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                      <Receipt className="w-4 h-4" />
                      <span>Automated Ledger Posting Rule</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">Table: saller.Voucher</span>
                  </div>

                  <div className="space-y-1.5 text-[11px] font-mono mt-3">
                    <div className="flex justify-between text-emerald-300">
                      <span>Dr. {salesType === 'Cash' ? 'Cash Account' : 'Customer Account'}</span>
                      <span className="font-bold">{erpStorage.formatMoney(netPayable)}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Cr. Sales Revenue ({state.productControl.SaleAccountCode})</span>
                      <span>{erpStorage.formatMoney(grossSubtotal)}</span>
                    </div>
                    {totalTax > 0 && (
                      <div className="flex justify-between text-slate-300">
                        <span>Cr. Sales Tax Output ({state.productControl.SaleTaxAccountCode})</span>
                        <span>{erpStorage.formatMoney(totalTax)}</span>
                      </div>
                    )}
                    {freight > 0 && (
                      <div className="flex justify-between text-slate-300">
                        <span>Cr. Freight Account ({state.productControl.FreightAccountCode})</span>
                        <span>{erpStorage.formatMoney(freight)}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 flex justify-between">
                  <span>Perpetual Cost Posting:</span>
                  <span className="text-slate-300">Dr. COGS / Cr. Inventory</span>
                </div>
              </div>
            </div>
        </div>
      )}

      {/* TAB 2: INVOICE HISTORY TABLE */}
      {activeTab === 'invoices' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-3.5 py-2.5">Invoice #</th>
                  <th className="px-3.5 py-2.5">Date</th>
                  <th className="px-3.5 py-2.5">Customer Party</th>
                  <th className="px-3.5 py-2.5">Warehouse</th>
                  <th className="px-3.5 py-2.5">Cost Center</th>
                  <th className="px-3.5 py-2.5">Type</th>
                  <th className="px-3.5 py-2.5 text-right">Gross</th>
                  {isTaxEnabled && <th className="px-3.5 py-2.5 text-right">Tax</th>}
                  <th className="px-3.5 py-2.5 text-right">Net Bill</th>
                  <th className="px-3.5 py-2.5 text-center">Ledger Voucher</th>
                  <th className="px-3.5 py-2.5 text-center">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.saleInvoices.map((inv) => (
                  <tr key={inv.SaleInvoiceCode} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900">
                      {inv.SaleInvoiceCode}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{inv.InvoiceDate}</td>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-800">{inv.Name}</td>
                    <td className="px-3.5 py-2.5 text-slate-600 font-mono">{inv.LOCATIONID}</td>
                    <td className="px-3.5 py-2.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        <Building className="w-3 h-3 text-amber-600" />
                        <span>{inv.GroupCode || 'CC-01'}</span>
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5">
                      {(() => {
                        const mode = inv.PaymentMode || inv.SalesType;
                        return (
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                              mode === 'Cash'
                                ? 'bg-emerald-100 text-emerald-800'
                                : mode === 'Bank'
                                ? 'bg-indigo-100 text-indigo-800'
                                : mode === 'Both'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {mode === 'Both' ? 'Cash + Bank' : mode}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                      {erpStorage.formatMoney(inv.TotalAmount)}
                    </td>
                    {isTaxEnabled && (
                      <td className="px-3.5 py-2.5 text-right font-mono text-indigo-700">
                        {erpStorage.formatMoney(inv.SaleTaxAmount)}
                      </td>
                    )}
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-900">
                      {erpStorage.formatMoney(inv.NetAmount)}
                    </td>
                    <td className="px-3.5 py-2.5 text-center">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>{inv.VoucherID}</span>
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-center">
                      <button
                        onClick={() => handlePrintInvoice(inv)}
                        className="p-1.5 rounded hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 transition cursor-pointer"
                        title="Print Tax Invoice"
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

      {/* TAB 3: SALE RETURNS HISTORY TABLE */}
      {activeTab === 'returns' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-rose-600" />
                <span>Sales Return & Credit Notes Register (saller.SRHeader)</span>
              </h2>
              <p className="text-xs text-slate-500">
                Processed customer returns, inventory restocking, and automated sales reversal vouchers
              </p>
            </div>
            <button
              onClick={() => setActiveTab('new_return')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer flex items-center gap-1.5 shadow-xs self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Sale Return</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-3.5 py-2.5">Return #</th>
                  <th className="px-3.5 py-2.5">Date</th>
                  <th className="px-3.5 py-2.5">Customer Party</th>
                  <th className="px-3.5 py-2.5">Warehouse</th>
                  <th className="px-3.5 py-2.5">Cost Center</th>
                  <th className="px-3.5 py-2.5">Mode</th>
                  <th className="px-3.5 py-2.5 text-right">Gross</th>
                  {isTaxEnabled && <th className="px-3.5 py-2.5 text-right">Sales Tax</th>}
                  <th className="px-3.5 py-2.5 text-right">Net Credit ({curSymbol})</th>
                  <th className="px-3.5 py-2.5 text-center">Ledger Voucher</th>
                  <th className="px-3.5 py-2.5 text-center">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.saleReturns.length === 0 ? (
                  <tr>
                    <td colSpan={isTaxEnabled ? 11 : 10} className="px-4 py-8 text-center text-slate-400">
                      No sales return transactions found. Click "Create Sale Return" to issue a return credit note.
                    </td>
                  </tr>
                ) : (
                  state.saleReturns.map((sr) => (
                    <tr key={sr.SrNo} className="hover:bg-slate-50 transition-colors">
                      <td className="px-3.5 py-2.5 font-mono font-bold text-rose-700">
                        {sr.SrNo}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600">{sr.SrDate}</td>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">{sr.Name}</td>
                      <td className="px-3.5 py-2.5 text-slate-600 font-mono">{sr.LOCATIONID}</td>
                      <td className="px-3.5 py-2.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          <Building className="w-3 h-3 text-amber-600" />
                          <span>{sr.GroupCode || 'CC-01'}</span>
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                            sr.SrType === 'Cash'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {sr.SrType}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                        {erpStorage.formatMoney(sr.GrossAmount)}
                      </td>
                      {isTaxEnabled && (
                        <td className="px-3.5 py-2.5 text-right font-mono text-indigo-700">
                          {erpStorage.formatMoney(sr.STAmount)}
                        </td>
                      )}
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-rose-700">
                        {erpStorage.formatMoney(sr.NetAmount)}
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>{sr.VoucherID}</span>
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <button
                          onClick={() => handlePrintSaleReturn(sr)}
                          className="p-1.5 rounded hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition cursor-pointer"
                          title={`Print Sale Return (${srtnPrintPref.paperFormat} · ${srtnPrintPref.language === 'ur' ? 'اردو' : 'EN'})`}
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

      {/* TAB 4: NEW SALE RETURN POS FORM */}
      {activeTab === 'new_return' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-5 text-xs">
          {editingDocNo && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg flex items-center justify-between gap-3 text-xs text-amber-900 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-amber-200 text-amber-900 font-bold rounded text-[10px]">
                  EDITING UN-POSTED RETURN NOTE
                </span>
                <span>
                  You are editing un-posted return note <strong>#{editingDocNo}</strong>. System GL vouchers were purged and inventory adjusted. Modify details and click &quot;Post Return&quot; to re-save.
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
              <span className="text-sm font-bold text-slate-900">Return Note #:</span>
              <span className="font-mono font-bold text-sm bg-rose-50 text-rose-800 px-2.5 py-1 rounded border border-rose-200">
                {editingDocNo || nextReturnNo}
              </span>
            </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-500 font-medium">Return Mode:</span>
                <button
                  type="button"
                  onClick={() => setReturnType('Credit')}
                  className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition-colors ${
                    returnType === 'Credit'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Credit Note
                </button>
                <button
                  type="button"
                  onClick={() => setReturnType('Cash')}
                  className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition-colors ${
                    returnType === 'Cash'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Cash Refund
                </button>
              </div>
            </div>

            {/* Header Fields: Customer, Date, Warehouse, Cost Center */}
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
                <label className="block font-semibold text-slate-700 mb-1">
                  {returnType === 'Cash' ? 'Cash Account' : 'Customer Account *'}
                </label>
                {returnType === 'Cash' ? (
                  <input
                    type="text"
                    readOnly
                    value="Walk-In Cash Customer (01-001-0001)"
                    className="w-full px-2.5 py-1.5 border border-slate-200 bg-slate-50 rounded text-slate-600 outline-none text-xs"
                  />
                ) : (
                  <AccountSearchCombobox
                    accounts={state.chartOfAccounts}
                    masterCodePrefix="01-002"
                    value={returnCustomerCode}
                    onChange={(acc) => setReturnCustomerCode(acc.AccountCode)}
                    placeholder="Search Customer by Code or Name..."
                    showBalance={true}
                    showCreditLimit={false}
                  />
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Restock Warehouse</label>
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

            {/* Line Items Table */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-slate-800 text-xs">
                  Returned Items (saller.SRDetail)
                </span>
                <button
                  type="button"
                  onClick={handleAddReturnLine}
                  className="flex items-center gap-1 text-rose-700 hover:text-rose-900 font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Line Item</span>
                </button>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg shadow-2xs">
                <table className="w-full text-left text-xs min-w-[1050px]">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5 w-12 min-w-[48px] text-center">#</th>
                      <th className="px-3 py-2.5 min-w-[290px]">Item / Product</th>
                      <th className="px-3 py-2.5 w-24 min-w-[95px] text-right">Return Qty</th>
                      <th className="px-3 py-2.5 w-32 min-w-[120px] text-right">Rate ({curSymbol})</th>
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
                            rateType="sale"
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
                            value={line.SaleRate}
                            onChange={(e) =>
                              handleQtyOrRateChangeReturn(idx, 'SaleRate', parseFloat(e.target.value) || 0)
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
                            value={line.DiscountRate}
                            onChange={(e) =>
                              handleQtyOrRateChangeReturn(idx, 'DiscountRate', parseFloat(e.target.value) || 0)
                            }
                            className="w-full min-w-[72px] px-2.5 py-1.5 border border-slate-300 rounded text-right font-mono text-sm outline-none bg-white focus:ring-2 focus:ring-rose-500"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-rose-600 font-semibold text-xs">
                          {erpStorage.formatMoney(line.DiscountAmount)}
                        </td>
                        {isTaxEnabled && (
                          <td className="px-3 py-2 text-right font-mono text-slate-700 font-semibold text-xs">
                            {line.STRate}%
                          </td>
                        )}
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 text-sm">
                          {erpStorage.formatMoney(isTaxEnabled ? line.NetAmount : line.Amount - line.DiscountAmount)}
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
              <label className="block font-semibold text-slate-700 mb-1">Return Reason / Remarks</label>
              <input
                type="text"
                placeholder="Reason for goods return or reference invoice number..."
                value={returnRemarks}
                onChange={(e) => setReturnRemarks(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none bg-white"
              />
            </div>

            {/* Bottom Section: Return Credit Summary & Automated Ledger Impact */}
            <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Return Credit Summary */}
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
                <h2 className="font-bold text-sm text-slate-900 flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-rose-600" />
                    <span>Return Credit Summary</span>
                  </span>
                  <span className="text-xs font-normal text-slate-500">{returnLines.length} Items</span>
                </h2>

                <div className="space-y-2 text-slate-600">
                  <div className="flex justify-between">
                    <span>Gross Value:</span>
                    <span className="font-mono font-semibold">{erpStorage.formatMoney(returnGrossSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-rose-600">
                    <span>Discount Reversed:</span>
                    <span className="font-mono">-{erpStorage.formatMoney(returnTotalDiscount)}</span>
                  </div>
                  {isTaxEnabled && (
                    <div className="flex justify-between text-indigo-700">
                      <span>Sales Tax Reversal ({companyTaxRate}%):</span>
                      <span className="font-mono font-semibold">+{erpStorage.formatMoney(returnTotalTax)}</span>
                    </div>
                  )}
                  <div className="pt-3 border-t border-slate-200 flex justify-between items-baseline font-bold text-slate-900 text-sm">
                    <span>Credit Total:</span>
                    <span className="text-base text-rose-700 font-mono">
                      {erpStorage.formatMoney(returnNetTotal)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePostReturn}
                  className="w-full py-2.5 px-4 rounded-lg font-bold text-white bg-rose-600 hover:bg-rose-700 cursor-pointer shadow-xs flex items-center justify-center gap-2 transition-colors mt-3"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Post Return (Credit Note & Restock)</span>
                </button>
              </div>

              {/* Automated General Ledger Impact Preview */}
              <div className="bg-slate-900 text-white rounded-xl border border-slate-800 p-5 space-y-3 text-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="font-bold text-[11px] text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Receipt className="w-4 h-4" />
                      <span>Automated Ledger Rule (SRTN Voucher)</span>
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">CC: {returnCostCenter}</span>
                  </div>

                  <div className="space-y-1.5 font-mono text-[11px] mt-3">
                    <div className="flex justify-between text-rose-400">
                      <span>Dr. Sales Return & Allowances</span>
                      <span>{erpStorage.formatMoney(returnGrossSubtotal)}</span>
                    </div>
                    {returnTotalTax > 0 && (
                      <div className="flex justify-between text-rose-400">
                        <span>Dr. Sales Tax Output (Reversed)</span>
                        <span>{erpStorage.formatMoney(returnTotalTax)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-emerald-400">
                      <span>Cr. {returnType === 'Cash' ? 'Cash in Hand' : 'Customer Account'}</span>
                      <span>{erpStorage.formatMoney(returnNetTotal)}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 flex justify-between">
                  <span>Inventory Restock:</span>
                  <span className="text-slate-300">Dr. Inventory / Cr. COGS</span>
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
