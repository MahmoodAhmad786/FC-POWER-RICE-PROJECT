import React, { useState, useMemo, useEffect } from 'react';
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
  FolderTree,
  ChevronUp,
  Lock,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { UniversalPrintModal } from '../common/UniversalPrintModal';
import { PrintDocumentOptions, executePrint } from '../../services/printService';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';
import { ItemSearchCombobox } from '../common/ItemSearchCombobox';
import {
  SaleInvoiceHeader,
  PurchaseHeader,
  SrHeader,
  PrHeader,
  SAHeader,
  ChartAccount,
} from '../../types/erp';

export type TAccountReportFormFilter =
  | 'ALL'
  | 'Sale'
  | 'Purchase'
  | 'Sale Return'
  | 'Purchase Return'
  | 'Stock Adjustment';

export interface AccountWiseDetailRow {
  id: string;
  accountId: string;     // Account ID
  accountName: string;   // Account Name
  accountCategory: string; // Customer / Vendor / Inventory / etc.
  docNo: string;         // Invoice No
  date: string;          // Date
  formType: 'Sale' | 'Purchase' | 'Sale Return' | 'Purchase Return' | 'Stock Adjustment';
  formCode: string;
  itemId: string;        // ItemID
  name: string;          // Name
  unit: string;
  locationId: string;
  quantity: number;      // Quantity
  rate: number;          // Rate
  amount: number;        // Gross Amount
  discount: number;      // Discount
  netAmount: number;     // Net Amount
}

export interface AccountItemSummaryRow {
  itemId: string;        // ItemID
  name: string;          // Name
  unit: string;
  quantity: number;      // Quantity
  avgRate: number;       // Avg Rate (Amount / Quantity)
  amount: number;        // Gross Amount
  discount: number;      // Discount
  netAmount: number;     // Net Amount
  transactionCount: number;
}

export interface AccountGroupData {
  accountId: string;
  accountName: string;
  accountCategory: string;
  items: AccountItemSummaryRow[];
  details: AccountWiseDetailRow[];
  // Group Totals
  totalQuantity: number;
  totalAmount: number;
  totalDiscount: number;
  totalNetAmount: number;
  avgRate: number;
  docCount: number;
}

interface AccountWiseReportViewProps {
  state: ERPState;
}

