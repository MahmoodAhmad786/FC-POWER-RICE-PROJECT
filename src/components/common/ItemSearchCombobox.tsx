import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Search, ChevronDown, Check, X, Package, AlertCircle } from 'lucide-react';
import { ItemInformation } from '../../types/erp';
import { erpStorage } from '../../services/storageService';

export type Item = ItemInformation;

export interface ItemSearchComboboxProps {
  items: ItemInformation[];
  value: string; // ItemCode
  onChange?: (item: ItemInformation) => void;
  onValueChange?: (itemCode: string, item?: ItemInformation) => void;
  placeholder?: string;
  className?: string;
  compact?: boolean; // For table cells
  disabled?: boolean;
  rateType?: 'sale' | 'purchase';
  showStock?: boolean;
  autoFocus?: boolean;
  id?: string;
  allowAll?: boolean;
  allLabel?: string;
  allValue?: string;
  clearable?: boolean;
}

export const ItemSearchCombobox: React.FC<ItemSearchComboboxProps> = ({
  items,
  value,
  onChange,
  onValueChange,
  placeholder = 'Search by code, barcode, or name...',
  className = '',
  compact = false,
  disabled = false,
  rateType = 'sale',
  showStock = true,
  autoFocus = false,
  id,
  allowAll = false,
  allLabel = 'All Items Catalog',
  allValue = 'ALL',
  clearable = true,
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

  const isAllSelected = allowAll && (value === allValue || (!value && allValue === ''));
  const selectedItem = items.find((it) => it.ItemCode === value);

  // Filter items based on query (code, name, category, brand)
  const filteredItems = items.filter((it) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      it.ItemCode.toLowerCase().includes(q) ||
      it.ItemName.toLowerCase().includes(q) ||
      (it.category && it.category.toLowerCase().includes(q)) ||
      (it.BRANDID && it.BRANDID.toLowerCase().includes(q)) ||
      (it.display && it.display.toLowerCase().includes(q))
    );
  });

  // Calculate dropdown coordinates when opening
  const updatePosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dropdownHeight = 280;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placeAbove = spaceBelow < dropdownHeight && rect.top > dropdownHeight;

    const minWidth = compact ? Math.max(rect.width, 360) : Math.max(rect.width, 320);
    // Ensure dropdown does not extend beyond right edge of viewport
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

  const handleClose = () => {
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleSelectAll = () => {
    onValueChange?.(allValue, undefined);
    handleClose();
  };

  const handleSelect = (item: Item) => {
    onChange?.(item);
    onValueChange?.(item.ItemCode, item);
    handleClose();
  };

  // Close on outside click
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

  // Keyboard navigation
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
        setHighlightedIndex((prev) => (prev < filteredItems.length - 1 ? prev + 1 : prev));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > (allowAll ? -1 : 0) ? prev - 1 : (allowAll ? -1 : 0)));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex === -1 && allowAll) {
          handleSelectAll();
        } else if (filteredItems[highlightedIndex]) {
          handleSelect(filteredItems[highlightedIndex]);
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

  // Scroll active item into view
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
                ({items.length} SKUs)
              </span>
            </div>
          ) : selectedItem ? (
            <div className="flex items-center gap-1.5 truncate">
              <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-1 py-0.2 rounded text-[10px] shrink-0 border border-indigo-200">
                {selectedItem.ItemCode}
              </span>
              <span className="font-medium text-slate-800 truncate" title={selectedItem.ItemName}>
                {selectedItem.ItemName}
              </span>
              {showStock && (
                <span
                  className={`text-[10px] font-mono px-1 rounded ml-auto shrink-0 ${
                    selectedItem.CurrentStock <= 5
                      ? 'bg-amber-100 text-amber-800 font-bold'
                      : 'text-slate-500'
                  }`}
                >
                  Qty: {selectedItem.CurrentStock}
                </span>
              )}
            </div>
          ) : (
            <span className="text-slate-400 italic truncate">{placeholder}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-1">
          {clearable && (selectedItem || (!isAllSelected && value)) && (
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
                placeholder="Search Item Code, Barcode, or Item Name..."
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
                      <div className="text-[10px] text-slate-500">Show all {items.length} items catalog</div>
                    </div>
                  </div>
                  {isAllSelected && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                </div>
              )}
              {filteredItems.length === 0 ? (
                <div className="p-4 text-center text-slate-400 space-y-1">
                  <Package className="w-6 h-6 mx-auto text-slate-300" />
                  <p className="font-medium text-xs">No matching products found</p>
                  <p className="text-[10px] text-slate-400">Search by SKU code, name, or barcode</p>
                </div>
              ) : (
                filteredItems.map((item, idx) => {
                  const isSelected = item.ItemCode === value;
                  const isHighlighted = idx === highlightedIndex;
                  const rate = rateType === 'sale' ? item.SaleRate : item.PurchaseRate;

                  return (
                    <div
                      key={item.ItemCode}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(item)}
                      className={`p-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        isHighlighted ? 'bg-indigo-50/80 text-indigo-950' : 'hover:bg-slate-50 text-slate-700'
                      } ${isSelected ? 'font-semibold' : ''}`}
                    >
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200 shrink-0">
                          {item.ItemCode}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-slate-900 font-semibold truncate leading-tight">
                            {item.ItemName}
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                            {item.BRANDID && <span>Brand: {item.BRANDID} •</span>}
                            <span>{item.category || 'General'}</span>
                            <span>• Unit: {item.MeasuringUnit}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono font-bold text-slate-900 text-[11px]">
                          {erpStorage.formatMoney(rate)}
                        </div>
                        <div className="flex items-center justify-end gap-1 text-[10px]">
                          <span
                            className={`font-mono font-medium ${
                              item.CurrentStock <= 5 ? 'text-rose-600 font-bold' : 'text-slate-500'
                            }`}
                          >
                            Stock: {item.CurrentStock}
                          </span>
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
              <span>{filteredItems.length} products available</span>
              <span>Use ↑↓ to navigate, Enter to select</span>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
