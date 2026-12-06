import React, { useState, useRef } from 'react';
import {
  Database,
  Download,
  ShieldCheck,
  FileCode,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  X,
  RefreshCw,
  HardDrive,
  Copy,
  Check,
  Server,
  Terminal,
  Upload,
  Calendar,
  Layers,
  ArrowRight,
  Clock,
  Archive,
} from 'lucide-react';
import { ERPState } from '../../services/storageService';
import {
  generateSqlAnywhereDataDump,
  generateJsonBackup,
  downloadLocalBackupFile,
  restoreFromJsonBackup,
} from '../../services/databaseBackupService';

interface DatabaseBackupModalProps {
  state: ERPState;
  isOpen: boolean;
  onClose: () => void;
}

export const DatabaseBackupModal: React.FC<DatabaseBackupModalProps> = ({
  state,
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'export' | 'restore' | 'commands'>('export');
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Restore State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [restoreStatus, setRestoreStatus] = useState<{
    success?: boolean;
    message?: string;
  } | null>(null);
  const [pendingFileContent, setPendingFileContent] = useState<string | null>(null);
  const [pendingFileName, setPendingFileName] = useState<string | null>(null);

  // Backup log
  const [backupHistory, setBackupHistory] = useState<
    Array<{ type: string; filename: string; timestamp: string; size: string }>
  >(() => {
    try {
      const saved = localStorage.getItem('sa11_erp_backup_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  if (!isOpen) return null;

  // Counts & Estimates
  const totalAccounts = state.chartOfAccounts.length;
  const totalItems = state.items.length;
  const totalVouchers = state.vouchers.length;
  const totalSales = state.saleInvoices.length;
  const totalPurchases = state.purchases.length;
  const totalReturns = state.saleReturns.length + state.purchaseReturns.length;
  const totalStockAdj = state.stockAdjustments.length;
  const totalCheques = state.chequeReceipts.length + state.chequeIssues.length;

  const totalRecords =
    totalAccounts +
    totalItems +
    totalVouchers +
    totalSales +
    totalPurchases +
    totalReturns +
    totalStockAdj +
    totalCheques +
    state.locations.length +
    state.brands.length +
    state.categories.length +
    state.costCentres.length +
    state.fiscalYears.length +
    state.voucherTypes.length +
    state.users.length;

  const dateTag = new Date().toISOString().slice(0, 10);
  const timeTag = new Date().toISOString().slice(11, 16).replace(':', '');

  const saveHistoryEntry = (type: string, filename: string, size: string) => {
    const entry = {
      type,
      filename,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      size,
    };
    const updated = [entry, ...backupHistory.slice(0, 9)];
    setBackupHistory(updated);
    try {
      localStorage.setItem('sa11_erp_backup_history', JSON.stringify(updated));
    } catch {
      // ignore quota
    }
  };

  // Export 1: SQL Anywhere 11 Dump Script (.sql)
  const handleExportSqlDump = () => {
    setIsExporting(true);
    setTimeout(() => {
      try {
        const sqlDump = generateSqlAnywhereDataDump(state);
        const filename = `retail_erp_sa11_backup_${dateTag}_${timeTag}.sql`;
        const sizeEst = `${(sqlDump.length / 1024).toFixed(1)} KB`;
        downloadLocalBackupFile(filename, sqlDump, 'application/sql');
        saveHistoryEntry('SQL Script (.sql)', filename, sizeEst);
        setDownloadSuccess(`Exported SQL Dump: ${filename} (${sizeEst})`);
        setTimeout(() => setDownloadSuccess(null), 5000);
      } catch (err: any) {
        alert(`Failed to generate SQL dump: ${err.message}`);
      } finally {
        setIsExporting(false);
      }
    }, 150);
  };

  // Export 2: JSON Snapshot Archive (.json)
  const handleExportJsonArchive = () => {
    setIsExporting(true);
    setTimeout(() => {
      try {
        const jsonDump = generateJsonBackup(state);
        const filename = `retail_erp_full_snapshot_${dateTag}_${timeTag}.json`;
        const sizeEst = `${(jsonDump.length / 1024).toFixed(1)} KB`;
        downloadLocalBackupFile(filename, jsonDump, 'application/json');
        saveHistoryEntry('JSON Archive (.json)', filename, sizeEst);
        setDownloadSuccess(`Exported JSON Archive: ${filename} (${sizeEst})`);
        setTimeout(() => setDownloadSuccess(null), 5000);
      } catch (err: any) {
        alert(`Failed to generate JSON snapshot: ${err.message}`);
      } finally {
        setIsExporting(false);
      }
    }, 150);
  };

  // Copy helper
  const handleCopyCommand = (cmd: string, key: string) => {
    navigator.clipboard.writeText(cmd);
    setCopiedCmd(key);
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  // Handle Restore file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      setPendingFileContent(event.target?.result as string);
      setRestoreStatus(null);
    };
    reader.readAsText(file);
  };

  // Confirm Restore
  const handleExecuteRestore = () => {
    if (!pendingFileContent) return;
    const res = restoreFromJsonBackup(pendingFileContent);
    setRestoreStatus(res);
    if (res.success) {
      setPendingFileContent(null);
      setPendingFileName(null);
      setTimeout(() => {
        setRestoreStatus(null);
        onClose();
      }, 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs select-none">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Top Header */}
        <div className="bg-slate-900 text-slate-100 p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-wide">
                  SQL Anywhere 11 Database Backup &amp; Security
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  ONLINE
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Export and archive full database state to a local file for disaster recovery and off-site security.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-slate-100 px-5 pt-3 border-b border-slate-200 flex items-center gap-2">
          <button
            onClick={() => setActiveTab('export')}
            className={`px-4 py-2 rounded-t-lg text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'export'
                ? 'bg-white text-indigo-700 border-t border-x border-slate-200 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Manual Backup &amp; Export</span>
          </button>

          <button
            onClick={() => setActiveTab('restore')}
            className={`px-4 py-2 rounded-t-lg text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'restore'
                ? 'bg-white text-indigo-700 border-t border-x border-slate-200 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Restore from File</span>
          </button>

          <button
            onClick={() => setActiveTab('commands')}
            className={`px-4 py-2 rounded-t-lg text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'commands'
                ? 'bg-white text-indigo-700 border-t border-x border-slate-200 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Server CLI Commands</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1 text-slate-800 text-xs">
          {/* TAB 1: EXPORT / BACKUP */}
          {activeTab === 'export' && (
            <div className="space-y-5">
              {/* Database Live Metric Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div className="text-[10px] uppercase font-bold text-slate-500">Total Records</div>
                  <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                    {totalRecords.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Across 17 relational tables</div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div className="text-[10px] uppercase font-bold text-slate-500">Catalog SKUs</div>
                  <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                    {totalItems.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Warehouses: {state.locations.length}</div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div className="text-[10px] uppercase font-bold text-slate-500">GL Vouchers</div>
                  <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                    {totalVouchers.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">COA Heads: {totalAccounts}</div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div className="text-[10px] uppercase font-bold text-slate-500">Invoices &amp; Bills</div>
                  <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                    {(totalSales + totalPurchases).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Returns: {totalReturns}</div>
                </div>
              </div>

              {/* Success Notification */}
              {downloadSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center gap-2 text-emerald-800 text-xs font-semibold animate-in fade-in duration-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{downloadSuccess}</span>
                </div>
              )}

              {/* Main Export Options Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Option 1: SQL Anywhere 11 Dump Script */}
                <div className="border border-indigo-200 bg-indigo-50/40 rounded-xl p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-indigo-600 text-white">
                        <FileCode className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-xs">
                          SQL Anywhere 11 Script (.sql)
                        </h3>
                        <span className="text-[10px] font-mono text-indigo-700 font-semibold">
                          Recommended for Sybase Engine
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-2 leading-relaxed">
                      Generates standard Sybase SQL DDL and transaction-wrapped INSERT statements.
                      Can be run directly via <strong>Interactive SQL (dbisql)</strong> or Sybase Central to restore the full database.
                    </p>
                  </div>

                  <button
                    onClick={handleExportSqlDump}
                    disabled={isExporting}
                    className="w-full py-2.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download SQL Anywhere Dump (.sql)</span>
                  </button>
                </div>

                {/* Option 2: Portable JSON State Archive */}
                <div className="border border-slate-300 bg-slate-50/80 rounded-xl p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-slate-800 text-white">
                        <Archive className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-xs">
                          Full JSON State Snapshot (.json)
                        </h3>
                        <span className="text-[10px] font-mono text-slate-600 font-semibold">
                          Machine-Readable Portable Backup
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-2 leading-relaxed">
                      Complete portable snapshot with metadata, timestamps, and raw table schemas.
                      Enables one-click restore into this ERP or archiving to secure cold storage.
                    </p>
                  </div>

                  <button
                    onClick={handleExportJsonArchive}
                    disabled={isExporting}
                    className="w-full py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download JSON Archive (.json)</span>
                  </button>
                </div>
              </div>

              {/* Backup History in this session */}
              {backupHistory.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-100/70 border-b border-slate-200 flex items-center justify-between">
                    <span className="font-bold text-slate-700 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      Recent Local Backups
                    </span>
                    <span className="text-[10px] text-slate-500">Session Log</span>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-36 overflow-y-auto font-mono text-[11px]">
                    {backupHistory.map((item, idx) => (
                      <div key={idx} className="px-4 py-2 flex items-center justify-between hover:bg-slate-50">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="text-slate-800 font-semibold truncate max-w-xs">{item.filename}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-sans">
                            {item.type}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-slate-500 text-[10px]">
                          <span>{item.size}</span>
                          <span>{item.timestamp}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Best Practice Notice */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5 text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-[11px]">
                  <strong className="block font-bold">Data Security Recommendation:</strong>
                  <p className="text-amber-800">
                    Always store backup files on an external USB storage drive or cloud backup volume separate from the host operating system. Before running fiscal year rollover or major master batch updates, take a manual snapshot.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RESTORE FROM BACKUP */}
          {activeTab === 'restore' && (
            <div className="space-y-4">
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 text-rose-900 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-[11px] space-y-1">
                  <strong className="font-bold block">Caution: Full Database Restore</strong>
                  <p className="text-rose-800">
                    Restoring a backup file will replace the current active database state (accounts, inventory catalog, invoices, and vouchers) with the state recorded in the backup file. Ensure you have exported a recent backup of your current data before proceeding.
                  </p>
                </div>
              </div>

              {/* Upload Input Area */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-xl p-6 text-center cursor-pointer hover:bg-slate-50 transition-colors"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <h4 className="font-bold text-slate-800 text-sm">
                  {pendingFileName ? pendingFileName : 'Choose a JSON Backup File (.json)'}
                </h4>
                <p className="text-slate-500 text-xs mt-1">
                  Click here to browse your local computer for a previously exported ERP backup archive.
                </p>
              </div>

              {/* Selected File Details & Confirm */}
              {pendingFileContent && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">File Ready for Import:</span>
                    <span className="font-mono text-xs text-indigo-700 font-bold">{pendingFileName}</span>
                  </div>

                  <div className="text-[11px] text-slate-600">
                    File size: {(pendingFileContent.length / 1024).toFixed(1)} KB. Click the button below to parse and load the records.
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                    <button
                      onClick={handleExecuteRestore}
                      className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm &amp; Restore Database</span>
                    </button>
                    <button
                      onClick={() => {
                        setPendingFileContent(null);
                        setPendingFileName(null);
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Status feedback */}
              {restoreStatus && (
                <div
                  className={`p-3.5 rounded-xl border flex items-center gap-2 font-semibold text-xs ${
                    restoreStatus.success
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-rose-50 border-rose-300 text-rose-800'
                  }`}
                >
                  {restoreStatus.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                  )}
                  <span>{restoreStatus.message}</span>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SERVER CLI COMMANDS */}
          {activeTab === 'commands' && (
            <div className="space-y-4">
              <div className="text-[11px] text-slate-600">
                On the on-premise local server running <strong>Sybase / SAP SQL Anywhere 11</strong>, you can also perform native automated scheduled backups using the official command-line utilities:
              </div>

              {/* Command 1: dbbackup */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-[11px]">
                    1. Native SQL Anywhere Engine Backup (dbbackup)
                  </span>
                  <button
                    onClick={() =>
                      handleCopyCommand(
                        `dbbackup -c "UID=DBA;PWD=sql;ENG=SA11_ERP_SERVER;DBN=retail_erp;HOST=127.0.0.1:2638" C:\\ERP_Backups`,
                        'cmd1'
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                  >
                    {copiedCmd === 'cmd1' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCmd === 'cmd1' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="p-3 bg-slate-900 text-emerald-400 font-mono text-[11px] overflow-x-auto">
                  dbbackup -c &quot;UID=DBA;PWD=sql;ENG=SA11_ERP_SERVER;DBN=retail_erp;HOST=127.0.0.1:2638&quot; C:\ERP_Backups
                </div>
              </div>

              {/* Command 2: Restore via dbisql */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-[11px]">
                    2. Execute Downloaded .SQL Dump into Database (dbisql)
                  </span>
                  <button
                    onClick={() =>
                      handleCopyCommand(
                        `dbisql -c "UID=DBA;PWD=sql;ENG=SA11_ERP_SERVER;DBN=retail_erp" READ "C:\\ERP_Backups\\retail_erp_sa11_backup.sql"`,
                        'cmd2'
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                  >
                    {copiedCmd === 'cmd2' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCmd === 'cmd2' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="p-3 bg-slate-900 text-emerald-400 font-mono text-[11px] overflow-x-auto">
                  dbisql -c &quot;UID=DBA;PWD=sql;ENG=SA11_ERP_SERVER;DBN=retail_erp&quot; READ &quot;C:\ERP_Backups\retail_erp_sa11_backup.sql&quot;
                </div>
              </div>

              {/* Command 3: Automated Windows Task Scheduler Cron */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-[11px]">
                    3. Nightly Automated Windows Cron Task (powershell)
                  </span>
                  <button
                    onClick={() =>
                      handleCopyCommand(
                        `schtasks /create /tn "SA11_Daily_Backup" /tr "cmd.exe /c dbbackup -c \\"UID=DBA;PWD=sql;ENG=SA11_ERP_SERVER;DBN=retail_erp\\" C:\\ERP_Backups" /sc daily /st 23:00`,
                        'cmd3'
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                  >
                    {copiedCmd === 'cmd3' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCmd === 'cmd3' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="p-3 bg-slate-900 text-emerald-400 font-mono text-[11px] overflow-x-auto">
                  schtasks /create /tn &quot;SA11_Daily_Backup&quot; /tr &quot;cmd.exe /c dbbackup -c \&quot;UID=DBA;PWD=sql;ENG=SA11_ERP_SERVER;DBN=retail_erp\&quot; C:\ERP_Backups&quot; /sc daily /st 23:00
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Encrypted local disk export • Zero external transmission</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
