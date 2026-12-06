import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Boxes,
  FileText,
  Calendar,
  Filter,
  Search,
  RotateCcw,
  Download,
  Printer,
  ChevronRight,
  ChevronLeft,
  ArrowUpDown,
  Building,
  Package,
  Layers,
  MapPin,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Eye,
  Maximize2,
  Minimize2,
  ArrowRightLeft,
  ShoppingBag,
  ShoppingCart,
  Undo2,
  Sliders,
  DollarSign,
  Hash,
  Scale,
  Lock,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { ItemInformation, Location, ChartAccount } from '../../types/erp';
import { ItemSearchCombobox } from '../common/ItemSearchCombobox';
import { UniversalPrintModal } from '../common/UniversalPrintModal';
import { PrintDocumentOptions, executePrint } from '../../services/printService';

export interface StockRegisterLedgerReportProps {
  state: ERPState;
  initialTab?: 'register' | 'ledger';
  onNavigate?: (tab: string) => void;
}

export interface StockRegisterRow {
  itemCode: string;
  itemName: string;
  measuringUnit: string;
  category: string;
  brand: string;
  warehouseId: string;
  reorderLevel: number;
  purchaseRate: number;
  saleRate: number;
  // Opening as of dateFrom
  openingQty: number;
  openingRate: number;
  openingValue: number;
  // Inward during period
  inwardPurchasesQty: number;
  inwardReturnsQty: number;
  inwardAdjustmentsQty: number;
  totalInwardQty: number;
  totalInwardValue: number;
  // Outward during period
  outwardSalesQty: number;
  outwardReturnsQty: number;
  outwardAdjustmentsQty: number;
  totalOutwardQty: number;
  totalOutwardValue: number;
  // Closing as of dateTo
  closingQty: number;
  valuationRate: number;
  closingValue: number;
  // Status
  stockStatus: 'optimal' | 'low' | 'out_of_stock';
}

export interface ItemLedgerMovementRow {
  id: string;
  date: string;
  docNo: string;
  docType: 'Sale' | 'Purchase' | 'Sale Return' | 'Purchase Return' | 'Stock Adjustment' | 'Opening Balance';
  docCode: string;
  warehouseId: string;
  partyCode?: string;
  partyName: string;
  narration: string;
  inwardQty: number;
  outwardQty: number;
  runningQty: number;
  unitRate: number;
  txnAmount: number;
  runningValue: number;
}

