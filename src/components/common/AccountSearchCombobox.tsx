import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Search, ChevronDown, Check, X, User, Building, AlertCircle } from 'lucide-react';
import { ChartAccount } from '../../types/erp';
import { erpStorage } from '../../services/storageService';
import { ACCOUNT_CATEGORY_META } from '../../utils/coaHelpers';

export type AccountCategory =
  | 'Cash'
  | 'Bank'
  | 'Customer'
  | 'Vendor'
  | 'Director'
  | 'Payroll'
  | 'Other'
  | 'Inventory'
  | 'Assets'
  | 'Asset'
  | 'Liability'
  | 'Income'
  | 'Expense'
  | 'Capital';

export interface AccountSearchComboboxProps {
  accounts: ChartAccount[];
  value: string; // AccountCode
  onChange?: (account: ChartAccount) => void;
  onValueChange?: (accountCode: string, account?: ChartAccount) => void;
  filterCategory?: AccountCategory | AccountCategory[];
  masterCodePrefix?: string | string[]; // e.g. '01-002' for Customers, '02-001' for Suppliers
  levelNo?: number | null; // default 3, pass null or undefined to disable level filter
  placeholder?: string;
  className?: string;
  compact?: boolean;
  disabled?: boolean;
  showBalance?: boolean;
  showCreditLimit?: boolean;
  autoFocus?: boolean;
  id?: string;
  allowAll?: boolean;
  allLabel?: string;
  allValue?: string;
  clearable?: boolean;
  openSignal?: number;
}

