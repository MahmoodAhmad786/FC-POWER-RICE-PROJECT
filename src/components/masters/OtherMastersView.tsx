import React, { useState } from 'react';
import {
  FileCode,
  Warehouse,
  Tags,
  Briefcase,
  Calendar,
  Building,
  DollarSign,
  MessageSquare,
  Plus,
  Edit2,
  CheckCircle,
  Hash,
  ArrowRight,
  ExternalLink,
  Layers,
  Tag,
  Database,
  Download,
  ShieldCheck,
  Archive,
  Terminal,
  Copy,
  Check,
} from 'lucide-react';
import { erpStorage, ERPState } from '../../services/storageService';
import { VoucherTypeConfig, Location, ItemCategory, CostCentre, FiscalYear, MessageTemplate } from '../../types/erp';
import { MasterEntityTabsHeader } from './MasterEntityTabsHeader';
import {
  generateSqlAnywhereDataDump,
  generateJsonBackup,
  downloadLocalBackupFile,
} from '../../services/databaseBackupService';

interface OtherMastersProps {
  state: ERPState;
  onNavigate?: (tab: string) => void;
}

export const OtherMastersView: React.FC<OtherMastersProps> = ({ state, onNavigate }) => {
  const [activeSubTab, setActiveSubTab] = useState<
    'vouchertype' | 'warehouses' | 'categories' | 'costcenters' | 'fiscalyears' | 'company' | 'pricepolicy' | 'messages' | 'backup'
  >('vouchertype');

  // Editing state for voucher type
  const [editingVoucherType, setEditingVoucherType] = useState<VoucherTypeConfig | null>(null);
  const [voucherPrefix, setVoucherPrefix] = useState('');
  const [voucherNextSeq, setVoucherNextSeq] = useState(1);
  const [voucherFormat, setVoucherFormat] = useState('');

  const handleStartEditVoucher = (vt: VoucherTypeConfig) => {
    setEditingVoucherType(vt);
    setVoucherPrefix(vt.prefix);
    setVoucherNextSeq(vt.nextSeq);
    setVoucherFormat(vt.format || '{PREFIX}{SEQ4}');
  };

  const handleSaveVoucherType = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVoucherType) return;
    const updated: VoucherTypeConfig = {
      ...editingVoucherType,
      prefix: voucherPrefix,
      nextSeq: Number(voucherNextSeq),
      format: voucherFormat,
    };
    erpStorage.saveVoucherType(updated);
    setEditingVoucherType(null);
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4">
      {/* Master Entities Directory Header (Separate Identity in List) */}
      <MasterEntityTabsHeader
        currentTab="masters"
        state={state}
        onNavigate={onNavigate}
      />

      {/* Header */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
              [CFG]
            </span>
            <h1 className="text-lg font-bold text-slate-900">System Master Forms & Configuration</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            SQL Anywhere 11 Master Entities: Voucher Types, Warehouses, Fiscal Years, Cost Centers, Company, Message Services
          </p>
        </div>
      </div>

      {/* Sub-tabs Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
        <button
          onClick={() => setActiveSubTab('vouchertype')}
          className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            activeSubTab === 'vouchertype' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Voucher Types & Numbering
        </button>
        <button
          onClick={() => setActiveSubTab('warehouses')}
          className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            activeSubTab === 'warehouses' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Warehouses / Locations
        </button>
        <button
          onClick={() => setActiveSubTab('categories')}
          className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            activeSubTab === 'categories' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Categories & Brands
        </button>
        <button
          onClick={() => setActiveSubTab('costcenters')}
          className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            activeSubTab === 'costcenters' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Cost Centers
        </button>
        <button
          onClick={() => setActiveSubTab('fiscalyears')}
          className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            activeSubTab === 'fiscalyears' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Fiscal Years
        </button>
        <button
          onClick={() => setActiveSubTab('company')}
          className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            activeSubTab === 'company' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Company Information
        </button>
        <button
          onClick={() => setActiveSubTab('pricepolicy')}
          className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            activeSubTab === 'pricepolicy' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Price Policy
        </button>
        <button
          onClick={() => setActiveSubTab('messages')}
          className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            activeSubTab === 'messages' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Message Services (SMS)
        </button>
        <button
          onClick={() => setActiveSubTab('backup')}
          className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5 ${
            activeSubTab === 'backup' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Database className="w-3.5 h-3.5 text-emerald-600" />
          <span>Database Backup &amp; Security</span>
        </button>
      </div>

      {/* Sub Tab 1: Voucher Types & Numbering Patterns */}
      {activeSubTab === 'vouchertype' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-sm text-slate-900">Voucher Type & Document Numbering Engine</h2>
              <p className="text-xs text-slate-500">
                Custom prefixes and automatic sequential numbering patterns for all transactions and vouchers
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-3.5 py-2.5">Code</th>
                  <th className="px-3.5 py-2.5">Voucher Type Name</th>
                  <th className="px-3.5 py-2.5">Document Prefix</th>
                  <th className="px-3.5 py-2.5">Next Sequence</th>
                  <th className="px-3.5 py-2.5">Sample Generated No</th>
                  <th className="px-3.5 py-2.5 text-center">Status</th>
                  <th className="px-3.5 py-2.5 text-center">Configure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.voucherTypes.map((vt) => {
                  const sampleNo = erpStorage.getNextDocNo(vt.vouchertype);
                  return (
                    <tr key={vt.vouchertype} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 font-mono font-bold text-indigo-700">{vt.vouchertype}</td>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-800">{vt.vouchertypename}</td>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900 bg-slate-50/50">
                        {vt.prefix}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-700">{vt.nextSeq}</td>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-emerald-800">{sampleNo}</td>
                      <td className="px-3.5 py-2.5 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                          Active
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <button
                          onClick={() => handleStartEditVoucher(vt)}
                          className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
                        >
                          Edit Prefix
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Edit Voucher Type Modal */}
          {editingVoucherType && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md p-5 text-xs space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Configure Numbering: {editingVoucherType.vouchertypename} ({editingVoucherType.vouchertype})
                </h3>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Custom Document Prefix</label>
                  <input
                    type="text"
                    value={voucherPrefix}
                    onChange={(e) => setVoucherPrefix(e.target.value)}
                    placeholder="e.g. INV-"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Next Sequence Number</label>
                  <input
                    type="number"
                    value={voucherNextSeq}
                    onChange={(e) => setVoucherNextSeq(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono outline-none"
                  />
                </div>
                <div className="p-2.5 bg-slate-50 rounded border border-slate-200 text-[11px] text-slate-600">
                  Preview next generated code: <strong>{voucherPrefix}{String(voucherNextSeq).padStart(4, '0')}</strong>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    onClick={() => setEditingVoucherType(null)}
                    className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveVoucherType}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold shadow-xs cursor-pointer"
                  >
                    Save Numbering
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub Tab 2: Warehouses / Locations */}
      {activeSubTab === 'warehouses' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-sm text-slate-900">Warehouses / Store Locations (saller.Location)</h2>
              <p className="text-xs text-slate-500">Physical stock keeping locations and retail outlet depots</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {state.locations.map((loc) => {
              const stockInLoc = state.items
                .filter((i) => i.LocationID === loc.LOCATIONID)
                .reduce((sum, i) => sum + i.CurrentStock, 0);

              return (
                <div key={loc.LOCATIONID} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                      {loc.LOCATIONID}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      {loc.IsDefault ? 'Default Store' : 'Sub Depot'}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{loc.DESCRIPTION}</h3>
                  <div className="text-xs text-slate-500">Manager: {loc.Manager || 'Store In-charge'}</div>
                  <div className="pt-2 border-t border-slate-200 text-xs font-semibold text-slate-700">
                    Stock on hand: <span className="text-emerald-700 font-bold">{stockInLoc} units</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sub Tab 3: Categories & Brands */}
      {activeSubTab === 'categories' && (
        <div className="space-y-4">
          {/* Distinct Identity Banner */}
          <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-sky-100 text-sky-800 border border-sky-300">
                    [CAT]
                  </span>
                  <h3 className="font-bold text-sm text-sky-950">Category & Brand Master Separate Screen</h3>
                </div>
                <p className="text-xs text-sky-700 mt-0.5">
                  Full standalone console for managing SKU hierarchies, active brand registries, and direct product catalog links.
                </p>
              </div>
            </div>
            {onNavigate && (
              <button
                onClick={() => onNavigate('category_brand')}
                className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-lg shadow-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer transition-colors"
              >
                <span>Open Full Category & Brand Console</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Item Categories (saller.itemcategory)</h3>
              <div className="divide-y divide-slate-100 text-xs">
                {state.categories.map((c) => (
                  <div key={c.CATEGORYID} className="py-2 flex items-center justify-between">
                    <div>
                      <span className="font-mono text-slate-500 mr-2">ID: {c.CATEGORYID}</span>
                      <span className="font-semibold text-slate-800">{c.DESCRIPTION}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800">
                      Active
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Brands & Manufacturers (saller.Brand)</h3>
              <div className="divide-y divide-slate-100 text-xs">
                {state.brands.map((b) => (
                  <div key={b.BRANDID} className="py-2 flex items-center justify-between">
                    <div>
                      <span className="font-mono text-slate-500 mr-2">{b.BRANDID}</span>
                      <span className="font-semibold text-slate-800">{b.DESCRIPTION}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-800">
                      Active
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sub Tab 4: Cost Centers */}
      {activeSubTab === 'costcenters' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <h2 className="font-bold text-sm text-slate-900">Cost Centers (saller.COST_CENTRE)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {state.costCentres.map((cc) => (
              <div key={cc.GROUPCODE} className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                <span className="font-mono text-[10px] font-bold text-indigo-600">{cc.GROUPCODE}</span>
                <div className="font-bold text-slate-900">{cc.GROUPNAME}</div>
                <div className="text-[10px] text-emerald-700 font-medium">Posting Allowed</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub Tab 5: Fiscal Years */}
      {activeSubTab === 'fiscalyears' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <h2 className="font-bold text-sm text-slate-900">Fiscal Years (saller.Fiscalyears)</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {state.fiscalYears.map((fy) => (
              <div key={fy.year} className="py-3 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 text-sm">FY {fy.year}</span>
                  <div className="text-[11px] text-slate-500">
                    Period: {fy.startdate} to {fy.enddate}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {state.activeFiscalYear === fy.year ? (
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Current Active FY</span>
                    </span>
                  ) : (
                    <button
                      onClick={() => erpStorage.setActiveFiscalYear(fy.year)}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Set Active
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub Tab 6: Company Profile */}
      {activeSubTab === 'company' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4 text-xs">
          <h2 className="font-bold text-sm text-slate-900">Company Information (saller.CompanyInformation)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Company Trade Name</label>
              <input
                type="text"
                value={state.company.Name}
                onChange={(e) => erpStorage.saveCompany({ ...state.company, Name: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded font-semibold text-slate-900 outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sales Tax / GST / VAT Number</label>
              <input
                type="text"
                value={state.company.SaleTaxNo}
                onChange={(e) => erpStorage.saveCompany({ ...state.company, SaleTaxNo: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Store Address</label>
              <input
                type="text"
                value={state.company.Address}
                onChange={(e) => erpStorage.saveCompany({ ...state.company, Address: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">City / Region</label>
              <input
                type="text"
                value={state.company.City}
                onChange={(e) => erpStorage.saveCompany({ ...state.company, City: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Contact Phone</label>
              <input
                type="text"
                value={state.company.PhoneNo}
                onChange={(e) => erpStorage.saveCompany({ ...state.company, PhoneNo: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="text"
                value={state.company.EMail}
                onChange={(e) => erpStorage.saveCompany({ ...state.company, EMail: e.target.value })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Local Currency Sign / Symbol</label>
              <input
                type="text"
                value={state.company.CurrencySymbol || 'Rs.'}
                onChange={(e) => erpStorage.saveCompany({ ...state.company, CurrencySymbol: e.target.value })}
                placeholder="e.g. Rs., ₨, PKR, $, €"
                className="w-full px-3 py-1.5 border border-slate-300 rounded font-bold font-mono text-indigo-700 outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Default Sales Tax / GST Rate (%)</label>
              <input
                type="number"
                step="any"
                min={0}
                disabled={state.company.TaxEnabled === false}
                value={state.company.DefaultTaxRate ?? 17}
                onChange={(e) => erpStorage.saveCompany({ ...state.company, DefaultTaxRate: parseFloat(e.target.value) || 0 })}
                className={`w-full px-3 py-1.5 border rounded font-mono outline-none ${
                  state.company.TaxEnabled === false
                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    : 'border-slate-300 text-slate-900 bg-white'
                }`}
              />
            </div>
            <div className="md:col-span-2 p-3.5 rounded-lg border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-bold text-slate-900 text-xs flex items-center gap-2">
                  <span>Enable Sales Tax / GST Calculation & Reporting</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      state.company.TaxEnabled !== false
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-200 text-slate-600 border border-slate-300'
                    }`}
                  >
                    {state.company.TaxEnabled !== false ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  When enabled, Tax ({state.company.DefaultTaxRate ?? 17}%) is calculated on Sale & Purchase forms and displayed in Reports and Prints. When disabled, Tax is hidden and excluded from forms, bills, and reports.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer shrink-0 select-none">
                <input
                  type="checkbox"
                  checked={state.company.TaxEnabled !== false}
                  onChange={(e) =>
                    erpStorage.saveCompany({
                      ...state.company,
                      TaxEnabled: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                />
                <span className="font-bold text-slate-800 text-xs">
                  {state.company.TaxEnabled !== false ? 'Tax Active' : 'Tax Hidden'}
                </span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Sub Tab 7: Price Policy */}
      {activeSubTab === 'pricepolicy' && (
        <div className="space-y-4">
          {/* Distinct Identity Banner */}
          <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0">
                <Tag className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-100 text-purple-800 border border-purple-300">
                    [PRC]
                  </span>
                  <h3 className="font-bold text-sm text-purple-950">Price Policy Management Separate Screen</h3>
                </div>
                <p className="text-xs text-purple-700 mt-0.5">
                  Full standalone console for creating custom pricing tiers, bulk percentage margins, item rate matrices, and date-based policies.
                </p>
              </div>
            </div>
            {onNavigate && (
              <button
                onClick={() => onNavigate('price_policy')}
                className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-lg shadow-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer transition-colors"
              >
                <span>Open Full Price Policy Console</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
            <h2 className="font-bold text-sm text-slate-900">
              Price Policies (saller.PRICE_POLICY_HEADER & DETAIL)
            </h2>
            <p className="text-xs text-slate-500">
              Allows assigning custom wholesale, retail, or distributor pricing tiers per item
            </p>
            <div className="space-y-3">
              {state.pricePolicies.map((pp) => (
                <div key={pp.DOCUMENT_NO} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    <span className="font-mono text-indigo-700">{pp.DOCUMENT_NO}</span>
                    <span className="text-[10px] px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded">
                      Approved Policy
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700 font-semibold">{pp.NARRATION}</p>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Effective Date: {pp.EFFECTED_DATE} • Creator: {pp.USER_CODE}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sub Tab 8: Message Services */}
      {activeSubTab === 'messages' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <h2 className="font-bold text-sm text-slate-900">
            Message Services & Templates (saller.Message_Templetes)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {state.messageTemplates.map((tpl) => (
              <div key={tpl.TempleteID} className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-900">{tpl.TempleteType}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                    Auto-Send Active
                  </span>
                </div>
                <h4 className="font-bold text-slate-800">{tpl.MessageTitle}</h4>
                <p className="p-2 bg-white rounded border border-slate-200 text-[11px] text-slate-600 italic">
                  "{tpl.MessageBody}"
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub Tab 9: Database Backup & Security Console */}
      {activeSubTab === 'backup' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  SQL ANYWHERE 11
                </span>
                <h2 className="font-bold text-sm text-slate-900">
                  Manual Database Backup &amp; Disaster Recovery
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Export current database state to safe offline storage files (.sql or .json) on your local hard drive.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Port 2638 Online</span>
              </span>
            </div>
          </div>

          {/* Database Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase">GL Ledger Vouchers</span>
              <div className="text-xl font-bold font-mono text-slate-900 mt-1">
                {state.vouchers.length.toLocaleString()}
              </div>
              <span className="text-[10px] text-slate-500">Double-entry rows</span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase">Catalog Items</span>
              <div className="text-xl font-bold font-mono text-slate-900 mt-1">
                {state.items.length.toLocaleString()}
              </div>
              <span className="text-[10px] text-slate-500">Active SKUs</span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase">Sales &amp; Purchases</span>
              <div className="text-xl font-bold font-mono text-slate-900 mt-1">
                {(state.saleInvoices.length + state.purchases.length).toLocaleString()}
              </div>
              <span className="text-[10px] text-slate-500">Posted documents</span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <span className="text-[10px] font-bold text-slate-500 uppercase">Chart of Accounts</span>
              <div className="text-xl font-bold font-mono text-slate-900 mt-1">
                {state.chartOfAccounts.length.toLocaleString()}
              </div>
              <span className="text-[10px] text-slate-500">3-level heads</span>
            </div>
          </div>

          {/* Backup Action Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="border border-indigo-200 bg-indigo-50/30 rounded-xl p-4 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-indigo-600 text-white">
                    <Database className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-xs">
                      Export SQL Anywhere 11 Dump (.sql)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Standard DDL + Transaction-wrapped INSERT statements
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 mt-2.5 leading-relaxed">
                  Downloads an executable SQL script compatible with Sybase / SAP SQL Anywhere 11. Run it via <code>dbisql</code> or Interactive SQL to populate or restore tables.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  const dump = generateSqlAnywhereDataDump(state);
                  const dateTag = new Date().toISOString().slice(0, 10);
                  downloadLocalBackupFile(`retail_erp_sa11_backup_${dateTag}.sql`, dump, 'application/sql');
                }}
                className="w-full py-2.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download SQL Anywhere Script (.sql)</span>
              </button>
            </div>

            <div className="border border-slate-300 bg-slate-50/80 rounded-xl p-4 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-slate-800 text-white">
                    <Archive className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-xs">
                      Export JSON State Archive (.json)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Complete portable snapshot with metadata &amp; checksums
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 mt-2.5 leading-relaxed">
                  Downloads a structured JSON archive containing every table, configuration, user account, and fiscal period. Ideal for cold off-site backups and migration.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  const jsonDump = generateJsonBackup(state);
                  const dateTag = new Date().toISOString().slice(0, 10);
                  downloadLocalBackupFile(`retail_erp_full_snapshot_${dateTag}.json`, jsonDump, 'application/json');
                }}
                className="w-full py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download JSON Archive (.json)</span>
              </button>
            </div>
          </div>

          {/* Server Command Cheat Sheet */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-bold text-slate-800">
              <Terminal className="w-4 h-4 text-indigo-600" />
              <span>Native SQL Anywhere 11 Server Command Reference</span>
            </div>
            <p className="text-[11px] text-slate-600">
              On your Windows or Linux host server, run this in command prompt as Administrator to back up live while users are actively working:
            </p>
            <div className="p-3 bg-slate-900 text-emerald-400 font-mono text-[11px] rounded-lg overflow-x-auto select-all">
              dbbackup -c &quot;UID=DBA;PWD=sql;ENG=SA11_ERP_SERVER;DBN=retail_erp;HOST=127.0.0.1:2638&quot; C:\ERP_Backups
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