export const StockRegisterLedgerReportView: React.FC<StockRegisterLedgerReportProps> = ({
  state,
  initialTab = 'register',
  onNavigate,
}) => {
  // Currency Formatter
  const currencySymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  const formatMoney = (val: number) =>
    `${currencySymbol} ${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const minReportDate = erpStorage.getMinAllowedReportDate(state.currentUser);
  const clampFromDate = (d: string) =>
    minReportDate && (!d || d < minReportDate) ? minReportDate : d;

  // Tabs: 'register' = Stock Register Summary | 'ledger' = Item Movement Ledger (Stock Card)
  const [activeTab, setActiveTab] = useState<'register' | 'ledger'>(initialTab);

  // Filters State as requested: Warehouse, Item ID From To, Date From To
  const [selectedWarehouse, setSelectedWarehouse] = useState<string>('ALL');
  const [itemFrom, setItemFrom] = useState<string>('ALL');
  const [itemTo, setItemTo] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState<string>(() => clampFromDate('2025-07-01'));
  const [dateTo, setDateTo] = useState<string>('2026-06-30');

  useEffect(() => {
    if (minReportDate && (!dateFrom || dateFrom < minReportDate)) {
      setDateFrom(minReportDate);
    }
    if (minReportDate && dateTo && dateTo < minReportDate) {
      setDateTo(minReportDate);
    }
  }, [minReportDate]);

  // Secondary Filters
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [stockStatusFilter, setStockStatusFilter] = useState<'ALL' | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected item for Ledger tab
  const [activeItemCode, setActiveItemCode] = useState<string>(() => {
    return state.items[0]?.ItemCode || 'ITM-001';
  });

  // Sorting for Stock Register
  const [sortField, setSortField] = useState<keyof StockRegisterRow>('itemCode');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Print Modal State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printOptions, setPrintOptions] = useState<PrintDocumentOptions | null>(null);

  // Date Presets Handler
  const handleDatePreset = (preset: 'all' | 'fy' | 'this_month' | 'last_month' | 'today') => {
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);

    if (preset === 'all') {
      setDateFrom(minReportDate || '');
      setDateTo('');
    } else if (preset === 'today') {
      setDateFrom(clampFromDate(todayStr));
      setDateTo(todayStr);
    } else if (preset === 'fy') {
      setDateFrom(clampFromDate('2025-07-01'));
      setDateTo('2026-06-30');
    } else if (preset === 'this_month') {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      setDateFrom(clampFromDate(start.toISOString().slice(0, 10)));
      setDateTo(end.toISOString().slice(0, 10));
    } else if (preset === 'last_month') {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      setDateFrom(clampFromDate(start.toISOString().slice(0, 10)));
      setDateTo(end.toISOString().slice(0, 10));
    }
  };

  const handleResetFilters = () => {
    setSelectedWarehouse('ALL');
    setItemFrom('ALL');
    setItemTo('ALL');
    setDateFrom(clampFromDate('2025-07-01'));
    setDateTo('2026-06-30');
    setSelectedCategory('ALL');
    setStockStatusFilter('ALL');
    setSearchQuery('');
  };

  // Compile unified transactions for all items
  const allStockTransactions = useMemo(() => {
    interface RawTxn {
      date: string;
      docNo: string;
      formType: 'Sale' | 'Purchase' | 'Sale Return' | 'Purchase Return' | 'Stock Adjustment';
      formCode: string;
      warehouseId: string;
      partyCode?: string;
      partyName: string;
      narration: string;
      itemCode: string;
      inwardQty: number;
      outwardQty: number;
      unitRate: number;
      amount: number;
    }

    const txns: RawTxn[] = [];

    // 1. Purchase Bills (Inward into stock)
    state.purchases.forEach((pur) => {
      (pur.items || []).forEach((itm) => {
        const qty = Number(itm.Quantity || 0);
        const rate = Number(itm.PurchaseRate || 0);
        const amt = Number(itm.TotalAmount || itm.Amount || qty * rate);
        txns.push({
          date: pur.PurchaseInvoiceDate,
          docNo: pur.PurchaseInvoiceCode,
          formType: 'Purchase',
          formCode: 'PINV',
          warehouseId: pur.LOCATIONID || 'WH-01',
          partyCode: pur.PartyCode,
          partyName: pur.Name || 'Vendor Bill',
          narration: pur.Remarks || `Vendor Purchase: ${pur.Name || 'Supplier'}`,
          itemCode: itm.ItemCode,
          inwardQty: qty,
          outwardQty: 0,
          unitRate: rate,
          amount: amt,
        });
      });
    });

    // 2. Sale Returns (Inward return back to stock)
    state.saleReturns.forEach((sr) => {
      (sr.items || []).forEach((itm) => {
        const qty = Number(itm.Quantity || 0);
        const rate = Number(itm.SaleRate || 0);
        const amt = Number(itm.NetAmount || itm.Amount || qty * rate);
        txns.push({
          date: sr.SrDate,
          docNo: sr.SrNo,
          formType: 'Sale Return',
          formCode: 'SRTN',
          warehouseId: sr.LOCATIONID || 'WH-01',
          partyCode: sr.PartyCode,
          partyName: sr.Name || 'Customer Return',
          narration: sr.Remarks || `Customer Return: ${sr.Name || 'Customer'}`,
          itemCode: itm.ItemCode,
          inwardQty: qty,
          outwardQty: 0,
          unitRate: rate,
          amount: amt,
        });
      });
    });

    // 3. Sale Invoices (Outward dispatch out of stock)
    state.saleInvoices.forEach((inv) => {
      (inv.items || []).forEach((itm) => {
        const qty = Number(itm.Quantity || 0);
        const rate = Number(itm.SaleRate || 0);
        const amt = Number(itm.TotalAmount || itm.Amount || qty * rate);
        txns.push({
          date: inv.InvoiceDate,
          docNo: inv.SaleInvoiceCode,
          formType: 'Sale',
          formCode: 'SINV',
          warehouseId: inv.LOCATIONID || 'WH-01',
          partyCode: inv.PartyCode,
          partyName: inv.Name || 'Customer Invoice',
          narration: inv.Remarks || `Sale to ${inv.Name || 'Customer'}`,
          itemCode: itm.ItemCode,
          inwardQty: 0,
          outwardQty: qty,
          unitRate: rate,
          amount: amt,
        });
      });
    });

    // 4. Purchase Returns (Outward debit return back to supplier)
    state.purchaseReturns.forEach((pr) => {
      (pr.items || []).forEach((itm) => {
        const qty = Number(itm.Quantity || 0);
        const rate = Number(itm.PurchaseRate || 0);
        const amt = Number(itm.NetAmount || itm.Amount || qty * rate);
        txns.push({
          date: pr.PrDate,
          docNo: pr.PrNo,
          formType: 'Purchase Return',
          formCode: 'PRTN',
          warehouseId: pr.LOCATIONID || 'WH-01',
          partyCode: pr.PartyCode,
          partyName: pr.Name || 'Vendor Debit Note',
          narration: pr.Remarks || `Return to ${pr.Name || 'Supplier'}`,
          itemCode: itm.ItemCode,
          inwardQty: 0,
          outwardQty: qty,
          unitRate: rate,
          amount: amt,
        });
      });
    });

    // 5. Stock Adjustments (Positive = Inward Addition, Negative = Outward Deduction)
    state.stockAdjustments.forEach((sa) => {
      (sa.items || []).forEach((itm) => {
        const rawQty = Number(itm.Quantity || 0);
        const rate = Number(itm.UnitCost || 0);
        const amt = Math.abs(rawQty) * rate;

        const isInward = rawQty >= 0;
        txns.push({
          date: sa.DocumentDate,
          docNo: sa.Documentno,
          formType: 'Stock Adjustment',
          formCode: 'STAD',
          warehouseId: sa.Locationid || 'WH-01',
          partyName: sa.Remarks || sa.IssueTo || 'Stock Audit Adjustment',
          narration: sa.Remarks || `Stock Adjustment: ${sa.Documentno}`,
          itemCode: itm.ItemCode,
          inwardQty: isInward ? rawQty : 0,
          outwardQty: isInward ? 0 : Math.abs(rawQty),
          unitRate: rate,
          amount: amt,
        });
      });
    });

    return txns;
  }, [
    state.purchases,
    state.saleReturns,
    state.saleInvoices,
    state.purchaseReturns,
    state.stockAdjustments,
  ]);

  // Compute Stock Register Rows for each item
  const stockRegisterData = useMemo<StockRegisterRow[]>(() => {
    return state.items
      .filter((item) => {
        // Item ID Range filter (From - To)
        if (itemFrom !== 'ALL' && item.ItemCode < itemFrom) return false;
        if (itemTo !== 'ALL' && item.ItemCode > itemTo) return false;

        // Warehouse filter (if warehouse specified and item warehouse differs, check transactions)
        // Category filter
        if (selectedCategory !== 'ALL' && item.category !== selectedCategory) return false;

        // Search query filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matches =
            item.ItemCode.toLowerCase().includes(q) ||
            item.ItemName.toLowerCase().includes(q) ||
            (item.category && item.category.toLowerCase().includes(q)) ||
            (item.BRANDID && item.BRANDID.toLowerCase().includes(q));
          if (!matches) return false;
        }

        return true;
      })
      .map((item) => {
        const valRate = item.PurchaseRate || item.OpeningRate || 1;
        const itemWarehouse = item.LocationID || 'WH-01';

        // 1. Calculate Opening Stock as of dateFrom
        // Base opening from Item Master
        let baseOpening = (selectedWarehouse === 'ALL' || itemWarehouse === selectedWarehouse)
          ? Number(item.OpeningStock || 0)
          : 0;
        let baseOpeningRate = Number(item.OpeningRate || item.PurchaseRate || 0);

        // Transactions prior to dateFrom
        let priorInward = 0;
        let priorOutward = 0;

        // Transactions during period
        let pInPurchasesQty = 0;
        let pInReturnsQty = 0;
        let pInAdjQty = 0;
        let pInTotalVal = 0;

        let pOutSalesQty = 0;
        let pOutReturnsQty = 0;
        let pOutAdjQty = 0;
        let pOutTotalVal = 0;

        allStockTransactions.forEach((txn) => {
          if (txn.itemCode !== item.ItemCode) return;
          if (selectedWarehouse !== 'ALL' && txn.warehouseId !== selectedWarehouse) return;

          // Check if prior to period
          if (dateFrom && txn.date < dateFrom) {
            priorInward += txn.inwardQty;
            priorOutward += txn.outwardQty;
          }

          // Check if within period
          const inPeriod =
            (!dateFrom || txn.date >= dateFrom) && (!dateTo || txn.date <= dateTo);
          if (inPeriod) {
            if (txn.formType === 'Purchase') {
              pInPurchasesQty += txn.inwardQty;
              pInTotalVal += txn.amount;
            } else if (txn.formType === 'Sale Return') {
              pInReturnsQty += txn.inwardQty;
              pInTotalVal += txn.amount;
            } else if (txn.formType === 'Stock Adjustment' && txn.inwardQty > 0) {
              pInAdjQty += txn.inwardQty;
              pInTotalVal += txn.amount;
            }

            if (txn.formType === 'Sale') {
              pOutSalesQty += txn.outwardQty;
              pOutTotalVal += txn.outwardQty * valRate;
            } else if (txn.formType === 'Purchase Return') {
              pOutReturnsQty += txn.outwardQty;
              pOutTotalVal += txn.amount;
            } else if (txn.formType === 'Stock Adjustment' && txn.outwardQty > 0) {
              pOutAdjQty += txn.outwardQty;
              pOutTotalVal += txn.amount;
            }
          }
        });

        const netOpeningQty = baseOpening + priorInward - priorOutward;
        const netOpeningValue = netOpeningQty * (baseOpeningRate || valRate);

        const totalInwardQty = pInPurchasesQty + pInReturnsQty + pInAdjQty;
        const totalOutwardQty = pOutSalesQty + pOutReturnsQty + pOutAdjQty;

        const closingQty = netOpeningQty + totalInwardQty - totalOutwardQty;
        const closingValue = closingQty * valRate;

        let stockStatus: 'optimal' | 'low' | 'out_of_stock' = 'optimal';
        if (closingQty <= 0) {
          stockStatus = 'out_of_stock';
        } else if (item.ReorderLevel && closingQty <= item.ReorderLevel) {
          stockStatus = 'low';
        }

        return {
          itemCode: item.ItemCode,
          itemName: item.ItemName,
          measuringUnit: item.MeasuringUnit || 'PCS',
          category: item.category || 'Standard',
          brand: item.BRANDID || 'Generic',
          warehouseId: selectedWarehouse === 'ALL' ? itemWarehouse : selectedWarehouse,
          reorderLevel: item.ReorderLevel || 0,
          purchaseRate: item.PurchaseRate || 0,
          saleRate: item.SaleRate || 0,
          openingQty: netOpeningQty,
          openingRate: baseOpeningRate || valRate,
          openingValue: netOpeningValue,
          inwardPurchasesQty: pInPurchasesQty,
          inwardReturnsQty: pInReturnsQty,
          inwardAdjustmentsQty: pInAdjQty,
          totalInwardQty,
          totalInwardValue: pInTotalVal,
          outwardSalesQty: pOutSalesQty,
          outwardReturnsQty: pOutReturnsQty,
          outwardAdjustmentsQty: pOutAdjQty,
          totalOutwardQty,
          totalOutwardValue: pOutTotalVal,
          closingQty,
          valuationRate: valRate,
          closingValue,
          stockStatus,
        };
      })
      .filter((row) => {
        // Stock Status filter
        if (stockStatusFilter === 'IN_STOCK') return row.closingQty > 0;
        if (stockStatusFilter === 'LOW_STOCK') return row.stockStatus === 'low';
        if (stockStatusFilter === 'OUT_OF_STOCK') return row.stockStatus === 'out_of_stock';
        return true;
      })
      .sort((a, b) => {
        const valA = a[sortField];
        const valB = b[sortField];
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        return sortAsc ? (Number(valA) - Number(valB)) : (Number(valB) - Number(valA));
      });
  }, [
    state.items,
    allStockTransactions,
    itemFrom,
    itemTo,
    selectedWarehouse,
    dateFrom,
    dateTo,
    selectedCategory,
    stockStatusFilter,
    searchQuery,
    sortField,
    sortAsc,
  ]);

  // Aggregated Totals for Stock Register
  const registerTotals = useMemo(() => {
    return stockRegisterData.reduce(
      (acc, r) => ({
        itemCount: acc.itemCount + 1,
        totalOpeningQty: acc.totalOpeningQty + r.openingQty,
        totalOpeningValue: acc.totalOpeningValue + r.openingValue,
        totalInwardQty: acc.totalInwardQty + r.totalInwardQty,
        totalInwardValue: acc.totalInwardValue + r.totalInwardValue,
        totalOutwardQty: acc.totalOutwardQty + r.totalOutwardQty,
        totalOutwardValue: acc.totalOutwardValue + r.totalOutwardValue,
        totalClosingQty: acc.totalClosingQty + r.closingQty,
        totalClosingValue: acc.totalClosingValue + r.closingValue,
        lowStockCount: acc.lowStockCount + (r.stockStatus === 'low' ? 1 : 0),
        outOfStockCount: acc.outOfStockCount + (r.stockStatus === 'out_of_stock' ? 1 : 0),
      }),
      {
        itemCount: 0,
        totalOpeningQty: 0,
        totalOpeningValue: 0,
        totalInwardQty: 0,
        totalInwardValue: 0,
        totalOutwardQty: 0,
        totalOutwardValue: 0,
        totalClosingQty: 0,
        totalClosingValue: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
      }
    );
  }, [stockRegisterData]);

  // Active Item for Item Ledger Card
  const currentItemInfo = useMemo(() => {
    return state.items.find((i) => i.ItemCode === activeItemCode) || state.items[0];
  }, [state.items, activeItemCode]);

  // Compute Item Ledger Movements (Chronological Stock Card)
  const itemLedgerData = useMemo(() => {
    if (!currentItemInfo) return { openingRow: null, movements: [], closingSummary: null };

    const itemCode = currentItemInfo.ItemCode;
    const valRate = currentItemInfo.PurchaseRate || currentItemInfo.OpeningRate || 1;
    const itemWarehouse = currentItemInfo.LocationID || 'WH-01';

    // 1. Calculate Opening Balance as of dateFrom
    let baseOpening = (selectedWarehouse === 'ALL' || itemWarehouse === selectedWarehouse)
      ? Number(currentItemInfo.OpeningStock || 0)
      : 0;
    let baseRate = Number(currentItemInfo.OpeningRate || currentItemInfo.PurchaseRate || 0);

    let priorInward = 0;
    let priorOutward = 0;

    // Filter movements for this item and selected warehouse
    const itemTxns = allStockTransactions.filter((t) => {
      if (t.itemCode !== itemCode) return false;
      if (selectedWarehouse !== 'ALL' && t.warehouseId !== selectedWarehouse) return false;
      return true;
    });

    itemTxns.forEach((txn) => {
      if (dateFrom && txn.date < dateFrom) {
        priorInward += txn.inwardQty;
        priorOutward += txn.outwardQty;
      }
    });

    const openingQty = baseOpening + priorInward - priorOutward;
    const openingValue = openingQty * (baseRate || valRate);

    const openingRow: ItemLedgerMovementRow = {
      id: `OPEN-${itemCode}`,
      date: dateFrom || 'Period Start',
      docNo: 'OPEN-BAL',
      docType: 'Opening Balance',
      docCode: 'OPEN',
      warehouseId: selectedWarehouse === 'ALL' ? itemWarehouse : selectedWarehouse,
      partyName: 'Opening Stock Balance',
      narration: `Initial Stock Balance brought forward as of ${dateFrom || 'start'}`,
      inwardQty: 0,
      outwardQty: 0,
      runningQty: openingQty,
      unitRate: baseRate || valRate,
      txnAmount: openingValue,
      runningValue: openingValue,
    };

    // Filter period transactions
    const periodTxns = itemTxns
      .filter((txn) => {
        if (dateFrom && txn.date < dateFrom) return false;
        if (dateTo && txn.date > dateTo) return false;
        return true;
      })
      .sort((a, b) => {
        const dCmp = a.date.localeCompare(b.date);
        if (dCmp !== 0) return dCmp;
        return a.docNo.localeCompare(b.docNo);
      });

    let currentQty = openingQty;
    let periodInQty = 0;
    let periodInVal = 0;
    let periodOutQty = 0;
    let periodOutVal = 0;

    const movements: ItemLedgerMovementRow[] = periodTxns.map((txn, idx) => {
      currentQty += txn.inwardQty - txn.outwardQty;
      const currentVal = currentQty * valRate;

      periodInQty += txn.inwardQty;
      periodInVal += txn.inwardQty > 0 ? txn.amount : 0;
      periodOutQty += txn.outwardQty;
      periodOutVal += txn.outwardQty > 0 ? (txn.outwardQty * valRate) : 0;

      return {
        id: `${txn.docNo}-${txn.itemCode}-${idx}`,
        date: txn.date,
        docNo: txn.docNo,
        docType: txn.formType,
        docCode: txn.formCode,
        warehouseId: txn.warehouseId,
        partyCode: txn.partyCode,
        partyName: txn.partyName,
        narration: txn.narration,
        inwardQty: txn.inwardQty,
        outwardQty: txn.outwardQty,
        runningQty: currentQty,
        unitRate: txn.unitRate,
        txnAmount: txn.amount,
        runningValue: currentVal,
      };
    });

    const closingSummary = {
      openingQty,
      openingValue,
      periodInQty,
      periodInVal,
      periodOutQty,
      periodOutVal,
      closingQty: currentQty,
      closingValue: currentQty * valRate,
      totalMovementsCount: movements.length,
    };

    return { openingRow, movements, closingSummary };
  }, [currentItemInfo, allStockTransactions, selectedWarehouse, dateFrom, dateTo]);

  // Navigate through items in Ledger View
  const eligibleItemIndex = useMemo(() => {
    return state.items.findIndex((i) => i.ItemCode === activeItemCode);
  }, [state.items, activeItemCode]);

  const handlePrevItem = () => {
    if (eligibleItemIndex > 0) {
      setActiveItemCode(state.items[eligibleItemIndex - 1].ItemCode);
    }
  };

  const handleNextItem = () => {
    if (eligibleItemIndex < state.items.length - 1) {
      setActiveItemCode(state.items[eligibleItemIndex + 1].ItemCode);
    }
  };

  // Switch to Ledger view for a specific item from Register
  const handleDrilldownToLedger = (itemCode: string) => {
    setActiveItemCode(itemCode);
    setActiveTab('ledger');
  };

  // Export Stock Register to CSV
  const handleExportRegisterCsv = () => {
    const headers = [
      'Item Code',
      'Item Name',
      'Category',
      'Unit',
      'Warehouse',
      'Opening Qty',
      'Opening Value',
      'Inward Purchases Qty',
      'Inward Returns Qty',
      'Total Inward Qty',
      'Total Inward Value',
      'Outward Sales Qty',
      'Outward Returns Qty',
      'Total Outward Qty',
      'Total Outward Value',
      'Closing Qty',
      'Valuation Rate',
      'Closing Value',
      'Reorder Level',
      'Stock Status',
    ];

    const rows = stockRegisterData.map((r) => [
      `"${r.itemCode}"`,
      `"${r.itemName.replace(/"/g, '""')}"`,
      `"${r.category}"`,
      `"${r.measuringUnit}"`,
      `"${r.warehouseId}"`,
      r.openingQty,
      r.openingValue.toFixed(2),
      r.inwardPurchasesQty,
      r.inwardReturnsQty,
      r.totalInwardQty,
      r.totalInwardValue.toFixed(2),
      r.outwardSalesQty,
      r.outwardReturnsQty,
      r.totalOutwardQty,
      r.totalOutwardValue.toFixed(2),
      r.closingQty,
      r.valuationRate.toFixed(2),
      r.closingValue.toFixed(2),
      r.reorderLevel,
      `"${r.stockStatus}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Stock_Register_${selectedWarehouse}_${dateFrom || 'all'}_to_${dateTo || 'all'}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export Item Ledger to CSV
  const handleExportLedgerCsv = () => {
    if (!currentItemInfo) return;
    const headers = [
      'Date',
      'Doc No',
      'Doc Type',
      'Warehouse',
      'Party / Description',
      'Narration',
      'Inward Qty (Receipt)',
      'Outward Qty (Issue)',
      'Running Balance Qty',
      'Unit Rate',
      'Txn Amount',
      'Running Stock Value',
    ];

    const opening = itemLedgerData.openingRow
      ? [
          `"${itemLedgerData.openingRow.date}"`,
          `"${itemLedgerData.openingRow.docNo}"`,
          `"${itemLedgerData.openingRow.docType}"`,
          `"${itemLedgerData.openingRow.warehouseId}"`,
          `"${itemLedgerData.openingRow.partyName}"`,
          `"${itemLedgerData.openingRow.narration}"`,
          0,
          0,
          itemLedgerData.openingRow.runningQty,
          itemLedgerData.openingRow.unitRate.toFixed(2),
          itemLedgerData.openingRow.txnAmount.toFixed(2),
          itemLedgerData.openingRow.runningValue.toFixed(2),
        ]
      : [];

    const rows = itemLedgerData.movements.map((r) => [
      `"${r.date}"`,
      `"${r.docNo}"`,
      `"${r.docType}"`,
      `"${r.warehouseId}"`,
      `"${r.partyName.replace(/"/g, '""')}"`,
      `"${r.narration.replace(/"/g, '""')}"`,
      r.inwardQty,
      r.outwardQty,
      r.runningQty,
      r.unitRate.toFixed(2),
      r.txnAmount.toFixed(2),
      r.runningValue.toFixed(2),
    ]);

    const allCsvRows = opening.length > 0 ? [opening, ...rows] : rows;
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...allCsvRows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Item_Ledger_${currentItemInfo.ItemCode}_${dateFrom || 'all'}_to_${dateTo || 'all'}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Generate HTML for Official Printing
  const handlePrintStockReport = () => {
    const isRegister = activeTab === 'register';
    const reportTitle = isRegister ? 'Stock Register & Inventory Valuation' : `Item Ledger: ${currentItemInfo?.ItemCode} - ${currentItemInfo?.ItemName}`;
    const reportSub = `Warehouse: ${selectedWarehouse === 'ALL' ? 'All Warehouses' : selectedWarehouse} | Period: ${dateFrom || 'Start'} to ${dateTo || 'End'}`;

    let bodyHtml = '';

    if (isRegister) {
      bodyHtml = `
        <div style="margin-bottom: 12px; font-size: 11px;">
          <strong>Filter Scope:</strong> Warehouse: ${selectedWarehouse} | Items: ${itemFrom} to ${itemTo} | Period: ${dateFrom || 'All'} - ${dateTo || 'All'} | Total SKUs: ${stockRegisterData.length}
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
          <thead>
            <tr style="background-color: #0f172a; color: #f8fafc;">
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: left;">SKU</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: left;">Item Name</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: left;">WH</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Open Qty</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Open Val</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">In Qty</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">In Val</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Out Qty</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Out Val</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Close Qty</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Rate</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Close Val</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: center;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${stockRegisterData
              .map(
                (r, idx) => `
              <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                <td style="padding: 5px; border: 1px solid #e2e8f0; font-family: monospace; font-weight: bold;">${r.itemCode}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0;">${r.itemName}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0;">${r.warehouseId}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right;">${r.openingQty.toLocaleString()}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right;">${r.openingValue.toFixed(2)}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right; color: #166534; font-weight: bold;">+${r.totalInwardQty.toLocaleString()}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right;">${r.totalInwardValue.toFixed(2)}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right; color: #991b1b; font-weight: bold;">-${r.totalOutwardQty.toLocaleString()}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right;">${r.totalOutwardValue.toFixed(2)}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right; font-weight: bold;">${r.closingQty.toLocaleString()}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right;">${r.valuationRate.toFixed(2)}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right; font-weight: bold;">${r.closingValue.toFixed(2)}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: center; text-transform: uppercase; font-size: 8px;">${r.stockStatus}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
          <tfoot>
            <tr style="background-color: #e2e8f0; font-weight: bold; font-size: 10px;">
              <td colspan="3" style="padding: 6px; border: 1px solid #cbd5e1; text-align: left;">GRAND TOTALS (${registerTotals.itemCount} SKUs)</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${registerTotals.totalOpeningQty.toLocaleString()}</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${registerTotals.totalOpeningValue.toFixed(2)}</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right; color: #166534;">+${registerTotals.totalInwardQty.toLocaleString()}</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${registerTotals.totalInwardValue.toFixed(2)}</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right; color: #991b1b;">-${registerTotals.totalOutwardQty.toLocaleString()}</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${registerTotals.totalOutwardValue.toFixed(2)}</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${registerTotals.totalClosingQty.toLocaleString()}</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">—</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${registerTotals.totalClosingValue.toFixed(2)}</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: center;">OK</td>
            </tr>
          </tfoot>
        </table>
      `;
    } else {
      // Item Ledger Print
      bodyHtml = `
        <div style="margin-bottom: 12px; padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 11px;">
          <div><strong>Item Code:</strong> <span style="font-family: monospace;">${currentItemInfo?.ItemCode}</span> | <strong>Description:</strong> ${currentItemInfo?.ItemName}</div>
          <div><strong>Unit:</strong> ${currentItemInfo?.MeasuringUnit} | <strong>Warehouse:</strong> ${selectedWarehouse} | <strong>Purchase Rate:</strong> ${formatMoney(currentItemInfo?.PurchaseRate || 0)}</div>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
          <thead>
            <tr style="background-color: #0f172a; color: #f8fafc;">
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: left;">Date</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: left;">Doc #</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: left;">Type</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: left;">Party / Narration</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">In Qty</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Out Qty</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Balance Qty</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Rate</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Amount</th>
              <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Balance Val</th>
            </tr>
          </thead>
          <tbody>
            ${
              itemLedgerData.openingRow
                ? `
              <tr style="background-color: #eff6ff; font-weight: bold;">
                <td style="padding: 6px; border: 1px solid #cbd5e1;">${itemLedgerData.openingRow.date}</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; font-family: monospace;">${itemLedgerData.openingRow.docNo}</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1;">OPENING</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1;">${itemLedgerData.openingRow.narration}</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">—</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">—</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${itemLedgerData.openingRow.runningQty.toLocaleString()}</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${itemLedgerData.openingRow.unitRate.toFixed(2)}</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">—</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${itemLedgerData.openingRow.runningValue.toFixed(2)}</td>
              </tr>
            `
                : ''
            }
            ${itemLedgerData.movements
              .map(
                (r, idx) => `
              <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                <td style="padding: 5px; border: 1px solid #e2e8f0;">${r.date}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; font-family: monospace; font-weight: 600;">${r.docNo}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0;">${r.docType}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0;">${r.partyName} - <span style="color: #64748b;">${r.narration}</span></td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right; color: #166534; font-weight: bold;">${r.inwardQty > 0 ? `+${r.inwardQty}` : '—'}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right; color: #991b1b; font-weight: bold;">${r.outwardQty > 0 ? `-${r.outwardQty}` : '—'}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right; font-weight: bold;">${r.runningQty.toLocaleString()}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right;">${r.unitRate.toFixed(2)}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right;">${r.txnAmount.toFixed(2)}</td>
                <td style="padding: 5px; border: 1px solid #e2e8f0; text-align: right; font-weight: bold;">${r.runningValue.toFixed(2)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
          <tfoot>
            <tr style="background-color: #e2e8f0; font-weight: bold; font-size: 10px;">
              <td colspan="4" style="padding: 6px; border: 1px solid #cbd5e1; text-align: left;">NET CLOSING BALANCE</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right; color: #166534;">+${itemLedgerData.closingSummary?.periodInQty || 0}</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right; color: #991b1b;">-${itemLedgerData.closingSummary?.periodOutQty || 0}</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${itemLedgerData.closingSummary?.closingQty || 0}</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">—</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">—</td>
              <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${(itemLedgerData.closingSummary?.closingValue || 0).toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    const opts: PrintDocumentOptions = {
      title: reportTitle,
      subtitle: reportSub,
      landscape: isRegister,
      htmlContent: bodyHtml,
      companyInfo: {
        name: state.company?.Name,
        address: state.company?.Address,
        city: state.company?.City,
        phone: state.company?.PhoneNo,
        email: state.company?.EMail,
        taxNo: state.company?.TaxEnabled !== false ? state.company?.SaleTaxNo : undefined,
      },
    };

    setPrintOptions(opts);
    setIsPrintModalOpen(true);
    executePrint(opts);
  };

  const handleSort = (field: keyof StockRegisterRow) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Banner & Title */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
              Inventory & Materials Control
            </span>
            <span className="text-xs text-slate-500 font-mono">SA11-STK-LEDGER</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Stock Register & Item Ledger Report
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Perpetual inventory register, warehouse-wise movement matrices, and chronological item bin cards.
          </p>
        </div>

        {/* View Mode Switcher & Global Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-slate-100 p-1 rounded-lg flex items-center border border-slate-200">
            <button
              onClick={() => setActiveTab('register')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'register'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>Stock Register</span>
            </button>
            <button
              onClick={() => setActiveTab('ledger')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'ledger'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Item Ledger (Stock Card)</span>
            </button>
          </div>

          <button
            onClick={activeTab === 'register' ? handleExportRegisterCsv : handleExportLedgerCsv}
            className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Download CSV Spreadsheet"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            onClick={handlePrintStockReport}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            title="Print Official Statement"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Catalog Items</span>
            <Boxes className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1 font-mono">
            {registerTotals.itemCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Active SKUs in report scope
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Opening Valuation</span>
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1 font-mono">
            {formatMoney(registerTotals.totalOpeningValue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {registerTotals.totalOpeningQty.toLocaleString()} units base
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Total Inwards</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-xl font-bold text-emerald-600 mt-1 font-mono">
            +{registerTotals.totalInwardQty.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Value: {formatMoney(registerTotals.totalInwardValue)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Total Outwards</span>
            <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
          </div>
          <div className="text-xl font-bold text-rose-600 mt-1 font-mono">
            -{registerTotals.totalOutwardQty.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Value: {formatMoney(registerTotals.totalOutwardValue)}
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Closing Valuation</span>
            <Scale className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <div className="text-xl font-bold text-indigo-700 mt-1 font-mono">
            {formatMoney(registerTotals.totalClosingValue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-medium flex items-center gap-1.5">
            <span>{registerTotals.totalClosingQty.toLocaleString()} units</span>
            {registerTotals.lowStockCount > 0 && (
              <span className="text-amber-600 font-bold">({registerTotals.lowStockCount} low)</span>
            )}
          </div>
        </div>
      </div>

      {/* FILTER BAR: Requested Filters (Warehouse, Item ID From To, Date From To) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-4 h-4 text-indigo-600" />
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Filter Parameters: Warehouse, Item Range & Dates
            </h2>
            {minReportDate && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                <Lock className="w-3 h-3 text-amber-600" />
                History hidden prior to {minReportDate}
              </span>
            )}
          </div>
          <button
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-indigo-600 font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset All Filters</span>
          </button>
        </div>

        {/* Row 1: Warehouse & Item Range (From - To) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          {/* Warehouse Filter */}
          <div className="lg:col-span-4">
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
              <span>Filter Warehouse / Location</span>
            </label>
            <select
              value={selectedWarehouse}
              onChange={(e) => setSelectedWarehouse(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none focus:bg-white cursor-pointer"
            >
              <option value="ALL">All Warehouses / Consolidated</option>
              {state.locations.map((loc) => (
                <option key={loc.LOCATIONID} value={loc.LOCATIONID}>
                  {loc.LOCATIONID} — {loc.DESCRIPTION}
                </option>
              ))}
            </select>
          </div>

          {/* Item ID From */}
          <div className="lg:col-span-4">
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-indigo-600" />
              <span>Item ID From (Start Range)</span>
            </label>
            <ItemSearchCombobox
              items={state.items}
              value={itemFrom}
              allowAll={true}
              allLabel="All Items (Beginning of Catalog)"
              allValue="ALL"
              placeholder="Search Item ID From..."
              onValueChange={(val) => setItemFrom(val)}
            />
          </div>

          {/* Item ID To */}
          <div className="lg:col-span-4">
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-indigo-600" />
              <span>Item ID To (End Range)</span>
            </label>
            <ItemSearchCombobox
              items={state.items}
              value={itemTo}
              allowAll={true}
              allLabel="All Items (End of Catalog)"
              allValue="ALL"
              placeholder="Search Item ID To..."
              onValueChange={(val) => setItemTo(val)}
            />
          </div>
        </div>

        {/* Row 2: Date From - To & Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end pt-3 border-t border-slate-100">
          {/* Date From */}
          <div className="lg:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>Date From</span>
            </label>
            <input
              type="date"
              min={minReportDate || undefined}
              value={dateFrom}
              onChange={(e) => setDateFrom(clampFromDate(e.target.value))}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none focus:bg-white"
            />
          </div>

          {/* Date To */}
          <div className="lg:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>Date To</span>
            </label>
            <input
              type="date"
              min={minReportDate || undefined}
              value={dateTo}
              onChange={(e) => {
                const v = e.target.value;
                setDateTo(minReportDate && v && v < minReportDate ? minReportDate : v);
              }}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none focus:bg-white"
            />
          </div>

          {/* Date Quick Presets */}
          <div className="lg:col-span-6 flex flex-col justify-end">
            <span className="text-[11px] font-semibold text-slate-500 mb-1">Date Presets:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() => handleDatePreset('all')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  !dateFrom && !dateTo
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                All Dates
              </button>
              <button
                onClick={() => handleDatePreset('today')}
                className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              >
                Today
              </button>
              <button
                onClick={() => handleDatePreset('this_month')}
                className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              >
                This Month
              </button>
              <button
                onClick={() => handleDatePreset('last_month')}
                className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              >
                Last Month
              </button>
              <button
                onClick={() => handleDatePreset('fy')}
                className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              >
                FY 2025-26
              </button>
            </div>
          </div>
        </div>

        {/* Row 3: Category, Stock Status & Instant Search */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 items-end">
          {/* Category Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Filter by Category:
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:outline-none focus:bg-white"
            >
              <option value="ALL">All Categories ({state.categories.length})</option>
              {state.categories.map((cat) => (
                <option key={cat.CATEGORYID} value={cat.DESCRIPTION}>
                  {cat.DESCRIPTION}
                </option>
              ))}
            </select>
          </div>

          {/* Stock Status Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Stock Status Health:
            </label>
            <select
              value={stockStatusFilter}
              onChange={(e) => setStockStatusFilter(e.target.value as any)}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:outline-none focus:bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="IN_STOCK">In Stock Only (&gt;0)</option>
              <option value="LOW_STOCK">Low / Reorder Level</option>
              <option value="OUT_OF_STOCK">Out of Stock (≤0)</option>
            </select>
          </div>

          {/* Quick Search */}
          <div className="relative">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Instant Search:
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Item SKU, name, brand..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:outline-none focus:bg-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* VIEW 1: STOCK REGISTER SUMMARY TABLE */}
      {activeTab === 'register' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          {/* Header Strip */}
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Boxes className="w-4 h-4 text-indigo-600" />
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                Stock Register Summary
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-indigo-100 text-indigo-800">
                {stockRegisterData.length} SKUs Listed
              </span>
            </div>

            <div className="text-xs text-slate-500 italic">
              Click &quot;View Ledger&quot; on any row to inspect transaction-by-transaction movement card
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-slate-200 uppercase text-[10px] tracking-wider select-none">
                  <th className="py-2.5 px-3 w-10 text-center">#</th>
                  <th
                    onClick={() => handleSort('itemCode')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition"
                  >
                    <div className="flex items-center gap-1">
                      <span>Item Code (SKU)</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('itemName')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition"
                  >
                    <div className="flex items-center gap-1">
                      <span>Description</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center">WH</th>
                  <th className="py-2.5 px-3 text-center">Unit</th>
                  <th className="py-2.5 px-3 text-right">Open Qty</th>
                  <th className="py-2.5 px-3 text-right">Open Val</th>
                  <th className="py-2.5 px-3 text-right text-emerald-400 font-bold">Inward Qty</th>
                  <th className="py-2.5 px-3 text-right text-emerald-400">Inward Val</th>
                  <th className="py-2.5 px-3 text-right text-rose-400 font-bold">Outward Qty</th>
                  <th className="py-2.5 px-3 text-right text-rose-400">Outward Val</th>
                  <th
                    onClick={() => handleSort('closingQty')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition font-bold"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Closing Qty</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-right">Val Rate</th>
                  <th
                    onClick={() => handleSort('closingValue')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition font-bold"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Closing Val</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                {stockRegisterData.length === 0 ? (
                  <tr>
                    <td colSpan={16} className="py-12 text-center text-slate-500 font-sans">
                      <div className="flex flex-col items-center justify-center space-y-2">
                        <Boxes className="w-8 h-8 text-slate-300" />
                        <span className="font-semibold text-slate-700">No Inventory Items Found</span>
                        <span className="text-xs text-slate-400">
                          Try adjusting your Warehouse, Item Range, or Date filters.
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  stockRegisterData.map((row, idx) => (
                    <tr
                      key={row.itemCode}
                      className="hover:bg-indigo-50/40 transition-colors"
                    >
                      <td className="py-2 px-3 text-center text-slate-400 font-sans">{idx + 1}</td>
                      <td className="py-2 px-3 font-bold text-slate-900">
                        {row.itemCode}
                      </td>
                      <td className="py-2 px-3 font-sans text-slate-800 max-w-[200px] truncate" title={row.itemName}>
                        <div className="font-semibold truncate">{row.itemName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{row.category}</div>
                      </td>
                      <td className="py-2 px-3 text-center text-slate-600 font-sans">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-mono">
                          {row.warehouseId}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center text-slate-500 font-sans">{row.measuringUnit}</td>
                      <td className="py-2 px-3 text-right text-slate-700">{row.openingQty.toLocaleString()}</td>
                      <td className="py-2 px-3 text-right text-slate-500">{row.openingValue.toFixed(2)}</td>

                      {/* Inwards */}
                      <td className="py-2 px-3 text-right text-emerald-600 font-bold bg-emerald-50/30">
                        +{row.totalInwardQty.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right text-emerald-700 font-semibold bg-emerald-50/30">
                        {row.totalInwardValue.toFixed(2)}
                      </td>

                      {/* Outwards */}
                      <td className="py-2 px-3 text-right text-rose-600 font-bold bg-rose-50/30">
                        -{row.totalOutwardQty.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right text-rose-700 font-semibold bg-rose-50/30">
                        {row.totalOutwardValue.toFixed(2)}
                      </td>

                      {/* Closing */}
                      <td className="py-2 px-3 text-right font-bold text-slate-900 bg-indigo-50/20">
                        {row.closingQty.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-600">
                        {row.valuationRate.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-indigo-700 bg-indigo-50/30">
                        {row.closingValue.toFixed(2)}
                      </td>

                      {/* Status */}
                      <td className="py-2 px-3 text-center font-sans">
                        {row.stockStatus === 'optimal' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Normal</span>
                          </span>
                        )}
                        {row.stockStatus === 'low' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            <span>Reorder</span>
                          </span>
                        )}
                        {row.stockStatus === 'out_of_stock' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-800">
                            <XCircle className="w-3 h-3 text-rose-600" />
                            <span>Out</span>
                          </span>
                        )}
                      </td>

                      {/* Drilldown to Item Ledger */}
                      <td className="py-2 px-3 text-center font-sans">
                        <button
                          onClick={() => handleDrilldownToLedger(row.itemCode)}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md font-semibold text-[10px] transition-colors cursor-pointer"
                          title="Open Item Movement Ledger"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Ledger</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>

              {/* Table Footer Totals */}
              {stockRegisterData.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-900 text-white font-mono text-[11px] font-bold border-t-2 border-indigo-500">
                    <td colSpan={5} className="py-3 px-3 text-left font-sans tracking-wide">
                      TOTAL SUMMARY ({registerTotals.itemCount} SKUs)
                    </td>
                    <td className="py-3 px-3 text-right">{registerTotals.totalOpeningQty.toLocaleString()}</td>
                    <td className="py-3 px-3 text-right">{registerTotals.totalOpeningValue.toFixed(2)}</td>
                    <td className="py-3 px-3 text-right text-emerald-400 font-extrabold">
                      +{registerTotals.totalInwardQty.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right text-emerald-300">
                      {registerTotals.totalInwardValue.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right text-rose-400 font-extrabold">
                      -{registerTotals.totalOutwardQty.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right text-rose-300">
                      {registerTotals.totalOutwardValue.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right text-indigo-200 font-extrabold">
                      {registerTotals.totalClosingQty.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-400">—</td>
                    <td className="py-3 px-3 text-right text-indigo-300 font-extrabold">
                      {registerTotals.totalClosingValue.toFixed(2)}
                    </td>
                    <td colSpan={2} className="py-3 px-3 text-center text-slate-300 font-sans text-[10px]">
                      {registerTotals.lowStockCount} Low / {registerTotals.outOfStockCount} Out
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: ITEM LEDGER (STOCK CARD / BIN CARD) */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          {/* Item Selector & Stock Card Header */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-100">
              {/* Item Selector Combobox with Previous / Next Buttons */}
              <div className="flex-1 max-w-xl">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Select Active Item SKU for Bin Card</span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <ItemSearchCombobox
                      items={state.items}
                      value={activeItemCode}
                      allowAll={false}
                      placeholder="Search Item ID or Name for Stock Card..."
                      onValueChange={(val) => {
                        if (val) setActiveItemCode(val);
                      }}
                      onChange={(it) => setActiveItemCode(it.ItemCode)}
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handlePrevItem}
                      disabled={eligibleItemIndex <= 0}
                      className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                      title="Previous Item"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextItem}
                      disabled={eligibleItemIndex >= state.items.length - 1}
                      className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                      title="Next Item"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Item Profile Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                  <span className="text-[10px] text-slate-400 block font-semibold">DEFAULT WAREHOUSE</span>
                  <span className="font-mono font-bold text-slate-800">
                    {currentItemInfo?.LocationID || 'WH-01'}
                  </span>
                </div>
                <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                  <span className="text-[10px] text-slate-400 block font-semibold">PURCHASE RATE</span>
                  <span className="font-mono font-bold text-slate-800">
                    {formatMoney(currentItemInfo?.PurchaseRate || 0)}
                  </span>
                </div>
                <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                  <span className="text-[10px] text-slate-400 block font-semibold">SALE RATE</span>
                  <span className="font-mono font-bold text-slate-800">
                    {formatMoney(currentItemInfo?.SaleRate || 0)}
                  </span>
                </div>
                <div className="px-3 py-1.5 bg-indigo-50 border border-indigo-200 rounded-lg text-xs">
                  <span className="text-[10px] text-indigo-500 block font-semibold">UNIT OF MEASURE</span>
                  <span className="font-mono font-bold text-indigo-700">
                    {currentItemInfo?.MeasuringUnit || 'PCS'}
                  </span>
                </div>
              </div>
            </div>

            {/* Item Card Details Bar */}
            <div className="pt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 text-sm">
                  {currentItemInfo?.ItemName}
                </span>
                <span className="font-mono text-slate-500">[{currentItemInfo?.ItemCode}]</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                  {currentItemInfo?.category || 'Standard'}
                </span>
              </div>

              {/* Movement Summary stats */}
              <div className="flex items-center gap-3 font-mono text-xs">
                <span>
                  Opening: <strong className="text-slate-800">{itemLedgerData.closingSummary?.openingQty || 0}</strong>
                </span>
                <span>|</span>
                <span className="text-emerald-700 font-bold">
                  In: +{itemLedgerData.closingSummary?.periodInQty || 0}
                </span>
                <span>|</span>
                <span className="text-rose-700 font-bold">
                  Out: -{itemLedgerData.closingSummary?.periodOutQty || 0}
                </span>
                <span>|</span>
                <span className="text-indigo-700 font-bold">
                  Closing: {itemLedgerData.closingSummary?.closingQty || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Item Ledger Movement Table */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-600" />
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Chronological Stock Movement Ledger
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-indigo-100 text-indigo-800">
                  {itemLedgerData.movements.length} Transactions
                </span>
              </div>

              <div className="text-xs text-slate-500">
                Period: <strong>{dateFrom || 'Beginning'}</strong> to <strong>{dateTo || 'End'}</strong>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900 text-slate-200 uppercase text-[10px] tracking-wider select-none">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Doc #</th>
                    <th className="py-2.5 px-3 text-center">Type</th>
                    <th className="py-2.5 px-3 text-center">WH</th>
                    <th className="py-2.5 px-3">Party / Narration</th>
                    <th className="py-2.5 px-3 text-right text-emerald-400 font-bold">Inward (Receipt)</th>
                    <th className="py-2.5 px-3 text-right text-rose-400 font-bold">Outward (Issue)</th>
                    <th className="py-2.5 px-3 text-right font-bold">Running Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Rate</th>
                    <th className="py-2.5 px-3 text-right">Txn Value</th>
                    <th className="py-2.5 px-3 text-right font-bold">Running Value</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {/* Row 0: Opening Balance Row */}
                  {itemLedgerData.openingRow && (
                    <tr className="bg-indigo-50/70 border-b border-indigo-200 font-semibold text-indigo-950">
                      <td className="py-2.5 px-3">{itemLedgerData.openingRow.date}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-1.5 py-0.5 rounded bg-indigo-200/80 text-[10px] font-bold">
                          {itemLedgerData.openingRow.docNo}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-200 text-indigo-900">
                          OPENING
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">{itemLedgerData.openingRow.warehouseId}</td>
                      <td className="py-2.5 px-3 font-sans text-indigo-900">
                        {itemLedgerData.openingRow.narration}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-400">—</td>
                      <td className="py-2.5 px-3 text-right text-slate-400">—</td>
                      <td className="py-2.5 px-3 text-right font-bold text-indigo-950">
                        {itemLedgerData.openingRow.runningQty.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right">{itemLedgerData.openingRow.unitRate.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right text-slate-400">—</td>
                      <td className="py-2.5 px-3 text-right font-bold text-indigo-950">
                        {itemLedgerData.openingRow.runningValue.toFixed(2)}
                      </td>
                    </tr>
                  )}

                  {/* Movements */}
                  {itemLedgerData.movements.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-10 text-center text-slate-500 font-sans">
                        No transactions found for this item in the specified date range.
                      </td>
                    </tr>
                  ) : (
                    itemLedgerData.movements.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2 px-3 text-slate-700">{m.date}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{m.docNo}</td>
                        <td className="py-2 px-3 text-center font-sans">
                          {m.docType === 'Purchase' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-800">
                              Purchase
                            </span>
                          )}
                          {m.docType === 'Sale' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                              Sale
                            </span>
                          )}
                          {m.docType === 'Sale Return' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                              Sale Return
                            </span>
                          )}
                          {m.docType === 'Purchase Return' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-100 text-orange-800">
                              Purch Return
                            </span>
                          )}
                          {m.docType === 'Stock Adjustment' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-purple-800">
                              Stock Adj
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-center text-slate-500 text-[10px] font-mono">
                          {m.warehouseId}
                        </td>
                        <td className="py-2 px-3 font-sans text-slate-800 max-w-[240px] truncate" title={m.narration}>
                          <span className="font-semibold">{m.partyName}</span>
                          <span className="text-slate-400 block text-[10px] truncate">{m.narration}</span>
                        </td>
                        <td className="py-2 px-3 text-right text-emerald-600 font-bold bg-emerald-50/20">
                          {m.inwardQty > 0 ? `+${m.inwardQty.toLocaleString()}` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right text-rose-600 font-bold bg-rose-50/20">
                          {m.outwardQty > 0 ? `-${m.outwardQty.toLocaleString()}` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900 bg-indigo-50/20">
                          {m.runningQty.toLocaleString()}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-600">{m.unitRate.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right text-slate-700">{m.txnAmount.toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-bold text-indigo-700 bg-indigo-50/30">
                          {m.runningValue.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>

                {/* Footer Closing Balance */}
                {itemLedgerData.closingSummary && (
                  <tfoot>
                    <tr className="bg-slate-900 text-white font-mono text-[11px] font-bold border-t-2 border-indigo-500">
                      <td colSpan={5} className="py-3 px-3 text-left font-sans tracking-wide">
                        CLOSING STOCK BALANCE SUMMARY
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-400 font-extrabold">
                        +{itemLedgerData.closingSummary.periodInQty.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right text-rose-400 font-extrabold">
                        -{itemLedgerData.closingSummary.periodOutQty.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right text-indigo-200 font-extrabold">
                        {itemLedgerData.closingSummary.closingQty.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-400">—</td>
                      <td className="py-3 px-3 text-right text-slate-300">
                        {itemLedgerData.closingSummary.periodInVal.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right text-indigo-300 font-extrabold">
                        {itemLedgerData.closingSummary.closingValue.toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Universal Print Modal */}
      {isPrintModalOpen && printOptions && (
        <UniversalPrintModal
          isOpen={isPrintModalOpen}
          options={printOptions}
          onClose={() => setIsPrintModalOpen(false)}
        />
      )}
    </div>
  );
};
