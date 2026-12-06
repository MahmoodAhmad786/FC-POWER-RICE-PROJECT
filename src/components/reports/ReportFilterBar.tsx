import React, { useEffect } from 'react';
import {
  Calendar,
  Filter,
  RefreshCw,
  Download,
  Printer,
  ChevronDown,
  Building2,
  Layers,
  Search,
  RotateCcw,
  Lock,
} from 'lucide-react';
import { ChartAccount, CostCentre } from '../../types/erp';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';
import { erpStorage } from '../../services/storageService';

export interface ReportFilterState {
  dateFrom: string;
  dateTo: string;
  accountFrom: string;
  accountTo: string;
  costCenter: string;
  accountGroup: string;
}

interface ReportFilterBarProps {
  filters: ReportFilterState;
  setFilters: React.Dispatch<React.SetStateAction<ReportFilterState>>;
  level3Accounts: ChartAccount[];
  level2Groups: ChartAccount[];
  costCentres: CostCentre[];
  activeReportTitle: string;
  onExportCsv?: () => void;
  onPrint?: () => void;
  showAccountRange?: boolean;
}

export const ReportFilterBar: React.FC<ReportFilterBarProps> = ({
  filters,
  setFilters,
  level3Accounts,
  level2Groups,
  costCentres,
  activeReportTitle,
  onExportCsv,
  onPrint,
  showAccountRange = true,
}) => {
  const minReportDate = erpStorage.getMinAllowedReportDate();
  const clampFromDate = (d: string) =>
    minReportDate && (!d || d < minReportDate) ? minReportDate : d;

  useEffect(() => {
    if (minReportDate && (!filters.dateFrom || filters.dateFrom < minReportDate)) {
      setFilters((prev) => ({
        ...prev,
        dateFrom: minReportDate,
        dateTo: prev.dateTo && prev.dateTo < minReportDate ? minReportDate : prev.dateTo,
      }));
    }
  }, [minReportDate]);

  // Preset handlers
  const handleDatePreset = (preset: 'fy' | 'this_month' | 'last_month' | 'all') => {
    const today = new Date();

    if (preset === 'fy') {
      setFilters((prev) => ({
        ...prev,
        dateFrom: clampFromDate('2025-07-01'),
        dateTo: '2026-06-30',
      }));
    } else if (preset === 'this_month') {
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      setFilters((prev) => ({
        ...prev,
        dateFrom: clampFromDate(startOfMonth.toISOString().slice(0, 10)),
        dateTo: endOfMonth.toISOString().slice(0, 10),
      }));
    } else if (preset === 'last_month') {
      const startOfLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const endOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
      setFilters((prev) => ({
        ...prev,
        dateFrom: clampFromDate(startOfLastMonth.toISOString().slice(0, 10)),
        dateTo: endOfLastMonth.toISOString().slice(0, 10),
      }));
    } else if (preset === 'all') {
      setFilters((prev) => ({
        ...prev,
        dateFrom: minReportDate || '',
        dateTo: '',
      }));
    }
  };

  const resetFilters = () => {
    setFilters({
      dateFrom: clampFromDate('2025-07-01'),
      dateTo: '2026-06-30',
      accountFrom: '',
      accountTo: '',
      costCenter: 'ALL',
      accountGroup: 'ALL',
    });
  };

  const isFiltered =
    filters.accountFrom !== '' ||
    filters.accountTo !== '' ||
    filters.costCenter !== 'ALL' ||
    filters.accountGroup !== 'ALL' ||
    filters.dateFrom !== clampFromDate('2025-07-01') ||
    filters.dateTo !== '2026-06-30';

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3.5 print:hidden">
      {/* Top Filter Bar Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">
            <Filter className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Report Parameters & Master Filtering
            </h3>
            <p className="text-[11px] text-slate-500">
              Only Level 3 postable accounts are evaluated across all reports
            </p>
          </div>
          {minReportDate && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
              <Lock className="w-3 h-3 text-amber-600" />
              History hidden before {minReportDate}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Date Presets */}
          <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-lg border border-slate-200 text-[11px]">
            <span className="text-slate-400 px-1.5 font-medium">Presets:</span>
            <button
              type="button"
              onClick={() => handleDatePreset('fy')}
              className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                filters.dateFrom === '2025-07-01' && filters.dateTo === '2026-06-30'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fiscal Year
            </button>
            <button
              type="button"
              onClick={() => handleDatePreset('this_month')}
              className="px-2 py-0.5 rounded font-medium text-slate-600 hover:text-slate-900 cursor-pointer transition-colors"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => handleDatePreset('all')}
              className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                filters.dateFrom === '' && filters.dateTo === ''
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Dates
            </button>
          </div>

          {isFiltered && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg cursor-pointer transition-colors"
              title="Reset all filter parameters"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}

          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 border border-slate-200 rounded-lg cursor-pointer transition-colors"
              title="Export statement data to CSV"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              CSV
            </button>
          )}

          {onPrint && (
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg cursor-pointer transition-colors"
              title="Print standard audit statement"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          )}
        </div>
      </div>

      {/* Filter Inputs Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        {/* Date From */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
            <Calendar className="w-3 h-3 text-slate-400" />
            Date From
          </label>
          <input
            type="date"
            min={minReportDate || undefined}
            value={filters.dateFrom}
            onChange={(e) => {
              const val = e.target.value;
              setFilters((p) => ({
                ...p,
                dateFrom: minReportDate && (!val || val < minReportDate) ? minReportDate : val,
              }));
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white font-mono text-xs"
          />
        </div>

        {/* Date To */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
            <Calendar className="w-3 h-3 text-slate-400" />
            Date To
          </label>
          <input
            type="date"
            min={minReportDate || undefined}
            value={filters.dateTo}
            onChange={(e) => {
              const val = e.target.value;
              setFilters((p) => ({
                ...p,
                dateTo: minReportDate && val && val < minReportDate ? minReportDate : val,
              }));
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white font-mono text-xs"
          />
        </div>

        {/* Cost Center */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
            <Building2 className="w-3 h-3 text-slate-400" />
            Cost Center
          </label>
          <select
            value={filters.costCenter}
            onChange={(e) => setFilters((p) => ({ ...p, costCenter: e.target.value }))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-xs truncate"
          >
            <option value="ALL">All Cost Centers</option>
            {costCentres.map((cc) => (
              <option key={cc.GROUPCODE} value={cc.GROUPCODE}>
                {cc.GROUPCODE} - {cc.GROUPNAME}
              </option>
            ))}
          </select>
        </div>

        {/* Account Group (Level 2) */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
            <Layers className="w-3 h-3 text-slate-400" />
            Account Group
          </label>
          <select
            value={filters.accountGroup}
            onChange={(e) => setFilters((p) => ({ ...p, accountGroup: e.target.value }))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-xs truncate"
          >
            <option value="ALL">All Account Groups</option>
            <optgroup label="Level 2 Account Groups">
              {level2Groups.map((grp) => (
                <option key={grp.AccountCode} value={grp.AccountCode}>
                  {grp.AccountCode} - {grp.AccountName}
                </option>
              ))}
            </optgroup>
            <optgroup label="Account Category Classes">
              <option value="Customer">Customer (Trade Debtors)</option>
              <option value="Vendor">Vendor (Trade Creditors)</option>
              <option value="Cash">Cash Balances</option>
              <option value="Bank">Bank Accounts</option>
              <option value="Inventory">Inventory Accounts</option>
              <option value="Assets">Assets (General)</option>
              <option value="Expense">Operating Expenses</option>
              <option value="Income">Operating Revenues</option>
            </optgroup>
          </select>
        </div>

        {/* Account From */}
        {showAccountRange && (
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
              Account From
            </label>
            <AccountSearchCombobox
              accounts={level3Accounts}
              value={filters.accountFrom}
              allowAll={true}
              allLabel="-- First Account --"
              allValue=""
              levelNo={3}
              placeholder="Search start account..."
              onValueChange={(val) => setFilters((p) => ({ ...p, accountFrom: val }))}
            />
          </div>
        )}

        {/* Account To */}
        {showAccountRange && (
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
              Account To
            </label>
            <AccountSearchCombobox
              accounts={level3Accounts}
              value={filters.accountTo}
              allowAll={true}
              allLabel="-- Last Account --"
              allValue=""
              levelNo={3}
              placeholder="Search end account..."
              onValueChange={(val) => setFilters((p) => ({ ...p, accountTo: val }))}
            />
          </div>
        )}
      </div>
    </div>
  );
};
