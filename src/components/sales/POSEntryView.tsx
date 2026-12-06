import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Printer,
  CheckCircle2,
  Coins,
  Landmark,
  ArrowLeftRight,
  UserCheck,
  Barcode,
  Receipt,
  Building,
  AlertCircle,
  Lock,
  History,
  RotateCcw,
  Phone,
  Maximize2,
  Minimize2,
  LayoutGrid,
  QrCode,
} from 'lucide-react';
import { erpStorage, ERPState } from '../../services/storageService';
import { SaleInvoiceHeader, SaleInvoiceDetail } from '../../types/erp';
import { ItemSearchCombobox } from '../common/ItemSearchCombobox';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';
import { UniversalPrintModal } from '../common/UniversalPrintModal';
import { FormPrintSelector } from '../common/FormPrintSelector';
import { PrintDocumentOptions, PrintLanguage, PrintPaperFormat } from '../../services/printService';
import {
  FormPrintPreference,
  buildInventoryFormPrintOptions,
  getFormPrintPreference,
  normalizeSaleInvoice,
  saveFormPrintPreference,
} from '../../services/inventoryPrintTemplates';

export type POSPaymentMode = 'Cash' | 'Bank' | 'Both';

interface POSEntryViewProps {
  state: ERPState;
  onNavigate?: (tab: string) => void;
}

