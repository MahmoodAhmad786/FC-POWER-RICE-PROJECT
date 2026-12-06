import React, { useState, useMemo } from 'react';
import {
  Layers,
  Tags,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  Package,
  Sliders,
  DollarSign,
  Building,
  Check,
  X,
  Filter,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { ItemCategory, Brand } from '../../types/erp';
import { MasterEntityTabsHeader } from './MasterEntityTabsHeader';

interface CategoryBrandViewProps {
  state: ERPState;
  onNavigate?: (tab: string) => void;
}

export const CategoryBrandView: React.FC<CategoryBrandViewProps> = ({ state, onNavigate }) => {
  const [activeTab, setActiveTab] = useState<'categories' | 'brands'>('categories');
  const [searchTerm, setSearchTerm] = useState('');

  // Selected filter for preview items
  const [selectedFilterCategory, setSelectedFilterCategory] = useState<string | null>(null);
  const [selectedFilterBrand, setSelectedFilterBrand] = useState<string | null>(null);

  // Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ItemCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState<{ CATEGORYID: number; DESCRIPTION: string; STATUS: '1' | '0' }>({
    CATEGORYID: 101,
    DESCRIPTION: '',
    STATUS: '1',
  });

  // Brand Modal State
  const [isBrandModalOpen, setIsBrandModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
  const [brandForm, setBrandForm] = useState<{ BRANDID: string; DESCRIPTION: string; STATUS: '1' | '0' }>({
    BRANDID: '',
    DESCRIPTION: '',
    STATUS: '1',
  });

  // Calculate items count map
  const categoryItemCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    state.items.forEach((item) => {
      const cat = item.category || 'Uncategorized';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [state.items]);

  const brandItemCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    state.items.forEach((item) => {
      const br = item.BRANDID || 'Unassigned';
      counts[br] = (counts[br] || 0) + 1;
    });
    return counts;
  }, [state.items]);

  // Filtered categories
  const filteredCategories = useMemo(() => {
    return state.categories.filter((c) =>
      c.DESCRIPTION.toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(c.CATEGORYID).includes(searchTerm)
    );
  }, [state.categories, searchTerm]);

  // Filtered brands
  const filteredBrands = useMemo(() => {
    return state.brands.filter((b) =>
      b.DESCRIPTION.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.BRANDID.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [state.brands, searchTerm]);

  // Open add category
  const handleOpenAddCategory = () => {
    const maxId = state.categories.reduce((max, c) => Math.max(max, c.CATEGORYID || 100), 100);
    setEditingCategory(null);
    setCategoryForm({
      CATEGORYID: maxId + 1,
      DESCRIPTION: '',
      STATUS: '1',
    });
    setIsCategoryModalOpen(true);
  };

  const handleOpenEditCategory = (c: ItemCategory) => {
    setEditingCategory(c);
    setCategoryForm({ ...c });
    setIsCategoryModalOpen(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.DESCRIPTION.trim()) {
      alert('Please enter category description');
      return;
    }
    erpStorage.saveCategory(categoryForm);
    setIsCategoryModalOpen(false);
  };

  const handleDeleteCategory = (catId: number, desc: string) => {
    const count = categoryItemCounts[desc] || 0;
    if (count > 0) {
      if (!confirm(`Warning: ${count} SKUs are currently assigned to this category. Delete anyway?`)) {
        return;
      }
    } else {
      if (!confirm(`Are you sure you want to delete category "${desc}"?`)) return;
    }
    erpStorage.deleteCategory(catId);
    if (selectedFilterCategory === desc) setSelectedFilterCategory(null);
  };

  // Open add brand
  const handleOpenAddBrand = () => {
    const nextSeq = state.brands.length + 1;
    setEditingBrand(null);
    setBrandForm({
      BRANDID: `BR-${String(nextSeq).padStart(2, '0')}`,
      DESCRIPTION: '',
      STATUS: '1',
    });
    setIsBrandModalOpen(true);
  };

  const handleOpenEditBrand = (b: Brand) => {
    setEditingBrand(b);
    setBrandForm({ ...b });
    setIsBrandModalOpen(true);
  };

  const handleSaveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandForm.DESCRIPTION.trim() || !brandForm.BRANDID.trim()) {
      alert('Please enter Brand ID and Brand Name');
      return;
    }
    erpStorage.saveBrand(brandForm);
    setIsBrandModalOpen(false);
  };

  const handleDeleteBrand = (brandId: string, desc: string) => {
    const count = brandItemCounts[brandId] || 0;
    if (count > 0) {
      if (!confirm(`Warning: ${count} SKUs are currently linked to brand "${desc}". Delete anyway?`)) {
        return;
      }
    } else {
      if (!confirm(`Are you sure you want to delete brand "${desc}"?`)) return;
    }
    erpStorage.deleteBrand(brandId);
    if (selectedFilterBrand === brandId) setSelectedFilterBrand(null);
  };

  // Linked preview items
  const previewItems = useMemo(() => {
    if (activeTab === 'categories' && selectedFilterCategory) {
      return state.items.filter((i) => i.category === selectedFilterCategory);
    }
    if (activeTab === 'brands' && selectedFilterBrand) {
      return state.items.filter((i) => i.BRANDID === selectedFilterBrand);
    }
    return [];
  }, [state.items, activeTab, selectedFilterCategory, selectedFilterBrand]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Master Entities Directory Header (Separate Identity in List) */}
      <MasterEntityTabsHeader
        currentTab="category_brand"
        state={state}
        onNavigate={onNavigate}
      />

      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-sky-100 text-sky-800 border border-sky-200">
              [CAT]
            </span>
            <div className="p-1.5 rounded-lg bg-sky-50 text-sky-700">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Category & Brand Master (saller.itemcategory & Brand)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Item taxonomic classifications, brand designations, and catalog grouping hierarchies
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 text-[11px] block">Total Categories</span>
          <span className="text-xl font-extrabold text-blue-700">{state.categories.length}</span>
          <span className="text-[10px] text-slate-400 block mt-0.5">Active Classifications</span>
        </div>
        <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 text-[11px] block">Total Brands</span>
          <span className="text-xl font-extrabold text-indigo-700">{state.brands.length}</span>
          <span className="text-[10px] text-slate-400 block mt-0.5">Manufacturers & Labels</span>
        </div>
        <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 text-[11px] block">Classified Catalog SKUs</span>
          <span className="text-xl font-extrabold text-emerald-700">
            {state.items.filter((i) => i.category && i.category !== 'Uncategorized').length}
          </span>
          <span className="text-[10px] text-slate-400 block mt-0.5">of {state.items.length} total items</span>
        </div>
        <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
          <span className="text-slate-500 text-[11px] block">Unassigned Items</span>
          <span className="text-xl font-extrabold text-amber-600">
            {state.items.filter((i) => !i.BRANDID || i.BRANDID === 'BR-00').length}
          </span>
          <span className="text-[10px] text-slate-400 block mt-0.5">Awaiting Brand Link</span>
        </div>
      </div>

      {/* Navigation Sub-Tabs and Action Controls */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Toggle between Categories and Brands */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
          <button
            onClick={() => {
              setActiveTab('categories');
              setSearchTerm('');
            }}
            className={`px-4 py-1.5 rounded-lg font-bold flex items-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'categories'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Tags className="w-3.5 h-3.5" />
            <span>Categories ({state.categories.length})</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('brands');
              setSearchTerm('');
            }}
            className={`px-4 py-1.5 rounded-lg font-bold flex items-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'brands'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            <span>Brands & Labels ({state.brands.length})</span>
          </button>
        </div>

        {/* Search & Add button */}
        <div className="flex items-center gap-2.5">
          <div className="relative min-w-[200px] sm:min-w-[260px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder={activeTab === 'categories' ? 'Search categories...' : 'Search brands...'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:ring-1 focus:ring-blue-500 outline-none"
            />
          </div>

          {activeTab === 'categories' ? (
            <button
              onClick={handleOpenAddCategory}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Category</span>
            </button>
          ) : (
            <button
              onClick={handleOpenAddBrand}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Brand</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content Pane */}
      {activeTab === 'categories' ? (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
                  Product Category Master (saller.itemcategory)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Select a category to view all linked catalog items
                </p>
              </div>
              <span className="text-xs text-slate-500 font-medium">
                {filteredCategories.length} categories listed
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/70 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-4 py-2.5 w-24">ID</th>
                    <th className="px-4 py-2.5">Category Name / Description</th>
                    <th className="px-4 py-2.5 text-center w-28">Status</th>
                    <th className="px-4 py-2.5 text-right w-36">Linked SKUs</th>
                    <th className="px-4 py-2.5 text-center w-36">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCategories.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        No categories found matching "{searchTerm}"
                      </td>
                    </tr>
                  ) : (
                    filteredCategories.map((cat) => {
                      const itemCount = categoryItemCounts[cat.DESCRIPTION] || 0;
                      const isSelected = selectedFilterCategory === cat.DESCRIPTION;

                      return (
                        <tr
                          key={cat.CATEGORYID}
                          className={`hover:bg-slate-50 transition-colors cursor-pointer ${
                            isSelected ? 'bg-blue-50/60 font-semibold' : ''
                          }`}
                          onClick={() => {
                            setSelectedFilterCategory(isSelected ? null : cat.DESCRIPTION);
                          }}
                        >
                          <td className="px-4 py-2.5 font-mono text-slate-600 font-bold">
                            #{cat.CATEGORYID}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900">{cat.DESCRIPTION}</span>
                              {isSelected && (
                                <span className="px-1.5 py-0.5 text-[10px] bg-blue-100 text-blue-800 rounded font-bold">
                                  Filtering Items
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            {cat.STATUS === '1' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                <CheckCircle className="w-3 h-3" />
                                <span>Active</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                                <XCircle className="w-3 h-3" />
                                <span>Inactive</span>
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-700">
                            {itemCount} items
                          </td>
                          <td
                            className="px-4 py-2.5 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleOpenEditCategory(cat)}
                                className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                                title="Edit Category"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteCategory(cat.CATEGORYID, cat.DESCRIPTION)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                title="Delete Category"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Linked Items Preview */}
          {selectedFilterCategory && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-blue-600" />
                  <span className="font-bold text-xs text-slate-900">
                    Items in Category: <span className="text-blue-700">{selectedFilterCategory}</span>
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono">
                    {previewItems.length} SKUs
                  </span>
                </div>
                <button
                  onClick={() => setSelectedFilterCategory(null)}
                  className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  Clear Filter
                </button>
              </div>

              {previewItems.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">
                  No items assigned to this category yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
                  {previewItems.map((item) => (
                    <div
                      key={item.ItemCode}
                      className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-slate-700">{item.ItemCode}</span>
                        <span className="font-mono text-emerald-700 font-bold">
                          {erpStorage.formatMoney(item.SaleRate)}
                        </span>
                      </div>
                      <div className="font-medium text-slate-900 truncate">{item.ItemName}</div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                        <span>Stock: {item.CurrentStock} {item.MeasuringUnit}</span>
                        <span className="font-mono">{item.BRANDID}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Brands Tab Pane */
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
                  Brand & Manufacturer Master (saller.Brand)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Select a brand to view all linked catalog items
                </p>
              </div>
              <span className="text-xs text-slate-500 font-medium">
                {filteredBrands.length} brands listed
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/70 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-4 py-2.5 w-28">Brand Code</th>
                    <th className="px-4 py-2.5">Brand / Manufacturer Name</th>
                    <th className="px-4 py-2.5 text-center w-28">Status</th>
                    <th className="px-4 py-2.5 text-right w-36">Linked SKUs</th>
                    <th className="px-4 py-2.5 text-center w-36">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBrands.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        No brands found matching "{searchTerm}"
                      </td>
                    </tr>
                  ) : (
                    filteredBrands.map((brand) => {
                      const itemCount = brandItemCounts[brand.BRANDID] || 0;
                      const isSelected = selectedFilterBrand === brand.BRANDID;

                      return (
                        <tr
                          key={brand.BRANDID}
                          className={`hover:bg-slate-50 transition-colors cursor-pointer ${
                            isSelected ? 'bg-indigo-50/60 font-semibold' : ''
                          }`}
                          onClick={() => {
                            setSelectedFilterBrand(isSelected ? null : brand.BRANDID);
                          }}
                        >
                          <td className="px-4 py-2.5 font-mono text-indigo-700 font-bold">
                            {brand.BRANDID}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900">{brand.DESCRIPTION}</span>
                              {isSelected && (
                                <span className="px-1.5 py-0.5 text-[10px] bg-indigo-100 text-indigo-800 rounded font-bold">
                                  Filtering Items
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            {brand.STATUS === '1' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                <CheckCircle className="w-3 h-3" />
                                <span>Active</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                                <XCircle className="w-3 h-3" />
                                <span>Inactive</span>
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-700">
                            {itemCount} items
                          </td>
                          <td
                            className="px-4 py-2.5 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleOpenEditBrand(brand)}
                                className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer"
                                title="Edit Brand"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteBrand(brand.BRANDID, brand.DESCRIPTION)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                title="Delete Brand"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Linked Items Preview */}
          {selectedFilterBrand && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-indigo-600" />
                  <span className="font-bold text-xs text-slate-900">
                    Items Linked to Brand: <span className="text-indigo-700">{selectedFilterBrand}</span>
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono">
                    {previewItems.length} SKUs
                  </span>
                </div>
                <button
                  onClick={() => setSelectedFilterBrand(null)}
                  className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  Clear Filter
                </button>
              </div>

              {previewItems.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">
                  No items assigned to this brand yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
                  {previewItems.map((item) => (
                    <div
                      key={item.ItemCode}
                      className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-slate-700">{item.ItemCode}</span>
                        <span className="font-mono text-emerald-700 font-bold">
                          {erpStorage.formatMoney(item.SaleRate)}
                        </span>
                      </div>
                      <div className="font-medium text-slate-900 truncate">{item.ItemName}</div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                        <span>Stock: {item.CurrentStock} {item.MeasuringUnit}</span>
                        <span className="font-mono text-slate-600">{item.category}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Category Add/Edit Modal */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md p-5 text-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                {editingCategory ? 'Edit Product Category' : 'Create New Category'}
              </h3>
              <button
                onClick={() => setIsCategoryModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category ID (Numeric)</label>
                <input
                  type="number"
                  disabled={!!editingCategory}
                  value={categoryForm.CATEGORYID}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, CATEGORYID: parseInt(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono outline-none disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category Name / Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Beverages, Tech Accessories, Household..."
                  value={categoryForm.DESCRIPTION}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, DESCRIPTION: e.target.value })
                  }
                  className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={categoryForm.STATUS}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, STATUS: e.target.value as '1' | '0' })
                  }
                  className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none bg-white font-medium"
                >
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold shadow-xs cursor-pointer"
                >
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Brand Add/Edit Modal */}
      {isBrandModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md p-5 text-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                {editingBrand ? 'Edit Brand Information' : 'Create New Brand'}
              </h3>
              <button
                onClick={() => setIsBrandModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBrand} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Brand Code (e.g. BR-01)</label>
                <input
                  type="text"
                  required
                  disabled={!!editingBrand}
                  value={brandForm.BRANDID}
                  onChange={(e) => setBrandForm({ ...brandForm, BRANDID: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono outline-none disabled:bg-slate-100 uppercase"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Brand Name / Manufacturer</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Samsung, Nestle, Unilever..."
                  value={brandForm.DESCRIPTION}
                  onChange={(e) => setBrandForm({ ...brandForm, DESCRIPTION: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={brandForm.STATUS}
                  onChange={(e) =>
                    setBrandForm({ ...brandForm, STATUS: e.target.value as '1' | '0' })
                  }
                  className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none bg-white font-medium"
                >
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsBrandModalOpen(false)}
                  className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold shadow-xs cursor-pointer"
                >
                  Save Brand
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
