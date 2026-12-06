import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  FileText,
  Printer,
  Calendar,
  Filter,
  Search,
  RotateCcw,
  ArrowUpDown,
  Download,
  Eye,
  X,
  Building,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Layers,
  ShoppingBag,
  ShoppingCart,
  Boxes,
  MapPin,
  Clock,
  Hash,
  User,
  ShieldCheck,
  TrendingUp,
  Percent,
  DollarSign,
  ArrowRightLeft,
  Package,
  Lock,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { UniversalPrintModal } from '../common/UniversalPrintModal';
import { PrintDocumentOptions, executePrint } from '../../services/printService';
import { ItemSearchCombobox } from '../common/ItemSearchCombobox';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';
import {
  SaleInvoiceHeader,
  PurchaseHeader,
  SrHeader,
  PrHeader,
  SAHeader,
} from '../../types/erp';

export type TItemReportFormFilter =
  | 'ALL'
  | 'Sale'
  | 'Purchase'
  | 'Sale Return'
  | 'Purchase Return'
  | 'Stock Adjustment';

export interface ItemWiseDetailRow {
  id: string;
  docNo: string; // Invoice No
  date: string;  // Date
  formType: 'Sale' | 'Purchase' | 'Sale Return' | 'Purchase Return' | 'Stock Adjustment';
  formCode: string;
  itemId: string; // ItemID
  name: string;   // Name
  unit: string;
  partyCode?: string;
  partyName?: string;
  locationId: string;
  quantity: number; // Quantity
  rate: number;     // Rate
  amount: number;   // Amount
  discount: number; // Discount
  netAmount: number; // Net Amount
}

export interface ItemWiseSummaryRow {
  itemId: string; // ItemID
  name: string;   // Name
  unit: string;
  quantity: number; // Quantity
  avgRate: number;  // Avg Rate
  amount: number;   // Amount
  discount: number; // Discount
  netAmount: number; // Net Amount
  transactionCount: number;
  details: ItemWiseDetailRow[];
}

interface ItemWiseReportViewProps {
  state: ERPState;
}

