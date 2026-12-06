import React, { useState, useEffect } from 'react';
import {
  Printer,
  ExternalLink,
  Download,
  X,
  RotateCw,
  CheckCircle2,
  AlertCircle,
  FileText,
  Receipt,
  Languages,
} from 'lucide-react';
import {
  PrintDocumentOptions,
  PrintLanguage,
  PrintPaperFormat,
  executePrint,
  openInNewTabOrDownload,
  buildPrintableHtml,
} from '../../services/printService';

interface UniversalPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  options: PrintDocumentOptions | null;
  onPreferenceChange?: (paperFormat: PrintPaperFormat, language: PrintLanguage) => void;
}

export const UniversalPrintModal: React.FC<UniversalPrintModalProps> = ({
  isOpen,
  onClose,
  options,
  onPreferenceChange,
}) => {
  const [landscape, setLandscape] = useState(options?.landscape || false);
  const [paperFormat, setPaperFormat] = useState<PrintPaperFormat>(options?.paperFormat || 'A4');
  const [language, setLanguage] = useState<PrintLanguage>(options?.language || 'en');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (options) {
      setLandscape(Boolean(options.landscape));
      setPaperFormat(options.paperFormat || 'A4');
      setLanguage(options.language || 'en');
    }
  }, [options, isOpen]);

  if (!isOpen || !options) return null;

  const isUrdu = language === 'ur';
  const isThermal = paperFormat === 'THERMAL';
  const isA5 = paperFormat === 'A5';

  const variant = options.renderVariant
    ? options.renderVariant(paperFormat, language)
    : null;

  const effectiveTitle = variant?.title || options.title;
  const effectiveSubtitle =
    variant?.subtitle !== undefined ? variant.subtitle : options.subtitle;
  const effectiveHtml = variant?.htmlContent || options.htmlContent;
  const hideDefaultHeader =
    variant?.hideDefaultHeader !== undefined
      ? variant.hideDefaultHeader
      : Boolean(options.hideDefaultHeader);
  const hideDefaultSignatures =
    variant?.hideDefaultSignatures !== undefined
      ? variant.hideDefaultSignatures
      : Boolean(options.hideDefaultSignatures);

  const currentOptions: PrintDocumentOptions = {
    ...options,
    title: effectiveTitle,
    subtitle: effectiveSubtitle,
    htmlContent: effectiveHtml,
    hideDefaultHeader,
    hideDefaultSignatures,
    landscape: isThermal ? false : landscape,
    paperFormat,
    language,
  };

  const handlePaperFormatChange = (fmt: PrintPaperFormat) => {
    setPaperFormat(fmt);
    if (fmt === 'THERMAL') {
      setLandscape(false);
    }
    onPreferenceChange?.(fmt, language);
  };

  const handleLanguageChange = (lang: PrintLanguage) => {
    setLanguage(lang);
    onPreferenceChange?.(paperFormat, lang);
  };

  const showStatus = (msg: string, error: boolean = false) => {
    setStatusMessage(msg);
    setIsError(error);
    setTimeout(() => {
      setStatusMessage(null);
    }, 4500);
  };

  const handleDirectPrint = () => {
    try {
      const result = executePrint(currentOptions);
      if (result.methodUsed === 'download') {
        showStatus('Download initiated! Open the downloaded file to print.', false);
      } else {
        showStatus(result.message || 'Print job sent to system printer!', false);
      }
    } catch (err: any) {
      console.warn('executePrint threw error, attempting window.print', err);
      try {
        window.print();
        showStatus('Print dialog sent to printer!', false);
      } catch (err2: any) {
        console.error('window.print also blocked', err2);
        showStatus('Printer was blocked by iframe. Click "Open in New Tab" or "Download File".', true);
      }
    }
  };

  const handleOpenNewTab = () => {
    const result = openInNewTabOrDownload(currentOptions);
    showStatus(result.message, false);
  };

  const handleDownload = () => {
    const fullHtml = buildPrintableHtml(currentOptions);
    openInNewTabOrDownload(currentOptions, fullHtml);
    showStatus('Printable report downloaded successfully.', false);
  };

  const pageCssSize = isThermal
    ? '80mm auto'
    : isA5
    ? `A5 ${landscape ? 'landscape' : 'portrait'}`
    : `A4 ${landscape ? 'landscape' : 'portrait'}`;

  const previewWidthClass = isThermal
    ? 'w-[330px] max-w-[330px] p-4'
    : isA5
    ? landscape
      ? 'w-full max-w-[740px] p-6'
      : 'w-full max-w-[540px] p-5 sm:p-6'
    : landscape
    ? 'w-full max-w-[1000px] p-8 sm:p-10'
    : 'w-full max-w-[800px] p-8 sm:p-10';

  const formatSummaryLabel = isThermal
    ? 'Thermal POS Roll (80mm)'
    : isA5
    ? `A5 Compact Slip (${landscape ? 'Landscape 210x148mm' : 'Portrait 148x210mm'})`
    : `Standard A4 (${landscape ? 'Landscape 297x210mm' : 'Portrait 210x297mm'})`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto print:p-0 print:bg-white print:static print:inset-auto">
      {/* Dynamic print stylesheet for modal */}
      <style>{`
        @media print {
          @page {
            size: ${pageCssSize};
            margin: ${isThermal ? '2.5mm 2mm' : isA5 ? '7mm' : '10mm'};
          }
          body {
            background: white !important;
            color: black !important;
          }
          .no-print-area {
            display: none !important;
          }
          #universal-print-container {
            display: block !important;
            visibility: visible !important;
            width: 100% !important;
            max-width: 100% !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          #universal-print-container * {
            visibility: visible !important;
          }
        }
      `}</style>

      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden print:bg-white print:border-none print:shadow-none print:max-h-none print:rounded-none">
        {/* Top Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 no-print-area flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Printer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">
                Print Preview: {effectiveTitle}
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                SQL Anywhere 11 ERP Print Engine • {formatSummaryLabel} • {isUrdu ? 'اردو (RTL)' : 'English (LTR)'}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {/* Paper Format Selector (A4 / A5 / Thermal) */}
            <div className="inline-flex items-center bg-slate-800 border border-slate-700 rounded-lg p-0.5">
              {(
                [
                  { id: 'A4', label: 'A4', icon: <FileText className="w-3.5 h-3.5" /> },
                  { id: 'A5', label: 'A5', icon: <FileText className="w-3.5 h-3.5" /> },
                  { id: 'THERMAL', label: 'Thermal 80mm', icon: <Receipt className="w-3.5 h-3.5" /> },
                ] as { id: PrintPaperFormat; label: string; icon: React.ReactNode }[]
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => handlePaperFormatChange(fmt.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                    paperFormat === fmt.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {fmt.icon}
                  <span>{fmt.label}</span>
                </button>
              ))}
            </div>

            {/* Print Language Toggle (English / Urdu) */}
            <div className="inline-flex items-center bg-slate-800 border border-slate-700 rounded-lg p-0.5">
              <span className="px-1.5 text-slate-400">
                <Languages className="w-3.5 h-3.5" />
              </span>
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                  language === 'en'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('ur')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                  language === 'ur'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                اردو (Urdu)
              </button>
            </div>

            {/* Orientation Toggle (not applicable to Thermal roll) */}
            {!isThermal && (
              <button
                type="button"
                onClick={() => setLandscape(!landscape)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
                title="Toggle Paper Orientation"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{landscape ? 'Landscape' : 'Portrait'}</span>
              </button>
            )}

            {/* Open in New Window (Bypasses iframe sandbox) */}
            <button
              type="button"
              onClick={handleOpenNewTab}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
              title="Open standalone document in clean browser window"
            >
              <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
              <span>Open Tab</span>
            </button>

            {/* Download HTML */}
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
              title="Download standalone printable HTML file"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Download</span>
            </button>

            {/* Primary Print Button */}
            <button
              type="button"
              onClick={handleDirectPrint}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition cursor-pointer"
              title="Send directly to printer"
            >
              <Printer className="w-4 h-4" />
              <span>{isUrdu ? 'پرنٹ کریں' : 'Print'}</span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Informational Guidance Alert Bar */}
        <div className="bg-indigo-950/60 border-b border-indigo-900/60 px-4 sm:px-6 py-2 flex items-center justify-between text-xs text-indigo-200 shrink-0 no-print-area">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>
              Switch between <strong>A4</strong>, <strong>A5</strong>, or <strong>Thermal 80mm</strong> and <strong>English / اردو</strong> above before printing.
            </span>
          </div>
          {statusMessage && (
            <div className={`flex items-center gap-1.5 font-medium ${isError ? 'text-amber-300' : 'text-emerald-300'}`}>
              {isError ? <AlertCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{statusMessage}</span>
            </div>
          )}
        </div>

        {/* Paper Document Preview Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-950/40 flex justify-center print:p-0 print:bg-white print:overflow-visible">
          <div
            id="universal-print-container"
            dir={isUrdu ? 'rtl' : 'ltr'}
            className={`bg-white text-slate-900 shadow-2xl rounded-sm transition-all my-auto ${previewWidthClass} ${
              isThermal ? 'border-x border-dashed border-slate-300' : ''
            }`}
            style={{
              minHeight: isThermal ? '340px' : isA5 ? '520px' : landscape ? '600px' : '840px',
              fontFamily: isUrdu
                ? "'Noto Nastaliq Urdu', 'Noto Sans Arabic', 'Jameel Noori Nastaleeq', 'Segoe UI', Tahoma, Arial, sans-serif"
                : '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif',
            }}
          >
            {/* Standard Header (shown when document template does not render its own) */}
            {!hideDefaultHeader && (
              <div className="border-b-2 border-slate-900 pb-4 mb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight uppercase">
                    {options.companyInfo?.name || 'APEX RETAIL & WHOLESALE MART'}
                  </h1>
                  <p className="text-xs text-slate-700 mt-1">
                    {options.companyInfo?.address || 'Plot 42-B, Commercial Avenue, Phase 5'}
                  </p>
                  <p className="text-xs text-slate-700">
                    {isUrdu ? 'شہر' : 'City'}: {options.companyInfo?.city || 'Metropolitan'} | {isUrdu ? 'فون' : 'Phone'}:{' '}
                    <span dir="ltr">{options.companyInfo?.phone || '+1-800-555-0199'}</span>
                  </p>
                  <p className="text-xs text-slate-700">
                    {isUrdu ? 'ای میل' : 'Email'}: <span dir="ltr">{options.companyInfo?.email || 'accounts@apexretailmart.com'}</span>
                    {options.companyInfo?.taxNo ? (
                      <>
                        {' '}| {isUrdu ? 'سیلز ٹیکس نمبر' : 'Sales Tax ID'}:{' '}
                        <strong dir="ltr">{options.companyInfo.taxNo}</strong>
                      </>
                    ) : null}
                  </p>
                </div>

                <div className={isUrdu ? 'sm:text-left' : 'sm:text-right'}>
                  <span className="inline-block px-3 py-1 bg-slate-900 text-white font-bold text-xs uppercase tracking-wider rounded">
                    {effectiveTitle}
                  </span>
                  {effectiveSubtitle && (
                    <p className="text-xs font-semibold text-slate-700 mt-1">
                      {effectiveSubtitle}
                    </p>
                  )}
                  <p className="text-[10px] text-slate-500 font-mono mt-1">
                    {new Date().toLocaleString()}
                  </p>
                </div>
              </div>
            )}

            {/* Document Content Rendered */}
            <div
              className="text-xs text-slate-800 leading-relaxed"
              dangerouslySetInnerHTML={{ __html: effectiveHtml }}
            />

            {/* Default Signatures Strip */}
            {!hideDefaultSignatures && !isThermal && (
              <div className={`grid ${isA5 ? 'grid-cols-2' : 'grid-cols-4'} gap-4 mt-10 pt-6 border-t border-slate-200`}>
                {isA5 ? (
                  <>
                    <div className="border-t border-slate-400 pt-2 text-center text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                      {isUrdu ? 'تیار کردہ' : 'Prepared By'}
                    </div>
                    <div className="border-t border-slate-400 pt-2 text-center text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                      {isUrdu ? 'وصول کنندہ / دستخط' : 'Authorized / Receiver'}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="border-t border-slate-400 pt-2 text-center text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                      {isUrdu ? 'تیار کردہ (آپریٹر)' : 'Prepared By (Operator)'}
                    </div>
                    <div className="border-t border-slate-400 pt-2 text-center text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                      {isUrdu ? 'جانچ پڑتال (اکاؤنٹس)' : 'Checked By (Accounts)'}
                    </div>
                    <div className="border-t border-slate-400 pt-2 text-center text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                      {isUrdu ? 'منظور شدہ (منیجر)' : 'Approved By (Manager)'}
                    </div>
                    <div className="border-t border-slate-400 pt-2 text-center text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                      {isUrdu ? 'وصول کنندہ / تصدیق' : 'Received / Verified By'}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Footer Audit Stamp */}
            {!isThermal && (
              <div className="mt-6 pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                <span>SQL Anywhere 11 ERP • Official Audit Record</span>
                <span>{paperFormat} • {isUrdu ? 'اردو' : 'EN'}</span>
              </div>
            )}
          </div>
        </div>

        {/* Modal Bottom Status Bar */}
        <div className="px-6 py-2.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400 shrink-0 no-print-area">
          <div className="flex items-center gap-2">
            <FileText className="w-3.5 h-3.5 text-indigo-400" />
            <span>
              Format: {formatSummaryLabel} • Language: {isUrdu ? 'Urdu (اردو - RTL)' : 'English (LTR)'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span>Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">Ctrl + P</kbd> anytime to print</span>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white underline cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