export const AccountSearchCombobox: React.FC<AccountSearchComboboxProps> = ({
  accounts,
  value,
  onChange,
  onValueChange,
  filterCategory,
  masterCodePrefix,
  levelNo = 3,
  placeholder = 'Search customer or account...',
  className = '',
  compact = false,
  disabled = false,
  showBalance = true,
  showCreditLimit = false,
  autoFocus = false,
  id,
  allowAll = false,
  allLabel = 'All Accounts',
  allValue = 'ALL',
  clearable = true,
  openSignal,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [coords, setCoords] = useState<{ top: number; left: number; width: number; placeAbove: boolean }>({
    top: 0,
    left: 0,
    width: 320,
    placeAbove: false,
  });

  // Check if ALL is selected
  const isAllSelected = allowAll && (value === allValue || (!value && allValue === ''));

  // Base list filtered by levelNo, masterCodePrefix, filterCategory
  const eligibleAccounts = accounts.filter((acc) => {
    if (levelNo !== null && levelNo !== undefined && acc.LevelNo !== levelNo) return false;

    if (masterCodePrefix) {
      const master = acc.MasterCode || '';
      if (Array.isArray(masterCodePrefix)) {
        if (!masterCodePrefix.some((p) => master.startsWith(p))) return false;
      } else {
        if (!master.startsWith(masterCodePrefix)) return false;
      }
    }

    if (filterCategory) {
      const allowedCategories = Array.isArray(filterCategory) ? filterCategory : [filterCategory];
      const accCat = acc.AccountCategory;
      const isMatch = allowedCategories.some((cat) => {
        if (accCat === cat) return true;
        if (cat === 'Assets' && (accCat === 'Asset' || accCat === 'Customer' || accCat === 'Inventory' || accCat === 'Cash' || accCat === 'Bank')) return true;
        if (cat === 'Asset' && (accCat === 'Assets' || accCat === 'Customer' || accCat === 'Inventory' || accCat === 'Cash' || accCat === 'Bank')) return true;
        if (cat === 'Customer' && (acc.MasterCode?.startsWith('01-002') || accCat === 'Customer')) return true;
        if (cat === 'Vendor' && (acc.MasterCode?.startsWith('02-001') || accCat === 'Vendor')) return true;
        if (cat === 'Inventory' && (acc.MasterCode?.startsWith('01-003') || accCat === 'Inventory')) return true;
        if (cat === 'Expense' && (accCat === 'Payroll' || accCat === 'Other' || acc.MasterCode?.startsWith('04') || acc.MasterCode?.startsWith('05'))) return true;
        if (cat === 'Liability' && (accCat === 'Vendor' || acc.MasterCode?.startsWith('02'))) return true;
        if (cat === 'Capital' && (accCat === 'Director' || acc.MasterCode?.startsWith('02-003'))) return true;
        return false;
      });
      if (!isMatch) return false;
    }

    return true;
  });

  const selectedAccount = accounts.find((a) => a.AccountCode === value);

  // Search filtered accounts
  const filteredAccounts = eligibleAccounts.filter((acc) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      acc.AccountCode.toLowerCase().includes(q) ||
      acc.AccountName.toLowerCase().includes(q) ||
      acc.AccountCategory.toLowerCase().includes(q) ||
      (acc.City && acc.City.toLowerCase().includes(q)) ||
      (acc.Phone && acc.Phone.toLowerCase().includes(q))
    );
  });

  const updatePosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dropdownHeight = 280;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placeAbove = spaceBelow < dropdownHeight && rect.top > dropdownHeight;

    const minWidth = compact ? Math.max(rect.width, 360) : Math.max(rect.width, 320);
    let left = rect.left;
    if (left + minWidth > window.innerWidth - 10) {
      left = Math.max(10, window.innerWidth - minWidth - 10);
    }

    setCoords({
      top: placeAbove ? rect.top - dropdownHeight - 4 : rect.bottom + 4,
      left,
      width: minWidth,
      placeAbove,
    });
  };

  const handleOpen = () => {
    if (disabled) return;
    updatePosition();
    setIsOpen(true);
    setSearchQuery('');
    setHighlightedIndex(0);
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 20);
  };

  useEffect(() => {
    if (openSignal && openSignal > 0) {
      handleOpen();
    }
  }, [openSignal]);

  const handleClose = () => {
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleSelectAll = () => {
    onValueChange?.(allValue, undefined);
    handleClose();
  };

  const handleSelect = (acc: ChartAccount) => {
    onChange?.(acc);
    onValueChange?.(acc.AccountCode, acc);
    handleClose();
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(target)
      ) {
        handleClose();
      }
    };

    const handleWindowResizeOrScroll = () => {
      if (isOpen) updatePosition();
    };

    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('resize', handleWindowResizeOrScroll);
    window.addEventListener('scroll', handleWindowResizeOrScroll, true);

    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('resize', handleWindowResizeOrScroll);
      window.removeEventListener('scroll', handleWindowResizeOrScroll, true);
    };
  }, [isOpen]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleOpen();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev < filteredAccounts.length - 1 ? prev + 1 : prev));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > (allowAll ? -1 : 0) ? prev - 1 : (allowAll ? -1 : 0)));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex === -1 && allowAll) {
          handleSelectAll();
        } else if (filteredAccounts[highlightedIndex]) {
          handleSelect(filteredAccounts[highlightedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        handleClose();
        break;
      case 'Tab':
        handleClose();
        break;
    }
  };

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    if (highlightedIndex >= 0) {
      const activeEl = listRef.current.children[highlightedIndex] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex, isOpen]);

  return (
    <div
      ref={containerRef}
      id={id}
      className={`relative inline-block w-full ${className}`}
      onKeyDown={handleKeyDown}
    >
      {/* TRIGGER DISPLAY / SAME-COLUMN SEARCH TRIGGER */}
      <button
        type="button"
        disabled={disabled}
        onClick={handleOpen}
        className={`w-full text-left flex items-center justify-between transition-colors outline-none cursor-pointer ${
          compact
            ? 'px-2 py-1 text-xs rounded border border-slate-300 hover:border-indigo-500 focus:border-indigo-600 bg-white'
            : 'px-3 py-1.5 text-xs rounded-lg border border-slate-300 hover:border-indigo-500 focus:border-indigo-600 bg-white shadow-2xs'
        } ${disabled ? 'bg-slate-100 opacity-60 cursor-not-allowed' : ''}`}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden pr-1">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          {isAllSelected ? (
            <div className="flex items-center gap-1.5 truncate">
              <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-1 py-0.2 rounded text-[10px] shrink-0 border border-indigo-200">
                ALL
              </span>
              <span className="font-semibold text-slate-800 truncate">
                {allLabel}
              </span>
              <span className="text-[10px] font-mono text-slate-500 ml-auto shrink-0">
                ({eligibleAccounts.length})
              </span>
            </div>
          ) : selectedAccount ? (
            <div className="flex items-center gap-1.5 truncate">
              <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1 py-0.2 rounded text-[10px] shrink-0 border border-slate-200">
                {selectedAccount.AccountCode}
              </span>
              <span className="font-medium text-slate-800 truncate" title={selectedAccount.AccountName}>
                {selectedAccount.AccountName}
              </span>
              {showBalance && (
                <span className="text-[10px] font-mono text-slate-500 ml-auto shrink-0">
                  Bal: {erpStorage.formatMoney(erpStorage.getAccountBalance(selectedAccount.AccountCode))}
                </span>
              )}
            </div>
          ) : (
            <span className="text-slate-400 italic truncate">{placeholder}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-1">
          {clearable && (selectedAccount || (!isAllSelected && value)) && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                if (allowAll) {
                  handleSelectAll();
                } else {
                  onValueChange?.('', undefined);
                }
              }}
              title="Clear selection"
              className="p-0.5 text-slate-400 hover:text-slate-600 rounded hover:bg-slate-200 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </div>
      </button>

      {/* PORTAL FLOATING SEARCH DROPDOWN */}
      {isOpen &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              zIndex: 99999,
            }}
            className="bg-white rounded-lg shadow-2xl border border-slate-300 overflow-hidden text-xs animate-in fade-in zoom-in-95 duration-100"
          >
            {/* INLINE SEARCH INPUT IN THE SAME COLUMN */}
            <div className="p-2 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
              <Search className="w-4 h-4 text-indigo-600 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                autoFocus={autoFocus}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                placeholder="Search Account Code (e.g. 01-002) or Name..."
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1 text-xs outline-none focus:border-indigo-600 font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    inputRef.current?.focus();
                  }}
                  className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* RESULTS LIST */}
            <div
              ref={listRef}
              className="max-h-56 overflow-y-auto divide-y divide-slate-100"
            >
              {allowAll && (!searchQuery.trim() || 'all'.includes(searchQuery.toLowerCase().trim()) || allLabel.toLowerCase().includes(searchQuery.toLowerCase().trim())) && (
                <div
                  onMouseEnter={() => setHighlightedIndex(-1)}
                  onClick={handleSelectAll}
                  className={`p-2 flex items-center justify-between gap-2 cursor-pointer transition-colors border-b border-indigo-100 ${
                    isAllSelected ? 'bg-indigo-50 text-indigo-950 font-bold' : 'hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                      ALL
                    </span>
                    <div>
                      <div className="text-xs font-bold text-slate-900">{allLabel}</div>
                      <div className="text-[10px] text-slate-500">Show all {eligibleAccounts.length} accounts</div>
                    </div>
                  </div>
                  {isAllSelected && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                </div>
              )}
              {filteredAccounts.length === 0 ? (
                <div className="p-4 text-center text-slate-400 space-y-1">
                  <Building className="w-6 h-6 mx-auto text-slate-300" />
                  <p className="font-medium text-xs">No matching accounts found</p>
                  <p className="text-[10px] text-slate-400">Search by code or party name</p>
                </div>
              ) : (
                filteredAccounts.map((acc, idx) => {
                  const isSelected = acc.AccountCode === value;
                  const isHighlighted = idx === highlightedIndex;
                  const balance = erpStorage.getAccountBalance(acc.AccountCode);

                  return (
                    <div
                      key={acc.AccountCode}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(acc)}
                      className={`p-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isHighlighted ? 'bg-indigo-50/80 text-indigo-950' : 'hover:bg-slate-50 text-slate-700'
                      } ${isSelected ? 'font-semibold' : ''}`}
                    >
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200 shrink-0">
                          {acc.AccountCode}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-slate-900 font-semibold truncate leading-tight">
                            {acc.AccountName}
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                            {(() => {
                              const meta = ACCOUNT_CATEGORY_META[acc.AccountCategory] || {
                                bg: 'bg-slate-100',
                                text: 'text-slate-700',
                                border: 'border-slate-200',
                              };
                              return (
                                <span
                                  className={`px-1.5 py-0.5 rounded font-semibold text-[9px] border ${meta.bg} ${meta.text} ${meta.border}`}
                                >
                                  {acc.AccountCategory}
                                </span>
                              );
                            })()}
                            {acc.City && <span>• {acc.City}</span>}
                            {acc.CreditLimit ? (
                              <span className="text-indigo-600 font-medium">
                                • Limit: {erpStorage.formatMoney(acc.CreditLimit)}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`font-mono text-[11px] font-bold ${
                            balance > 0
                              ? 'text-emerald-700'
                              : balance < 0
                              ? 'text-rose-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {erpStorage.formatMoney(Math.abs(balance))}
                          <span className="text-[9px] font-normal ml-0.5">
                            {balance >= 0 ? 'Dr' : 'Cr'}
                          </span>
                        </div>
                        <div className="flex items-center justify-end gap-1 text-[10px]">
                          {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 ml-1" />}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* FOOTER TIPS */}
            <div className="px-2.5 py-1 bg-slate-100 border-t border-slate-200 text-[10px] text-slate-500 flex items-center justify-between">
              <span>{filteredAccounts.length} accounts found</span>
              <span>Use ↑↓ to navigate, Enter to select</span>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