export const POSEntryView: React.FC<POSEntryViewProps> = ({ state, onNavigate }) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  const isTaxEnabled = state.company?.TaxEnabled !== false;
  const companyTaxRate = isTaxEnabled ? (state.company?.DefaultTaxRate ?? 17) : 0;

  const minEntryDate = erpStorage.getMinAllowedEntryDate(state.currentUser);
  const clampEntryDate = (d: string) => (minEntryDate && (!d || d < minEntryDate) ? minEntryDate : d);

  // Full screen POS mode enabled by default so Rate, Amount & Discount columns display clearly without cramping
  const [isFullScreen, setIsFullScreen] = useState<boolean>(true);
  const [activeSubTab, setActiveSubTab] = useState<'terminal' | 'history'>('terminal');
  const [formError, setFormError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Print preference for POS (defaults to Thermal 80mm, supports A4 / A5 / Thermal & EN / Urdu)
  const [posPrintPref, setPosPrintPref] = useState<FormPrintPreference>(() =>
    getFormPrintPreference('POS')
  );
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printOptions, setPrintOptions] = useState<PrintDocumentOptions | null>(null);

  // Accounts lists for Cash & Bank payment modes
  const cashAccounts = useMemo(
    () => state.chartOfAccounts.filter((a) => a.AccountCategory === 'Cash' && a.LevelNo === 3 && a.Active !== '0'),
    [state.chartOfAccounts]
  );
  const bankAccounts = useMemo(
    () => state.chartOfAccounts.filter((a) => a.AccountCategory === 'Bank' && a.LevelNo === 3 && a.Active !== '0'),
    [state.chartOfAccounts]
  );

  const defaultCashCode =
    cashAccounts.find((a) => a.AccountCode === state.productControl.CashAccount)?.AccountCode ||
    cashAccounts[0]?.AccountCode ||
    state.productControl.CashAccount ||
    '01-001-0001';
  const defaultBankCode = bankAccounts[0]?.AccountCode || '01-001-0003';

  // Helper to resolve item tax rate & minimum allowed sale rate (PurchaseRate)
  const resolveItemTaxRate = (item?: { taxable?: string }) => {
    if (!isTaxEnabled) return 0;
    return item?.taxable === 'N' ? 0 : companyTaxRate;
  };

  const getPurchaseRateForLine = (line: SaleInvoiceDetail): number => {
    const matched = state.items.find((i) => i.ItemCode === line.ItemCode);
    return Number(matched?.PurchaseRate ?? line.CostRate ?? 0);
  };

  // Header State
  const [posDate, setPosDate] = useState(() => clampEntryDate(new Date().toISOString().split('T')[0]));
  const [editingDocNo, setEditingDocNo] = useState<string | null>(null);
  const nextPosNo = erpStorage.getNextDocNo('POS', posDate);
  const activeDocNo = editingDocNo || nextPosNo;

  const [locationId, setLocationId] = useState(state.locations[0]?.LOCATIONID || 'WH-01');
  const [costCenter, setCostCenter] = useState<string>(
    state.costCentres[0]?.GROUPCODE || state.costCentres[0]?.GroupCode || 'CC-01'
  );

  // Customer Selection + Editable Customer Name
  const [customerMode, setCustomerMode] = useState<'walkin' | 'account'>('walkin');
  const [customerAccountCode, setCustomerAccountCode] = useState<string>(
    state.chartOfAccounts.find((a) => a.MasterCode === '01-002' && a.LevelNo === 3)?.AccountCode ||
      '01-002-0001'
  );
  const [customerName, setCustomerName] = useState<string>('Walk-In Cash Customer');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [freight, setFreight] = useState<number>(0);

  // Payment Mode: Cash / Bank / Both
  const [paymentMode, setPaymentMode] = useState<POSPaymentMode>('Cash');
  const [cashAccountCode, setCashAccountCode] = useState<string>(defaultCashCode);
  const [bankAccountCode, setBankAccountCode] = useState<string>(defaultBankCode);
  const [cashAmount, setCashAmount] = useState<number>(0);
  const [bankAmount, setBankAmount] = useState<number>(0);
  const [bankReference, setBankReference] = useState<string>('');
  const [amountTendered, setAmountTendered] = useState<number>(0);

  // Barcode / Quick SKU Input
  const [barcodeInput, setBarcodeInput] = useState<string>('');
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  // Cart Lines (start empty so first barcode/QR scan sets exact scanned item & qty)
  const createInitialLines = (): SaleInvoiceDetail[] => [];

  const [lines, setLines] = useState<SaleInvoiceDetail[]>(createInitialLines);

  useEffect(() => {
    if (activeSubTab === 'terminal') {
      const timer = setTimeout(() => barcodeInputRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [activeSubTab]);

  // Check for staged unposted POS draft
  useEffect(() => {
    const draft = erpStorage.getEditingDraft();
    if (!draft) return;
    if (draft.type === 'SINV' && draft.data && draft.data.IsPOS) {
      const inv: SaleInvoiceHeader = draft.data;
      setEditingDocNo(inv.SaleInvoiceCode || draft.docNo || null);
      if (inv.InvoiceDate) setPosDate(inv.InvoiceDate);
      if (inv.LOCATIONID) setLocationId(inv.LOCATIONID);
      if (inv.GroupCode) setCostCenter(inv.GroupCode);
      if (inv.Freight !== undefined) setFreight(Number(inv.Freight));
      if (inv.Remarks) setRemarks(inv.Remarks);
      if (inv.CustomerPhone) setCustomerPhone(inv.CustomerPhone);

      const isWalkIn =
        !inv.PartyCode ||
        inv.PartyCode === state.productControl.CashAccount ||
        cashAccounts.some((c) => c.AccountCode === inv.PartyCode);
      setCustomerMode(isWalkIn ? 'walkin' : 'account');
      if (!isWalkIn && inv.PartyCode) setCustomerAccountCode(inv.PartyCode);
      setCustomerName(inv.Name || 'Walk-In Cash Customer');

      const pm: POSPaymentMode =
        inv.PaymentMode === 'Bank' || inv.PaymentMode === 'Both' ? inv.PaymentMode : 'Cash';
      setPaymentMode(pm);
      if (inv.CashAccountCode) setCashAccountCode(inv.CashAccountCode);
      if (inv.BankAccountCode) setBankAccountCode(inv.BankAccountCode);
      if (inv.CashAmount !== undefined) setCashAmount(Number(inv.CashAmount));
      if (inv.BankAmount !== undefined) setBankAmount(Number(inv.BankAmount));
      if (inv.BankReference) setBankReference(inv.BankReference);
      if (inv.AmountTendered !== undefined) setAmountTendered(Number(inv.AmountTendered));

      if (Array.isArray(inv.items) && inv.items.length > 0) {
        setLines(inv.items);
      }
      setActiveSubTab('terminal');
      erpStorage.clearEditingDraft();
    }
  }, []);

  // Re-sync line tax rates if Company Tax setting changes
  const prevTaxCfgRef = useRef({ enabled: isTaxEnabled, rate: companyTaxRate });
  useEffect(() => {
    const prev = prevTaxCfgRef.current;
    if (prev.enabled === isTaxEnabled && prev.rate === companyTaxRate) return;
    prevTaxCfgRef.current = { enabled: isTaxEnabled, rate: companyTaxRate };

    setLines((prevLines) =>
      prevLines.map((l) => {
        const itm = state.items.find((i) => i.ItemCode === l.ItemCode);
        const nextTaxRate = !isTaxEnabled ? 0 : itm?.taxable === 'N' ? 0 : companyTaxRate;
        const taxableBase = l.Amount - l.DiscountAmount;
        const nextTaxAmt = (taxableBase * nextTaxRate) / 100;
        return {
          ...l,
          STRate: nextTaxRate,
          SaleTaxAmount: nextTaxAmt,
          TotalAmount: taxableBase + nextTaxAmt,
        };
      })
    );
  }, [isTaxEnabled, companyTaxRate, state.items]);

  // Totals calculation
  const grossSubtotal = lines.reduce((sum, l) => sum + l.Amount, 0);
  const totalDiscount = lines.reduce((sum, l) => sum + l.DiscountAmount, 0);
  const totalTax = isTaxEnabled ? lines.reduce((sum, l) => sum + l.SaleTaxAmount, 0) : 0;
  const totalQty = lines.reduce((sum, l) => sum + l.Quantity, 0);
  const netPayable = +(grossSubtotal - totalDiscount + totalTax + Number(freight || 0)).toFixed(2);

  // Auto-sync Cash/Bank split amounts when netPayable changes or mode switches
  useEffect(() => {
    if (paymentMode === 'Cash') {
      setCashAmount(netPayable);
      setBankAmount(0);
    } else if (paymentMode === 'Bank') {
      setCashAmount(0);
      setBankAmount(netPayable);
    } else if (paymentMode === 'Both') {
      setCashAmount((prevCash) => {
        const clampedCash =
          prevCash > 0 && prevCash < netPayable ? +prevCash.toFixed(2) : +(netPayable / 2).toFixed(2);
        const remBank = +(netPayable - clampedCash).toFixed(2);
        setBankAmount(Math.max(0, remBank));
        return clampedCash;
      });
    }
  }, [netPayable, paymentMode]);

  const handlePaymentModeSwitch = (mode: POSPaymentMode) => {
    setFormError(null);
    setPaymentMode(mode);
    if (mode === 'Cash') {
      setCashAmount(netPayable);
      setBankAmount(0);
    } else if (mode === 'Bank') {
      setCashAmount(0);
      setBankAmount(netPayable);
    } else {
      const halfCash = +(netPayable / 2).toFixed(2);
      const remBank = +(netPayable - halfCash).toFixed(2);
      setCashAmount(halfCash);
      setBankAmount(remBank);
    }
  };

  const handleSplitCashChange = (val: number) => {
    const clean = Math.max(0, Math.min(netPayable, Number.isFinite(val) ? val : 0));
    setCashAmount(+clean.toFixed(2));
    setBankAmount(+Math.max(0, netPayable - clean).toFixed(2));
  };

  const handleSplitBankChange = (val: number) => {
    const clean = Math.max(0, Math.min(netPayable, Number.isFinite(val) ? val : 0));
    setBankAmount(+clean.toFixed(2));
    setCashAmount(+Math.max(0, netPayable - clean).toFixed(2));
  };

  const changeReturn =
    paymentMode === 'Cash'
      ? Math.max(0, +(Number(amountTendered || 0) - netPayable).toFixed(2))
      : paymentMode === 'Both'
      ? Math.max(0, +(Number(amountTendered || 0) - cashAmount).toFixed(2))
      : 0;

  // Line Item Handlers (supports qtyToAdd e.g. 5*ItemID)
  const addOrIncrementItem = (itemCode: string, qtyToAdd: number = 1) => {
    const item = state.items.find((i) => i.ItemCode === itemCode);
    if (!item) return;
    const safeQtyToAdd = qtyToAdd > 0 && Number.isFinite(qtyToAdd) ? qtyToAdd : 1;

    setLines((prev) => {
      const existingIdx = prev.findIndex((l) => l.ItemCode === item.ItemCode);
      if (existingIdx >= 0) {
        const updated = [...prev];
        const cur = updated[existingIdx];
        const qty = +(cur.Quantity + safeQtyToAdd).toFixed(3);
        const amt = +(qty * cur.SaleRate).toFixed(2);
        const discAmt = +((amt * cur.DiscountRate) / 100).toFixed(2);
        const taxRate = isTaxEnabled ? cur.STRate : 0;
        const taxAmt = +(((amt - discAmt) * taxRate) / 100).toFixed(2);
        updated[existingIdx] = {
          ...cur,
          Quantity: qty,
          Amount: amt,
          DiscountAmount: discAmt,
          SaleTaxAmount: taxAmt,
          TotalAmount: +(amt - discAmt + taxAmt).toFixed(2),
        };
        return updated;
      }

      const taxRate = resolveItemTaxRate(item);
      const effectiveRate = Math.max(item.SaleRate, item.PurchaseRate || 0);
      const amt = +(safeQtyToAdd * effectiveRate).toFixed(2);
      const taxAmt = +((amt * taxRate) / 100).toFixed(2);
      return [
        ...prev,
        {
          SaleInvoiceCode: activeDocNo,
          SeqNo: prev.length + 1,
          ItemCode: item.ItemCode,
          ItemName: item.ItemName,
          MeasuringUnit: item.MeasuringUnit,
          Quantity: safeQtyToAdd,
          SaleRate: effectiveRate,
          Amount: amt,
          DiscountRate: 0,
          DiscountAmount: 0,
          STRate: taxRate,
          SaleTaxAmount: taxAmt,
          TotalAmount: +(amt + taxAmt).toFixed(2),
          CostRate: item.PurchaseRate,
          GroupCode: costCenter,
        },
      ];
    });
  };

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = barcodeInput.trim();
    if (!raw) return;

    const rawLower = raw.toLowerCase();
    // First check exact ItemCode match before checking qty*ItemID multiplier syntax
    let qtyToAdd = 1;
    let query = rawLower;

    const exactRawMatch = state.items.find((i) => i.ItemCode.toLowerCase() === rawLower);
    if (!exactRawMatch) {
      const multiplierMatch = raw.match(/^\s*(\d+(?:\.\d+)?)\s*\*\s*(.+?)\s*$/);
      if (multiplierMatch) {
        const parsedQty = parseFloat(multiplierMatch[1]);
        const targetPart = multiplierMatch[2].trim().toLowerCase();
        if (parsedQty > 0 && targetPart) {
          qtyToAdd = parsedQty;
          query = targetPart;
        }
      }
    }

    const match =
      exactRawMatch ||
      state.items.find((i) => i.ItemCode.toLowerCase() === query) ||
      state.items.find((i) => i.ItemName.toLowerCase().includes(query));

    if (match) {
      addOrIncrementItem(match.ItemCode, qtyToAdd);
      setBarcodeInput('');
      setFormError(null);
      barcodeInputRef.current?.focus();
    } else {
      setFormError(`No product found matching SKU / name "${barcodeInput}".`);
    }
  };

  const handleItemSelect = (index: number, itemCode: string) => {
    const item = state.items.find((i) => i.ItemCode === itemCode);
    if (!item) return;

    setLines((prev) => {
      const updated = [...prev];
      const qty = updated[index].Quantity;
      const rate = Math.max(item.SaleRate, item.PurchaseRate || 0);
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
        SaleRate: rate,
        Amount: amount,
        DiscountAmount: discAmt,
        STRate: taxRate,
        SaleTaxAmount: taxAmt,
        TotalAmount: amount - discAmt + taxAmt,
        CostRate: item.PurchaseRate,
        GroupCode: costCenter,
      };
      return updated;
    });
  };

  const handleLineChange = (
    index: number,
    field: 'Quantity' | 'SaleRate' | 'DiscountRate' | 'DiscountAmount',
    val: number
  ) => {
    setLines((prev) => {
      const updated = [...prev];
      const cur = updated[index];
      const qty = field === 'Quantity' ? Math.max(1, val) : cur.Quantity;
      const rate = field === 'SaleRate' ? Math.max(0, val) : cur.SaleRate;
      const amount = +(qty * rate).toFixed(2);

      let discRate = cur.DiscountRate;
      let discAmt = cur.DiscountAmount;
      if (field === 'DiscountAmount') {
        discAmt = Math.max(0, Math.min(amount, val));
        discRate = amount > 0 ? +((discAmt / amount) * 100).toFixed(2) : 0;
      } else {
        if (field === 'DiscountRate') {
          discRate = Math.max(0, Math.min(100, val));
        }
        discAmt = +((amount * discRate) / 100).toFixed(2);
      }

      const effTaxRate = isTaxEnabled ? cur.STRate : 0;
      const taxAmt = +(((amount - discAmt) * effTaxRate) / 100).toFixed(2);
      const total = +(amount - discAmt + taxAmt).toFixed(2);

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

  // Enforce SaleRate >= PurchaseRate when user finishes editing rate
  const handleSaleRateBlur = (index: number) => {
    const line = lines[index];
    if (!line) return;
    const minPurchaseRate = getPurchaseRateForLine(line);
    if (line.SaleRate < minPurchaseRate) {
      setFormError(
        `Sale Rate for "${line.ItemName}" cannot be less than Purchase Rate (${erpStorage.formatMoney(minPurchaseRate)}). Rate reset to ${erpStorage.formatMoney(minPurchaseRate)}.`
      );
      handleLineChange(index, 'SaleRate', minPurchaseRate);
    }
  };

  const handleAddEmptyRow = () => {
    const item = state.items[0];
    if (!item) return;
    const taxRate = resolveItemTaxRate(item);
    const effectiveRate = Math.max(item.SaleRate, item.PurchaseRate || 0);
    const taxAmt = (effectiveRate * taxRate) / 100;
    setLines((prev) => [
      ...prev,
      {
        SaleInvoiceCode: activeDocNo,
        SeqNo: prev.length + 1,
        ItemCode: item.ItemCode,
        ItemName: item.ItemName,
        MeasuringUnit: item.MeasuringUnit,
        Quantity: 1,
        SaleRate: effectiveRate,
        Amount: effectiveRate,
        DiscountRate: 0,
        DiscountAmount: 0,
        STRate: taxRate,
        SaleTaxAmount: taxAmt,
        TotalAmount: effectiveRate + taxAmt,
        CostRate: item.PurchaseRate,
        GroupCode: costCenter,
      },
    ]);
  };

  const handleRemoveLine = (index: number) => {
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  const resetFormForNextSale = () => {
    setEditingDocNo(null);
    setCustomerMode('walkin');
    setCustomerName('Walk-In Cash Customer');
    setCustomerPhone('');
    setRemarks('');
    setFreight(0);
    setBankReference('');
    setAmountTendered(0);
    setPaymentMode('Cash');
    setLines(createInitialLines());
    barcodeInputRef.current?.focus();
  };

  const handlePrintPosReceipt = (inv: SaleInvoiceHeader) => {
    const normalized = normalizeSaleInvoice(inv, state);
    const opts = buildInventoryFormPrintOptions(
      normalized,
      state,
      posPrintPref.paperFormat,
      posPrintPref.language
    );
    setPrintOptions(opts);
    setPrintModalOpen(true);
  };

  const handleModalPrintPrefChange = (paperFormat: PrintPaperFormat, language: PrintLanguage) => {
    const next = { paperFormat, language };
    saveFormPrintPreference('POS', next);
    setPosPrintPref(next);
  };

  const handlePostPOS = (openPrint: boolean) => {
    setFormError(null);
    setSuccessToast(null);

    const dateCheck = erpStorage.validateEntryDate(posDate, 'POS Entry');
    if (!dateCheck.valid) {
      setFormError(dateCheck.message || 'Back-date entry is restricted.');
      return;
    }

    if (lines.length === 0) {
      setFormError('Please add at least one item to complete the POS sale.');
      return;
    }

    // Enforce SaleRate >= PurchaseRate across all line items
    const belowCostLine = lines.find((l) => l.SaleRate < getPurchaseRateForLine(l));
    if (belowCostLine) {
      const purRate = getPurchaseRateForLine(belowCostLine);
      setFormError(
        `Sale Rate for "${belowCostLine.ItemName}" (${erpStorage.formatMoney(belowCostLine.SaleRate)}) cannot be less than Purchase Rate (${erpStorage.formatMoney(purRate)}).`
      );
      return;
    }

    const cleanCustomerName = customerName.trim();
    if (!cleanCustomerName) {
      setFormError('Customer Name cannot be empty. Enter a customer name or Walk-In Customer.');
      return;
    }

    if (netPayable <= 0) {
      setFormError('Net payable total must be greater than zero.');
      return;
    }

    if (paymentMode === 'Both') {
      if (cashAmount <= 0 || bankAmount <= 0) {
        setFormError('For "Both (Cash + Bank)" payment mode, both Cash Amount and Bank Amount must be greater than 0.');
        return;
      }
      if (Math.abs(cashAmount + bankAmount - netPayable) > 0.05) {
        setFormError(
          `Split amounts (${erpStorage.formatMoney(cashAmount + bankAmount)}) must equal Net Payable (${erpStorage.formatMoney(netPayable)}).`
        );
        return;
      }
    }

    const cashAcc = cashAccounts.find((a) => a.AccountCode === cashAccountCode);
    const bankAcc = bankAccounts.find((a) => a.AccountCode === bankAccountCode);
    const docNoToUse = editingDocNo || nextPosNo;

    const finalCashAmt = paymentMode === 'Cash' ? netPayable : paymentMode === 'Both' ? cashAmount : 0;
    const finalBankAmt = paymentMode === 'Bank' ? netPayable : paymentMode === 'Both' ? bankAmount : 0;

    const partyCodeToUse =
      customerMode === 'account'
        ? customerAccountCode
        : paymentMode === 'Bank'
        ? bankAccountCode
        : cashAccountCode;

    const newInvoice: SaleInvoiceHeader = {
      SaleInvoiceCode: docNoToUse,
      InvoiceDate: posDate,
      PartyCode: partyCodeToUse,
      Name: cleanCustomerName,
      CustomerPhone: customerPhone.trim() || undefined,
      SalesType: 'Cash',
      IsPOS: true,
      PaymentMode: paymentMode,
      CashAccountCode: paymentMode !== 'Bank' ? cashAccountCode : undefined,
      CashAccountName: paymentMode !== 'Bank' ? cashAcc?.AccountName : undefined,
      CashAmount: finalCashAmt,
      BankAccountCode: paymentMode !== 'Cash' ? bankAccountCode : undefined,
      BankAccountName: paymentMode !== 'Cash' ? bankAcc?.AccountName : undefined,
      BankAmount: finalBankAmt,
      BankReference: paymentMode !== 'Cash' && bankReference.trim() ? bankReference.trim() : undefined,
      AmountTendered: amountTendered > 0 ? amountTendered : undefined,
      ChangeAmount: amountTendered > 0 ? changeReturn : undefined,
      TotalAmount: grossSubtotal,
      DiscountAmount: totalDiscount,
      SaleTaxAmount: totalTax,
      Freight: Number(freight || 0),
      NetAmount: netPayable,
      Status: '1',
      Remarks: remarks.trim() || undefined,
      VoucherType: 'SINV',
      VoucherID: docNoToUse,
      LOCATIONID: locationId,
      GroupCode: costCenter,
      items: lines.map((l, idx) => ({
        ...l,
        SeqNo: idx + 1,
        SaleInvoiceCode: docNoToUse,
        GroupCode: costCenter,
        STRate: isTaxEnabled ? l.STRate : 0,
        SaleTaxAmount: isTaxEnabled ? l.SaleTaxAmount : 0,
        TotalAmount: isTaxEnabled ? l.TotalAmount : l.Amount - l.DiscountAmount,
      })),
    };

    erpStorage.postSaleInvoice(newInvoice);
    erpStorage.clearEditingDraft();
    setSuccessToast(
      `POS Bill ${docNoToUse} posted for "${cleanCustomerName}" (${paymentMode} — ${erpStorage.formatMoney(netPayable)}).`
    );
    resetFormForNextSale();
    if (openPrint) {
      handlePrintPosReceipt(newInvoice);
    }
  };

  // POS History rows
  const posHistory = useMemo(
    () =>
      state.saleInvoices.filter(
        (inv) =>
          inv.IsPOS ||
          inv.SaleInvoiceCode.startsWith('POS-') ||
          inv.PaymentMode === 'Bank' ||
          inv.PaymentMode === 'Both'
      ),
    [state.saleInvoices]
  );

  const selectedCashAccName =
    cashAccounts.find((a) => a.AccountCode === cashAccountCode)?.AccountName || 'Cash Account';
  const selectedBankAccName =
    bankAccounts.find((a) => a.AccountCode === bankAccountCode)?.AccountName || 'Bank Account';

  const outerWrapperClass = isFullScreen
    ? 'fixed inset-0 z-40 bg-slate-100 flex flex-col overflow-hidden'
    : 'w-full p-3 sm:p-5 space-y-4';

  const bodyWrapperClass = isFullScreen
    ? 'flex-1 overflow-y-auto p-3 sm:p-4 lg:p-5 space-y-4'
    : 'space-y-4';

  return (
    <div className={outerWrapperClass}>
      {/* Top POS Bar (Full-Width) */}
      <div
        className={`bg-slate-900 text-white px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0 ${
          isFullScreen ? 'border-b border-slate-800 shadow-sm' : 'rounded-xl border border-slate-800 shadow-xs'
        }`}
      >
        <div className="flex items-center gap-3 flex-wrap">
          <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <ShoppingCart className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                POS Counter Terminal
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono">
                #{activeDocNo}
              </span>
              <span className="hidden sm:inline-block text-[11px] text-slate-400">
                {state.company?.Name} • FY {state.activeFiscalYear}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              Editable Customer Name • Payment Mode: Cash / Bank / Both • Sale Rate ≥ Purchase Rate Protected
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-white rounded-lg text-slate-900">
            <FormPrintSelector
              formCode="POS"
              value={posPrintPref}
              onChange={setPosPrintPref}
              label="Receipt"
              compact
            />
          </div>

          <button
            type="button"
            onClick={() => setActiveSubTab('terminal')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'terminal'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>POS Entry</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('history')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'history'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>POS Bills ({posHistory.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullScreen((prev) => !prev)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 cursor-pointer flex items-center gap-1.5"
            title={isFullScreen ? 'Exit Full Screen POS' : 'Expand POS to Full Screen'}
          >
            {isFullScreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Exit Full Screen</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Full Screen</span>
              </>
            )}
          </button>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('app_shortcuts')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer flex items-center gap-1.5"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Shortcuts</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable POS Content Body */}
      <div className={bodyWrapperClass}>
        {/* Feedback Alerts */}
        {formError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span className="font-semibold">{formError}</span>
            </div>
            <button
              type="button"
              onClick={() => setFormError(null)}
              className="text-rose-600 hover:text-rose-800 font-bold text-xs cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {successToast && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs flex items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span className="font-semibold">{successToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessToast(null)}
              className="text-emerald-700 hover:text-emerald-900 font-bold text-xs cursor-pointer"
            >
              OK
            </button>
          </div>
        )}

        {activeSubTab === 'terminal' ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* LEFT / WIDE SCANNING & CART PANEL (9 of 12 columns on desktop) */}
            <div className="xl:col-span-9 space-y-4 min-w-0">
              {/* 1. PRODUCT SCANNING FIRST (Barcode / QR + Qty*ItemID Multiplier + Catalog Search) */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
                {editingDocNo && (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between">
                    <span>
                      Editing unposted POS bill <strong>#{editingDocNo}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={resetFormForNextSale}
                      className="text-amber-800 hover:underline font-semibold cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  </div>
                )}

                {/* Product Scanning Primary Row */}
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 grid grid-cols-1 lg:grid-cols-12 gap-3 items-end text-xs">
                  <div className="lg:col-span-7">
                    <form onSubmit={handleBarcodeSubmit}>
                      <label className="font-bold text-emerald-950 mb-1.5 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5">
                          <Barcode className="w-4 h-4 text-emerald-700" />
                          <span>Product Scanning (Barcode / QR Code)</span>
                        </span>
                        <span className="text-[11px] font-medium text-emerald-800 font-mono flex items-center gap-1">
                          <QrCode className="w-3.5 h-3.5" />
                          <span>Tip: 5*ItemID sets Qty = 5</span>
                        </span>
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1 flex items-center">
                          <Barcode className="w-4 h-4 text-emerald-600 absolute left-3 pointer-events-none" />
                          <input
                            ref={barcodeInputRef}
                            type="text"
                            autoFocus
                            value={barcodeInput}
                            onChange={(e) => setBarcodeInput(e.target.value)}
                            placeholder="Scan barcode/QR or type ITM-001 or 5*ITM-001 & press Enter..."
                            className="w-full pl-9 pr-3 py-2 border border-emerald-300 rounded-lg text-sm font-mono font-semibold outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900"
                          />
                        </div>
                        <button
                          type="submit"
                          className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer shrink-0 shadow-2xs"
                        >
                          Scan / Add
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="lg:col-span-5">
                    <label className="block font-bold text-slate-800 mb-1.5">
                      Add Product from Catalog
                    </label>
                    <ItemSearchCombobox
                      items={state.items}
                      value=""
                      onChange={(item) => addOrIncrementItem(item.ItemCode, 1)}
                      placeholder="Search product by name or code..."
                      rateType="sale"
                      showStock={true}
                    />
                  </div>
                </div>

                {/* Bill Header Metadata Columns (after Product Scanning) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs items-end pt-1">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">POS Receipt #</label>
                    <input
                      type="text"
                      readOnly
                      value={activeDocNo}
                      className="w-full px-2.5 py-1.5 bg-slate-100 border border-slate-200 rounded-lg font-mono font-bold text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span>Date</span>
                      {minEntryDate && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-700 font-medium">
                          <Lock className="w-2.5 h-2.5" /> ≥ {minEntryDate}
                        </span>
                      )}
                    </label>
                    <input
                      type="date"
                      min={minEntryDate || undefined}
                      value={posDate}
                      onChange={(e) => {
                        setFormError(null);
                        setPosDate(e.target.value);
                      }}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Warehouse</label>
                    <select
                      value={locationId}
                      onChange={(e) => setLocationId(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {state.locations.map((loc) => (
                        <option key={loc.LOCATIONID} value={loc.LOCATIONID}>
                          {loc.LOCATIONID} - {loc.DESCRIPTION}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Cost Center</label>
                    <select
                      value={costCenter}
                      onChange={(e) => setCostCenter(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {state.costCentres.map((cc) => {
                        const code = cc.GROUPCODE || cc.GroupCode || 'CC-01';
                        const name = cc.GROUPNAME || cc.GroupName || 'Store';
                        return (
                          <option key={code} value={code}>
                            {code} - {name}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>
              </div>

              {/* 2. POS CART ITEMS DETAIL TABLE */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-xs">
                    POS Cart Items ({lines.length} lines • {totalQty} units)
                  </span>
                  <button
                    type="button"
                    onClick={handleAddEmptyRow}
                    className="flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-semibold text-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Blank Row</span>
                  </button>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs min-w-[980px]">
                    <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-2.5 py-2.5 w-10 min-w-[36px] text-center">#</th>
                        <th className="px-2.5 py-2.5 min-w-[240px]">Item / Product</th>
                        <th className="px-2.5 py-2.5 w-28 min-w-[116px] text-center">Qty</th>
                        <th className="px-2.5 py-2.5 w-32 min-w-[130px] text-right">Rate ({curSymbol})</th>
                        <th className="px-2.5 py-2.5 w-28 min-w-[110px] text-right">Amount ({curSymbol})</th>
                        <th className="px-2.5 py-2.5 w-24 min-w-[92px] text-right">Disc %</th>
                        <th className="px-2.5 py-2.5 w-32 min-w-[125px] text-right">Disc. Amt ({curSymbol})</th>
                        {isTaxEnabled && (
                          <th className="px-2.5 py-2.5 w-20 min-w-[68px] text-right">Tax %</th>
                        )}
                        <th className="px-2.5 py-2.5 w-32 min-w-[115px] text-right">Total ({curSymbol})</th>
                        <th className="px-2 py-2.5 w-10 min-w-[40px] text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lines.length === 0 ? (
                        <tr>
                          <td
                            colSpan={isTaxEnabled ? 10 : 9}
                            className="px-4 py-10 text-center text-slate-400 text-xs"
                          >
                            Cart is empty. Scan a barcode / QR code (e.g.{' '}
                            <span className="font-mono font-bold text-slate-600">ITM-001</span> or{' '}
                            <span className="font-mono font-bold text-emerald-700">5*ITM-001</span>) or select a product above.
                          </td>
                        </tr>
                      ) : (
                        lines.map((line, idx) => {
                          const purchaseRate = getPurchaseRateForLine(line);
                          const isBelowCost = line.SaleRate < purchaseRate;

                          return (
                            <tr key={idx} className="hover:bg-slate-50/80 transition-colors align-top">
                              <td className="px-2.5 py-3 text-center text-slate-400 font-medium">{idx + 1}</td>
                              <td className="px-2.5 py-2 min-w-[240px]">
                                <ItemSearchCombobox
                                  items={state.items}
                                  value={line.ItemCode}
                                  onChange={(it) => handleItemSelect(idx, it.ItemCode)}
                                  compact={true}
                                  rateType="sale"
                                  showStock={true}
                                />
                                <div className="mt-0.5 text-[10px] font-mono text-slate-400">
                                  Min Cost / Pur. Rate: {erpStorage.formatMoney(purchaseRate)}
                                </div>
                              </td>
                              <td className="px-2 py-2 min-w-[116px]">
                                <div className="inline-flex items-center border border-slate-300 rounded-md bg-white overflow-hidden w-full justify-between">
                                  <button
                                    type="button"
                                    onClick={() => handleLineChange(idx, 'Quantity', Math.max(1, line.Quantity - 1))}
                                    className="px-2 py-1.5 hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <input
                                    type="number"
                                    min={1}
                                    step="any"
                                    value={line.Quantity}
                                    onChange={(e) =>
                                      handleLineChange(idx, 'Quantity', parseFloat(e.target.value) || 1)
                                    }
                                    className="w-12 py-1 text-center font-bold font-mono text-sm outline-none bg-transparent"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleLineChange(idx, 'Quantity', line.Quantity + 1)}
                                    className="px-2 py-1.5 hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                              <td className="px-2 py-2 min-w-[130px]">
                                <input
                                  type="number"
                                  step="any"
                                  min={purchaseRate}
                                  value={line.SaleRate}
                                  onChange={(e) =>
                                    handleLineChange(idx, 'SaleRate', parseFloat(e.target.value) || 0)
                                  }
                                  onBlur={() => handleSaleRateBlur(idx)}
                                  className={`w-full min-w-[110px] px-2.5 py-1.5 border rounded-md text-right font-mono font-bold text-sm outline-none bg-white focus:ring-2 ${
                                    isBelowCost
                                      ? 'border-rose-500 text-rose-700 bg-rose-50 focus:ring-rose-500'
                                      : 'border-slate-300 text-slate-900 focus:ring-emerald-500'
                                  }`}
                                />
                                {isBelowCost && (
                                  <div className="text-[10px] font-semibold text-rose-600 text-right mt-0.5">
                                    Min: {erpStorage.formatMoney(purchaseRate)}
                                  </div>
                                )}
                              </td>
                              <td className="px-2.5 py-3 text-right font-mono text-slate-700 font-semibold text-xs whitespace-nowrap min-w-[110px]">
                                {erpStorage.formatMoney(line.Amount)}
                              </td>
                              <td className="px-2 py-2 min-w-[92px]">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  step="any"
                                  value={line.DiscountRate}
                                  onChange={(e) =>
                                    handleLineChange(idx, 'DiscountRate', parseFloat(e.target.value) || 0)
                                  }
                                  className="w-full min-w-[74px] px-2.5 py-1.5 border border-slate-300 rounded-md text-right font-mono font-semibold text-sm outline-none bg-white focus:ring-2 focus:ring-emerald-500"
                                />
                              </td>
                              <td className="px-2 py-2 min-w-[125px]">
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={line.DiscountAmount}
                                  onChange={(e) =>
                                    handleLineChange(idx, 'DiscountAmount', parseFloat(e.target.value) || 0)
                                  }
                                  className="w-full min-w-[105px] px-2.5 py-1.5 border border-rose-200 rounded-md text-right font-mono text-rose-600 font-semibold text-sm outline-none bg-white focus:ring-2 focus:ring-emerald-500"
                                />
                              </td>
                              {isTaxEnabled && (
                                <td className="px-2.5 py-3 text-right font-mono text-slate-700 font-semibold whitespace-nowrap min-w-[68px]">
                                  {line.STRate}%
                                </td>
                              )}
                              <td className="px-2.5 py-3 text-right font-mono font-bold text-slate-900 text-sm whitespace-nowrap min-w-[115px]">
                                {erpStorage.formatMoney(
                                  isTaxEnabled ? line.TotalAmount : line.Amount - line.DiscountAmount
                                )}
                              </td>
                              <td className="px-2 py-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLine(idx)}
                                  className="text-slate-400 hover:text-rose-600 cursor-pointer p-1.5 rounded hover:bg-rose-50"
                                  title="Remove item"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Receipt Remarks / Note</label>
                    <input
                      type="text"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Counter note, packing instruction..."
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg bg-white outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Delivery / Packing Charges ({curSymbol})
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={freight}
                      onChange={(e) => setFreight(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono bg-white outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT SIDEBAR: Customer Selection, Payment Mode (Cash / Bank / Both), Totals & Checkout (3 of 12 columns) */}
            <div className="xl:col-span-3 space-y-4">
              {/* Customer Selection Card (Right Side) */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-1.5 font-bold text-sm text-slate-900">
                    <UserCheck className="w-4 h-4 text-emerald-600" />
                    <span>Customer</span>
                  </div>
                  <div className="inline-flex rounded-lg bg-slate-100 border border-slate-200 p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerMode('walkin');
                        if (!customerName.trim() || customerMode === 'account') {
                          setCustomerName('Walk-In Cash Customer');
                        }
                      }}
                      className={`px-2 py-1 rounded-md text-[10px] font-semibold transition cursor-pointer ${
                        customerMode === 'walkin'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Walk-In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerMode('account');
                        const matched = state.chartOfAccounts.find(
                          (a) => a.AccountCode === customerAccountCode
                        );
                        if (matched) setCustomerName(matched.AccountName);
                      }}
                      className={`px-2 py-1 rounded-md text-[10px] font-semibold transition cursor-pointer ${
                        customerMode === 'account'
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Customer A/c
                    </button>
                  </div>
                </div>

                {customerMode === 'account' && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Select Registered Customer
                    </label>
                    <AccountSearchCombobox
                      accounts={state.chartOfAccounts}
                      value={customerAccountCode}
                      onChange={(acc) => {
                        setCustomerAccountCode(acc.AccountCode);
                        setCustomerName(acc.AccountName);
                        if (acc.Phone) setCustomerPhone(acc.Phone);
                      }}
                      masterCodePrefix="01-002"
                      filterCategory="Customer"
                      placeholder="Select customer..."
                    />
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Customer Name <span className="text-emerald-700 font-normal">(Editable)</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Enter or change customer name..."
                      className="w-full px-3 py-1.5 border border-emerald-300 rounded-lg bg-white font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                    {customerName !== 'Walk-In Cash Customer' && (
                      <button
                        type="button"
                        onClick={() => setCustomerName('Walk-In Cash Customer')}
                        title="Reset to Walk-In Cash Customer"
                        className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Phone (Optional)
                  </label>
                  <div className="relative flex items-center">
                    <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="03xx-xxxxxxx"
                      className="w-full pl-8 pr-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Mode Card */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3.5 text-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h2 className="font-bold text-sm text-slate-900">Payment Mode</h2>
                  <span className="text-[11px] font-semibold text-slate-500">Cash / Bank / Both</span>
                </div>

                {/* 3-Way Segmented Mode Selector */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePaymentModeSwitch('Cash')}
                    className={`py-2 px-1.5 rounded-lg border font-bold text-xs flex flex-col items-center gap-1 transition cursor-pointer ${
                      paymentMode === 'Cash'
                        ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Coins className="w-4 h-4" />
                    <span>Cash</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePaymentModeSwitch('Bank')}
                    className={`py-2 px-1.5 rounded-lg border font-bold text-xs flex flex-col items-center gap-1 transition cursor-pointer ${
                      paymentMode === 'Bank'
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Landmark className="w-4 h-4" />
                    <span>Bank</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePaymentModeSwitch('Both')}
                    className={`py-2 px-1.5 rounded-lg border font-bold text-xs flex flex-col items-center gap-1 transition cursor-pointer ${
                      paymentMode === 'Both'
                        ? 'bg-purple-600 text-white border-purple-700 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>Both</span>
                  </button>
                </div>

                {/* Cash Account / Tender Controls */}
                {(paymentMode === 'Cash' || paymentMode === 'Both') && (
                  <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-2">
                    <div>
                      <label className="block font-semibold text-emerald-950 mb-1">
                        Cash Drawer / Safe Account
                      </label>
                      <select
                        value={cashAccountCode}
                        onChange={(e) => setCashAccountCode(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-emerald-300 rounded-lg bg-white text-slate-900 font-medium outline-none"
                      >
                        {cashAccounts.map((acc) => (
                          <option key={acc.AccountCode} value={acc.AccountCode}>
                            {acc.AccountCode} - {acc.AccountName}
                          </option>
                        ))}
                      </select>
                    </div>

                    {paymentMode === 'Both' && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="font-semibold text-emerald-950">
                            Cash Portion ({curSymbol})
                          </label>
                          <button
                            type="button"
                            onClick={() => handleSplitCashChange(+(netPayable / 2).toFixed(2))}
                            className="text-[10px] font-bold text-purple-700 hover:underline cursor-pointer"
                          >
                            50 / 50 Split
                          </button>
                        </div>
                        <input
                          type="number"
                          min={0}
                          max={netPayable}
                          step="any"
                          value={cashAmount}
                          onChange={(e) => handleSplitCashChange(parseFloat(e.target.value) || 0)}
                          className="w-full px-3 py-1.5 border border-emerald-400 rounded-lg bg-white font-mono font-bold text-emerald-800 text-sm outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-semibold text-emerald-950">
                          Cash Tendered (Optional)
                        </label>
                        <button
                          type="button"
                          onClick={() => setAmountTendered(paymentMode === 'Both' ? cashAmount : netPayable)}
                          className="text-[10px] font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          Exact Cash
                        </button>
                      </div>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={amountTendered || ''}
                        placeholder="Cash received..."
                        onChange={(e) => setAmountTendered(parseFloat(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 border border-emerald-300 rounded-lg bg-white font-mono outline-none"
                      />
                      {amountTendered > 0 && (
                        <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold text-emerald-900">
                          <span>Change Return:</span>
                          <span className="font-mono text-sm">{erpStorage.formatMoney(changeReturn)}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Bank Account / Card Controls */}
                {(paymentMode === 'Bank' || paymentMode === 'Both') && (
                  <div className="p-3 rounded-lg bg-indigo-50/70 border border-indigo-200 space-y-2">
                    <div>
                      <label className="block font-semibold text-indigo-950 mb-1">
                        Bank / Card / QR Account
                      </label>
                      <select
                        value={bankAccountCode}
                        onChange={(e) => setBankAccountCode(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-indigo-300 rounded-lg bg-white text-slate-900 font-medium outline-none"
                      >
                        {bankAccounts.map((acc) => (
                          <option key={acc.AccountCode} value={acc.AccountCode}>
                            {acc.AccountCode} - {acc.AccountName}
                          </option>
                        ))}
                      </select>
                    </div>

                    {paymentMode === 'Both' && (
                      <div>
                        <label className="block font-semibold text-indigo-950 mb-1">
                          Bank / Card Portion ({curSymbol})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={netPayable}
                          step="any"
                          value={bankAmount}
                          onChange={(e) => handleSplitBankChange(parseFloat(e.target.value) || 0)}
                          className="w-full px-3 py-1.5 border border-indigo-400 rounded-lg bg-white font-mono font-bold text-indigo-800 text-sm outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block font-semibold text-indigo-950 mb-1">
                        Card / IBFT Ref # (Optional)
                      </label>
                      <input
                        type="text"
                        value={bankReference}
                        onChange={(e) => setBankReference(e.target.value)}
                        placeholder="Slip Auth / IBFT #"
                        className="w-full px-3 py-1.5 border border-indigo-300 rounded-lg bg-white font-mono outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Split Tender Balance Check */}
                {paymentMode === 'Both' && (
                  <div className="p-2.5 rounded-lg bg-purple-50 border border-purple-200 text-[11px] space-y-1">
                    <div className="flex justify-between font-semibold text-purple-900">
                      <span>Cash + Bank Combined:</span>
                      <span className="font-mono">{erpStorage.formatMoney(cashAmount + bankAmount)}</span>
                    </div>
                    <div className="flex justify-between text-purple-700">
                      <span>Bill Net Total:</span>
                      <span className="font-mono font-bold">{erpStorage.formatMoney(netPayable)}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Bill Summary & Checkout Actions */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 text-xs shadow-xs">
                <h3 className="font-bold text-sm text-slate-900 pb-2 border-b border-slate-200 flex items-center justify-between gap-2">
                  <span>POS Summary</span>
                  <span className="font-mono text-[11px] text-emerald-700 truncate">{customerName || 'Walk-In'}</span>
                </h3>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-slate-600">
                    <span>Gross Amount:</span>
                    <span className="font-mono font-semibold">{erpStorage.formatMoney(grossSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Discount:</span>
                    <span className="font-mono text-rose-600">-{erpStorage.formatMoney(totalDiscount)}</span>
                  </div>
                  {isTaxEnabled && (
                    <div className="flex justify-between text-slate-600">
                      <span>Sales Tax ({companyTaxRate}%):</span>
                      <span className="font-mono text-indigo-600">+{erpStorage.formatMoney(totalTax)}</span>
                    </div>
                  )}
                  {freight > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Delivery / Charges:</span>
                      <span className="font-mono">+{erpStorage.formatMoney(freight)}</span>
                    </div>
                  )}
                  <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">Net Payable:</span>
                    <span className="font-mono font-extrabold text-xl text-emerald-700">
                      {erpStorage.formatMoney(netPayable)}
                    </span>
                  </div>
                </div>

                <div className="pt-1 space-y-2">
                  <button
                    type="button"
                    onClick={() => handlePostPOS(true)}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-xs transition cursor-pointer flex items-center justify-center gap-2 text-sm"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Complete & Print Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePostPOS(false)}
                    className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg transition cursor-pointer flex items-center justify-center gap-2 text-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Post POS Bill Only</span>
                  </button>
                </div>
              </div>

              {/* Automated GL Posting Rule Preview */}
              <div className="bg-slate-900 text-slate-100 rounded-xl border border-slate-800 p-3.5 space-y-1.5 text-[11px] font-mono">
                <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                  <span className="font-bold text-emerald-400 flex items-center gap-1.5 font-sans text-xs">
                    <Receipt className="w-3.5 h-3.5" />
                    Live GL Posting
                  </span>
                  <span className="text-[10px] text-slate-400">CC: {costCenter}</span>
                </div>
                {paymentMode === 'Cash' && (
                  <div className="flex justify-between text-emerald-300">
                    <span className="truncate pr-2">Dr. {selectedCashAccName}</span>
                    <span className="font-bold shrink-0">{erpStorage.formatMoney(netPayable)}</span>
                  </div>
                )}
                {paymentMode === 'Bank' && (
                  <div className="flex justify-between text-indigo-300">
                    <span className="truncate pr-2">Dr. {selectedBankAccName}</span>
                    <span className="font-bold shrink-0">{erpStorage.formatMoney(netPayable)}</span>
                  </div>
                )}
                {paymentMode === 'Both' && (
                  <>
                    <div className="flex justify-between text-emerald-300">
                      <span className="truncate pr-2">Dr. {selectedCashAccName}</span>
                      <span className="font-bold shrink-0">{erpStorage.formatMoney(cashAmount)}</span>
                    </div>
                    <div className="flex justify-between text-indigo-300">
                      <span className="truncate pr-2">Dr. {selectedBankAccName}</span>
                      <span className="font-bold shrink-0">{erpStorage.formatMoney(bankAmount)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-slate-300">
                  <span>Cr. Sales Revenue</span>
                  <span>{erpStorage.formatMoney(grossSubtotal)}</span>
                </div>
                {totalDiscount > 0 && (
                  <div className="flex justify-between text-rose-300">
                    <span>Dr. Discount Allowed</span>
                    <span>{erpStorage.formatMoney(totalDiscount)}</span>
                  </div>
                )}
                {isTaxEnabled && totalTax > 0 && (
                  <div className="flex justify-between text-slate-300">
                    <span>Cr. Sales Tax Output</span>
                    <span>{erpStorage.formatMoney(totalTax)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* POS BILLS HISTORY REGISTER */
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">POS Counter Bills Register</h2>
                <p className="text-xs text-slate-500">
                  Posted POS receipts with customer name, Cash / Bank / Split tender details, and instant reprint
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubTab('terminal')}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New POS Sale</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="px-3.5 py-2.5">Receipt #</th>
                    <th className="px-3.5 py-2.5">Date</th>
                    <th className="px-3.5 py-2.5">Customer Name</th>
                    <th className="px-3.5 py-2.5">Cost Center</th>
                    <th className="px-3.5 py-2.5">Payment Mode</th>
                    <th className="px-3.5 py-2.5 text-right">Cash</th>
                    <th className="px-3.5 py-2.5 text-right">Bank</th>
                    <th className="px-3.5 py-2.5 text-right">Net Total</th>
                    <th className="px-3.5 py-2.5 text-center">Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {posHistory.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                        No POS counter receipts recorded yet.
                      </td>
                    </tr>
                  ) : (
                    posHistory.map((inv) => {
                      const mode = inv.PaymentMode || inv.SalesType;
                      const cashPaid =
                        inv.CashAmount !== undefined
                          ? inv.CashAmount
                          : mode === 'Cash'
                          ? inv.NetAmount
                          : 0;
                      const bankPaid =
                        inv.BankAmount !== undefined
                          ? inv.BankAmount
                          : mode === 'Bank'
                          ? inv.NetAmount
                          : 0;
                      return (
                        <tr key={inv.SaleInvoiceCode} className="hover:bg-slate-50">
                          <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900">
                            {inv.SaleInvoiceCode}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-600">{inv.InvoiceDate}</td>
                          <td className="px-3.5 py-2.5 font-semibold text-slate-800">
                            <div>{inv.Name}</div>
                            {inv.CustomerPhone && (
                              <div className="text-[10px] font-mono text-slate-400">{inv.CustomerPhone}</div>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                              <Building className="w-3 h-3 text-amber-600" />
                              <span>{inv.GroupCode || 'CC-01'}</span>
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                mode === 'Cash'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : mode === 'Bank'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-purple-100 text-purple-800'
                              }`}
                            >
                              {mode === 'Both' ? 'Cash + Bank' : mode}
                            </span>
                            {inv.BankReference && (
                              <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                Ref: {inv.BankReference}
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono text-emerald-700">
                            {cashPaid > 0 ? erpStorage.formatMoney(cashPaid) : '—'}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono text-indigo-700">
                            {bankPaid > 0 ? erpStorage.formatMoney(bankPaid) : '—'}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-900">
                            {erpStorage.formatMoney(inv.NetAmount)}
                          </td>
                          <td className="px-3.5 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => handlePrintPosReceipt(inv)}
                              className="p-1.5 rounded hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 cursor-pointer"
                              title="Print POS Receipt"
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
      </div>

      {/* Print Preview Modal */}
      {printOptions && (
        <UniversalPrintModal
          isOpen={printModalOpen}
          onClose={() => setPrintModalOpen(false)}
          options={printOptions}
          onPreferenceChange={handleModalPrintPrefChange}
        />
      )}
    </div>
  );
};
