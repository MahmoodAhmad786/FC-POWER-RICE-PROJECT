import React, { useState } from 'react';
import {
  Package,
  Plus,
  Search,
  Filter,
  BarChart2,
  Tag,
  Warehouse,
  CheckCircle,
  X,
  AlertTriangle,
  Layers,
  Barcode,
} from 'lucide-react';
import { ItemInformation } from '../../types/erp';
import { erpStorage, ERPState } from '../../services/storageService';
import { MasterEntityTabsHeader } from './MasterEntityTabsHeader';

interface ProductMasterProps {
  state: ERPState;
  onNavigate?: (tab: string) => void;
}

export const ProductMasterView: React.FC<ProductMasterProps> = ({ state, onNavigate }) => {
  const curSymbol = state.company?.CurrencySymbol || erpStorage.getCurrencySymbol();
  const isTaxEnabled = state.company?.TaxEnabled !== false;
  const companyTaxRate = state.company?.DefaultTaxRate ?? 17;
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedLocation, setSelectedLocation] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemInformation | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [formData, setFormData] = useState<Partial<ItemInformation>>({
    ItemCode: '',
    ItemName: '',
    MeasuringUnit: 'PCS',
    PackingQuantity: 1,
    PurchaseRate: 0,
    SaleRate: 0,
    OpeningStock: 0,
    CurrentStock: 0,
    ReorderLevel: 5,
    Status: '1',
    taxable: 'Y',
    taxRate: companyTaxRate,
    category: state.categories[0]?.DESCRIPTION || 'General',
    LocationID: state.locations[0]?.LOCATIONID || 'WH-01',
    BRANDID: state.brands[0]?.BRANDID || 'BR-01',
    InventoryCode: state.productControl.InventoryAccountCode,
  });

  const filteredItems = state.items.filter((item) => {
    const matchesSearch =
      item.ItemCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.ItemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.category && item.category.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCategory =
      selectedCategory === 'ALL' || item.category === selectedCategory;

    const matchesLocation =
      selectedLocation === 'ALL' || item.LocationID === selectedLocation;

    return matchesSearch && matchesCategory && matchesLocation;
  });

  const handleOpenAdd = () => {
    setEditingItem(null);
    setModalError(null);
    const nextItemCode = `ITM-00${state.items.length + 1}`;
    setFormData({
      ItemCode: nextItemCode,
      ItemName: '',
      MeasuringUnit: 'PCS',
      PackingQuantity: 1,
      PurchaseRate: 10,
      SaleRate: 15,
      OpeningStock: 20,
      CurrentStock: 20,
      ReorderLevel: 5,
      Status: '1',
      taxable: isTaxEnabled ? 'Y' : 'N',
      taxRate: isTaxEnabled ? companyTaxRate : 0,
      category: state.categories[0]?.DESCRIPTION || 'Smartphones & Tech',
      LocationID: state.locations[0]?.LOCATIONID || 'WH-01',
      BRANDID: state.brands[0]?.BRANDID || 'BR-01',
      InventoryCode: state.productControl.InventoryAccountCode,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: ItemInformation) => {
    setEditingItem(item);
    setModalError(null);
    setFormData({ ...item });
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!formData.ItemCode || !formData.ItemName) {
      setModalError('Please enter Item Code and Item Name.');
      return;
    }

    const purRate = Number(formData.PurchaseRate) || 0;
    const saleRate = Number(formData.SaleRate) || 0;
    if (saleRate < purRate) {
      setModalError(
        `Sale Rate (${curSymbol} ${saleRate.toLocaleString()}) cannot be less than Purchase Rate (${curSymbol} ${purRate.toLocaleString()}).`
      );
      return;
    }

    const itemToSave: ItemInformation = {
      ItemCode: formData.ItemCode,
      ItemName: formData.ItemName,
      ItemType: 'R',
      MeasuringUnit: formData.MeasuringUnit || 'PCS',
      PackingQuantity: Number(formData.PackingQuantity) || 1,
      PurchaseRate: purRate,
      SaleRate: saleRate,
      OpeningStock: Number(formData.OpeningStock) || 0,
      CurrentStock: Number(formData.CurrentStock) || 0,
      ReorderLevel: Number(formData.ReorderLevel) || 0,
      Status: '1',
      taxable: formData.taxable || 'Y',
      taxRate: Number(formData.taxRate) || 0,
      category: formData.category,
      LocationID: formData.LocationID,
      BRANDID: formData.BRANDID,
      InventoryCode: formData.InventoryCode || state.productControl.InventoryAccountCode,
      InventoryAccountName: state.productControl.inventroyaccountname,
    };

    erpStorage.saveItem(itemToSave);
    setIsModalOpen(false);
  };

  // Stock valuation for this view
  const totalValuation = state.items.reduce(
    (sum, i) => sum + i.CurrentStock * i.PurchaseRate,
    0
  );

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Master Entities Directory Header (Separate Identity in List) */}
      <MasterEntityTabsHeader
        currentTab="product_master"
        state={state}
        onNavigate={onNavigate}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              [ITEM]
            </span>
            <Package className="w-5 h-5 text-emerald-600" />
            <h1 className="text-lg font-bold text-slate-900">
              Product & Item Master (saller.ItemInformation)
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            SQL Anywhere 11 Stock Catalog with Warehouses, Brands, Categories, and Real-Time Perpetual Inventory
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:flex flex-col text-right">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Stock Value</span>
            <span className="text-sm font-bold text-slate-900">
              {erpStorage.formatMoney(totalValuation)}
            </span>
          </div>
          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Product Item</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search SKU barcode, product name, or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="border border-slate-300 rounded px-2 py-1 bg-white text-xs outline-none"
            >
              <option value="ALL">All Categories</option>
              {state.categories.map((c) => (
                <option key={c.CATEGORYID} value={c.DESCRIPTION}>
                  {c.DESCRIPTION}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Warehouse:</span>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="border border-slate-300 rounded px-2 py-1 bg-white text-xs outline-none"
            >
              <option value="ALL">All Warehouses</option>
              {state.locations.map((l) => (
                <option key={l.LOCATIONID} value={l.LOCATIONID}>
                  {l.LOCATIONID} - {l.DESCRIPTION}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Product Items Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-3.5 py-2.5">Item Code / SKU</th>
                <th className="px-3.5 py-2.5">Item Description</th>
                <th className="px-3.5 py-2.5">Category</th>
                <th className="px-3.5 py-2.5">Warehouse</th>
                <th className="px-3.5 py-2.5 text-right">Cost Rate ({curSymbol})</th>
                <th className="px-3.5 py-2.5 text-right">Retail Rate ({curSymbol})</th>
                <th className="px-3.5 py-2.5 text-right">Stock Qty</th>
                <th className="px-3.5 py-2.5 text-right">Stock Value ({curSymbol})</th>
                {isTaxEnabled && <th className="px-3.5 py-2.5 text-center">Tax %</th>}
                <th className="px-3.5 py-2.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((item) => {
                const isLow = item.ReorderLevel && item.CurrentStock <= item.ReorderLevel;
                const lineVal = item.CurrentStock * item.PurchaseRate;

                return (
                  <tr key={item.ItemCode} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3.5 py-2.5 font-mono font-bold text-slate-800">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                        {item.ItemCode}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                      <div>{item.ItemName}</div>
                      <div className="text-[10px] text-slate-400 font-normal">
                        Unit: {item.MeasuringUnit} • Brand: {item.BRANDID || 'N/A'}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{item.category || '-'}</td>
                    <td className="px-3.5 py-2.5">
                      <span className="font-mono text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                        {item.LocationID}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-600">
                      {erpStorage.formatMoney(item.PurchaseRate)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-emerald-800">
                      {erpStorage.formatMoney(item.SaleRate)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono">
                      <span
                        className={`inline-block px-2 py-0.5 rounded font-bold ${
                          isLow
                            ? 'bg-rose-100 text-rose-700 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {item.CurrentStock} {item.MeasuringUnit}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-900">
                      {erpStorage.formatMoney(lineVal)}
                    </td>
                    {isTaxEnabled && (
                      <td className="px-3.5 py-2.5 text-center">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            item.taxable === 'Y'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {item.taxable === 'Y' ? `${item.taxRate ?? companyTaxRate}%` : 'Zero'}
                        </span>
                      </td>
                    )}
                    <td className="px-3.5 py-2.5 text-center">
                      <button
                        onClick={() => handleOpenEdit(item)}
                        className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-emerald-400" />
                <h3 className="font-bold text-sm">
                  {editingItem ? 'Edit Product Item' : 'New Inventory Item (saller.ItemInformation)'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Item Code / SKU *</label>
                  <input
                    type="text"
                    required
                    value={formData.ItemCode}
                    onChange={(e) => setFormData({ ...formData, ItemCode: e.target.value })}
                    placeholder="e.g. ITM-008"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono focus:border-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Measuring Unit</label>
                  <select
                    value={formData.MeasuringUnit}
                    onChange={(e) => setFormData({ ...formData, MeasuringUnit: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white outline-none"
                  >
                    <option value="PCS">PCS (Pieces)</option>
                    <option value="BOX">BOX (Carton)</option>
                    <option value="KG">KG (Kilograms)</option>
                    <option value="LTR">LTR (Liters)</option>
                    <option value="MTR">MTR (Meters)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Item Description / Product Name *</label>
                <input
                  type="text"
                  required
                  value={formData.ItemName}
                  onChange={(e) => setFormData({ ...formData, ItemName: e.target.value })}
                  placeholder="e.g. Sony Bravia 55-inch 4K LED TV"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white outline-none text-xs"
                  >
                    {state.categories.map((c) => (
                      <option key={c.CATEGORYID} value={c.DESCRIPTION}>
                        {c.DESCRIPTION}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Warehouse Location</label>
                  <select
                    value={formData.LocationID}
                    onChange={(e) => setFormData({ ...formData, LocationID: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white outline-none text-xs"
                  >
                    {state.locations.map((l) => (
                      <option key={l.LOCATIONID} value={l.LOCATIONID}>
                        {l.LOCATIONID} ({l.DESCRIPTION})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Brand</label>
                  <select
                    value={formData.BRANDID}
                    onChange={(e) => setFormData({ ...formData, BRANDID: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white outline-none text-xs"
                  >
                    {state.brands.map((b) => (
                      <option key={b.BRANDID} value={b.BRANDID}>
                        {b.DESCRIPTION}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Purchase / Cost Rate ({curSymbol})</label>
                  <div className="relative flex items-center">
                    <span className="absolute left-2.5 text-xs font-bold text-slate-500 pointer-events-none select-none font-mono">
                      {curSymbol}
                    </span>
                    <input
                      type="number"
                      step="any"
                      value={formData.PurchaseRate}
                      onChange={(e) =>
                        setFormData({ ...formData, PurchaseRate: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded font-mono outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Retail Sale Rate ({curSymbol})</label>
                  <div className="relative flex items-center">
                    <span className="absolute left-2.5 text-xs font-bold text-slate-500 pointer-events-none select-none font-mono">
                      {curSymbol}
                    </span>
                    <input
                      type="number"
                      step="any"
                      value={formData.SaleRate}
                      onChange={(e) => {
                        setModalError(null);
                        setFormData({ ...formData, SaleRate: parseFloat(e.target.value) || 0 });
                      }}
                      className={`w-full pl-9 pr-3 py-1.5 border rounded font-bold font-mono outline-none ${
                        (Number(formData.SaleRate) || 0) < (Number(formData.PurchaseRate) || 0)
                          ? 'border-rose-500 text-rose-700 bg-rose-50'
                          : 'border-slate-300 text-emerald-800'
                      }`}
                    />
                  </div>
                  {(Number(formData.SaleRate) || 0) < (Number(formData.PurchaseRate) || 0) && (
                    <p className="text-[10px] text-rose-600 font-semibold mt-0.5">
                      Sale Rate must be ≥ Purchase Rate
                    </p>
                  )}
                </div>
              </div>
              {modalError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Current Stock Qty</label>
                  <input
                    type="number"
                    value={formData.CurrentStock}
                    onChange={(e) =>
                      setFormData({ ...formData, CurrentStock: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reorder Threshold</label>
                  <input
                    type="number"
                    value={formData.ReorderLevel}
                    onChange={(e) =>
                      setFormData({ ...formData, ReorderLevel: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
                  />
                </div>
                {isTaxEnabled && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Sales Tax Rate (%)</label>
                    <input
                      type="number"
                      value={formData.taxRate}
                      onChange={(e) =>
                        setFormData({ ...formData, taxRate: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-semibold shadow-xs cursor-pointer"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
