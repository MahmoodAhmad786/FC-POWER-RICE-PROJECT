import React from 'react';
import { Sliders, Package, Tag, Layers, ChevronRight, Sparkles } from 'lucide-react';
import { ERPState } from '../../services/storageService';

export type MasterTabId = 'masters' | 'product_master' | 'price_policy' | 'category_brand';

interface MasterEntityTabsHeaderProps {
  currentTab: MasterTabId;
  state: ERPState;
  onNavigate?: (tab: string) => void;
}

export const MasterEntityTabsHeader: React.FC<MasterEntityTabsHeaderProps> = ({
  currentTab,
  state,
  onNavigate,
}) => {
  if (!onNavigate) return null;

  const masterEntities = [
    {
      id: 'masters' as MasterTabId,
      code: 'CFG',
      title: 'Master Forms & Configuration',
      shortTitle: 'System Config',
      description: 'Vouchers, Warehouses, Fiscal Years, SMS',
      icon: Sliders,
      badge: 'System Core',
      count: '6 Masters',
      activeColor: 'text-indigo-700 bg-indigo-50 border-indigo-600',
      tagColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      iconBg: 'bg-indigo-600 text-white',
    },
    {
      id: 'product_master' as MasterTabId,
      code: 'ITEM',
      title: 'Product & Item Master',
      shortTitle: 'Product Master',
      description: 'SKU Catalog, Stock & Sale Rates',
      icon: Package,
      badge: `${state.items.length} SKUs`,
      count: `${state.items.length} Products`,
      activeColor: 'text-emerald-700 bg-emerald-50 border-emerald-600',
      tagColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      iconBg: 'bg-emerald-600 text-white',
    },
    {
      id: 'price_policy' as MasterTabId,
      code: 'PRC',
      title: 'Price Policy Management',
      shortTitle: 'Price Policy',
      description: 'Wholesale & Retail Margin Rules',
      icon: Tag,
      badge: `${state.pricePolicies.length} Policies`,
      count: `${state.pricePolicies.length} Policies`,
      activeColor: 'text-purple-700 bg-purple-50 border-purple-600',
      tagColor: 'bg-purple-100 text-purple-800 border-purple-200',
      iconBg: 'bg-purple-600 text-white',
    },
    {
      id: 'category_brand' as MasterTabId,
      code: 'CAT',
      title: 'Category & Brand Master',
      shortTitle: 'Category & Brand',
      description: 'Hierarchy, Brands & Groupings',
      icon: Layers,
      badge: `${state.categories.length} / ${state.brands.length}`,
      count: `${state.categories.length} Cats • ${state.brands.length} Brands`,
      activeColor: 'text-sky-700 bg-sky-50 border-sky-600',
      tagColor: 'bg-sky-100 text-sky-800 border-sky-200',
      iconBg: 'bg-sky-600 text-white',
    },
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-2.5 shadow-2xs space-y-2">
      <div className="flex items-center justify-between px-1.5 pt-0.5 pb-1">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono">
            ERP Master Entities (MDM)
          </span>
          <span className="text-slate-300">|</span>
          <span className="text-xs text-slate-500 hidden sm:inline">
            Distinct Top-Level Master Data Registries
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
          <Sparkles className="w-3 h-3 text-amber-500" />
          <span>Independent Master Entities</span>
        </div>
      </div>

      {/* Grid of Master Entities with Separate Identity */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {masterEntities.map((entity) => {
          const Icon = entity.icon;
          const isActive = currentTab === entity.id;

          return (
            <button
              key={entity.id}
              onClick={() => onNavigate(entity.id)}
              className={`
                p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 relative overflow-hidden group
                ${
                  isActive
                    ? `${entity.activeColor} shadow-xs ring-1 ring-slate-300/50`
                    : 'bg-slate-50/80 hover:bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }
              `}
            >
              {/* Top Row: Icon + Code Pill + Status Indicator */}
              <div className="flex items-center justify-between gap-1.5 w-full">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 shadow-2xs ${
                      isActive ? entity.iconBg : 'bg-slate-200 text-slate-600 group-hover:bg-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border shrink-0 ${
                      isActive
                        ? entity.tagColor
                        : 'bg-slate-100 text-slate-600 border-slate-200 group-hover:bg-slate-200/80'
                    }`}
                  >
                    {entity.code}
                  </span>
                </div>

                <span
                  className={`px-1.5 py-0.5 text-[9px] font-mono font-semibold rounded shrink-0 ${
                    isActive
                      ? entity.tagColor
                      : 'bg-slate-200 text-slate-600 group-hover:bg-slate-300'
                  }`}
                >
                  {entity.badge}
                </span>
              </div>

              {/* Title & Description */}
              <div className="min-w-0 mt-0.5">
                <h4
                  className={`text-xs font-bold truncate leading-tight ${
                    isActive ? 'text-slate-900' : 'text-slate-800'
                  }`}
                >
                  {entity.title}
                </h4>
                <p className="text-[10px] text-slate-500 truncate mt-0.5">{entity.description}</p>
              </div>

              {/* Active Indicator Bar */}
              {isActive && (
                <div
                  className={`h-0.5 w-full rounded-full ${
                    entity.id === 'masters'
                      ? 'bg-indigo-600'
                      : entity.id === 'product_master'
                      ? 'bg-emerald-600'
                      : entity.id === 'price_policy'
                      ? 'bg-purple-600'
                      : 'bg-sky-600'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