export const ItemWiseReportView: React.FC<ItemWiseReportViewProps> = ({ state }) => {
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

  // View Mode: 'summary' | 'detail'
  const [viewMode, setViewMode] = useState<'summary' | 'detail'>('summary');

  // Filters State (matches Form Summary report filter)
  const [selectedFormType, setSelectedFormType] = useState<TItemReportFormFilter>('ALL');
  const [dateFrom, setDateFrom] = useState(() => minReportDate || '');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    if (minReportDate && (!dateFrom || dateFrom < minReportDate)) {
      setDateFrom(minReportDate);
    }
    if (minReportDate && dateTo && dateTo < minReportDate) {
      setDateTo(minReportDate);
    }
  }, [minReportDate]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItemCode, setSelectedItemCode] = useState<string>('ALL');
  const [selectedPartyCode, setSelectedPartyCode] = useState<string>('ALL');
  const [selectedLocation, setSelectedLocation] = useState<string>('ALL');

  // Expanded items in Summary view
  const [expandedItemIds, setExpandedItemIds] = useState<Record<string, boolean>>({});

  // Sorting State
  const [sortField, setSortField] = useState<string>('name');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Print Modal State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printOptions, setPrintOptions] = useState<PrintDocumentOptions | null>(null);

  // 1. Compile all raw line items from all forms into a unified detail list
  const isTaxEnabled = state.company?.TaxEnabled !== false;
  const allDetailRows: ItemWiseDetailRow[] = useMemo(() => {
    const rows: ItemWiseDetailRow[] = [];

    // A. Sale Invoices
    state.saleInvoices.forEach((inv) => {
      (inv.items || []).forEach((itm, idx) => {
        const qty = Number(itm.Quantity || 0);
        const rate = Number(itm.SaleRate || 0);
        const amount = Number(itm.Amount || qty * rate);
        const discount = Number(
          itm.DiscountAmount !== undefined
            ? itm.DiscountAmount
            : (amount * (itm.DiscountRate || 0)) / 100
        );
        const netAmount = isTaxEnabled
          ? Number(
              itm.TotalAmount !== undefined
                ? itm.TotalAmount
                : amount - discount + (itm.SaleTaxAmount || 0)
            )
          : amount - discount;

        rows.push({
          id: `SINV-${inv.SaleInvoiceCode}-${itm.ItemCode}-${idx}`,
          docNo: inv.SaleInvoiceCode,
          date: inv.InvoiceDate,
          formType: 'Sale',
          formCode: 'SINV',
          itemId: itm.ItemCode,
          name: itm.ItemName || state.items.find((i) => i.ItemCode === itm.ItemCode)?.ItemName || itm.ItemCode,
          unit: itm.MeasuringUnit || 'PCS',
          partyCode: inv.PartyCode,
          partyName: inv.Name || 'Cash Customer',
          locationId: inv.LOCATIONID || 'WH-01',
          quantity: qty,
          rate,
          amount,
          discount,
          netAmount,
        });
      });
    });

    // B. Purchase Bills
    state.purchases.forEach((pur) => {
      (pur.items || []).forEach((itm, idx) => {
        const qty = Number(itm.Quantity || 0);
        const rate = Number(itm.PurchaseRate || 0);
        const amount = Number(itm.Amount || qty * rate);
        const discount = Number(
          itm.DiscountAmount !== undefined
            ? itm.DiscountAmount
            : (amount * (itm.DiscountRate || 0)) / 100
        );
        const netAmount = isTaxEnabled
          ? Number(
              itm.TotalAmount !== undefined
                ? itm.TotalAmount
                : amount - discount + (itm.SaleTaxAmount || 0)
            )
          : amount - discount;

        rows.push({
          id: `PINV-${pur.PurchaseInvoiceCode}-${itm.ItemCode}-${idx}`,
          docNo: pur.PurchaseInvoiceCode,
          date: pur.PurchaseInvoiceDate,
          formType: 'Purchase',
          formCode: 'PINV',
          itemId: itm.ItemCode,
          name: itm.ItemName || state.items.find((i) => i.ItemCode === itm.ItemCode)?.ItemName || itm.ItemCode,
          unit: itm.MeasuringUnit || 'PCS',
          partyCode: pur.PartyCode,
          partyName: pur.Name || 'Supplier',
          locationId: pur.LOCATIONID || 'WH-01',
          quantity: qty,
          rate,
          amount,
          discount,
          netAmount,
        });
      });
    });

    // C. Sale Returns
    state.saleReturns.forEach((sr) => {
      (sr.items || []).forEach((itm, idx) => {
        const qty = Number(itm.Quantity || 0);
        const rate = Number(itm.SaleRate || 0);
        const amount = Number(itm.Amount || qty * rate);
        const discount = Number(itm.DiscountAmount || 0);
        const netAmount = isTaxEnabled
          ? Number(
              itm.NetAmount !== undefined
                ? itm.NetAmount
                : amount - discount + (itm.STAmount || 0)
            )
          : amount - discount;

        rows.push({
          id: `SRTN-${sr.SrNo}-${itm.ItemCode}-${idx}`,
          docNo: sr.SrNo,
          date: sr.SrDate,
          formType: 'Sale Return',
          formCode: 'SRTN',
          itemId: itm.ItemCode,
          name: itm.ItemName || state.items.find((i) => i.ItemCode === itm.ItemCode)?.ItemName || itm.ItemCode,
          unit: itm.MeasuringUnit || 'PCS',
          partyCode: sr.PartyCode,
          partyName: sr.Name || 'Customer Return',
          locationId: sr.LOCATIONID || 'WH-01',
          quantity: qty,
          rate,
          amount,
          discount,
          netAmount,
        });
      });
    });

    // D. Purchase Returns
    state.purchaseReturns.forEach((pr) => {
      (pr.items || []).forEach((itm, idx) => {
        const qty = Number(itm.Quantity || 0);
        const rate = Number(itm.PurchaseRate || 0);
        const amount = Number(itm.Amount || qty * rate);
        const discount = Number(itm.DiscountAmount || 0);
        const netAmount = isTaxEnabled
          ? Number(
              itm.NetAmount !== undefined
                ? itm.NetAmount
                : amount - discount + (itm.STAmount || 0)
            )
          : amount - discount;

        rows.push({
          id: `PRTN-${pr.PrNo}-${itm.ItemCode}-${idx}`,
          docNo: pr.PrNo,
          date: pr.PrDate,
          formType: 'Purchase Return',
          formCode: 'PRTN',
          itemId: itm.ItemCode,
          name: itm.ItemName || state.items.find((i) => i.ItemCode === itm.ItemCode)?.ItemName || itm.ItemCode,
          unit: itm.MeasuringUnit || 'PCS',
          partyCode: pr.PartyCode,
          partyName: pr.Name || 'Vendor Debit Note',
          locationId: pr.LOCATIONID || 'WH-01',
          quantity: qty,
          rate,
          amount,
          discount,
          netAmount,
        });
      });
    });

    // E. Stock Adjustments
    state.stockAdjustments.forEach((sa) => {
      (sa.items || []).forEach((itm, idx) => {
        const qty = Math.abs(Number(itm.Quantity || 0));
        const rate = Number(itm.UnitCost || 0);
        const amount = qty * rate;

        rows.push({
          id: `STAD-${sa.Documentno}-${itm.ItemCode}-${idx}`,
          docNo: sa.Documentno,
          date: sa.DocumentDate,
          formType: 'Stock Adjustment',
          formCode: 'STAD',
          itemId: itm.ItemCode,
          name: itm.ItemName || state.items.find((i) => i.ItemCode === itm.ItemCode)?.ItemName || itm.ItemCode,
          unit: itm.MeasuringUnit || 'PCS',
          partyCode: sa.Locationid,
          partyName: sa.Remarks || sa.IssueTo || 'Stock Control Audit',
          locationId: sa.Locationid || 'WH-01',
          quantity: qty,
          rate,
          amount,
          discount: 0,
          netAmount: amount,
        });
      });
    });

    return rows;
  }, [
    state.saleInvoices,
    state.purchases,
    state.saleReturns,
    state.purchaseReturns,
    state.stockAdjustments,
    state.items,
    isTaxEnabled,
  ]);

  // Counts by form type for tab indicators
  const formCounts = useMemo(() => {
    const counts = {
      ALL: allDetailRows.length,
      Sale: 0,
      Purchase: 0,
      'Sale Return': 0,
      'Purchase Return': 0,
      'Stock Adjustment': 0,
    };
    allDetailRows.forEach((r) => {
      if (counts[r.formType] !== undefined) {
        counts[r.formType]++;
      }
    });
    return counts;
  }, [allDetailRows]);

  // 2. Filter Detail Rows
  const filteredDetailRows = useMemo(() => {
    return allDetailRows.filter((row) => {
      // Form Filter
      if (selectedFormType !== 'ALL' && row.formType !== selectedFormType) {
        return false;
      }

      // Date Range Filter
      if (dateFrom && row.date < dateFrom) {
        return false;
      }
      if (dateTo && row.date > dateTo) {
        return false;
      }

      // Item Filter
      if (selectedItemCode !== 'ALL' && row.itemId !== selectedItemCode) {
        return false;
      }

      // Party / Account Filter
      if (selectedPartyCode !== 'ALL' && row.partyCode !== selectedPartyCode) {
        return false;
      }

      // Location Filter
      if (selectedLocation !== 'ALL' && row.locationId !== selectedLocation) {
        return false;
      }

      // Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          row.itemId.toLowerCase().includes(q) ||
          row.name.toLowerCase().includes(q) ||
          row.docNo.toLowerCase().includes(q) ||
          (row.partyName && row.partyName.toLowerCase().includes(q)) ||
          row.formType.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [
    allDetailRows,
    selectedFormType,
    dateFrom,
    dateTo,
    selectedItemCode,
    selectedPartyCode,
    selectedLocation,
    searchQuery,
  ]);

  // 3. Aggregate Filtered Detail Rows into Item-Wise Summary Rows
  const summaryRows: ItemWiseSummaryRow[] = useMemo(() => {
    const map = new Map<string, ItemWiseSummaryRow>();

    filteredDetailRows.forEach((row) => {
      const existing = map.get(row.itemId);
      if (!existing) {
        map.set(row.itemId, {
          itemId: row.itemId,
          name: row.name,
          unit: row.unit,
          quantity: row.quantity,
          avgRate: 0,
          amount: row.amount,
          discount: row.discount,
          netAmount: row.netAmount,
          transactionCount: 1,
          details: [row],
        });
      } else {
        existing.quantity += row.quantity;
        existing.amount += row.amount;
        existing.discount += row.discount;
        existing.netAmount += row.netAmount;
        existing.transactionCount += 1;
        existing.details.push(row);
      }
    });

    // Compute average rate for each summary item
    const result: ItemWiseSummaryRow[] = [];
    map.forEach((item) => {
      item.avgRate = item.quantity !== 0 ? item.amount / item.quantity : 0;
      result.push(item);
    });

    return result;
  }, [filteredDetailRows]);

  // 4. Sorted Data based on active view mode
  const sortedSummaryRows = useMemo(() => {
    return [...summaryRows].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'itemId') {
        cmp = a.itemId.localeCompare(b.itemId);
      } else if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else if (sortField === 'quantity') {
        cmp = a.quantity - b.quantity;
      } else if (sortField === 'avgRate') {
        cmp = a.avgRate - b.avgRate;
      } else if (sortField === 'amount') {
        cmp = a.amount - b.amount;
      } else if (sortField === 'discount') {
        cmp = a.discount - b.discount;
      } else if (sortField === 'netAmount') {
        cmp = a.netAmount - b.netAmount;
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [summaryRows, sortField, sortAsc]);

  const sortedDetailRows = useMemo(() => {
    return [...filteredDetailRows].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') {
        cmp = a.date.localeCompare(b.date);
      } else if (sortField === 'docNo') {
        cmp = a.docNo.localeCompare(b.docNo);
      } else if (sortField === 'itemId') {
        cmp = a.itemId.localeCompare(b.itemId);
      } else if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else if (sortField === 'quantity') {
        cmp = a.quantity - b.quantity;
      } else if (sortField === 'rate') {
        cmp = a.rate - b.rate;
      } else if (sortField === 'amount') {
        cmp = a.amount - b.amount;
      } else if (sortField === 'discount') {
        cmp = a.discount - b.discount;
      } else if (sortField === 'netAmount') {
        cmp = a.netAmount - b.netAmount;
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [filteredDetailRows, sortField, sortAsc]);

  // 5. Overall Totals
  const totals = useMemo(() => {
    const totalQty = filteredDetailRows.reduce((sum, r) => sum + r.quantity, 0);
    const totalAmount = filteredDetailRows.reduce((sum, r) => sum + r.amount, 0);
    const totalDiscount = filteredDetailRows.reduce((sum, r) => sum + r.discount, 0);
    const totalNetAmount = filteredDetailRows.reduce((sum, r) => sum + r.netAmount, 0);
    const uniqueItems = new Set(filteredDetailRows.map((r) => r.itemId)).size;
    const overallAvgRate = totalQty > 0 ? totalAmount / totalQty : 0;

    return {
      totalLines: filteredDetailRows.length,
      uniqueItems,
      totalQty,
      totalAmount,
      totalDiscount,
      totalNetAmount,
      overallAvgRate,
    };
  }, [filteredDetailRows]);

  // Sort handler
  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  // Toggle item expand in Summary view
  const toggleItemExpand = (itemId: string) => {
    setExpandedItemIds((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  // Date Preset Handlers
  const applyDatePreset = (preset: 'all' | 'fy' | 'this_month' | 'last_month') => {
    const today = new Date();
    if (preset === 'all') {
      setDateFrom(minReportDate || '');
      setDateTo('');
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

  // Reset all filters
  const resetFilters = () => {
    setSelectedFormType('ALL');
    setDateFrom(minReportDate || '');
    setDateTo('');
    setSearchQuery('');
    setSelectedItemCode('ALL');
    setSelectedPartyCode('ALL');
    setSelectedLocation('ALL');
    setSortField('name');
    setSortAsc(true);
  };

  // CSV Export Handler
  const handleExportCsv = () => {
    let csv = '';
    if (viewMode === 'summary') {
      csv = 'ItemID,Name,Unit,Quantity,Avg Rate,Amount,Discount,Net Amount,Transactions\n';
      sortedSummaryRows.forEach((r) => {
        csv += `"${r.itemId}","${r.name}","${r.unit}",${r.quantity},${r.avgRate.toFixed(2)},${r.amount.toFixed(2)},${r.discount.toFixed(2)},${r.netAmount.toFixed(2)},${r.transactionCount}\n`;
      });
    } else {
      csv = 'Invoice No,Date,Stream,ItemID,Name,Unit,Quantity,Rate,Amount,Discount,Net Amount,Party,Location\n';
      sortedDetailRows.forEach((r) => {
        csv += `"${r.docNo}","${r.date}","${r.formType}","${r.itemId}","${r.name}","${r.unit}",${r.quantity},${r.rate.toFixed(2)},${r.amount.toFixed(2)},${r.discount.toFixed(2)},${r.netAmount.toFixed(2)},"${r.partyName || ''}","${r.locationId}"\n`;
      });
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Item_Wise_${viewMode.toUpperCase()}_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print Report Handler
  const handlePrintReport = () => {
    const company = state.company || {
      Name: 'APEX MART ENTERPRISE',
      Address: 'Plot 42-B, Industrial Area Phase 1',
      City: 'Islamabad, Pakistan',
      PhoneNo: '+92 51 9283741',
      SaleTaxNo: 'STRN-9823471-2',
    };

    const isSummary = viewMode === 'summary';
    const reportTitle = isSummary
      ? 'ITEM WISE SUMMARY REPORT'
      : 'ITEM WISE TRANSACTION DETAIL REPORT';

    let tableHtml = '';
    if (isSummary) {
      tableHtml = `
        <table class="report-table">
          <thead>
            <tr>
              <th style="width: 12%;">ItemID</th>
              <th style="width: 32%;">Item Name</th>
              <th style="width: 10%; text-align: right;">Quantity</th>
              <th style="width: 12%; text-align: right;">Avg Rate</th>
              <th style="width: 12%; text-align: right;">Amount</th>
              <th style="width: 10%; text-align: right;">Discount</th>
              <th style="width: 12%; text-align: right;">Net Amount</th>
            </tr>
          </thead>
          <tbody>
            ${sortedSummaryRows
              .map(
                (r) => `
              <tr>
                <td style="font-family: monospace; font-weight: bold;">${r.itemId}</td>
                <td>${r.name} <span style="font-size: 8pt; color: #666;">(${r.unit})</span></td>
                <td style="text-align: right; font-weight: 600;">${r.quantity.toLocaleString()}</td>
                <td style="text-align: right;">${currencySymbol} ${r.avgRate.toFixed(2)}</td>
                <td style="text-align: right;">${currencySymbol} ${r.amount.toFixed(2)}</td>
                <td style="text-align: right; color: #c00;">${r.discount > 0 ? '-' + currencySymbol + ' ' + r.discount.toFixed(2) : '-'}</td>
                <td style="text-align: right; font-weight: bold; color: #004d40;">${currencySymbol} ${r.netAmount.toFixed(2)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
          <tfoot>
            <tr style="background: #f0f4f8; font-weight: bold; border-top: 2px solid #000;">
              <td colspan="2">TOTALS (${sortedSummaryRows.length} Distinct SKUs)</td>
              <td style="text-align: right;">${totals.totalQty.toLocaleString()}</td>
              <td style="text-align: right;">${currencySymbol} ${totals.overallAvgRate.toFixed(2)}</td>
              <td style="text-align: right;">${currencySymbol} ${totals.totalAmount.toFixed(2)}</td>
              <td style="text-align: right;">${currencySymbol} ${totals.totalDiscount.toFixed(2)}</td>
              <td style="text-align: right; font-size: 11pt; color: #004d40;">${currencySymbol} ${totals.totalNetAmount.toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>
      `;
    } else {
      tableHtml = `
        <table class="report-table">
          <thead>
            <tr>
              <th style="width: 11%;">Invoice No</th>
              <th style="width: 9%;">Date</th>
              <th style="width: 10%;">ItemID</th>
              <th style="width: 22%;">Name</th>
              <th style="width: 8%; text-align: right;">Quantity</th>
              <th style="width: 9%; text-align: right;">Rate</th>
              <th style="width: 10%; text-align: right;">Amount</th>
              <th style="width: 9%; text-align: right;">Discount</th>
              <th style="width: 12%; text-align: right;">Net Amount</th>
            </tr>
          </thead>
          <tbody>
            ${sortedDetailRows
              .map(
                (r) => `
              <tr>
                <td style="font-family: monospace; font-weight: bold;">${r.docNo}</td>
                <td>${r.date}</td>
                <td style="font-family: monospace;">${r.itemId}</td>
                <td>${r.name}</td>
                <td style="text-align: right; font-weight: 600;">${r.quantity} ${r.unit}</td>
                <td style="text-align: right;">${r.rate.toFixed(2)}</td>
                <td style="text-align: right;">${currencySymbol} ${r.amount.toFixed(2)}</td>
                <td style="text-align: right; color: #c00;">${r.discount > 0 ? r.discount.toFixed(2) : '-'}</td>
                <td style="text-align: right; font-weight: bold; color: #004d40;">${currencySymbol} ${r.netAmount.toFixed(2)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
          <tfoot>
            <tr style="background: #f0f4f8; font-weight: bold; border-top: 2px solid #000;">
              <td colspan="4">TOTALS (${sortedDetailRows.length} Line Items)</td>
              <td style="text-align: right;">${totals.totalQty.toLocaleString()}</td>
              <td style="text-align: right;">-</td>
              <td style="text-align: right;">${currencySymbol} ${totals.totalAmount.toFixed(2)}</td>
              <td style="text-align: right;">${currencySymbol} ${totals.totalDiscount.toFixed(2)}</td>
              <td style="text-align: right; font-size: 11pt; color: #004d40;">${currencySymbol} ${totals.totalNetAmount.toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    const html = `
      <style>
        .report-table { width: 100%; border-collapse: collapse; font-size: 9pt; margin-top: 15px; }
        .report-table th, .report-table td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        .report-table th { background-color: #0f172a; color: #ffffff; font-weight: 600; text-transform: uppercase; font-size: 8pt; letter-spacing: 0.5px; }
        .kpi-box { display: inline-block; padding: 6px 14px; border: 1px solid #cbd5e1; border-radius: 4px; margin-right: 8px; margin-bottom: 8px; background: #f8fafc; font-size: 8pt; }
        .kpi-box strong { font-size: 10pt; color: #0f172a; display: block; margin-top: 2px; }
      </style>
      <div style="font-family: Arial, sans-serif; color: #0f172a; padding: 10px;">
        <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 12px;">
          <h1 style="margin: 0; font-size: 18pt; text-transform: uppercase; letter-spacing: 1px;">${company.Name}</h1>
          <p style="margin: 2px 0; font-size: 9pt; color: #475569;">${company.Address}, ${company.City} | Phone: ${company.PhoneNo}</p>
          <p style="margin: 2px 0; font-size: 8pt; color: #64748b;">${isTaxEnabled ? `Tax Reg: ${company.SaleTaxNo || 'N/A'} | ` : ''}System: SQL Anywhere 11 Engine</p>
          <h2 style="margin: 10px 0 0 0; font-size: 13pt; color: #1e3a8a; letter-spacing: 0.5px; text-transform: uppercase;">
            ${reportTitle}
          </h2>
          <p style="margin: 3px 0 0 0; font-size: 8pt; color: #64748b;">
            Filter: Stream [<strong>${selectedFormType}</strong>] • Date: [<strong>${dateFrom || 'Earliest'}</strong> to <strong>${dateTo || 'Latest'}</strong>] • Warehouse: [<strong>${selectedLocation}</strong>]
          </p>
        </div>

        <div style="margin-bottom: 10px;">
          <div class="kpi-box">Unique Items: <strong>${totals.uniqueItems}</strong></div>
          <div class="kpi-box">Total Qty: <strong>${totals.totalQty.toLocaleString()} Units</strong></div>
          <div class="kpi-box">Avg Rate: <strong>${currencySymbol} ${totals.overallAvgRate.toFixed(2)}</strong></div>
          <div class="kpi-box">Gross Amount: <strong>${currencySymbol} ${totals.totalAmount.toFixed(2)}</strong></div>
          <div class="kpi-box">Discount: <strong>${currencySymbol} ${totals.totalDiscount.toFixed(2)}</strong></div>
          <div class="kpi-box" style="background: #e6fffa; border-color: #38b2ac;">Net Realized: <strong>${currencySymbol} ${totals.totalNetAmount.toFixed(2)}</strong></div>
        </div>

        ${tableHtml}

        <div style="margin-top: 25px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 8pt; color: #64748b; display: flex; justify-content: space-between;">
          <span>Generated On: ${new Date().toLocaleString()} by User: ${state.currentUser?.username || 'admin'}</span>
          <span>Page 1 of 1 • System Catalog: saller</span>
        </div>
      </div>
    `;

    const opts: PrintDocumentOptions = {
      title: `${reportTitle} - ${new Date().toISOString().slice(0, 10)}`,
      subtitle: `${company.Name} • Stream: ${selectedFormType}`,
      landscape: true,
      htmlContent: html,
      companyInfo: {
        name: company.Name,
        address: company.Address,
        city: company.City,
        phone: company.PhoneNo,
        taxNo: isTaxEnabled ? company.SaleTaxNo : undefined,
      },
    };

    setPrintOptions(opts);
    setIsPrintModalOpen(true);
    executePrint(opts);
  };

  const getFormBadge = (type: string) => {
    switch (type) {
      case 'Sale':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'Purchase':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'Sale Return':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'Purchase Return':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'Stock Adjustment':
        return 'bg-cyan-100 text-cyan-800 border-cyan-300';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-300';
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* Top Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-indigo-600" />
              Item Wise Analytics
            </span>
            <span className="text-xs text-slate-500 font-mono">REPORT #ITM-RPT</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Item Wise Detail & Summary Report</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Cross-stream item ledger displaying ItemID, Name, Quantity, Avg Rate, Amount, Discount, and Net Amount with invoice-level drilldowns.
          </p>
        </div>

        {/* Action Controls & View Switcher */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* View Toggle: Summary vs Detail */}
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setViewMode('summary')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer ${
                viewMode === 'summary'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Summary View ({summaryRows.length} Items)
            </button>
            <button
              onClick={() => setViewMode('detail')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer ${
                viewMode === 'detail'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Detail View ({filteredDetailRows.length} Invoices)
            </button>
          </div>

          {/* Export to CSV */}
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors shadow-xs cursor-pointer"
            title="Download report data as CSV spreadsheet"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>CSV</span>
          </button>

          {/* Print Report */}
          <button
            onClick={handlePrintReport}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer"
            title="Generate printable report with official layout"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* KPI Highlight Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">Unique SKUs</span>
          <div className="text-xl font-bold text-slate-900 mt-1">{totals.uniqueItems}</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">{totals.totalLines} transaction lines</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">Total Quantity</span>
          <div className="text-xl font-bold text-slate-900 mt-1">{totals.totalQty.toLocaleString()}</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Units across streams</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">Avg Realized Rate</span>
          <div className="text-xl font-bold text-indigo-700 mt-1">{formatMoney(totals.overallAvgRate)}</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Weighted average rate</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">Gross Amount</span>
          <div className="text-xl font-bold text-slate-900 mt-1">{formatMoney(totals.totalAmount)}</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Before trade discounts</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-wide block">Total Discount</span>
          <div className="text-xl font-bold text-rose-600 mt-1">-{formatMoney(totals.totalDiscount)}</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Promotional reductions</span>
        </div>

        <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200 shadow-xs">
          <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wide block">Net Amount</span>
          <div className="text-xl font-bold text-emerald-700 mt-1">{formatMoney(totals.totalNetAmount)}</div>
          <span className="text-[10px] text-emerald-600 mt-0.5 block">Realized net value</span>
        </div>
      </div>

      {/* FILTER CONTROL BAR (Matches Form Summary report filter) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-4">
        {/* Row 1: Form Type Tabs (ALL, Sale, Purchase, Sale Return, Purchase Return, Stock Adjustment) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          {(
            [
              'ALL',
              'Sale',
              'Purchase',
              'Sale Return',
              'Purchase Return',
              'Stock Adjustment',
            ] as TItemReportFormFilter[]
          ).map((type) => {
            const isSelected = selectedFormType === type;
            const count = formCounts[type] || 0;

            return (
              <button
                key={type}
                onClick={() => setSelectedFormType(type)}
                className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                <span>{type === 'ALL' ? 'All Document Streams' : type}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    isSelected ? 'bg-slate-800 text-slate-200' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 2: Item Combobox, Account Combobox, Warehouse, Dates & Search Input */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-2 border-t border-slate-100 items-end">
          {/* Item Selector Dropdown */}
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Filter Item (SKU)
            </label>
            <ItemSearchCombobox
              items={state.items}
              value={selectedItemCode}
              allowAll={true}
              allLabel={`All Items Catalog (${state.items.length})`}
              allValue="ALL"
              placeholder="Search Item ID (SKU) or Name..."
              onValueChange={(val) => setSelectedItemCode(val)}
            />
          </div>

          {/* Account / Party Filter Dropdown */}
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Filter Account / Party
            </label>
            <AccountSearchCombobox
              accounts={state.chartOfAccounts}
              value={selectedPartyCode}
              allowAll={true}
              allLabel="All Accounts / Parties"
              allValue="ALL"
              levelNo={null}
              placeholder="Search Account ID or Name..."
              onValueChange={(val) => setSelectedPartyCode(val)}
            />
          </div>

          {/* Location / Warehouse Filter */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Warehouse / Location
            </label>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Warehouses</option>
              {state.locations.map((loc) => (
                <option key={loc.LOCATIONID} value={loc.LOCATIONID}>
                  {loc.LOCATIONID} - {loc.DESCRIPTION?.slice(0, 15)}
                </option>
              ))}
            </select>
          </div>

          {/* Date From */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Date From
            </label>
            <input
              type="date"
              min={minReportDate || undefined}
              value={dateFrom}
              onChange={(e) => setDateFrom(clampFromDate(e.target.value))}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          {/* Date To */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Date To
            </label>
            <input
              type="date"
              min={minReportDate || undefined}
              value={dateTo}
              onChange={(e) => {
                const v = e.target.value;
                setDateTo(minReportDate && v && v < minReportDate ? minReportDate : v);
              }}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {minReportDate && (
          <div className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Restricted report access: Records before {minReportDate} are hidden.</span>
          </div>
        )}

        {/* Row 3: Quick Search Filter */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by SKU code, item name, invoice number, party..."
              className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          <div className="text-[11px] text-slate-500">
            Showing <strong>{filteredDetailRows.length}</strong> transactions across <strong>{summaryRows.length}</strong> unique items
          </div>
        </div>

        {/* Row 3: Quick Presets & Clear Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-500 font-semibold">Date Presets:</span>
            <button
              onClick={() => applyDatePreset('all')}
              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors cursor-pointer"
            >
              All Time
            </button>
            <button
              onClick={() => applyDatePreset('fy')}
              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors cursor-pointer"
            >
              FY 2025-26
            </button>
            <button
              onClick={() => applyDatePreset('this_month')}
              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors cursor-pointer"
            >
              This Month
            </button>
            <button
              onClick={() => applyDatePreset('last_month')}
              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors cursor-pointer"
            >
              Last Month
            </button>
          </div>

          <button
            onClick={resetFilters}
            className="flex items-center gap-1 text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset All Filters</span>
          </button>
        </div>
      </div>

      {/* REPORT DATA TABLE */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {/* Table Title Bar */}
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-bold text-xs text-slate-900">
              {viewMode === 'summary' ? 'Item Wise Summary Table' : 'Item Wise Transaction Detail Table'}
            </span>
            <span className="text-[11px] text-slate-500">
              ({viewMode === 'summary' ? `${sortedSummaryRows.length} distinct items` : `${sortedDetailRows.length} transactions`})
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-mono">
            Sorted by: <strong>{sortField}</strong> ({sortAsc ? 'Ascending' : 'Descending'})
          </span>
        </div>

        {/* VIEW MODE 1: SUMMARY TABLE */}
        {viewMode === 'summary' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white text-[11px] uppercase tracking-wider select-none">
                  <th className="py-2.5 px-3 w-8">#</th>
                  <th
                    onClick={() => handleSort('itemId')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>ItemID</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('name')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Name</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('quantity')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Quantity</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('avgRate')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Avg Rate</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('amount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Amount</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('discount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Discount</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('netAmount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Net Amount</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3 text-center w-24">Invoices</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sortedSummaryRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-500">
                      No item transaction records match the specified filters.
                    </td>
                  </tr>
                ) : (
                  sortedSummaryRows.map((row, idx) => {
                    const isExpanded = expandedItemIds[row.itemId];

                    return (
                      <React.Fragment key={row.itemId}>
                        <tr
                          onClick={() => toggleItemExpand(row.itemId)}
                          className="hover:bg-slate-50 transition-colors cursor-pointer group"
                        >
                          <td className="py-2 px-3 text-slate-400 font-mono text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3 font-mono font-semibold text-indigo-700">
                            {row.itemId}
                          </td>
                          <td className="py-2 px-3 font-medium text-slate-900">
                            <div className="flex items-center gap-1.5">
                              <span>{row.name}</span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                ({row.unit})
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right font-semibold text-slate-900">
                            {row.quantity.toLocaleString()}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-700">
                            {formatMoney(row.avgRate)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-900">
                            {formatMoney(row.amount)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-rose-600">
                            {row.discount > 0 ? `-${formatMoney(row.discount)}` : '-'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                            {formatMoney(row.netAmount)}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleItemExpand(row.itemId);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 transition-colors cursor-pointer"
                            >
                              <span>{row.transactionCount} docs</span>
                              <ChevronDown
                                className={`w-3 h-3 transition-transform ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                          </td>
                        </tr>

                        {/* Collapsible Invoice Detail Rows for this Item */}
                        {isExpanded && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={9} className="p-3 pl-8">
                              <div className="border border-slate-200 rounded-lg bg-white overflow-hidden shadow-xs">
                                <div className="px-3 py-1.5 bg-slate-100/80 border-b border-slate-200 text-[11px] font-semibold text-slate-700 flex items-center justify-between">
                                  <span>
                                    Transaction Invoices Breakdown for: <strong>{row.name} ({row.itemId})</strong>
                                  </span>
                                  <span className="font-mono text-slate-500">
                                    {row.details.length} Line Entries
                                  </span>
                                </div>
                                <table className="w-full text-left text-xs">
                                  <thead>
                                    <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                                      <th className="py-1.5 px-3">Invoice No</th>
                                      <th className="py-1.5 px-3">Date</th>
                                      <th className="py-1.5 px-3">Stream</th>
                                      <th className="py-1.5 px-3">Party / Account</th>
                                      <th className="py-1.5 px-3 text-right">Quantity</th>
                                      <th className="py-1.5 px-3 text-right">Rate</th>
                                      <th className="py-1.5 px-3 text-right">Amount</th>
                                      <th className="py-1.5 px-3 text-right">Discount</th>
                                      <th className="py-1.5 px-3 text-right">Net Amount</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {row.details.map((dtl) => (
                                      <tr key={dtl.id} className="hover:bg-slate-50">
                                        <td className="py-1.5 px-3 font-mono font-semibold text-indigo-700">
                                          {dtl.docNo}
                                        </td>
                                        <td className="py-1.5 px-3 text-slate-600 font-mono">
                                          {dtl.date}
                                        </td>
                                        <td className="py-1.5 px-3">
                                          <span
                                            className={`px-1.5 py-0.2 rounded text-[10px] font-semibold border ${getFormBadge(
                                              dtl.formType
                                            )}`}
                                          >
                                            {dtl.formType}
                                          </span>
                                        </td>
                                        <td className="py-1.5 px-3 text-slate-700 truncate max-w-xs">
                                          {dtl.partyName || dtl.partyCode || 'Counter Customer'}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-medium">
                                          {dtl.quantity} {dtl.unit}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono">
                                          {formatMoney(dtl.rate)}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono">
                                          {formatMoney(dtl.amount)}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono text-rose-600">
                                          {dtl.discount > 0 ? `-${formatMoney(dtl.discount)}` : '-'}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono font-semibold text-emerald-700">
                                          {formatMoney(dtl.netAmount)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
              {sortedSummaryRows.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-xs text-slate-900">
                    <td colSpan={3} className="py-2.5 px-3 uppercase">
                      Grand Totals ({sortedSummaryRows.length} Items)
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {totals.totalQty.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-indigo-700">
                      {formatMoney(totals.overallAvgRate)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      {formatMoney(totals.totalAmount)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-rose-600">
                      -{formatMoney(totals.totalDiscount)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-emerald-700 text-sm">
                      {formatMoney(totals.totalNetAmount)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}

        {/* VIEW MODE 2: DETAIL TABLE (Shows Invoice No and Date as requested) */}
        {viewMode === 'detail' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white text-[11px] uppercase tracking-wider select-none">
                  <th
                    onClick={() => handleSort('docNo')}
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
                  <th className="py-2.5 px-3">Stream</th>
                  <th
                    onClick={() => handleSort('itemId')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>ItemID</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('name')}
                    className="py-2.5 px-3 cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Name</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="py-2.5 px-3">Party / Account</th>
                  <th
                    onClick={() => handleSort('quantity')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Quantity</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('rate')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Rate</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('amount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Amount</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('discount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Discount</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('netAmount')}
                    className="py-2.5 px-3 text-right cursor-pointer hover:bg-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>Net Amount</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sortedDetailRows.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-slate-500">
                      No invoice detail records match the specified filters.
                    </td>
                  </tr>
                ) : (
                  sortedDetailRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2 px-3 font-mono font-bold text-indigo-700">
                        {row.docNo}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span
                          className={`px-1.5 py-0.2 rounded text-[10px] font-semibold border ${getFormBadge(
                            row.formType
                          )}`}
                        >
                          {row.formType}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono font-semibold text-slate-800">
                        {row.itemId}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900">
                        {row.name}
                      </td>
                      <td className="py-2 px-3 text-slate-700 truncate max-w-xs">
                        {row.partyName || row.partyCode || 'Counter Customer'}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                        {row.quantity} <span className="text-[10px] text-slate-400 font-normal">{row.unit}</span>
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-700">
                        {formatMoney(row.rate)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-900">
                        {formatMoney(row.amount)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-rose-600">
                        {row.discount > 0 ? `-${formatMoney(row.discount)}` : '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                        {formatMoney(row.netAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {sortedDetailRows.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-xs text-slate-900">
                    <td colSpan={6} className="py-2.5 px-3 uppercase">
                      Grand Totals ({sortedDetailRows.length} Line Items)
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {totals.totalQty.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-indigo-700">
                      -
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      {formatMoney(totals.totalAmount)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-rose-600">
                      -{formatMoney(totals.totalDiscount)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-emerald-700 text-sm">
                      {formatMoney(totals.totalNetAmount)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>

      {/* Universal Print Modal */}
      {printOptions && (
        <UniversalPrintModal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          options={printOptions}
        />
      )}
    </div>
  );
};