export const AccountWiseReportView: React.FC<AccountWiseReportViewProps> = ({ state }) => {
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

  // Filters State (identical to Form Summary report filter)
  const [selectedFormType, setSelectedFormType] = useState<TAccountReportFormFilter>('ALL');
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
  const [selectedAccountId, setSelectedAccountId] = useState<string>('ALL');
  const [selectedItemCode, setSelectedItemCode] = useState<string>('ALL');
  const [selectedLocation, setSelectedLocation] = useState<string>('ALL');

  // Collapse / Expand groups state
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Group sorting
  const [groupSortField, setGroupSortField] = useState<'accountId' | 'accountName' | 'netAmount' | 'quantity'>('netAmount');
  const [groupSortAsc, setGroupSortAsc] = useState<boolean>(false);

  // Print Modal State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printOptions, setPrintOptions] = useState<PrintDocumentOptions | null>(null);

  // Helper map for account names and categories from Chart of Accounts
  const accountMetaMap = useMemo(() => {
    const map: Record<string, { name: string; category: string }> = {};
    (state.chartOfAccounts || []).forEach((acc) => {
      map[acc.AccountCode] = {
        name: acc.AccountName,
        category: acc.AccountCategory || 'General Ledger',
      };
    });
    return map;
  }, [state.chartOfAccounts]);

  // 1. Compile all raw line items across all core document streams with Account ID attribution
  const isTaxEnabled = state.company?.TaxEnabled !== false;
  const allDetailRows: AccountWiseDetailRow[] = useMemo(() => {
    const rows: AccountWiseDetailRow[] = [];

    // A. Sale Invoices
    (state.saleInvoices || []).forEach((inv) => {
      const accId = inv.PartyCode || '01-002-0001';
      const meta = accountMetaMap[accId];
      const accName = inv.Name || meta?.name || 'Customer Cash/Credit';
      const accCat = meta?.category || 'Customer';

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
          accountId: accId,
          accountName: accName,
          accountCategory: accCat,
          docNo: inv.SaleInvoiceCode,
          date: inv.InvoiceDate || '2025-07-01',
          formType: 'Sale',
          formCode: 'SINV',
          itemId: itm.ItemCode,
          name: itm.ItemName || itm.ItemCode,
          unit: itm.MeasuringUnit || 'Pcs',
          locationId: inv.LOCATIONID || 'WH-01',
          quantity: qty,
          rate,
          amount,
          discount,
          netAmount,
        });
      });
    });

    // B. Purchases
    (state.purchases || []).forEach((pur) => {
      const accId = pur.PartyCode || '02-001-0001';
      const meta = accountMetaMap[accId];
      const accName = pur.Name || meta?.name || 'Vendor Goods Inward';
      const accCat = meta?.category || 'Vendor';

      (pur.items || []).forEach((itm, idx) => {
        const qty = Number(itm.Quantity || 0);
        const rate = Number(itm.PurchaseRate || 0);
        const amount = Number(itm.Amount || qty * rate);
        const discount = Number(itm.DiscountAmount || 0);
        const netAmount = isTaxEnabled
          ? Number(
              itm.TotalAmount !== undefined
                ? itm.TotalAmount
                : amount - discount + (itm.SaleTaxAmount || 0)
            )
          : amount - discount;

        rows.push({
          id: `PINV-${pur.PurchaseInvoiceCode}-${itm.ItemCode}-${idx}`,
          accountId: accId,
          accountName: accName,
          accountCategory: accCat,
          docNo: pur.PurchaseInvoiceCode,
          date: pur.PurchaseInvoiceDate || '2025-07-01',
          formType: 'Purchase',
          formCode: 'PINV',
          itemId: itm.ItemCode,
          name: itm.ItemName || itm.ItemCode,
          unit: itm.MeasuringUnit || 'Pcs',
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
    (state.saleReturns || []).forEach((sr) => {
      const accId = sr.PartyCode || '01-002-0001';
      const meta = accountMetaMap[accId];
      const accName = sr.Name || meta?.name || 'Customer Return Note';
      const accCat = meta?.category || 'Customer';

      (sr.items || []).forEach((itm, idx) => {
        const qty = Number(itm.Quantity || 0);
        const rate = Number(itm.SaleRate || 0);
        const amount = Number(itm.Amount || qty * rate);
        const discount = Number(itm.DiscountAmount || 0);
        const netAmount = isTaxEnabled
          ? Number(itm.NetAmount !== undefined ? itm.NetAmount : amount - discount + (itm.STAmount || 0))
          : amount - discount;

        rows.push({
          id: `SRTN-${sr.SrNo}-${itm.ItemCode}-${idx}`,
          accountId: accId,
          accountName: accName,
          accountCategory: accCat,
          docNo: sr.SrNo,
          date: sr.SrDate || '2025-07-01',
          formType: 'Sale Return',
          formCode: 'SRTN',
          itemId: itm.ItemCode,
          name: itm.ItemName || itm.ItemCode,
          unit: itm.MeasuringUnit || 'Pcs',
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
    (state.purchaseReturns || []).forEach((pr) => {
      const accId = pr.PartyCode || '02-001-0001';
      const meta = accountMetaMap[accId];
      const accName = pr.Name || meta?.name || 'Vendor Return Note';
      const accCat = meta?.category || 'Vendor';

      (pr.items || []).forEach((itm, idx) => {
        const qty = Number(itm.Quantity || 0);
        const rate = Number(itm.PurchaseRate || 0);
        const amount = Number(itm.Amount || qty * rate);
        const discount = Number(itm.DiscountAmount || 0);
        const netAmount = isTaxEnabled
          ? Number(itm.NetAmount !== undefined ? itm.NetAmount : amount - discount + (itm.STAmount || 0))
          : amount - discount;

        rows.push({
          id: `PRTN-${pr.PrNo}-${itm.ItemCode}-${idx}`,
          accountId: accId,
          accountName: accName,
          accountCategory: accCat,
          docNo: pr.PrNo,
          date: pr.PrDate || '2025-07-01',
          formType: 'Purchase Return',
          formCode: 'PRTN',
          itemId: itm.ItemCode,
          name: itm.ItemName || itm.ItemCode,
          unit: itm.MeasuringUnit || 'Pcs',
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
    (state.stockAdjustments || []).forEach((sa) => {
      const invAcc = state.chartOfAccounts.find((a) => a.AccountCategory === 'Inventory');
      const accId = invAcc ? invAcc.AccountCode : '01-003-0001';
      const meta = accountMetaMap[accId];
      const accName = sa.Remarks || sa.IssueTo || meta?.name || 'Inventory Adjustment';
      const accCat = meta?.category || 'Inventory';

      (sa.items || []).forEach((itm, idx) => {
        const qty = Math.abs(Number(itm.Quantity || 0));
        const rate = Number(itm.UnitCost || 0);
        const amount = qty * rate;
        const discount = 0;
        const netAmount = amount;

        rows.push({
          id: `STAD-${sa.Documentno}-${itm.ItemCode}-${idx}`,
          accountId: accId,
          accountName: accName,
          accountCategory: accCat,
          docNo: sa.Documentno,
          date: sa.DocumentDate || '2025-07-01',
          formType: 'Stock Adjustment',
          formCode: 'STAD',
          itemId: itm.ItemCode,
          name: itm.ItemName || itm.ItemCode,
          unit: itm.MeasuringUnit || 'Pcs',
          locationId: sa.Locationid || 'WH-01',
          quantity: qty,
          rate,
          amount,
          discount,
          netAmount,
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
    accountMetaMap,
    isTaxEnabled,
  ]);

  // Unique Account options for filter dropdown
  const uniqueAccountOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; category: string }>();
    allDetailRows.forEach((r) => {
      if (!map.has(r.accountId)) {
        map.set(r.accountId, { id: r.accountId, name: r.accountName, category: r.accountCategory });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.id.localeCompare(b.id));
  }, [allDetailRows]);

  // Unique Item options for filter dropdown
  const uniqueItemOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    allDetailRows.forEach((r) => {
      if (!map.has(r.itemId)) {
        map.set(r.itemId, { id: r.itemId, name: r.name });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.id.localeCompare(b.id));
  }, [allDetailRows]);

  // Unique Locations
  const uniqueLocations = useMemo(() => {
    return Array.from(new Set(allDetailRows.map((r) => r.locationId))).sort();
  }, [allDetailRows]);

  // 2. Filter raw rows based on selected filters (same as Form Summary filter)
  const filteredDetailRows = useMemo(() => {
    return allDetailRows.filter((row) => {
      // Stream Filter
      if (selectedFormType !== 'ALL' && row.formType !== selectedFormType) {
        return false;
      }
      // Date Filter
      if (dateFrom && row.date < dateFrom) {
        return false;
      }
      if (dateTo && row.date > dateTo) {
        return false;
      }
      // Account Filter
      if (selectedAccountId !== 'ALL' && row.accountId !== selectedAccountId) {
        return false;
      }
      // Item Filter
      if (selectedItemCode !== 'ALL' && row.itemId !== selectedItemCode) {
        return false;
      }
      // Location Filter
      if (selectedLocation !== 'ALL' && row.locationId !== selectedLocation) {
        return false;
      }
      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const match =
          row.accountId.toLowerCase().includes(q) ||
          row.accountName.toLowerCase().includes(q) ||
          row.itemId.toLowerCase().includes(q) ||
          row.name.toLowerCase().includes(q) ||
          row.docNo.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    allDetailRows,
    selectedFormType,
    dateFrom,
    dateTo,
    selectedAccountId,
    selectedItemCode,
    selectedLocation,
    searchQuery,
  ]);

  // 3. Group by Account ID and calculate Group Totals
  const accountGroups: AccountGroupData[] = useMemo(() => {
    const groupMap: Record<
      string,
      {
        accountId: string;
        accountName: string;
        accountCategory: string;
        details: AccountWiseDetailRow[];
        docNos: Set<string>;
      }
    > = {};

    filteredDetailRows.forEach((row) => {
      if (!groupMap[row.accountId]) {
        groupMap[row.accountId] = {
          accountId: row.accountId,
          accountName: row.accountName,
          accountCategory: row.accountCategory,
          details: [],
          docNos: new Set<string>(),
        };
      }
      groupMap[row.accountId].details.push(row);
      groupMap[row.accountId].docNos.add(row.docNo);
    });

    const groups: AccountGroupData[] = Object.values(groupMap).map((grp) => {
      // Sort details chronologically
      grp.details.sort((a, b) => b.date.localeCompare(a.date) || b.docNo.localeCompare(a.docNo));

      // Aggregate item summary under this account
      const itemMap: Record<string, AccountItemSummaryRow> = {};
      let totalQty = 0;
      let totalAmt = 0;
      let totalDisc = 0;
      let totalNet = 0;

      grp.details.forEach((row) => {
        totalQty += row.quantity;
        totalAmt += row.amount;
        totalDisc += row.discount;
        totalNet += row.netAmount;

        if (!itemMap[row.itemId]) {
          itemMap[row.itemId] = {
            itemId: row.itemId,
            name: row.name,
            unit: row.unit,
            quantity: 0,
            avgRate: 0,
            amount: 0,
            discount: 0,
            netAmount: 0,
            transactionCount: 0,
          };
        }
        itemMap[row.itemId].quantity += row.quantity;
        itemMap[row.itemId].amount += row.amount;
        itemMap[row.itemId].discount += row.discount;
        itemMap[row.itemId].netAmount += row.netAmount;
        itemMap[row.itemId].transactionCount += 1;
      });

      // Calculate weighted avg rate for each item
      const items = Object.values(itemMap).map((itm) => ({
        ...itm,
        avgRate: itm.quantity > 0 ? itm.amount / itm.quantity : 0,
      }));

      // Sort items by Net Amount descending
      items.sort((a, b) => b.netAmount - a.netAmount);

      return {
        accountId: grp.accountId,
        accountName: grp.accountName,
        accountCategory: grp.accountCategory,
        items,
        details: grp.details,
        totalQuantity: totalQty,
        totalAmount: totalAmt,
        totalDiscount: totalDisc,
        totalNetAmount: totalNet,
        avgRate: totalQty > 0 ? totalAmt / totalQty : 0,
        docCount: grp.docNos.size,
      };
    });

    // Sort Account Groups
    groups.sort((a, b) => {
      let comparison = 0;
      if (groupSortField === 'accountId') {
        comparison = a.accountId.localeCompare(b.accountId);
      } else if (groupSortField === 'accountName') {
        comparison = a.accountName.localeCompare(b.accountName);
      } else if (groupSortField === 'quantity') {
        comparison = a.totalQuantity - b.totalQuantity;
      } else {
        comparison = a.totalNetAmount - b.totalNetAmount;
      }
      return groupSortAsc ? comparison : -comparison;
    });

    return groups;
  }, [filteredDetailRows, groupSortField, groupSortAsc]);

  // 4. Overall Grand Totals across all filtered accounts
  const grandTotals = useMemo(() => {
    let accountsCount = accountGroups.length;
    let totalQty = 0;
    let totalAmt = 0;
    let totalDisc = 0;
    let totalNet = 0;
    const uniqueDocs = new Set<string>();

    accountGroups.forEach((grp) => {
      totalQty += grp.totalQuantity;
      totalAmt += grp.totalAmount;
      totalDisc += grp.totalDiscount;
      totalNet += grp.totalNetAmount;
      grp.details.forEach((d) => uniqueDocs.add(d.docNo));
    });

    return {
      accountsCount,
      docCount: uniqueDocs.size,
      totalQuantity: totalQty,
      totalAmount: totalAmt,
      totalDiscount: totalDisc,
      totalNetAmount: totalNet,
      avgRate: totalQty > 0 ? totalAmt / totalQty : 0,
    };
  }, [accountGroups]);

  // Expand / Collapse Helpers
  const toggleGroupCollapse = (accountId: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [accountId]: !prev[accountId],
    }));
  };

  const handleExpandAll = () => {
    setCollapsedGroups({});
  };

  const handleCollapseAll = () => {
    const allCollapsed: Record<string, boolean> = {};
    accountGroups.forEach((g) => {
      allCollapsed[g.accountId] = true;
    });
    setCollapsedGroups(allCollapsed);
  };

  // Reset Filters
  const handleResetFilters = () => {
    setSelectedFormType('ALL');
    setDateFrom(minReportDate || '');
    setDateTo('');
    setSearchQuery('');
    setSelectedAccountId('ALL');
    setSelectedItemCode('ALL');
    setSelectedLocation('ALL');
  };

  // Quick Date Range Presets
  const setQuickDateRange = (preset: 'ALL' | 'FY' | 'THIS_MONTH' | 'LAST_MONTH') => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');

    if (preset === 'ALL') {
      setDateFrom(minReportDate || '');
      setDateTo('');
    } else if (preset === 'FY') {
      setDateFrom(clampFromDate('2025-07-01'));
      setDateTo('2026-06-30');
    } else if (preset === 'THIS_MONTH') {
      setDateFrom(clampFromDate(`${yyyy}-${mm}-01`));
      const lastDay = new Date(yyyy, today.getMonth() + 1, 0).getDate();
      setDateTo(`${yyyy}-${mm}-${String(lastDay).padStart(2, '0')}`);
    } else if (preset === 'LAST_MONTH') {
      const prevDate = new Date(yyyy, today.getMonth() - 1, 1);
      const pYear = prevDate.getFullYear();
      const pMonth = String(prevDate.getMonth() + 1).padStart(2, '0');
      const pLastDay = new Date(pYear, prevDate.getMonth() + 1, 0).getDate();
      setDateFrom(clampFromDate(`${pYear}-${pMonth}-01`));
      setDateTo(`${pYear}-${pMonth}-${String(pLastDay).padStart(2, '0')}`);
    }
  };

  // CSV Export (handles both Summary and Detail representations with Account Grouping & Group Totals)
  const handleExportCsv = () => {
    let csvContent = '';

    if (viewMode === 'summary') {
      csvContent += 'Account ID,Account Name,Category,Item ID,Item Name,Unit,Quantity,Avg Rate,Gross Amount,Discount,Net Amount\n';
      accountGroups.forEach((grp) => {
        grp.items.forEach((item) => {
          csvContent += `"${grp.accountId}","${grp.accountName.replace(/"/g, '""')}","${grp.accountCategory}","${item.itemId}","${item.name.replace(/"/g, '""')}","${item.unit}",${item.quantity},${item.avgRate.toFixed(2)},${item.amount.toFixed(2)},${item.discount.toFixed(2)},${item.netAmount.toFixed(2)}\n`;
        });
        // Group Total Row
        csvContent += `"${grp.accountId} TOTAL","${grp.accountName.replace(/"/g, '""')} [SUBTOTAL]","","ALL ITEMS","","TOTAL",${grp.totalQuantity},${grp.avgRate.toFixed(2)},${grp.totalAmount.toFixed(2)},${grp.totalDiscount.toFixed(2)},${grp.totalNetAmount.toFixed(2)}\n`;
      });
      // Grand Total Row
      csvContent += `"GRAND TOTAL","ALL ACCOUNTS","","","","",${grandTotals.totalQuantity},${grandTotals.avgRate.toFixed(2)},${grandTotals.totalAmount.toFixed(2)},${grandTotals.totalDiscount.toFixed(2)},${grandTotals.totalNetAmount.toFixed(2)}\n`;
    } else {
      csvContent += 'Account ID,Account Name,Category,Invoice No,Date,Stream,Item ID,Item Name,Unit,Quantity,Rate,Gross Amount,Discount,Net Amount\n';
      accountGroups.forEach((grp) => {
        grp.details.forEach((d) => {
          csvContent += `"${grp.accountId}","${grp.accountName.replace(/"/g, '""')}","${grp.accountCategory}","${d.docNo}","${d.date}","${d.formType}","${d.itemId}","${d.name.replace(/"/g, '""')}","${d.unit}",${d.quantity},${d.rate.toFixed(2)},${d.amount.toFixed(2)},${d.discount.toFixed(2)},${d.netAmount.toFixed(2)}\n`;
        });
        // Group Total Row
        csvContent += `"${grp.accountId} TOTAL","${grp.accountName.replace(/"/g, '""')} [SUBTOTAL]","","TOTAL TRANSACTIONS: ${grp.docCount}","","","","","",${grp.totalQuantity},${grp.avgRate.toFixed(2)},${grp.totalAmount.toFixed(2)},${grp.totalDiscount.toFixed(2)},${grp.totalNetAmount.toFixed(2)}\n`;
      });
      // Grand Total Row
      csvContent += `"GRAND TOTAL","ALL ACCOUNTS","","TOTAL DOCS: ${grandTotals.docCount}","","","","","",${grandTotals.totalQuantity},${grandTotals.avgRate.toFixed(2)},${grandTotals.totalAmount.toFixed(2)},${grandTotals.totalDiscount.toFixed(2)},${grandTotals.totalNetAmount.toFixed(2)}\n`;
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `Account_Wise_${viewMode.toUpperCase()}_Report_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Generate HTML for Professional Print Output
  const handlePrintReport = () => {
    let tableHtml = '';

    if (viewMode === 'summary') {
      tableHtml = `
        <table class="report-table">
          <thead>
            <tr>
              <th style="width: 120px;">Item ID</th>
              <th>Item Description</th>
              <th style="text-align: right; width: 90px;">Quantity</th>
              <th style="text-align: right; width: 100px;">Avg Rate</th>
              <th style="text-align: right; width: 120px;">Amount</th>
              <th style="text-align: right; width: 100px;">Discount</th>
              <th style="text-align: right; width: 130px;">Net Amount</th>
            </tr>
          </thead>
          <tbody>
            ${accountGroups
              .map(
                (grp) => `
                <tr class="group-header" style="background-color: #f1f5f9; font-weight: bold;">
                  <td colspan="7" style="padding: 8px 10px; border-top: 2px solid #cbd5e1; border-bottom: 1px solid #cbd5e1;">
                    <span style="color: #4f46e5; font-family: monospace;">[${grp.accountId}]</span>
                    <span style="margin-left: 8px; font-size: 13px; color: #0f172a;">${grp.accountName}</span>
                    <span style="margin-left: 8px; font-size: 11px; padding: 2px 6px; border-radius: 4px; background: #e0e7ff; color: #3730a3;">${grp.accountCategory}</span>
                    <span style="float: right; font-weight: normal; font-size: 11px; color: #64748b;">${grp.docCount} Invoices • ${grp.items.length} Products</span>
                  </td>
                </tr>
                ${grp.items
                  .map(
                    (itm) => `
                  <tr>
                    <td style="font-family: monospace; color: #475569;">${itm.itemId}</td>
                    <td>${itm.name} <span style="font-size: 10px; color: #94a3b8;">(${itm.unit})</span></td>
                    <td style="text-align: right; font-weight: 500;">${itm.quantity.toLocaleString()}</td>
                    <td style="text-align: right;">${currencySymbol} ${itm.avgRate.toFixed(2)}</td>
                    <td style="text-align: right;">${currencySymbol} ${itm.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="text-align: right; color: #e11d48;">${itm.discount > 0 ? `${currencySymbol} ${itm.discount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '-'}</td>
                    <td style="text-align: right; font-weight: bold; color: #0f172a;">${currencySymbol} ${itm.netAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  </tr>
                `
                  )
                  .join('')}
                <tr class="group-total" style="background-color: #f8fafc; font-weight: bold; border-top: 1px solid #cbd5e1; border-bottom: 2px solid #94a3b8;">
                  <td colspan="2" style="text-align: right; padding-right: 15px; color: #334155;">Group Total for ${grp.accountName}:</td>
                  <td style="text-align: right; color: #0f172a;">${grp.totalQuantity.toLocaleString()}</td>
                  <td style="text-align: right; color: #475569;">${currencySymbol} ${grp.avgRate.toFixed(2)}</td>
                  <td style="text-align: right; color: #0f172a;">${currencySymbol} ${grp.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td style="text-align: right; color: #e11d48;">${currencySymbol} ${grp.totalDiscount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td style="text-align: right; color: #4f46e5; font-size: 12px;">${currencySymbol} ${grp.totalNetAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              `
              )
              .join('')}
          </tbody>
          <tfoot>
            <tr style="background-color: #0f172a; color: #ffffff; font-weight: bold; font-size: 13px;">
              <td colspan="2" style="padding: 10px; text-align: right;">GRAND TOTAL (${grandTotals.accountsCount} Accounts):</td>
              <td style="text-align: right; padding: 10px;">${grandTotals.totalQuantity.toLocaleString()}</td>
              <td style="text-align: right; padding: 10px;">${currencySymbol} ${grandTotals.avgRate.toFixed(2)}</td>
              <td style="text-align: right; padding: 10px;">${currencySymbol} ${grandTotals.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 10px; color: #fda4af;">${currencySymbol} ${grandTotals.totalDiscount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 10px; color: #86efac;">${currencySymbol} ${grandTotals.totalNetAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
          </tfoot>
        </table>
      `;
    } else {
      tableHtml = `
        <table class="report-table">
          <thead>
            <tr>
              <th style="width: 110px;">Invoice No</th>
              <th style="width: 85px;">Date</th>
              <th style="width: 80px;">Stream</th>
              <th style="width: 90px;">Item ID</th>
              <th>Item Name</th>
              <th style="text-align: right; width: 70px;">Qty</th>
              <th style="text-align: right; width: 85px;">Rate</th>
              <th style="text-align: right; width: 105px;">Amount</th>
              <th style="text-align: right; width: 85px;">Discount</th>
              <th style="text-align: right; width: 110px;">Net Amount</th>
            </tr>
          </thead>
          <tbody>
            ${accountGroups
              .map(
                (grp) => `
                <tr class="group-header" style="background-color: #f1f5f9; font-weight: bold;">
                  <td colspan="10" style="padding: 8px 10px; border-top: 2px solid #cbd5e1; border-bottom: 1px solid #cbd5e1;">
                    <span style="color: #4f46e5; font-family: monospace;">[${grp.accountId}]</span>
                    <span style="margin-left: 8px; font-size: 13px; color: #0f172a;">${grp.accountName}</span>
                    <span style="margin-left: 8px; font-size: 11px; padding: 2px 6px; border-radius: 4px; background: #e0e7ff; color: #3730a3;">${grp.accountCategory}</span>
                    <span style="float: right; font-weight: normal; font-size: 11px; color: #64748b;">${grp.docCount} Invoices • ${grp.details.length} Line Entries</span>
                  </td>
                </tr>
                ${grp.details
                  .map(
                    (d) => `
                  <tr>
                    <td style="font-family: monospace; font-weight: 600; color: #1e293b;">${d.docNo}</td>
                    <td style="color: #475569;">${d.date}</td>
                    <td><span style="font-size: 10px; padding: 1px 5px; border-radius: 3px; background: #f1f5f9; font-weight: 600;">${d.formCode}</span></td>
                    <td style="font-family: monospace; color: #475569;">${d.itemId}</td>
                    <td>${d.name} <span style="font-size: 10px; color: #94a3b8;">(${d.unit})</span></td>
                    <td style="text-align: right; font-weight: 500;">${d.quantity.toLocaleString()}</td>
                    <td style="text-align: right;">${currencySymbol} ${d.rate.toFixed(2)}</td>
                    <td style="text-align: right;">${currencySymbol} ${d.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="text-align: right; color: #e11d48;">${d.discount > 0 ? `${currencySymbol} ${d.discount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '-'}</td>
                    <td style="text-align: right; font-weight: bold; color: #0f172a;">${currencySymbol} ${d.netAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  </tr>
                `
                  )
                  .join('')}
                <tr class="group-total" style="background-color: #f8fafc; font-weight: bold; border-top: 1px solid #cbd5e1; border-bottom: 2px solid #94a3b8;">
                  <td colspan="5" style="text-align: right; padding-right: 15px; color: #334155;">Group Total for ${grp.accountName}:</td>
                  <td style="text-align: right; color: #0f172a;">${grp.totalQuantity.toLocaleString()}</td>
                  <td style="text-align: right; color: #475569;">${currencySymbol} ${grp.avgRate.toFixed(2)}</td>
                  <td style="text-align: right; color: #0f172a;">${currencySymbol} ${grp.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td style="text-align: right; color: #e11d48;">${currencySymbol} ${grp.totalDiscount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td style="text-align: right; color: #4f46e5; font-size: 12px;">${currencySymbol} ${grp.totalNetAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              `
              )
              .join('')}
          </tbody>
          <tfoot>
            <tr style="background-color: #0f172a; color: #ffffff; font-weight: bold; font-size: 13px;">
              <td colspan="5" style="padding: 10px; text-align: right;">GRAND TOTAL (${grandTotals.accountsCount} Accounts, ${grandTotals.docCount} Docs):</td>
              <td style="text-align: right; padding: 10px;">${grandTotals.totalQuantity.toLocaleString()}</td>
              <td style="text-align: right; padding: 10px;">${currencySymbol} ${grandTotals.avgRate.toFixed(2)}</td>
              <td style="text-align: right; padding: 10px;">${currencySymbol} ${grandTotals.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 10px; color: #fda4af;">${currencySymbol} ${grandTotals.totalDiscount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td style="text-align: right; padding: 10px; color: #86efac;">${currencySymbol} ${grandTotals.totalNetAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    const html = `
      <style>
        .report-table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 15px; }
        .report-table th, .report-table td { padding: 6px 8px; border: 1px solid #e2e8f0; }
        .report-table th { background-color: #0f172a; color: #ffffff; font-weight: 600; text-align: left; }
        .kpi-container { display: flex; gap: 15px; margin: 15px 0; }
        .kpi-card { flex: 1; padding: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; }
        .kpi-title { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 600; }
        .kpi-val { font-size: 15px; font-weight: 700; color: #0f172a; margin-top: 3px; }
      </style>

      <div style="font-family: Arial, sans-serif; color: #1e293b;">
        <div style="border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end;">
          <div>
            <h1 style="font-size: 18px; font-weight: bold; margin: 0; color: #0f172a;">${state.company?.Name || 'APEX MART'}</h1>
            <p style="font-size: 11px; color: #64748b; margin: 2px 0 0 0;">ACCOUNT WISE ${viewMode.toUpperCase()} REPORT (GROUPED BY ACCOUNT ID WITH GROUP TOTALS)</p>
          </div>
          <div style="text-align: right; font-size: 10px; color: #64748b;">
            <div>Printed: ${new Date().toLocaleString()}</div>
            <div>Stream: <strong>${selectedFormType}</strong> | Period: <strong>${dateFrom || 'Start'} to ${dateTo || 'End'}</strong></div>
          </div>
        </div>

        <div class="kpi-container">
          <div class="kpi-card">
            <div class="kpi-title">Active Accounts</div>
            <div class="kpi-val">${grandTotals.accountsCount}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">Total Units</div>
            <div class="kpi-val">${grandTotals.totalQuantity.toLocaleString()}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">Avg Realized Rate</div>
            <div class="kpi-val">${currencySymbol} ${grandTotals.avgRate.toFixed(2)}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">Gross Turnover</div>
            <div class="kpi-val">${formatMoney(grandTotals.totalAmount)}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">Net Turnover</div>
            <div class="kpi-val" style="color: #4f46e5;">${formatMoney(grandTotals.totalNetAmount)}</div>
          </div>
        </div>

        ${tableHtml}

        <div style="margin-top: 30px; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; padding-top: 20px; border-top: 1px dashed #cbd5e1;">
          <div>Prepared By: ___________________</div>
          <div>Audited & Checked By: ___________________</div>
          <div>Authorized Signature: ___________________</div>
        </div>
      </div>
    `;

    const opts: PrintDocumentOptions = {
      title: `Account Wise ${viewMode === 'summary' ? 'Summary' : 'Detail'} Report`,
      subtitle: `Stream: ${selectedFormType} • Period: ${dateFrom || 'All Time'} to ${dateTo || 'Present'} • Accounts: ${grandTotals.accountsCount}`,
      landscape: true,
      htmlContent: html,
      companyInfo: {
        name: state.company?.Name,
        address: state.company?.Address,
        city: state.company?.City,
        phone: state.company?.PhoneNo,
        email: state.company?.EMail,
        taxNo: isTaxEnabled ? state.company?.SaleTaxNo : undefined,
      },
    };

    setPrintOptions(opts);
    setIsPrintModalOpen(true);
    executePrint(opts);
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* 1. Header & View Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200 flex items-center gap-1.5">
              <FolderTree className="w-3.5 h-3.5 text-indigo-600" />
              Account Wise Analysis
            </span>
            <span className="text-xs text-slate-500 font-mono">SA11-ACC-RPT</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Account Wise Summary & Detail Report
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Grouped on Account ID with automated Group Totals. Review ItemID, Name, Quantity, Weighted Avg Rate, Amount, Discount, and Net Amount by Customer, Vendor, and GL Account.
          </p>
        </div>

        {/* View Switcher & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Summary vs Detail View Toggle */}
          <div className="bg-slate-100 p-1 rounded-lg border border-slate-200 flex items-center gap-1">
            <button
              onClick={() => setViewMode('summary')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'summary'
                  ? 'bg-white text-indigo-700 shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Summary View</span>
            </button>
            <button
              onClick={() => setViewMode('detail')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'detail'
                  ? 'bg-white text-indigo-700 shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Detail View</span>
            </button>
          </div>

          {/* Export CSV Button */}
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            title="Export filtered Account Wise report as CSV for Excel"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">CSV Export</span>
          </button>

          {/* Print Button */}
          <button
            onClick={handlePrintReport}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            title="Print Account Wise Report with Group Subtotals"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* 2. KPI Summary Bar (Grand Totals) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5 text-indigo-600" />
            <span>Accounts</span>
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {grandTotals.accountsCount}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {grandTotals.docCount} Total Invoices
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Boxes className="w-3.5 h-3.5 text-blue-600" />
            <span>Total Quantity</span>
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {grandTotals.totalQuantity.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Physical Units Transacted</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
            <span>Avg Rate</span>
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1 truncate">
            {currencySymbol} {grandTotals.avgRate.toFixed(2)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Weighted Average Price</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-slate-600" />
            <span>Gross Amount</span>
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1 truncate">
            {formatMoney(grandTotals.totalAmount)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Before Discounts & Rebates</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Percent className="w-3.5 h-3.5 text-rose-600" />
            <span>Total Discount</span>
          </div>
          <div className="text-xl font-bold text-rose-600 mt-1 truncate">
            {formatMoney(grandTotals.totalDiscount)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Deductions Allowed / Taken</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/30 shadow-xs">
          <div className="text-[11px] font-semibold text-indigo-700 uppercase tracking-wider flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
            <span>Net Turnover</span>
          </div>
          <div className="text-xl font-bold text-indigo-900 mt-1 truncate">
            {formatMoney(grandTotals.totalNetAmount)}
          </div>
          <div className="text-[10px] text-indigo-600 font-medium mt-0.5">
            Total Net Value
          </div>
        </div>
      </div>

      {/* 3. Filter Controls (Identical to Form Summary Report Filter) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-4">
        {/* Stream Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 text-xs border-b border-slate-100">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-2 shrink-0 flex items-center gap-1">
            <Filter className="w-3 h-3 text-slate-400" />
            Stream:
          </span>
          {(
            [
              { id: 'ALL', label: 'All Document Streams', count: allDetailRows.length },
              {
                id: 'Sale',
                label: 'Sales POS',
                count: allDetailRows.filter((r) => r.formType === 'Sale').length,
              },
              {
                id: 'Purchase',
                label: 'Purchasing',
                count: allDetailRows.filter((r) => r.formType === 'Purchase').length,
              },
              {
                id: 'Sale Return',
                label: 'Sale Returns',
                count: allDetailRows.filter((r) => r.formType === 'Sale Return').length,
              },
              {
                id: 'Purchase Return',
                label: 'Purchase Returns',
                count: allDetailRows.filter((r) => r.formType === 'Purchase Return').length,
              },
              {
                id: 'Stock Adjustment',
                label: 'Stock Adjustments',
                count: allDetailRows.filter((r) => r.formType === 'Stock Adjustment').length,
              },
            ] as const
          ).map((tab) => {
            const isSelected = selectedFormType === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedFormType(tab.id as TAccountReportFormFilter)}
                className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isSelected ? 'bg-indigo-800 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Detailed Secondary Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          {/* Search Box */}
          <div className="lg:col-span-2">
            <label className="block text-slate-600 font-semibold mb-1">Search Keyword</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Account, Item, Invoice #..."
                className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Account Filter Dropdown */}
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Filter Account / Party</label>
            <AccountSearchCombobox
              accounts={state.chartOfAccounts}
              value={selectedAccountId}
              allowAll={true}
              allLabel={`All Accounts (${uniqueAccountOptions.length})`}
              allValue="ALL"
              levelNo={null}
              placeholder="Search Account ID (Code) or Name..."
              onValueChange={(val) => setSelectedAccountId(val)}
            />
          </div>

          {/* Specific Item SKU Filter */}
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Filter Item (SKU)</label>
            <ItemSearchCombobox
              items={state.items}
              value={selectedItemCode}
              allowAll={true}
              allLabel={`All Catalog Items (${uniqueItemOptions.length})`}
              allValue="ALL"
              placeholder="Search Item ID (SKU) or Name..."
              onValueChange={(val) => setSelectedItemCode(val)}
            />
          </div>

          {/* Location / Warehouse Filter */}
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Warehouse / Location</label>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Warehouses ({uniqueLocations.length})</option>
              {uniqueLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          {/* Group Sort Order */}
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Group Sort Order</label>
            <div className="flex items-center gap-1">
              <select
                value={groupSortField}
                onChange={(e) => setGroupSortField(e.target.value as any)}
                className="flex-1 px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none cursor-pointer"
              >
                <option value="netAmount">Sort by Net Amount</option>
                <option value="quantity">Sort by Quantity</option>
                <option value="accountId">Sort by Account ID</option>
                <option value="accountName">Sort by Account Name</option>
              </select>
              <button
                onClick={() => setGroupSortAsc(!groupSortAsc)}
                className="p-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-slate-700 cursor-pointer"
                title={groupSortAsc ? 'Ascending' : 'Descending'}
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Date Filters & Quick Presets */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500 font-medium flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-amber-500" />
              <span>Date Range:</span>
            </span>
            <input
              type="date"
              min={minReportDate || undefined}
              value={dateFrom}
              onChange={(e) => setDateFrom(clampFromDate(e.target.value))}
              className="px-2.5 py-1 bg-slate-50 border border-slate-300 rounded text-xs focus:ring-1 focus:ring-indigo-500"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              min={minReportDate || undefined}
              value={dateTo}
              onChange={(e) => {
                const v = e.target.value;
                setDateTo(minReportDate && v && v < minReportDate ? minReportDate : v);
              }}
              className="px-2.5 py-1 bg-slate-50 border border-slate-300 rounded text-xs focus:ring-1 focus:ring-indigo-500"
            />
            {minReportDate && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                <Lock className="w-3 h-3 text-amber-600" />
                Cutoff: {minReportDate}
              </span>
            )}

            {/* Quick Presets */}
            <div className="flex items-center gap-1 ml-1">
              <button
                onClick={() => setQuickDateRange('ALL')}
                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-medium transition-colors"
              >
                All Time
              </button>
              <button
                onClick={() => setQuickDateRange('FY')}
                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-medium transition-colors"
              >
                FY 25-26
              </button>
              <button
                onClick={() => setQuickDateRange('THIS_MONTH')}
                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-medium transition-colors"
              >
                This Month
              </button>
              <button
                onClick={() => setQuickDateRange('LAST_MONTH')}
                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-medium transition-colors"
              >
                Last Month
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExpandAll}
              className="text-[11px] font-medium text-slate-600 hover:text-indigo-600 transition-colors"
            >
              Expand All
            </button>
            <span className="text-slate-300">|</span>
            <button
              onClick={handleCollapseAll}
              className="text-[11px] font-medium text-slate-600 hover:text-indigo-600 transition-colors"
            >
              Collapse All
            </button>
            <span className="text-slate-300">|</span>
            <button
              onClick={handleResetFilters}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-[11px] font-medium transition-colors border border-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Main Account-Wise Grouped Report Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {/* Table Control Header */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900 text-sm">
              {viewMode === 'summary' ? 'Account Wise Summary' : 'Account Wise Detail'} Table
            </span>
            <span className="text-xs px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold">
              {accountGroups.length} Account Groups
            </span>
            <span className="text-xs text-slate-500 font-mono">
              ({filteredDetailRows.length} Total Lines)
            </span>
          </div>

          <div className="text-xs text-slate-500">
            Mode: <strong className="text-slate-700 capitalize">{viewMode}</strong> • Showing all transactions grouped on Account ID with individual Group Totals.
          </div>
        </div>

        {/* Content Table */}
        {accountGroups.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Search className="w-6 h-6" />
            </div>
            <h3 className="font-semibold text-slate-700 text-base">No Matching Account Records Found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              No transactions match the selected stream, date range, or search criteria. Try relaxing your filters.
            </p>
            <button
              onClick={handleResetFilters}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              {/* Table Column Headers */}
              <thead>
                <tr className="bg-slate-900 text-slate-200 font-semibold border-b border-slate-800 select-none">
                  {viewMode === 'summary' ? (
                    <>
                      <th className="py-3 px-4 w-40">Item ID</th>
                      <th className="py-3 px-4">Item Name / Description</th>
                      <th className="py-3 px-4 text-center w-20">Unit</th>
                      <th className="py-3 px-4 text-right w-28">Quantity</th>
                      <th className="py-3 px-4 text-right w-32">Avg Rate</th>
                      <th className="py-3 px-4 text-right w-36">Gross Amount</th>
                      <th className="py-3 px-4 text-right w-32">Discount</th>
                      <th className="py-3 px-4 text-right w-36">Net Amount</th>
                    </>
                  ) : (
                    <>
                      <th className="py-3 px-4 w-36">Invoice No</th>
                      <th className="py-3 px-4 w-28">Date</th>
                      <th className="py-3 px-4 w-28">Stream</th>
                      <th className="py-3 px-4 w-32">Item ID</th>
                      <th className="py-3 px-4">Item Name</th>
                      <th className="py-3 px-4 text-right w-24">Quantity</th>
                      <th className="py-3 px-4 text-right w-28">Rate</th>
                      <th className="py-3 px-4 text-right w-32">Gross Amount</th>
                      <th className="py-3 px-4 text-right w-28">Discount</th>
                      <th className="py-3 px-4 text-right w-36">Net Amount</th>
                    </>
                  )}
                </tr>
              </thead>

              {/* Grouped Body with Subtotals */}
              <tbody className="divide-y divide-slate-100">
                {accountGroups.map((grp) => {
                  const isCollapsed = !!collapsedGroups[grp.accountId];

                  return (
                    <React.Fragment key={grp.accountId}>
                      {/* A. Account Group Header Row */}
                      <tr
                        onClick={() => toggleGroupCollapse(grp.accountId)}
                        className="bg-slate-100/90 hover:bg-slate-200/90 transition-colors border-t-2 border-slate-300 cursor-pointer select-none"
                      >
                        <td
                          colSpan={viewMode === 'summary' ? 8 : 10}
                          className="py-2.5 px-4"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="p-1 rounded bg-white border border-slate-300 text-slate-700">
                                {isCollapsed ? (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </span>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold text-indigo-700 text-xs px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200">
                                  {grp.accountId}
                                </span>
                                <span className="font-bold text-slate-900 text-sm">
                                  {grp.accountName}
                                </span>
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-slate-200 text-slate-700">
                                  {grp.accountCategory}
                                </span>
                              </div>
                            </div>

                            {/* Quick Group KPI Pill */}
                            <div className="flex items-center gap-4 text-xs font-medium text-slate-600 shrink-0">
                              <span>
                                Invoices: <strong className="text-slate-900">{grp.docCount}</strong>
                              </span>
                              <span>
                                Qty: <strong className="text-slate-900">{grp.totalQuantity.toLocaleString()}</strong>
                              </span>
                              <span>
                                Net Total:{' '}
                                <strong className="text-indigo-600 font-bold">
                                  {formatMoney(grp.totalNetAmount)}
                                </strong>
                              </span>
                            </div>
                          </div>
                        </td>
                      </tr>

                      {/* B. Account Items Rows (Visible when expanded) */}
                      {!isCollapsed && (
                        <>
                          {viewMode === 'summary' ? (
                            // SUMMARY VIEW: Items aggregated per account
                            grp.items.map((itm) => (
                              <tr
                                key={`${grp.accountId}-${itm.itemId}`}
                                className="hover:bg-slate-50 transition-colors bg-white text-slate-800"
                              >
                                <td className="py-2.5 px-4 font-mono text-indigo-600 font-medium">
                                  {itm.itemId}
                                </td>
                                <td className="py-2.5 px-4 font-medium text-slate-900">
                                  {itm.name}
                                </td>
                                <td className="py-2.5 px-4 text-center font-mono text-slate-500 text-[11px]">
                                  {itm.unit}
                                </td>
                                <td className="py-2.5 px-4 text-right font-semibold text-slate-900">
                                  {itm.quantity.toLocaleString()}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono text-slate-700">
                                  {currencySymbol} {itm.avgRate.toFixed(2)}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono text-slate-700">
                                  {formatMoney(itm.amount)}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono text-rose-600 font-medium">
                                  {itm.discount > 0 ? formatMoney(itm.discount) : '-'}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">
                                  {formatMoney(itm.netAmount)}
                                </td>
                              </tr>
                            ))
                          ) : (
                            // DETAIL VIEW: Chronological transaction lines per account
                            grp.details.map((d) => (
                              <tr
                                key={d.id}
                                className="hover:bg-slate-50 transition-colors bg-white text-slate-800"
                              >
                                <td className="py-2.5 px-4 font-mono font-bold text-indigo-700">
                                  {d.docNo}
                                </td>
                                <td className="py-2.5 px-4 text-slate-600 font-medium">
                                  {d.date}
                                </td>
                                <td className="py-2.5 px-4">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                      d.formType === 'Sale'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : d.formType === 'Purchase'
                                        ? 'bg-blue-100 text-blue-800'
                                        : d.formType === 'Sale Return'
                                        ? 'bg-amber-100 text-amber-800'
                                        : d.formType === 'Purchase Return'
                                        ? 'bg-purple-100 text-purple-800'
                                        : 'bg-slate-100 text-slate-800'
                                    }`}
                                  >
                                    {d.formType}
                                  </span>
                                </td>
                                <td className="py-2.5 px-4 font-mono text-indigo-600 font-medium">
                                  {d.itemId}
                                </td>
                                <td className="py-2.5 px-4 font-medium text-slate-900">
                                  {d.name}{' '}
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    ({d.unit})
                                  </span>
                                </td>
                                <td className="py-2.5 px-4 text-right font-semibold text-slate-900">
                                  {d.quantity.toLocaleString()}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono text-slate-700">
                                  {currencySymbol} {d.rate.toFixed(2)}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono text-slate-700">
                                  {formatMoney(d.amount)}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono text-rose-600 font-medium">
                                  {d.discount > 0 ? formatMoney(d.discount) : '-'}
                                </td>
                                <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">
                                  {formatMoney(d.netAmount)}
                                </td>
                              </tr>
                            ))
                          )}

                          {/* C. GROUP TOTAL ROW (Group Total for this Account ID) */}
                          <tr className="bg-indigo-50/60 font-bold border-t border-b-2 border-indigo-200 text-slate-900">
                            {viewMode === 'summary' ? (
                              <>
                                <td
                                  colSpan={3}
                                  className="py-2 px-4 text-right uppercase tracking-wider text-[11px] text-indigo-950 font-bold"
                                >
                                  Group Total [{grp.accountId}]:
                                </td>
                                <td className="py-2 px-4 text-right font-mono text-indigo-950">
                                  {grp.totalQuantity.toLocaleString()}
                                </td>
                                <td className="py-2 px-4 text-right font-mono text-slate-700">
                                  {currencySymbol} {grp.avgRate.toFixed(2)}
                                </td>
                                <td className="py-2 px-4 text-right font-mono text-slate-900">
                                  {formatMoney(grp.totalAmount)}
                                </td>
                                <td className="py-2 px-4 text-right font-mono text-rose-700">
                                  {formatMoney(grp.totalDiscount)}
                                </td>
                                <td className="py-2 px-4 text-right font-mono text-indigo-700 text-sm">
                                  {formatMoney(grp.totalNetAmount)}
                                </td>
                              </>
                            ) : (
                              <>
                                <td
                                  colSpan={5}
                                  className="py-2 px-4 text-right uppercase tracking-wider text-[11px] text-indigo-950 font-bold"
                                >
                                  Group Total [{grp.accountId}] ({grp.docCount} Invoices):
                                </td>
                                <td className="py-2 px-4 text-right font-mono text-indigo-950">
                                  {grp.totalQuantity.toLocaleString()}
                                </td>
                                <td className="py-2 px-4 text-right font-mono text-slate-700">
                                  {currencySymbol} {grp.avgRate.toFixed(2)}
                                </td>
                                <td className="py-2 px-4 text-right font-mono text-slate-900">
                                  {formatMoney(grp.totalAmount)}
                                </td>
                                <td className="py-2 px-4 text-right font-mono text-rose-700">
                                  {formatMoney(grp.totalDiscount)}
                                </td>
                                <td className="py-2 px-4 text-right font-mono text-indigo-700 text-sm">
                                  {formatMoney(grp.totalNetAmount)}
                                </td>
                              </>
                            )}
                          </tr>
                        </>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>

              {/* D. GRAND TOTAL FOOTER (All Accounts Summary) */}
              <tfoot>
                <tr className="bg-slate-950 text-white font-bold border-t-2 border-slate-900 text-xs">
                  {viewMode === 'summary' ? (
                    <>
                      <td colSpan={3} className="py-3 px-4 text-right uppercase tracking-wider">
                        GRAND TOTAL ({grandTotals.accountsCount} Accounts):
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-white text-sm">
                        {grandTotals.totalQuantity.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-300">
                        {currencySymbol} {grandTotals.avgRate.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-white text-sm">
                        {formatMoney(grandTotals.totalAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-rose-300">
                        {formatMoney(grandTotals.totalDiscount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-400 text-base">
                        {formatMoney(grandTotals.totalNetAmount)}
                      </td>
                    </>
                  ) : (
                    <>
                      <td colSpan={5} className="py-3 px-4 text-right uppercase tracking-wider">
                        GRAND TOTAL ({grandTotals.accountsCount} Accounts, {grandTotals.docCount} Docs):
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-white text-sm">
                        {grandTotals.totalQuantity.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-300">
                        {currencySymbol} {grandTotals.avgRate.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-white text-sm">
                        {formatMoney(grandTotals.totalAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-rose-300">
                        {formatMoney(grandTotals.totalDiscount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-400 text-base">
                        {formatMoney(grandTotals.totalNetAmount)}
                      </td>
                    </>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Universal Print Modal */}
      {isPrintModalOpen && printOptions && (
        <UniversalPrintModal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          options={printOptions}
        />
      )}
    </div>
  );
};
