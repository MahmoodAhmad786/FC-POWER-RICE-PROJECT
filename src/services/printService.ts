/**
 * Universal ERP Print Service
 * Designed to guarantee printing across all browsers, operating systems, and iframe sandbox environments.
 */

export type PrintPaperFormat = 'A4' | 'A5' | 'THERMAL';
export type PrintLanguage = 'en' | 'ur';

export interface PrintDocumentOptions {
  title: string;
  subtitle?: string;
  landscape?: boolean;
  paperFormat?: PrintPaperFormat;
  language?: PrintLanguage;
  hideDefaultHeader?: boolean;
  hideDefaultSignatures?: boolean;
  htmlContent: string;
  renderVariant?: (
    paperFormat: PrintPaperFormat,
    language: PrintLanguage
  ) => {
    title: string;
    subtitle?: string;
    htmlContent: string;
    hideDefaultHeader?: boolean;
    hideDefaultSignatures?: boolean;
  };
  companyInfo?: {
    name?: string;
    address?: string;
    city?: string;
    phone?: string;
    email?: string;
    taxNo?: string;
  };
}

/**
 * Builds a clean, standalone, highly styled HTML document ready for printing or export.
 */
export function buildPrintableHtml(options: PrintDocumentOptions): string {
  const paperFormat: PrintPaperFormat = options.paperFormat || 'A4';
  const language: PrintLanguage = options.language || 'en';
  const isUrdu = language === 'ur';
  const isThermal = paperFormat === 'THERMAL';
  const isA5 = paperFormat === 'A5';
  const landscape = !isThermal && Boolean(options.landscape);
  const orientation = landscape ? 'landscape' : 'portrait';

  const variant = options.renderVariant
    ? options.renderVariant(paperFormat, language)
    : null;

  const title = variant?.title || options.title;
  const subtitle = variant?.subtitle !== undefined ? variant.subtitle : options.subtitle;
  const htmlContent = variant?.htmlContent || options.htmlContent;
  const hideDefaultHeader =
    variant?.hideDefaultHeader !== undefined
      ? variant.hideDefaultHeader
      : Boolean(options.hideDefaultHeader);
  const hideDefaultSignatures =
    variant?.hideDefaultSignatures !== undefined
      ? variant.hideDefaultSignatures
      : Boolean(options.hideDefaultSignatures);

  const companyInfo = options.companyInfo;

  const pageCss = isThermal
    ? `@page { size: 80mm auto; margin: 2.5mm 2mm; }`
    : isA5
    ? `@page { size: A5 ${orientation}; margin: 7mm 6mm; }`
    : `@page { size: A4 ${orientation}; margin: 11mm 9mm; }`;

  const wrapperCss = isThermal
    ? `max-width: 76mm; width: 76mm; margin: 0 auto; padding: 6px 5px;`
    : isA5
    ? `max-width: ${landscape ? '740px' : '540px'}; margin: 0 auto; padding: 10px 12px;`
    : `max-width: ${landscape ? '1060px' : '780px'}; margin: 0 auto; padding: 16px 20px;`;

  const bodyFont = isUrdu
    ? `'Noto Nastaliq Urdu', 'Noto Sans Arabic', 'Jameel Noori Nastaleeq', 'Segoe UI', Tahoma, Arial, sans-serif`
    : isThermal
    ? `'Segoe UI', Roboto, Arial, sans-serif`
    : `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;

  const baseFontSize = isThermal ? '10px' : isA5 ? '9.5px' : '11px';
  const baseLineHeight = isUrdu ? (isThermal ? '1.65' : '1.75') : '1.4';

  return `<!DOCTYPE html>
<html lang="${isUrdu ? 'ur' : 'en'}" dir="${isUrdu ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeXml(title)}</title>
  ${isUrdu ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;600;700&family=Noto+Sans+Arabic:wght@400;600;700;800&display=swap" rel="stylesheet">` : ''}
  <style>
    ${pageCss}

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      margin: 0;
      padding: 0;
      font-family: ${bodyFont};
      font-size: ${baseFontSize};
      line-height: ${baseLineHeight};
      color: #0f172a;
      background-color: #ffffff;
      direction: ${isUrdu ? 'rtl' : 'ltr'};
    }

    .print-wrapper {
      ${wrapperCss}
    }

    /* Keep numerals, codes, and phone numbers readable left-to-right even inside RTL documents */
    .ltr-num, .font-mono {
      direction: ltr;
      unicode-bidi: embed;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    /* Print action bar - only shown on screen */
    .print-toolbar {
      position: sticky;
      top: 0;
      background: #0f172a;
      color: #f8fafc;
      padding: 10px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 2px solid #334155;
      font-size: 12px;
      z-index: 9999;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
      direction: ltr;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }

    .print-toolbar button {
      background: #4f46e5;
      color: #ffffff;
      border: none;
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: background 0.15s ease;
    }

    .print-toolbar button:hover {
      background: #4338ca;
    }

    .print-toolbar button.btn-secondary {
      background: #334155;
      color: #f1f5f9;
    }

    .print-toolbar button.btn-secondary:hover {
      background: #475569;
    }

    @media print {
      .print-toolbar, .no-print {
        display: none !important;
      }
      .print-wrapper {
        padding: 0 !important;
        max-width: 100% !important;
        width: 100% !important;
      }
      body {
        background: #ffffff !important;
      }
      .page-break {
        page-break-before: always;
      }
    }

    /* Standard Header */
    .erp-print-header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: ${isA5 ? '8px' : '12px'};
      margin-bottom: ${isA5 ? '10px' : '16px'};
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 14px;
    }

    .company-title {
      font-size: ${isA5 ? '15px' : '18px'};
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: ${isUrdu ? '0' : '-0.02em'};
      color: #020617;
      margin: 0 0 4px 0;
    }

    .company-meta {
      font-size: ${isA5 ? '9px' : '10px'};
      color: #475569;
      margin: 0;
      line-height: ${isUrdu ? '1.6' : '1.4'};
    }

    .report-badge-box {
      text-align: ${isUrdu ? 'left' : 'right'};
    }

    .report-title-badge {
      display: inline-block;
      background: #0f172a;
      color: #ffffff;
      padding: ${isA5 ? '4px 10px' : '5px 12px'};
      font-size: ${isA5 ? '10px' : '11px'};
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: ${isUrdu ? '0' : '0.05em'};
      border-radius: 4px;
      margin-bottom: 4px;
    }

    .report-date-stamp {
      font-size: 9px;
      color: #64748b;
      margin: 0;
      font-family: monospace;
    }

    /* Tables */
    table.print-table {
      width: 100%;
      border-collapse: collapse;
      margin: ${isThermal ? '6px 0' : isA5 ? '8px 0 10px 0' : '12px 0 16px 0'};
      font-size: ${isThermal ? '9.5px' : isA5 ? '9px' : '10px'};
    }

    table.print-table th {
      background-color: #f1f5f9;
      color: #0f172a;
      font-weight: 700;
      text-align: ${isUrdu ? 'right' : 'left'};
      padding: ${isThermal ? '4px 3px' : isA5 ? '4px 5px' : '6px 8px'};
      border: 1px solid #cbd5e1;
      text-transform: ${isUrdu ? 'none' : 'uppercase'};
      letter-spacing: ${isUrdu ? '0' : '0.03em'};
    }

    table.print-table td {
      padding: ${isThermal ? '3px 3px' : isA5 ? '4px 5px' : '5px 8px'};
      border: 1px solid #e2e8f0;
      color: #1e293b;
      vertical-align: top;
    }

    table.print-table tr:nth-child(even) td {
      background-color: #f8fafc;
    }

    table.print-table tr.total-row td {
      background-color: #f1f5f9 !important;
      font-weight: 700;
      border-top: 2px solid #0f172a;
      border-bottom: 2px solid #0f172a;
      color: #0f172a;
    }

    .text-right {
      text-align: right !important;
    }

    .text-left {
      text-align: left !important;
    }

    .text-end-logical {
      text-align: ${isUrdu ? 'left' : 'right'} !important;
    }

    .text-center {
      text-align: center !important;
    }

    /* Metric Boxes Strip */
    .metric-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 16px;
    }

    .metric-card {
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 8px 10px;
      background: #f8fafc;
    }

    .metric-label {
      font-size: 9px;
      text-transform: uppercase;
      color: #64748b;
      font-weight: 600;
    }

    .metric-value {
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
      margin-top: 2px;
    }

    /* Signature Sign-Off Box */
    .signature-grid {
      display: grid;
      grid-template-columns: repeat(${isA5 ? 2 : 4}, 1fr);
      gap: ${isA5 ? '12px' : '16px'};
      margin-top: ${isA5 ? '22px' : '34px'};
      padding-top: 8px;
      page-break-inside: avoid;
    }

    .signature-box {
      border-top: 1px dashed #64748b;
      padding-top: 6px;
      text-align: center;
      font-size: 9px;
      color: #475569;
      font-weight: 600;
      text-transform: ${isUrdu ? 'none' : 'uppercase'};
      letter-spacing: ${isUrdu ? '0' : '0.05em'};
    }

    .footer-note {
      margin-top: ${isThermal ? '10px' : '18px'};
      font-size: 8.5px;
      color: #64748b;
      border-top: 1px solid #e2e8f0;
      padding-top: 6px;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <!-- Interactive Toolbar for Screen Previews -->
  <div class="print-toolbar no-print">
    <div style="display:flex;align-items:center;gap:10px;">
      <strong style="color:#ffffff;letter-spacing:0.02em;">SQL ANYWHERE 11 ERP • PRINT ENGINE</strong>
      <span style="color:#94a3b8;">|</span>
      <span>${escapeXml(title)} (${paperFormat}${isUrdu ? ' · اردو' : ' · EN'})</span>
    </div>
    <div style="display:flex;gap:8px;">
      <button onclick="window.print()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
        ${isUrdu ? 'پرنٹ کریں (Ctrl+P)' : 'Send to Printer (Ctrl+P)'}
      </button>
      <button class="btn-secondary" onclick="window.close()">${isUrdu ? 'بند کریں' : 'Close Window'}</button>
    </div>
  </div>

  <div class="print-wrapper">
    ${
      hideDefaultHeader
        ? ''
        : `
    <!-- Header -->
    <div class="erp-print-header">
      <div>
        <h1 class="company-title">${escapeXml(companyInfo?.name || 'APEX RETAIL & WHOLESALE MART')}</h1>
        <p class="company-meta">${escapeXml(companyInfo?.address || 'Plot 42-B, Commercial Avenue, Phase 5')}</p>
        <p class="company-meta">
          ${isUrdu ? 'شہر' : 'City'}: ${escapeXml(companyInfo?.city || 'Metropolitan')} | ${isUrdu ? 'فون' : 'Phone'}: <span class="ltr-num">${escapeXml(companyInfo?.phone || '+1-800-555-0199')}</span>
        </p>
        <p class="company-meta">
          ${isUrdu ? 'ای میل' : 'Email'}: <span class="ltr-num">${escapeXml(companyInfo?.email || 'accounts@apexretailmart.com')}</span>${companyInfo?.taxNo ? ` | ${isUrdu ? 'سیلز ٹیکس نمبر' : 'Sales Tax ID'}: <strong class="ltr-num">${escapeXml(companyInfo.taxNo)}</strong>` : ''}
        </p>
      </div>

      <div class="report-badge-box">
        <div class="report-title-badge">${escapeXml(title)}</div>
        ${subtitle ? `<div style="font-size:10px;font-weight:600;color:#334155;margin-bottom:2px;">${escapeXml(subtitle)}</div>` : ''}
        <p class="report-date-stamp">${isUrdu ? 'پرنٹ وقت' : 'System Stamp'}: ${new Date().toLocaleString()}</p>
        <p class="report-date-stamp">SQL Anywhere 11.0.1 • ${paperFormat}</p>
      </div>
    </div>`
    }

    <!-- Main Dynamic Content -->
    ${htmlContent}

    ${
      hideDefaultSignatures
        ? ''
        : isA5
        ? `
    <div class="signature-grid">
      <div class="signature-box">${isUrdu ? 'تیار کردہ (آپریٹر)' : 'Prepared By'}</div>
      <div class="signature-box">${isUrdu ? 'وصول کنندہ / دستخط' : 'Received / Authorized'}</div>
    </div>`
        : `
    <!-- 4-Party Verification & Signatures -->
    <div class="signature-grid">
      <div class="signature-box">${isUrdu ? 'تیار کردہ (آپریٹر)' : 'Prepared By (Operator)'}</div>
      <div class="signature-box">${isUrdu ? 'جانچ پڑتال (اکاؤنٹس)' : 'Checked By (Accounts)'}</div>
      <div class="signature-box">${isUrdu ? 'منظور شدہ (منیجر)' : 'Approved By (Manager)'}</div>
      <div class="signature-box">${isUrdu ? 'وصول کنندہ / تصدیق شدہ' : 'Received / Verified By'}</div>
    </div>`
    }

    ${
      isThermal
        ? ''
        : `
    <!-- Footer Security Stamp -->
    <div class="footer-note">
      <span>${isUrdu ? 'کمپیوٹر سے تیار کردہ سرکاری دستاویز • SQL Anywhere 11' : 'Official Computer Generated Audit Document • Catalog: saller.db'}</span>
      <span class="ltr-num">${paperFormat} • ${new Date().toISOString().split('T')[0]}</span>
    </div>`
    }
  </div>

  <script>
    // Automatically invoke print when opened directly
    window.addEventListener('DOMContentLoaded', function() {
      setTimeout(function() {
        try {
          window.print();
        } catch(e) {
          console.warn('Auto print was blocked by browser sandbox', e);
        }
      }, 350);
    });
  </script>
</body>
</html>`;
}

/**
 * Universal execute print action.
 * Employs a multi-strategy fallback:
 * 1. Offscreen rendered iframe with real dimensions
 *    so the browser layout engine computes boxes and invokes the system print spooler/dialog.
 * 2. Window.open with auto-print in new tab
 * 3. File download fallback (.html document with auto-print)
 */
export function executePrint(options: PrintDocumentOptions): {
  success: boolean;
  methodUsed: 'iframe' | 'new_tab' | 'download';
  message?: string;
} {
  const fullHtml = buildPrintableHtml(options);
  const paperFormat = options.paperFormat || 'A4';

  // Strategy 1: Attempt offscreen layout-rendered iframe print
  try {
    const existingFrame = document.getElementById('erp-hidden-print-frame');
    if (existingFrame) {
      existingFrame.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'erp-hidden-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.left = '-99999px';
    iframe.style.top = '0';
    iframe.style.width =
      paperFormat === 'THERMAL'
        ? '340px'
        : paperFormat === 'A5'
        ? options.landscape
          ? '800px'
          : '580px'
        : options.landscape
        ? '1120px'
        : '820px';
    iframe.style.height =
      paperFormat === 'THERMAL'
        ? '900px'
        : paperFormat === 'A5'
        ? options.landscape
          ? '580px'
          : '800px'
        : options.landscape
        ? '820px'
        : '1120px';
    iframe.style.border = 'none';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.zIndex = '-9999';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(fullHtml);
      doc.close();

      setTimeout(() => {
        try {
          const win = iframe.contentWindow;
          if (win) {
            win.focus();
            win.print();
          }
        } catch (iframeErr) {
          console.warn('Iframe print failed or blocked by sandbox, falling back to new tab/download', iframeErr);
          openInNewTabOrDownload(options, fullHtml);
        }
      }, 300);

      return {
        success: true,
        methodUsed: 'iframe',
        message: 'Print dialog sent to system printer. Select your printer or Save as PDF.',
      };
    }
  } catch (err) {
    console.warn('Iframe setup failed', err);
  }

  // Strategy 2: Fallback to new tab or download
  return openInNewTabOrDownload(options, fullHtml);
}

/**
 * Opens printable document in a new window/tab, or downloads if popups are blocked.
 */
export function openInNewTabOrDownload(
  options: PrintDocumentOptions,
  fullHtmlContent?: string
): {
  success: boolean;
  methodUsed: 'new_tab' | 'download';
  message: string;
} {
  const fullHtml = fullHtmlContent || buildPrintableHtml(options);

  // Try window.open first
  try {
    const newWindow = window.open('', '_blank');
    if (newWindow && !newWindow.closed) {
      newWindow.document.open();
      newWindow.document.write(fullHtml);
      newWindow.document.close();
      setTimeout(() => {
        try {
          newWindow.focus();
          newWindow.print();
        } catch (e) {
          console.warn('Auto print on new window blocked', e);
        }
      }, 300);
      return {
        success: true,
        methodUsed: 'new_tab',
        message: 'Opened print document in clean browser window.',
      };
    }
  } catch (winErr) {
    console.warn('window.open blocked by popup filter', winErr);
  }

  // Fallback: Trigger download of printable .html file
  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const fileName = `${options.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.html`;
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

  return {
    success: true,
    methodUsed: 'download',
    message: `Saved printable report file (${fileName}). Open in your browser to print.`,
  };
}

/**
 * Helper to escape XML/HTML strings
 */
function escapeXml(unsafe: string): string {
  return String(unsafe || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
