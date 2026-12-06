import React, { useState, useMemo } from 'react';
import {
  Database,
  Copy,
  Check,
  Download,
  Terminal,
  ShieldCheck,
  Zap,
  Layers,
  Key,
  Search,
  FileCode,
  Table,
  Eye,
  GitBranch,
  Cpu,
  Bookmark,
} from 'lucide-react';
import { SQL_ANYWHERE_DDL, SQL_PERFORMANCE_TIPS } from '../../services/sqlSchemaService';

type TSchemaFilter =
  | 'ALL'
  | 'DOMAINS'
  | 'CORE'
  | 'CHART'
  | 'INVENTORY'
  | 'SALES'
  | 'PURCHASING'
  | 'ADJUSTMENT'
  | 'VOUCHER'
  | 'CHEQUES'
  | 'VIEWS'
  | 'INDEXES'
  | 'TRIGGERS'
  | 'PROCEDURES';

export const SqlSchemaView: React.FC = () => {
  const [copied, setCopied] = useState(false);
  const [selectedSection, setSelectedSection] = useState<TSchemaFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Extract sections from SQL_ANYWHERE_DDL
  const parsedSections = useMemo(() => {
    const rawLines = SQL_ANYWHERE_DDL.split('\n');
    return rawLines;
  }, []);

  // Filter SQL based on selected section or search query
  const displayedSql = useMemo(() => {
    if (selectedSection === 'ALL' && !searchQuery.trim()) {
      return SQL_ANYWHERE_DDL;
    }

    const lines = SQL_ANYWHERE_DDL.split('\n');

    // Section markers
    const sectionStartMap: Record<TSchemaFilter, string> = {
      ALL: '',
      DOMAINS: '1. USER-DEFINED DOMAINS',
      CORE: '2. CORE MASTER & CONFIGURATION TABLES',
      CHART: '3. HIERARCHICAL CHART OF ACCOUNTS',
      INVENTORY: '4. PRODUCT / INVENTORY CATALOG',
      SALES: '5. SALES & DISTRIBUTION (SD) MODULE',
      PURCHASING: '6. PURCHASING & MATERIALS MANAGEMENT',
      ADJUSTMENT: '7. INVENTORY STOCK ADJUSTMENT',
      VOUCHER: '8. GENERAL LEDGER VOUCHERS',
      CHEQUES: '9. POST-DATED CHEQUE MANAGEMENT',
      VIEWS: '11. ENTERPRISE REPORTING VIEWS',
      INDEXES: '12. PERFORMANCE INDEXING FOR SQL ANYWHERE 11',
      TRIGGERS: '13. AUTOMATED STOCK & INVENTORY TRIGGERS',
      PROCEDURES: '14. STORED PROCEDURES FOR STOCK REGISTER',
    };

    if (selectedSection !== 'ALL') {
      const targetMarker = sectionStartMap[selectedSection];
      const startIndex = lines.findIndex((l) => l.includes(targetMarker));
      if (startIndex !== -1) {
        // Find next section marker
        let endIndex = lines.length;
        for (let i = startIndex + 1; i < lines.length; i++) {
          if (lines[i].startsWith('-- --') && lines[i + 1]?.match(/^-- \d+\./)) {
            endIndex = i;
            break;
          }
        }
        return lines.slice(startIndex, endIndex).join('\n');
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return lines.filter((line) => line.toLowerCase().includes(q)).join('\n');
    }

    return SQL_ANYWHERE_DDL;
  }, [selectedSection, searchQuery]);

  const handleCopy = () => {
    navigator.clipboard.writeText(displayedSql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const element = document.createElement('a');
    const file = new Blob([SQL_ANYWHERE_DDL], { type: 'text/plain;charset=utf-8' });
    element.href = URL.createObjectURL(file);
    element.download = 'sql_anywhere_11_retail_erp_schema_complete.sql';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  // Metric counts
  const schemaStats = useMemo(() => {
    const tableMatches = (SQL_ANYWHERE_DDL.match(/CREATE TABLE/gi) || []).length;
    const viewMatches = (SQL_ANYWHERE_DDL.match(/CREATE VIEW/gi) || []).length;
    const indexMatches = (SQL_ANYWHERE_DDL.match(/CREATE INDEX/gi) || []).length;
    const triggerMatches = (SQL_ANYWHERE_DDL.match(/CREATE TRIGGER/gi) || []).length;
    const procMatches = (SQL_ANYWHERE_DDL.match(/CREATE PROCEDURE/gi) || []).length;
    const domainMatches = (SQL_ANYWHERE_DDL.match(/CREATE DOMAIN/gi) || []).length;
    return {
      tableMatches,
      viewMatches,
      indexMatches,
      triggerMatches,
      procMatches,
      domainMatches,
      totalLines: parsedSections.length,
    };
  }, [parsedSections]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
              Database Engine DDL
            </span>
            <span className="text-xs text-slate-500 font-mono">SYBASE / SAP SQL ANYWHERE 11.0.1</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            SQL Anywhere 11 Complete Database Script
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Full production-grade DDL schema: User-defined domains, 20+ tables, relational foreign keys, automated stock triggers, reporting views, and stored procedures.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied to Clipboard!' : 'Copy SQL Script'}</span>
          </button>

          <button
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .SQL Script</span>
          </button>
        </div>
      </div>

      {/* SQL Anywhere 11 Architecture Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span className="font-semibold uppercase tracking-wider text-[10px]">Domains</span>
            <Layers className="w-3.5 h-3.5 text-indigo-500" />
          </div>
          <div className="text-xl font-bold text-slate-900 font-mono mt-1">
            {schemaStats.domainMatches}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Custom data types</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span className="font-semibold uppercase tracking-wider text-[10px]">Tables</span>
            <Table className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-xl font-bold text-emerald-700 font-mono mt-1">
            {schemaStats.tableMatches}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Relational entities</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span className="font-semibold uppercase tracking-wider text-[10px]">Indexes</span>
            <Key className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <div className="text-xl font-bold text-blue-700 font-mono mt-1">
            {schemaStats.indexMatches}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">B-Tree composite keys</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span className="font-semibold uppercase tracking-wider text-[10px]">Triggers</span>
            <Zap className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-xl font-bold text-amber-700 font-mono mt-1">
            {schemaStats.triggerMatches}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Stock auto-sync</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span className="font-semibold uppercase tracking-wider text-[10px]">Views</span>
            <Eye className="w-3.5 h-3.5 text-purple-500" />
          </div>
          <div className="text-xl font-bold text-purple-700 font-mono mt-1">
            {schemaStats.viewMatches}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Stock & Ledger views</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span className="font-semibold uppercase tracking-wider text-[10px]">Procedures</span>
            <Cpu className="w-3.5 h-3.5 text-rose-500" />
          </div>
          <div className="text-xl font-bold text-rose-700 font-mono mt-1">
            {schemaStats.procMatches}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Engine stored procs</div>
        </div>
      </div>

      {/* Filter Tabs by Module & Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-indigo-600" />
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Browse DDL Script Sections:
            </span>
          </div>

          {/* Quick Search */}
          <div className="relative min-w-[260px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search table, domain, column, index..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:outline-none focus:bg-white"
            />
          </div>
        </div>

        {/* Section Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
          {(
            [
              { id: 'ALL', label: 'All Complete Script' },
              { id: 'DOMAINS', label: '1. Domains' },
              { id: 'CORE', label: '2. Core Masters' },
              { id: 'CHART', label: '3. Chart of Accounts (COA)' },
              { id: 'INVENTORY', label: '4. Items & Price Policy' },
              { id: 'SALES', label: '5. Sales & Sale Returns' },
              { id: 'PURCHASING', label: '6. Purchases & Returns' },
              { id: 'ADJUSTMENT', label: '7. Stock Adjustments' },
              { id: 'VOUCHER', label: '8. General Ledger Vouchers' },
              { id: 'CHEQUES', label: '9. PDC Cheques' },
              { id: 'VIEWS', label: '11. Stock & Ledger Views' },
              { id: 'INDEXES', label: '12. B-Tree Indexes' },
              { id: 'TRIGGERS', label: '13. Stock Triggers' },
              { id: 'PROCEDURES', label: '14. Stored Procedures' },
            ] as { id: TSchemaFilter; label: string }[]
          ).map((tab) => {
            const active = selectedSection === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedSection(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* DDL Code Box */}
      <div className="bg-slate-950 text-slate-100 rounded-xl border border-slate-800 shadow-xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-mono text-slate-300">
            <Terminal className="w-4 h-4 text-emerald-400" />
            <span>sql_anywhere_11_retail_erp_schema_complete.sql</span>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono">
            <span>{displayedSql.split('\n').length} Lines</span>
            <span>|</span>
            <span>Target: Sybase SQL Anywhere 11.0.1 / dbisql / ISQL</span>
          </div>
        </div>

        <div className="p-4 overflow-x-auto max-h-[640px] font-mono text-[11px] leading-relaxed text-emerald-300 selection:bg-emerald-900 selection:text-white scrollbar-thin">
          <pre>{displayedSql}</pre>
        </div>
      </div>

      {/* Performance Optimization Recommendations */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3 text-xs">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-500" />
          <span>SQL Anywhere 11 Engine & Query Optimization Best Practices</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-slate-700">
          {SQL_PERFORMANCE_TIPS.map((tip, idx) => (
            <div key={idx} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <span className="font-bold text-slate-900 block">{tip.topic}</span>
              <p className="text-[11px] text-slate-600 leading-relaxed">{tip.tip}</p>
              <div className="bg-slate-900 text-emerald-300 p-2.5 rounded font-mono text-[10px] overflow-x-auto">
                <pre>{tip.queryExample}</pre>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
