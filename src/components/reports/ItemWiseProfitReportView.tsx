import React, { useState, useMemo, useEffect } from 'react';
import {
  TrendingUp,
  DollarSign,
  FileSpreadsheet,
  Printer,
  Search,
  Calendar,
  Filter,
  ArrowUpDown,
  Download,
  Building,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Package,
  Boxes,
  HelpCircle,
  AlertCircle,
  CheckCircle2,
  Percent,
  Receipt,
  Scale,
  Maximize2,
  Minimize2,
  Lock,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { SaleInvoiceHeader, SaleInvoiceDetail } from '../../types/erp';
import { ItemSearchCombobox } from '../common/ItemSearchCombobox';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';

interface ItemWiseProfitReportProps {
  state: ERPState;
  onNavigate?: (tab: string) => void;
}

export interface ProfitDetailRow {
  invoiceNo: string;
  invoiceDate: string;
  partyCode: string;
  partyName: string;
  locationId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  quantity: number;
  saleRate: number;
  grossAmount: number;
  discountRate: number;
  discountAmount: number;
  netSaleAmount: number;
  avgPurchaseRateOnDate: number;
  totalCost: number;
  profit: number;
  marginPct: number;
  markupPct: number;
  hasPurchaseHistory: boolean;
}

export interface ProfitSummaryRow {
  itemCode: string;
  itemName: string;
  unit: string;
  category: string;
  totalQuantity: number;
  avgSaleRate: number;
  grossAmount: number;
  discountAmount: number;
  netSaleAmount: number;
  avgPurchaseRateOnDate: number;
  totalCost: number;
  profit: number;
  marginPct: number;
  markupPct: number;
  invoiceCount: number;
  lines: ProfitDetailRow[];
}

export const ItemWiseProfitReportView: React.FC<ItemWiseProfitReportProps> = ({
  state,
  onNavigate,
}) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();

  const minReportDate = erpStorage.getMinAllowedReportDate(state.currentUser);
  const clampFromDate = (d: string) =>
    minReportDate && (!d || d < minReportDate) ? minReportDate : d;

  // View Mode: Summary vs Detail
  const [viewMode, setViewMode] = useState<'summary' | 'detail'>('summary');

  // Primary Filters: Item, Date Range
  const [selectedItemCode, setSelectedItemCode] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState<string>(() => minReportDate || '');
  const [toDate, setToDate] = useState<string>('');

  useEffect(() => {
    if (minReportDate && (!fromDate || fromDate < minReportDate)) {
      setFromDate(minReportDate);
    }
    if (minReportDate && toDate && toDate < minReportDate) {
      setToDate(minReportDate);
    }
  }, [minReportDate]);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Secondary Filters
  const [selectedCustomerCode, setSelectedCustomerCode] = useState<string>('ALL');
  const [selectedLocation, setSelectedLocation] = useState<string>('ALL');
  const [profitabilityFilter, setProfitabilityFilter] = useState<'ALL' | 'PROFIT_ONLY' | 'LOSS_ONLY'>('ALL');

  // Sorting
  const [sortField, setSortField] = useState<string>('profit');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Expandable row state for summary view
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});

  // 1. Helper to calculate Average Purchase Rate on Invoice Date
  // Looks at all vendor purchases recorded on or prior to the invoice date
  const getAvgPurchaseRateOnDate = useMemo(() => {
    return (itemCode: string, invoiceDate: string): { rate: number; hasHistory: boolean } => {
      // Find all purchases on or before the invoice date
      const eligiblePurchases = state.purchases.filter(
        (pur) => (pur.PurchaseInvoiceDate || '') <= invoiceDate && pur.Status !== '0'
      );

      let sumQty = 0;
      let sumCost = 0;

      for (const pur of eligiblePurchases) {
        if (Array.isArray(pur.items)) {
          for (const item of pur.items) {
            if (item.ItemCode === itemCode) {
              const qty = Number(item.Quantity) || 0;
              const rate = Number(item.PurchaseRate) || 0;
              if (qty > 0) {
                sumQty += qty;
                sumCost += qty * rate;
              }
            }
          }
        }
      }

      if (sumQty > 0) {
        return { rate: sumCost / sumQty, hasHistory: true };
      }

      // Fallback 1: Catalog master purchase rate
      const catalogItem = state.items.find((i) => i.ItemCode === itemCode);
      if (catalogItem && catalogItem.PurchaseRate && catalogItem.PurchaseRate > 0) {
        return { rate: Number(catalogItem.PurchaseRate), hasHistory: false };
      }

      // Fallback 2: Catalog opening rate
      if (catalogItem && catalogItem.OpeningRate && catalogItem.OpeningRate > 0) {
        return { rate: Number(catalogItem.OpeningRate), hasHistory: false };
      }

      return { rate: 0, hasHistory: false };
    };
  }, [state.purchases, state.items]);

  // 2. Extract and compute all sale line profit detail rows
  const allDetailRows: ProfitDetailRow[] = useMemo(() => {
    const rows: ProfitDetailRow[] = [];

    // Filter posted / valid sale invoices
    const sales = state.saleInvoices.filter((inv) => inv.Status !== '0');

    for (const inv of sales) {
      if (!Array.isArray(inv.items)) continue;

      for (const line of inv.items) {
        const qty = Number(line.Quantity) || 0;
        if (qty === 0) continue;

        const saleRate = Number(line.SaleRate) || 0;
        const grossAmount = Number(line.Amount) || qty * saleRate;

        // Discount calculation
        let discount = Number(line.DiscountAmount) || 0;
        if (discount === 0 && line.DiscountRate && line.DiscountRate > 0) {
          discount = (grossAmount * line.DiscountRate) / 100;
        }

        const netSaleAmount = Math.max(0, grossAmount - discount);

        // Get Average Purchase Rate as of the invoice date
        const purchaseRateInfo = getAvgPurchaseRateOnDate(line.ItemCode, inv.InvoiceDate);
        const avgPurchaseRate = purchaseRateInfo.rate;
        const totalCost = qty * avgPurchaseRate;
        const profit = netSaleAmount - totalCost;
        const marginPct = netSaleAmount > 0 ? (profit / netSaleAmount) * 100 : 0;
        const markupPct = totalCost > 0 ? (profit / totalCost) * 100 : 0;

        // Resolve item details
        const catalogItem = state.items.find((i) => i.ItemCode === line.ItemCode);
        const itemName = line.ItemName || catalogItem?.ItemName || line.ItemCode;
        const unit = line.MeasuringUnit || catalogItem?.MeasuringUnit || 'PCS';

        rows.push({
          invoiceNo: inv.SaleInvoiceCode,
          invoiceDate: inv.InvoiceDate,
          partyCode: inv.PartyCode,
          partyName: inv.Name || 'Counter Customer',
          locationId: inv.LOCATIONID || 'WH-01',
          itemCode: line.ItemCode,
          itemName,
          unit,
          quantity: qty,
          saleRate,
          grossAmount,
          discountRate: line.DiscountRate || 0,
          discountAmount: discount,
          netSaleAmount,
          avgPurchaseRateOnDate: avgPurchaseRate,
          totalCost,
          profit,
          marginPct,
          markupPct,
          hasPurchaseHistory: purchaseRateInfo.hasHistory,
        });
      }
    }

    return rows;
  }, [state.saleInvoices, getAvgPurchaseRateOnDate, state.items]);

  // 3. Filter detail rows based on Item, Date Range, Customer, Location, and Search
  const filteredDetailRows: ProfitDetailRow[] = useMemo(() => {
    return allDetailRows.filter((row) => {
      // Item filter
      if (selectedItemCode !== 'ALL' && row.itemCode !== selectedItemCode) {
        return false;
      }

      // Date Range filter
      if (fromDate && row.invoiceDate < fromDate) {
        return false;
      }
      if (toDate && row.invoiceDate > toDate) {
        return false;
      }

      // Customer filter
      if (selectedCustomerCode !== 'ALL' && row.partyCode !== selectedCustomerCode) {
        return false;
      }

      // Location filter
      if (selectedLocation !== 'ALL' && row.locationId !== selectedLocation) {
        return false;
      }

      // Profitability filter
      if (profitabilityFilter === 'PROFIT_ONLY' && row.profit <= 0) {
        return false;
      }
      if (profitabilityFilter === 'LOSS_ONLY' && row.profit >= 0) {
        return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          row.itemCode.toLowerCase().includes(q) ||
          row.itemName.toLowerCase().includes(q) ||
          row.invoiceNo.toLowerCase().includes(q) ||
          row.partyName.toLowerCase().includes(q) ||
          row.partyCode.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [
    allDetailRows,
    selectedItemCode,
    fromDate,
    toDate,
    selectedCustomerCode,
    selectedLocation,
    profitabilityFilter,
    searchQuery,
  ]);

  // 4. Aggregate filtered rows into Item Wise Summary
  const summaryRows: ProfitSummaryRow[] = useMemo(() => {
    const itemMap = new Map<string, ProfitSummaryRow>();

    for (const row of filteredDetailRows) {
      if (!itemMap.has(row.itemCode)) {
        const catalogItem = state.items.find((i) => i.ItemCode === row.itemCode);
        itemMap.set(row.itemCode, {
          itemCode: row.itemCode,
          itemName: row.itemName,
          unit: row.unit,
          category: catalogItem?.category || 'General',
          totalQuantity: 0,
          avgSaleRate: 0,
          grossAmount: 0,
          discountAmount: 0,
          netSaleAmount: 0,
          avgPurchaseRateOnDate: 0,
          totalCost: 0,
          profit: 0,
          marginPct: 0,
          markupPct: 0,
          invoiceCount: 0,
          lines: [],
        });
      }

      const summary = itemMap.get(row.itemCode)!;
      summary.totalQuantity += row.quantity;
      summary.grossAmount += row.grossAmount;
      summary.discountAmount += row.discountAmount;
      summary.netSaleAmount += row.netSaleAmount;
      summary.totalCost += row.totalCost;
      summary.lines.push(row);
    }

    const list = Array.from(itemMap.values()).map((summary) => {
      const totalQty = summary.totalQuantity;
      const netSale = summary.netSaleAmount;
      const cost = summary.totalCost;
      const profit = netSale - cost;

      summary.avgSaleRate = totalQty > 0 ? netSale / totalQty : 0;
      summary.avgPurchaseRateOnDate = totalQty > 0 ? cost / totalQty : 0;
      summary.profit = profit;
      summary.marginPct = netSale > 0 ? (profit / netSale) * 100 : 0;
      summary.markupPct = cost > 0 ? (profit / cost) * 100 : 0;

      // Unique invoices count
      const invoiceSet = new Set(summary.lines.map((l) => l.invoiceNo));
      summary.invoiceCount = invoiceSet.size;

      return summary;
    });

    return list;
  }, [filteredDetailRows, state.items]);

  // 5. Sorted Summary Rows
  const sortedSummaryRows: ProfitSummaryRow[] = useMemo(() => {
    return [...summaryRows].sort((a, b) => {
      let valA: any = a[sortField as keyof ProfitSummaryRow];
      let valB: any = b[sortField as keyof ProfitSummaryRow];

      if (typeof valA === 'string') {
        return sortOrder === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      }

      valA = Number(valA) || 0;
      valB = Number(valB) || 0;
      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });
  }, [summaryRows, sortField, sortOrder]);

  // 6. Sorted Detail Rows
  const sortedDetailRows: ProfitDetailRow[] = useMemo(() => {
    return [...filteredDetailRows].sort((a, b) => {
      let valA: any = a[sortField as keyof ProfitDetailRow];
      let valB: any = b[sortField as keyof ProfitDetailRow];

      if (sortField === 'date') {
        valA = a.invoiceDate;
        valB = b.invoiceDate;
      }

      if (typeof valA === 'string') {
        return sortOrder === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      }

      valA = Number(valA) || 0;
      valB = Number(valB) || 0;
      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });
  }, [filteredDetailRows, sortField, sortOrder]);

  // 7. Overall Grand Totals & KPIs
  const kpis = useMemo(() => {
    let totalQty = 0;
    let totalGross = 0;
    let totalDiscount = 0;
    let totalNetSales = 0;
    let totalCost = 0;

    for (const r of filteredDetailRows) {
      totalQty += r.quantity;
      totalGross += r.grossAmount;
      totalDiscount += r.discountAmount;
      totalNetSales += r.netSaleAmount;
      totalCost += r.totalCost;
    }

    const totalProfit = totalNetSales - totalCost;
    const overallMarginPct = totalNetSales > 0 ? (totalProfit / totalNetSales) * 100 : 0;
    const overallMarkupPct = totalCost > 0 ? (totalProfit / totalCost) * 100 : 0;

    // Find best item
    const sortedByProfit = [...summaryRows].sort((a, b) => b.profit - a.profit);
    const topItem = sortedByProfit.length > 0 && sortedByProfit[0].profit > 0 ? sortedByProfit[0] : null;

    return {
      uniqueSkus: summaryRows.length,
      totalInvoices: new Set(filteredDetailRows.map((r) => r.invoiceNo)).size,
      totalQty,
      totalGross,
      totalDiscount,
      totalNetSales,
      totalCost,
      totalProfit,
      overallMarginPct,
      overallMarkupPct,
      topItem,
    };
  }, [filteredDetailRows, summaryRows]);

  // Handle column sort toggle
  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  // Toggle item expansion in summary mode
  const toggleItemExpanded = (code: string) => {
    setExpandedItems((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  const handleExpandAll = () => {
    const next: Record<string, boolean> = {};
    summaryRows.forEach((r) => {
      next[r.itemCode] = true;
    });
    setExpandedItems(next);
  };

  const handleCollapseAll = () => {
    setExpandedItems({});
  };

  // Preset Date Range buttons
  const handleSetPresetDate = (preset: 'today' | 'month' | 'last_month' | 'fy' | 'all') => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    if (preset === 'today') {
      setFromDate(clampFromDate(todayStr));
      setToDate(todayStr);
    } else if (preset === 'month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
        .toISOString()
        .split('T')[0];
      setFromDate(clampFromDate(startOfMonth));
      setToDate(todayStr);
    } else if (preset === 'last_month') {
      const startOfLast = new Date(now.getFullYear(), now.getMonth() - 1, 1)
        .toISOString()
        .split('T')[0];
      const endOfLast = new Date(now.getFullYear(), now.getMonth(), 0)
        .toISOString()
        .split('T')[0];
      setFromDate(clampFromDate(startOfLast));
      setToDate(endOfLast);
    } else if (preset === 'fy') {
      setFromDate(clampFromDate('2025-07-01'));
      setToDate('2026-06-30');
    } else if (preset === 'all') {
      setFromDate(minReportDate || '');
      setToDate('');
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    if (viewMode === 'summary') {
      const headers = [
        'Item ID',
        'Item Name',
        'Unit',
        'Quantity Sold',
        'Avg Sale Rate',
        'Gross Amount',
        'Discount Amount',
        'Net Sale Amount',
        'Avg Purchase Rate on Invoice Date',
        'Total Cost (COGS)',
        'Gross Profit',
        'Profit Margin %',
        'Invoices Count',
      ];

      const csvRows = sortedSummaryRows.map((r) => [
        `"${r.itemCode}"`,
        `"${r.itemName.replace(/"/g, '""')}"`,
        `"${r.unit}"`,
        r.totalQuantity,
        r.avgSaleRate.toFixed(2),
        r.grossAmount.toFixed(2),
        r.discountAmount.toFixed(2),
        r.netSaleAmount.toFixed(2),
        r.avgPurchaseRateOnDate.toFixed(2),
        r.totalCost.toFixed(2),
        r.profit.toFixed(2),
        `${r.marginPct.toFixed(1)}%`,
        r.invoiceCount,
      ]);

      const csvContent =
        'data:text/csv;charset=utf-8,' +
        [headers.join(','), ...csvRows.map((e) => e.join(','))].join('\n');

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute(
        'download',
        `Item_Wise_Profit_Summary_${new Date().toISOString().split('T')[0]}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      const headers = [
        'Invoice No',
        'Invoice Date',
        'Party Code',
        'Customer Name',
        'Item ID',
        'Item Name',
        'Unit',
        'Quantity',
        'Sale Rate',
        'Gross Amount',
        'Discount Amount',
        'Net Sale Amount',
        'Avg Purchase Rate on Date',
        'Total Cost (COGS)',
        'Gross Profit',
        'Profit Margin %',
      ];

      const csvRows = sortedDetailRows.map((r) => [
        `"${r.invoiceNo}"`,
        `"${r.invoiceDate}"`,
        `"${r.partyCode}"`,
        `"${r.partyName.replace(/"/g, '""')}"`,
        `"${r.itemCode}"`,
        `"${r.itemName.replace(/"/g, '""')}"`,
        `"${r.unit}"`,
        r.quantity,
        r.saleRate.toFixed(2),
        r.grossAmount.toFixed(2),
        r.discountAmount.toFixed(2),
        r.netSaleAmount.toFixed(2),
        r.avgPurchaseRateOnDate.toFixed(2),
        r.totalCost.toFixed(2),
        r.profit.toFixed(2),
        `${r.marginPct.toFixed(1)}%`,
      ]);

      const csvContent =
        'data:text/csv;charset=utf-8,' +
        [headers.join(','), ...csvRows.map((e) => e.join(','))].join('\n');

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute(
        'download',
        `Item_Wise_Profit_Detail_${new Date().toISOString().split('T')[0]}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // Direct Print Layout
  const handlePrint = () => {
    window.print();
  };

  // Customers for filter
  const customerList = useMemo(() => {
    const set = new Map<string, string>();
    state.saleInvoices.forEach((inv) => {
      if (inv.PartyCode && inv.Name) {
        set.set(inv.PartyCode, inv.Name);
      }
    });
    return Array.from(set.entries());
  }, [state.saleInvoices]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Banner / Title Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              Sales & Inventory Intelligence
            </span>
            <span className="text-xs text-slate-500 font-mono">SA11-SALE-PRF</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Item Wise Profit Detail & Summary
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Real-time gross profit and margin analysis sourced from Sale Table, matched against historical Weighted Average Purchase Rates on each specific invoice date.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* View Mode Toggle: Summary vs Detail */}
          <div className="bg-slate-100 p-1 rounded-lg flex items-center gap-1 border border-slate-200 text-xs">
            <button
              onClick={() => setViewMode('summary')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'summary'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Summary View ({summaryRows.length})</span>
            </button>
            <button
              onClick={() => setViewMode('detail')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'detail'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Detail View ({filteredDetailRows.length})</span>
            </button>
          </div>

          {/* Action Buttons */}
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            title="Download report as CSV for Excel analysis"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            title="Print formal report"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Net Sales</span>
            <DollarSign className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <div className="text-lg font-bold text-slate-900 mt-1 font-mono">
            {curSymbol} {kpis.totalNetSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Gross: {curSymbol} {kpis.totalGross.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Purchase Cost (COGS)</span>
            <Boxes className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-lg font-bold text-slate-900 mt-1 font-mono text-amber-700">
            {curSymbol} {kpis.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Avg Rate on Inv Date
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Gross Profit</span>
            <TrendingUp
              className={`w-3.5 h-3.5 ${
                kpis.totalProfit >= 0 ? 'text-emerald-500' : 'text-rose-500'
              }`}
            />
          </div>
          <div
            className={`text-lg font-bold mt-1 font-mono ${
              kpis.totalProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {curSymbol} {kpis.totalProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] font-semibold text-emerald-600 mt-0.5">
            {kpis.totalProfit >= 0 ? 'Profitable Performance' : 'Operating at Loss'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Profit Margin</span>
            <Percent className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div
            className={`text-lg font-bold mt-1 font-mono ${
              kpis.overallMarginPct >= 20
                ? 'text-emerald-700'
                : kpis.overallMarginPct >= 0
                ? 'text-indigo-700'
                : 'text-rose-700'
            }`}
          >
            {kpis.overallMarginPct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Markup: {kpis.overallMarkupPct.toFixed(1)}%
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Sold Quantity</span>
            <Package className="w-3.5 h-3.5 text-purple-500" />
          </div>
          <div className="text-lg font-bold text-slate-900 mt-1 font-mono">
            {kpis.totalQty.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Across {kpis.uniqueSkus} unique SKUs
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Top Profit Item</span>
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-sm font-bold text-slate-900 mt-1 truncate" title={kpis.topItem?.itemName}>
            {kpis.topItem ? kpis.topItem.itemName : 'N/A'}
          </div>
          <div className="text-[11px] font-mono text-emerald-600 font-semibold mt-0.5">
            {kpis.topItem ? `+${curSymbol} ${kpis.topItem.profit.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '—'}
          </div>
        </div>
      </div>

      {/* Form Summary-Style Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 space-y-4">
        {/* Row 1: Primary Requested Filters (Item, Customer Account & Date Range) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          {/* Item Selector Filter */}
          <div className="lg:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-indigo-600" />
              <span>Filter by Item (SKU)</span>
            </label>
            <ItemSearchCombobox
              items={state.items}
              value={selectedItemCode}
              allowAll={true}
              allLabel={`All Items (${state.items.length})`}
              allValue="ALL"
              placeholder="Search Item ID (SKU) or Name..."
              onValueChange={(val) => setSelectedItemCode(val)}
            />
          </div>

          {/* Customer / Party Account Filter */}
          <div className="lg:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-indigo-600" />
              <span>Filter Customer / Account</span>
            </label>
            <AccountSearchCombobox
              accounts={state.chartOfAccounts}
              value={selectedCustomerCode}
              allowAll={true}
              allLabel="All Customers / Accounts"
              allValue="ALL"
              levelNo={null}
              placeholder="Search Customer Account ID or Name..."
              onValueChange={(val) => setSelectedCustomerCode(val)}
            />
          </div>

          {/* Date From */}
          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>From Date</span>
            </label>
            <input
              type="date"
              min={minReportDate || undefined}
              value={fromDate}
              onChange={(e) => setFromDate(clampFromDate(e.target.value))}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            />
          </div>

          {/* Date To */}
          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>To Date</span>
            </label>
            <input
              type="date"
              min={minReportDate || undefined}
              value={toDate}
              onChange={(e) => {
                const v = e.target.value;
                setToDate(minReportDate && v && v < minReportDate ? minReportDate : v);
              }}
              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            />
          </div>

          {/* Reset Filters Button */}
          <div className="lg:col-span-2">
            <button
              onClick={() => {
                setSelectedItemCode('ALL');
                setFromDate(minReportDate || '');
                setToDate('');
                setSelectedCustomerCode('ALL');
                setSelectedLocation('ALL');
                setProfitabilityFilter('ALL');
                setSearchQuery('');
              }}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>Reset All</span>
            </button>
          </div>
        </div>

        {minReportDate && (
          <div className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Restricted report access: Sales &amp; purchase cost data prior to {minReportDate} is hidden.</span>
          </div>
        )}

        {/* Row 2: Secondary Quick Filter Controls & Search */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Date Range Quick Presets */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-500 font-semibold text-[11px]">Date Presets:</span>
            <button
              onClick={() => handleSetPresetDate('all')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                !fromDate && !toDate
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              All Time
            </button>
            <button
              onClick={() => handleSetPresetDate('today')}
              className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            >
              Today
            </button>
            <button
              onClick={() => handleSetPresetDate('month')}
              className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            >
              This Month
            </button>
            <button
              onClick={() => handleSetPresetDate('last_month')}
              className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            >
              Last Month
            </button>
            <button
              onClick={() => handleSetPresetDate('fy')}
              className="px-2.5 py-1 rounded text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            >
              FY 2025-26
            </button>
          </div>

          {/* Profitability Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-500 font-semibold text-[11px]">Filter Margin:</span>
            <div className="bg-slate-100 p-0.5 rounded-md flex items-center gap-1 border border-slate-200">
              <button
                onClick={() => setProfitabilityFilter('ALL')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  profitabilityFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Margins
              </button>
              <button
                onClick={() => setProfitabilityFilter('PROFIT_ONLY')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  profitabilityFilter === 'PROFIT_ONLY'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                Profitable (&gt;0)
              </button>
              <button
                onClick={() => setProfitabilityFilter('LOSS_ONLY')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  profitabilityFilter === 'LOSS_ONLY'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-rose-700 hover:bg-rose-50'
                }`}
              >
                Loss Making (≤0)
              </button>
            </div>
          </div>

          {/* Instant Search Bar */}
          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search SKU, item, customer, invoice #..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* VIEW 1: ITEM WISE SUMMARY REPORT */}
      {viewMode === 'summary' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          {/* Table Header Controls */}
          <div className="p-4 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                Item Wise Profit Summary Table
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-indigo-100 text-indigo-800">
                {sortedSummaryRows.length} Items Listed
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleExpandAll}
                className="px-2.5 py-1 rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Expand All Invoices</span>
              </button>
              <button
                onClick={handleCollapseAll}
                className="px-2.5 py-1 rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Minimize2 className="w-3 h-3" />
                <span>Collapse All</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-slate-200 uppercase text-[10px] tracking-wider select-none">
                  <th className="py-2.5 px-3 w-10 text-center">#</th>
                  <th
                    onClick={() => handleSort('itemCode')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Item ID</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('itemName')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Item Name & Unit</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('totalQuantity')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Sold Qty</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('avgSaleRate')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Avg Sale Rate</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('grossAmount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Gross Sales</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('discountAmount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Discount</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('netSaleAmount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Net Sales</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('avgPurchaseRateOnDate')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors bg-amber-950/60 text-amber-200"
                    title="Weighted Average Purchase Rate calculated from vendor purchase bills on or before the invoice date"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Avg Pur. Rate (on Inv Date)</span>
                      <ArrowUpDown className="w-3 h-3 text-amber-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('totalCost')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors text-amber-300"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Purchase Cost (COGS)</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('profit')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors text-emerald-300"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Gross Profit</span>
                      <ArrowUpDown className="w-3 h-3 text-emerald-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('marginPct')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors text-emerald-300"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Margin %</span>
                      <ArrowUpDown className="w-3 h-3 text-emerald-400" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center">Invoices</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedSummaryRows.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="text-center py-12 text-slate-500 space-y-1">
                      <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
                      <p className="font-semibold text-slate-700">No sales transactions matched your criteria</p>
                      <p className="text-xs text-slate-400">
                        Try adjusting the Item selection or Date Range filters above.
                      </p>
                    </td>
                  </tr>
                ) : (
                  sortedSummaryRows.map((item, idx) => {
                    const isExpanded = !!expandedItems[item.itemCode];
                    const isProfitable = item.profit >= 0;

                    return (
                      <React.Fragment key={item.itemCode}>
                        <tr
                          onClick={() => toggleItemExpanded(item.itemCode)}
                          className={`hover:bg-slate-50/90 transition-colors cursor-pointer select-none ${
                            isExpanded ? 'bg-indigo-50/40' : idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center text-slate-400 text-[11px]">
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-indigo-600 inline" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 inline" />
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-indigo-900">
                            {item.itemCode}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{item.itemName}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              Unit: {item.unit} • Category: {item.category}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                            {item.totalQuantity.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                            {item.avgSaleRate.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                            {item.grossAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-amber-700">
                            {item.discountAmount > 0
                              ? `-${item.discountAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                            {item.netSaleAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-amber-800 bg-amber-50/40">
                            {item.avgPurchaseRateOnDate.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-700">
                            {item.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono font-bold ${
                              isProfitable ? 'text-emerald-700 bg-emerald-50/30' : 'text-rose-700 bg-rose-50/30'
                            }`}
                          >
                            {isProfitable ? '+' : ''}
                            {item.profit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono font-bold ${
                              isProfitable ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            <span
                              className={`px-1.5 py-0.5 rounded text-[11px] ${
                                item.marginPct >= 20
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : item.marginPct >= 0
                                  ? 'bg-slate-100 text-slate-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {item.marginPct.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                              {item.invoiceCount} inv
                            </span>
                          </td>
                        </tr>

                        {/* Inline Expandable Drawer: Invoice Breakdown for this Item */}
                        {isExpanded && (
                          <tr className="bg-indigo-50/20 border-y border-indigo-100">
                            <td colSpan={13} className="p-3 pl-8">
                              <div className="bg-white rounded-lg border border-indigo-200 shadow-xs overflow-hidden">
                                <div className="px-3 py-2 bg-indigo-900 text-white text-[11px] font-semibold flex items-center justify-between">
                                  <span>
                                    Invoice Lines Breakdown for SKU: <strong>{item.itemCode} — {item.itemName}</strong>
                                  </span>
                                  <span className="text-[10px] text-indigo-200">
                                    Each line displays actual Avg Purchase Rate as of that invoice date
                                  </span>
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left text-xs border-collapse">
                                    <thead className="bg-slate-100 text-slate-700 text-[10px] uppercase font-semibold">
                                      <tr>
                                        <th className="py-2 px-3">Invoice No</th>
                                        <th className="py-2 px-3">Date</th>
                                        <th className="py-2 px-3">Customer / Party</th>
                                        <th className="py-2 px-3 text-right">Sold Qty</th>
                                        <th className="py-2 px-3 text-right">Sale Rate</th>
                                        <th className="py-2 px-3 text-right">Net Sales</th>
                                        <th className="py-2 px-3 text-right bg-amber-50/80 text-amber-900">
                                          Avg Purchase Rate (on Date)
                                        </th>
                                        <th className="py-2 px-3 text-right">Total Cost</th>
                                        <th className="py-2 px-3 text-right">Profit</th>
                                        <th className="py-2 px-3 text-right">Margin %</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {item.lines.map((line, lIdx) => (
                                        <tr key={lIdx} className="hover:bg-slate-50 text-[11px]">
                                          <td className="py-1.5 px-3 font-mono font-semibold text-indigo-700">
                                            {line.invoiceNo}
                                          </td>
                                          <td className="py-1.5 px-3 text-slate-600 font-mono">
                                            {line.invoiceDate}
                                          </td>
                                          <td className="py-1.5 px-3 text-slate-800">
                                            {line.partyName}{' '}
                                            <span className="text-[10px] text-slate-400 font-mono">
                                              ({line.partyCode})
                                            </span>
                                          </td>
                                          <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-900">
                                            {line.quantity}
                                          </td>
                                          <td className="py-1.5 px-3 text-right font-mono text-slate-700">
                                            {line.saleRate.toFixed(2)}
                                          </td>
                                          <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">
                                            {line.netSaleAmount.toFixed(2)}
                                          </td>
                                          <td className="py-1.5 px-3 text-right font-mono font-bold text-amber-800 bg-amber-50/50">
                                            {line.avgPurchaseRateOnDate.toFixed(2)}
                                            {!line.hasPurchaseHistory && (
                                              <span
                                                className="ml-1 text-[9px] text-slate-400 font-normal"
                                                title="No prior purchase bill found; used catalog standard purchase rate"
                                              >
                                                (cat)
                                              </span>
                                            )}
                                          </td>
                                          <td className="py-1.5 px-3 text-right font-mono text-slate-700">
                                            {line.totalCost.toFixed(2)}
                                          </td>
                                          <td
                                            className={`py-1.5 px-3 text-right font-mono font-bold ${
                                              line.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                            }`}
                                          >
                                            {line.profit >= 0 ? '+' : ''}
                                            {line.profit.toFixed(2)}
                                          </td>
                                          <td
                                            className={`py-1.5 px-3 text-right font-mono font-semibold ${
                                              line.marginPct >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                            }`}
                                          >
                                            {line.marginPct.toFixed(1)}%
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>

              {/* Table Footer: Summary Grand Totals */}
              {sortedSummaryRows.length > 0 && (
                <tfoot className="bg-slate-900 text-white font-bold text-xs border-t-2 border-slate-700">
                  <tr>
                    <td colSpan={3} className="py-3 px-3 uppercase tracking-wider text-[11px]">
                      Grand Totals ({sortedSummaryRows.length} Items)
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-indigo-200">
                      {kpis.totalQty.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-300">
                      {(kpis.totalQty > 0 ? kpis.totalNetSales / kpis.totalQty : 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-300">
                      {curSymbol} {kpis.totalGross.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-amber-300">
                      {kpis.totalDiscount > 0 ? `-${curSymbol} ${kpis.totalDiscount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-white text-sm">
                      {curSymbol} {kpis.totalNetSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-amber-200 bg-amber-950/60">
                      {(kpis.totalQty > 0 ? kpis.totalCost / kpis.totalQty : 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-amber-300 text-sm">
                      {curSymbol} {kpis.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono text-sm ${
                        kpis.totalProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {kpis.totalProfit >= 0 ? '+' : ''}
                      {curSymbol} {kpis.totalProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono text-sm ${
                        kpis.overallMarginPct >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {kpis.overallMarginPct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-center text-slate-400 font-mono text-[11px]">
                      {kpis.totalInvoices} inv
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: ITEM WISE DETAIL REPORT (CHRONOLOGICAL INVOICE LINES) */}
      {viewMode === 'detail' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                Item Wise Profit Detail Table (Invoice Lines)
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-indigo-100 text-indigo-800">
                {sortedDetailRows.length} Line Entries
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-slate-200 uppercase text-[10px] tracking-wider select-none">
                  <th
                    onClick={() => handleSort('invoiceNo')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Invoice No</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('date')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Date</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('itemCode')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Item ID</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('itemName')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Item Name</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('partyName')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Customer / Account</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('quantity')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Sold Qty</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('saleRate')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Sale Rate</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('grossAmount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Gross Sales</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('discountAmount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Discount</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('netSaleAmount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Net Sales</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('avgPurchaseRateOnDate')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors bg-amber-950/60 text-amber-200"
                    title="Weighted Average Purchase Rate calculated from vendor purchase bills on or before the invoice date"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Avg Pur. Rate (on Inv Date)</span>
                      <ArrowUpDown className="w-3 h-3 text-amber-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('totalCost')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors text-amber-300"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Total Cost</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('profit')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors text-emerald-300"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Gross Profit</span>
                      <ArrowUpDown className="w-3 h-3 text-emerald-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('marginPct')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors text-emerald-300"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Margin %</span>
                      <ArrowUpDown className="w-3 h-3 text-emerald-400" />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedDetailRows.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="text-center py-12 text-slate-500 space-y-1">
                      <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
                      <p className="font-semibold text-slate-700">No sale invoice lines matched your filters</p>
                      <p className="text-xs text-slate-400">
                        Adjust your Item, Customer or Date Range filters above.
                      </p>
                    </td>
                  </tr>
                ) : (
                  sortedDetailRows.map((row, idx) => {
                    const isProfitable = row.profit >= 0;

                    return (
                      <tr
                        key={`${row.invoiceNo}-${row.itemCode}-${idx}`}
                        className={`hover:bg-slate-50 transition-colors ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'
                        }`}
                      >
                        <td className="py-2 px-3 font-mono font-semibold text-indigo-700">
                          {row.invoiceNo}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                          {row.invoiceDate}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">
                          {row.itemCode}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-800 max-w-[180px] truncate" title={row.itemName}>
                          {row.itemName}
                        </td>
                        <td className="py-2 px-3 text-slate-700 max-w-[160px] truncate" title={row.partyName}>
                          {row.partyName}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                          {row.quantity} <span className="text-[10px] text-slate-400">{row.unit}</span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700">
                          {row.saleRate.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600">
                          {row.grossAmount.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-amber-700">
                          {row.discountAmount > 0 ? `-${row.discountAmount.toFixed(2)}` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                          {row.netSaleAmount.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-amber-800 bg-amber-50/40">
                          {row.avgPurchaseRateOnDate.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700">
                          {row.totalCost.toFixed(2)}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-mono font-bold ${
                            isProfitable ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {isProfitable ? '+' : ''}
                          {row.profit.toFixed(2)}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-mono font-bold ${
                            isProfitable ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] ${
                              row.marginPct >= 20
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.marginPct >= 0
                                ? 'bg-slate-100 text-slate-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {row.marginPct.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {/* Table Footer: Detail Grand Totals */}
              {sortedDetailRows.length > 0 && (
                <tfoot className="bg-slate-900 text-white font-bold text-xs border-t-2 border-slate-700">
                  <tr>
                    <td colSpan={5} className="py-3 px-3 uppercase tracking-wider text-[11px]">
                      Grand Totals ({sortedDetailRows.length} Line Items)
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-indigo-200">
                      {kpis.totalQty.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-300">
                      {(kpis.totalQty > 0 ? kpis.totalNetSales / kpis.totalQty : 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-300">
                      {curSymbol} {kpis.totalGross.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-amber-300">
                      {kpis.totalDiscount > 0 ? `-${curSymbol} ${kpis.totalDiscount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-white text-sm">
                      {curSymbol} {kpis.totalNetSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-amber-200 bg-amber-950/60">
                      {(kpis.totalQty > 0 ? kpis.totalCost / kpis.totalQty : 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-amber-300 text-sm">
                      {curSymbol} {kpis.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono text-sm ${
                        kpis.totalProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {kpis.totalProfit >= 0 ? '+' : ''}
                      {curSymbol} {kpis.totalProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono text-sm ${
                        kpis.overallMarginPct >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {kpis.overallMarginPct.toFixed(1)}%
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* Audit & Methodology Footnote */}
      <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 text-xs text-indigo-900 flex items-start gap-3">
        <HelpCircle className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">Average Purchase Rate on Invoice Date Methodology:</p>
          <p className="text-[11px] text-indigo-800 leading-relaxed">
            The Cost of Goods Sold (COGS) and Gross Profit in this report are dynamically computed by looking up vendor purchase bills recorded on or prior to the exact invoice transaction date. For each SKU on that date, the weighted average purchase rate is calculated as:
            <span className="font-mono font-semibold ml-1">
              [Total Purchase Amount on or before Date] ÷ [Total Quantity Received on or before Date]
            </span>
            . If no prior purchase bills exist for a SKU, the system defaults to the product catalog’s standard purchase rate.
          </p>
        </div>
      </div>
    </div>
  );
};
