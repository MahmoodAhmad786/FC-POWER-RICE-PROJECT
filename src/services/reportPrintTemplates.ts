import { ERPState, erpStorage } from './storageService';
import { FormSummaryItem } from '../components/reports/FormSummaryReportView';
import { ReportFilterState } from '../components/reports/ReportFilterBar';

/**
 * Formats numbers into currency string
 */
function fmtMoney(amount: number): string {
  return erpStorage.formatMoney(amount);
}

/**
 * Convert number to words for currency
 */
function numberToWords(amount: number, currencyUnit?: string): string {
  const curSymbol = erpStorage.getCurrencySymbol();
  const unit = currencyUnit || (curSymbol === 'Rs.' || curSymbol === 'PKR' ? 'Rupees' : curSymbol === '$' ? 'Dollars' : `${curSymbol} Units`);
  const num = Math.floor(Math.abs(amount));
  if (num === 0) return `Zero ${unit} Only`;

  const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertSection(n: number): string {
    let str = '';
    if (n >= 100) {
      str += units[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n >= 10 && n <= 19) {
      str += teens[n - 10] + ' ';
    } else if (n >= 20) {
      str += tens[Math.floor(n / 10)] + ' ';
      n %= 10;
      if (n > 0) str += units[n] + ' ';
    } else if (n > 0) {
      str += units[n] + ' ';
    }
    return str;
  }

  let words = '';
  const millions = Math.floor(num / 1000000);
  const thousands = Math.floor((num % 1000000) / 1000);
  const remainder = num % 1000;

  if (millions > 0) words += convertSection(millions) + 'Million ';
  if (thousands > 0) words += convertSection(thousands) + 'Thousand ';
  if (remainder > 0) words += convertSection(remainder);

  return `${words.trim()} ${unit} Only`;
}

/**
 * Generates printable HTML for the Form Summary Report Table
 */
export function generateFormSummaryReportHtml(
  items: FormSummaryItem[],
  filters: {
    formType: string;
    dateFrom: string;
    dateTo: string;
    searchQuery: string;
  },
  totals: {
    count: number;
    totalQty: number;
    totalAmount: number;
  },
  state: ERPState
): string {
  const avgAmount = totals.count > 0 ? totals.totalAmount / totals.count : 0;
  const currencySymbol = state.company?.CurrencySymbol || '$';

  const rowsHtml = items.map((r, idx) => `
    <tr>
      <td class="text-center font-mono">${idx + 1}</td>
      <td class="font-mono"><strong>${r.docNo}</strong></td>
      <td>
        <span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:9px;font-weight:700;background:#f1f5f9;border:1px solid #cbd5e1;">
          ${r.formType}
        </span>
      </td>
      <td class="font-mono text-center">${r.date}</td>
      <td class="font-mono">${r.accountCode}</td>
      <td><strong>${r.name}</strong></td>
      <td>${r.city || '—'}</td>
      <td class="text-right font-mono">${r.totalQty.toLocaleString()}</td>
      <td class="text-right font-mono font-bold">${fmtMoney(r.amount)}</td>
    </tr>
  `).join('');

  return `
    <!-- Filters Summary Banner -->
    <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:8px 12px;border-radius:4px;margin-bottom:12px;font-size:10px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
      <div>
        <strong>Form Type:</strong> ${filters.formType} | 
        <strong>Date Range:</strong> ${filters.dateFrom || 'Start'} to ${filters.dateTo || 'End'}
        ${filters.searchQuery ? ` | <strong>Search:</strong> "${filters.searchQuery}"` : ''}
      </div>
      <div>
        <strong>Active Fiscal Year:</strong> FY ${state.activeFiscalYear} | 
        <strong>Currency:</strong> ${currencySymbol}
      </div>
    </div>

    <!-- Summary Metric KPI Strip -->
    <div class="metric-grid">
      <div class="metric-card">
        <div class="metric-label">Total Documents</div>
        <div class="metric-value font-mono">${totals.count}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Total Units / Qty</div>
        <div class="metric-value font-mono">${totals.totalQty.toLocaleString()}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Net Transaction Volume</div>
        <div class="metric-value font-mono" style="color:#4f46e5;">${fmtMoney(totals.totalAmount)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Average Value / Doc</div>
        <div class="metric-value font-mono">${fmtMoney(avgAmount)}</div>
      </div>
    </div>

    <!-- Detailed Transactions Table -->
    <table class="print-table">
      <thead>
        <tr>
          <th style="width:35px;" class="text-center">#</th>
          <th style="width:110px;">Doc No</th>
          <th style="width:90px;">Form Type</th>
          <th style="width:75px;" class="text-center">Date</th>
          <th style="width:85px;">Account Code</th>
          <th>Party / Account Name</th>
          <th style="width:85px;">City</th>
          <th style="width:70px;" class="text-right">Total Qty</th>
          <th style="width:105px;" class="text-right">Net Amount</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml.length > 0 ? rowsHtml : `<tr><td colspan="9" class="text-center" style="padding:16px;">No records match active criteria</td></tr>`}
      </tbody>
      <tfoot>
        <tr class="total-row">
          <td colspan="7" class="text-right" style="font-weight:800;font-size:11px;">
            GRAND TOTAL (${totals.count} Documents):
          </td>
          <td class="text-right font-mono" style="font-weight:800;font-size:11px;">
            ${totals.totalQty.toLocaleString()}
          </td>
          <td class="text-right font-mono" style="font-weight:800;font-size:11px;color:#4f46e5;">
            ${fmtMoney(totals.totalAmount)}
          </td>
        </tr>
      </tfoot>
    </table>
  `;
}

/**
 * Generates official voucher/invoice document detail HTML for a single document
 */
export function generateDocumentDetailHtml(doc: FormSummaryItem, state: ERPState): string {
  const raw: any = doc.rawDoc || {};
  const rawItems: any[] = Array.isArray(raw.items) ? raw.items : [];
  const isTaxEnabled = state.company?.TaxEnabled !== false;

  const lineItemsHtml = rawItems.map((item: any, idx: number) => {
    const qty = item.Quantity !== undefined ? item.Quantity : (item.QTY !== undefined ? item.QTY : 1);
    const rate =
      item.SaleRate !== undefined
        ? item.SaleRate
        : item.PurchaseRate !== undefined
        ? item.PurchaseRate
        : item.UnitCost !== undefined
        ? item.UnitCost
        : item.Rate !== undefined
        ? item.Rate
        : 0;
    const amount = item.Amount !== undefined ? Number(item.Amount) : Math.abs(qty * rate);
    const disc = Number(item.DiscountAmount || 0);
    const tax = isTaxEnabled ? Number(item.SaleTaxAmount || item.STAmount || 0) : 0;
    const lineNet = isTaxEnabled
      ? (item.NetAmount || item.TotalAmount || (amount - disc + tax))
      : amount - disc;

    return `
      <tr>
        <td class="text-center font-mono">${idx + 1}</td>
        <td class="font-mono"><strong>${item.ItemCode || '—'}</strong></td>
        <td><strong>${item.ItemName || item.ItemDescription || 'Standard Item'}</strong></td>
        <td class="text-center font-mono">${item.MeasuringUnit || item.Unit || 'PCS'}</td>
        <td class="text-right font-mono">${Number(qty).toLocaleString()}</td>
        <td class="text-right font-mono">${fmtMoney(Number(rate))}</td>
        <td class="text-right font-mono">${fmtMoney(Number(amount))}</td>
        <td class="text-right font-mono" style="color:#e11d48;">${disc > 0 ? fmtMoney(disc) : '—'}</td>
        ${isTaxEnabled ? `<td class="text-right font-mono">${tax > 0 ? fmtMoney(tax) : '—'}</td>` : ''}
        <td class="text-right font-mono font-bold">${fmtMoney(Number(lineNet))}</td>
      </tr>
    `;
  }).join('');

  const grossAmount = raw.TotalAmount || raw.GrossAmount || doc.amount;
  const discAmount = raw.DiscountAmount || 0;
  const taxAmount = isTaxEnabled ? (raw.SaleTaxAmount || raw.STAmount || 0) : 0;
  const freight = raw.Freight || 0;
  const displayDocNet = isTaxEnabled
    ? doc.amount
    : Math.max(0, Number(doc.amount || 0) - Number(raw.SaleTaxAmount || raw.STAmount || 0));
  const voucherId = raw.VoucherID || `VCH-${doc.docNo}`;

  return `
    <!-- Document Identity Meta Strip -->
    <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:10px 14px;border-radius:4px;margin-bottom:14px;display:grid;grid-template-columns:repeat(3, 1fr);gap:12px;font-size:10px;">
      <div>
        <span style="color:#64748b;text-transform:uppercase;font-size:9px;font-weight:700;">Document Details</span>
        <div style="font-size:13px;font-weight:800;color:#0f172a;margin-top:2px;"># ${doc.docNo}</div>
        <div style="color:#475569;margin-top:2px;">Date: <strong>${doc.date}</strong></div>
        <div style="color:#475569;">Posting Status: <strong style="color:#16a34a;">POSTED (${doc.status || 'Posted'})</strong></div>
      </div>

      <div>
        <span style="color:#64748b;text-transform:uppercase;font-size:9px;font-weight:700;">Party / Account Information</span>
        <div style="font-size:12px;font-weight:700;color:#0f172a;margin-top:2px;">${doc.name}</div>
        <div style="color:#475569;margin-top:2px;">Account Code: <strong class="font-mono">${doc.accountCode}</strong></div>
        <div style="color:#475569;">City / Region: <strong>${doc.city || 'Standard Metro'}</strong></div>
      </div>

      <div>
        <span style="color:#64748b;text-transform:uppercase;font-size:9px;font-weight:700;">Fiscal & Ledger References</span>
        <div style="color:#475569;margin-top:2px;">Fiscal Year: <strong>FY ${state.activeFiscalYear}</strong></div>
        <div style="color:#475569;">Voucher Ref: <strong class="font-mono">${voucherId}</strong></div>
        <div style="color:#475569;">Form Classification: <strong>${doc.formType}</strong></div>
      </div>
    </div>

    <!-- Line Items Table -->
    <table class="print-table">
      <thead>
        <tr>
          <th style="width:30px;" class="text-center">#</th>
          <th style="width:85px;">SKU Code</th>
          <th>Item Description / Particulars</th>
          <th style="width:45px;" class="text-center">UOM</th>
          <th style="width:55px;" class="text-right">Qty</th>
          <th style="width:75px;" class="text-right">Rate</th>
          <th style="width:85px;" class="text-right">Amount</th>
          <th style="width:75px;" class="text-right">Disc. Amt</th>
          ${isTaxEnabled ? '<th style="width:75px;" class="text-right">Tax</th>' : ''}
          <th style="width:95px;" class="text-right">Net Value</th>
        </tr>
      </thead>
      <tbody>
        ${lineItemsHtml.length > 0 ? lineItemsHtml : `
          <tr>
            <td class="text-center font-mono">1</td>
            <td class="font-mono"><strong>GEN-ADJ</strong></td>
            <td>Standard transaction line entry for ${doc.formType}</td>
            <td class="text-center font-mono">UNIT</td>
            <td class="text-right font-mono">${doc.totalQty}</td>
            <td class="text-right font-mono">${fmtMoney(displayDocNet / (doc.totalQty || 1))}</td>
            <td class="text-right font-mono">${fmtMoney(displayDocNet)}</td>
            <td class="text-right font-mono">—</td>
            ${isTaxEnabled ? '<td class="text-right font-mono">—</td>' : ''}
            <td class="text-right font-mono font-bold">${fmtMoney(displayDocNet)}</td>
          </tr>
        `}
      </tbody>
    </table>

    <!-- Totals and Financial Breakdown Summary -->
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-top:12px;padding-top:8px;">
      <div style="flex:1;background:#f8fafc;border:1px solid #e2e8f0;padding:10px 14px;border-radius:4px;">
        <span style="font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;">Amount in Words</span>
        <div style="font-size:11px;font-weight:700;color:#0f172a;margin-top:4px;font-style:italic;">
          ${numberToWords(displayDocNet)}
        </div>
        <div style="margin-top:8px;font-size:9.5px;color:#64748b;line-height:1.4;">
          This document has been processed through the SQL Anywhere 11 Double-Entry Engine with real-time General Ledger integration.
        </div>
      </div>

      <div style="width:260px;">
        <table style="width:100%;font-size:10.5px;border-collapse:collapse;">
          <tr>
            <td style="padding:4px 0;color:#64748b;">Gross Total Amount:</td>
            <td class="text-right font-mono font-bold" style="padding:4px 0;">${fmtMoney(grossAmount)}</td>
          </tr>
          ${discAmount > 0 ? `
            <tr>
              <td style="padding:4px 0;color:#e11d48;">Discount Allowed:</td>
              <td class="text-right font-mono font-bold" style="padding:4px 0;color:#e11d48;">-${fmtMoney(discAmount)}</td>
            </tr>
          ` : ''}
          ${isTaxEnabled && taxAmount > 0 ? `
            <tr>
              <td style="padding:4px 0;color:#64748b;">Sales Tax (GST):</td>
              <td class="text-right font-mono font-bold" style="padding:4px 0;">${fmtMoney(taxAmount)}</td>
            </tr>
          ` : ''}
          ${freight > 0 ? `
            <tr>
              <td style="padding:4px 0;color:#64748b;">Freight / Carriage:</td>
              <td class="text-right font-mono font-bold" style="padding:4px 0;">${fmtMoney(freight)}</td>
            </tr>
          ` : ''}
          <tr style="border-top:2px solid #0f172a;border-bottom:2px solid #0f172a;">
            <td style="padding:6px 0;font-weight:800;font-size:12px;color:#0f172a;">NET DOCUMENT TOTAL:</td>
            <td class="text-right font-mono font-bold" style="padding:6px 0;font-size:13px;color:#4f46e5;">${fmtMoney(displayDocNet)}</td>
          </tr>
        </table>
      </div>
    </div>
  `;
}

/**
 * Generates 6-Column Trial Balance HTML
 */
export function generateTrialBalanceHtml(state: ERPState, filters: ReportFilterState): string {
  const level3Accounts = state.chartOfAccounts.filter((a) => a.LevelNo === 3);

  let totalOpenDr = 0;
  let totalOpenCr = 0;
  let totalCloseDr = 0;
  let totalCloseCr = 0;

  const rowsHtml = level3Accounts.map((acc, idx) => {
    const bal = erpStorage.getAccountBalance(acc.AccountCode, state);
    const openDr = acc.OpeningDr || 0;
    const openCr = acc.OpeningCr || 0;
    const closeDr = bal >= 0 ? bal : 0;
    const closeCr = bal < 0 ? Math.abs(bal) : 0;

    totalOpenDr += openDr;
    totalOpenCr += openCr;
    totalCloseDr += closeDr;
    totalCloseCr += closeCr;

    return `
      <tr>
        <td class="text-center font-mono">${idx + 1}</td>
        <td class="font-mono"><strong>${acc.AccountCode}</strong></td>
        <td><strong>${acc.AccountName}</strong></td>
        <td>${acc.AccountCategory}</td>
        <td class="text-right font-mono">${openDr > 0 ? fmtMoney(openDr) : '—'}</td>
        <td class="text-right font-mono">${openCr > 0 ? fmtMoney(openCr) : '—'}</td>
        <td class="text-right font-mono">${closeDr > 0 ? fmtMoney(closeDr) : '—'}</td>
        <td class="text-right font-mono">${closeCr > 0 ? fmtMoney(closeCr) : '—'}</td>
      </tr>
    `;
  }).join('');

  const isBalanced = Math.abs(totalCloseDr - totalCloseCr) < 0.01;

  return `
    <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:8px 12px;border-radius:4px;margin-bottom:12px;font-size:10px;display:flex;justify-content:space-between;">
      <div>
        <strong>Period:</strong> ${filters.dateFrom} to ${filters.dateTo} | 
        <strong>Fiscal Year:</strong> FY ${state.activeFiscalYear} | 
        <strong>Cost Center:</strong> ${filters.costCenter || 'ALL'}
      </div>
      <div>
        <strong>Trial Balance Integrity:</strong> 
        <span style="color:${isBalanced ? '#16a34a' : '#dc2626'};font-weight:700;">
          ${isBalanced ? 'BALANCED (DR = CR)' : 'OUT OF BALANCE'}
        </span>
      </div>
    </div>

    <table class="print-table">
      <thead>
        <tr>
          <th style="width:35px;" class="text-center">#</th>
          <th style="width:95px;">Code</th>
          <th>Account Title (Level 3)</th>
          <th style="width:80px;">Category</th>
          <th style="width:90px;" class="text-right">Opening DR</th>
          <th style="width:90px;" class="text-right">Opening CR</th>
          <th style="width:95px;" class="text-right">Closing DR</th>
          <th style="width:95px;" class="text-right">Closing CR</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
      <tfoot>
        <tr class="total-row">
          <td colspan="4" class="text-right" style="font-weight:800;font-size:11px;">
            GRAND TOTALS:
          </td>
          <td class="text-right font-mono" style="font-weight:800;font-size:11px;">${fmtMoney(totalOpenDr)}</td>
          <td class="text-right font-mono" style="font-weight:800;font-size:11px;">${fmtMoney(totalOpenCr)}</td>
          <td class="text-right font-mono" style="font-weight:800;font-size:11px;color:#16a34a;">${fmtMoney(totalCloseDr)}</td>
          <td class="text-right font-mono" style="font-weight:800;font-size:11px;color:#16a34a;">${fmtMoney(totalCloseCr)}</td>
        </tr>
      </tfoot>
    </table>
  `;
}

/**
 * Generates General Ledger Statement HTML
 */
export function generateGeneralLedgerHtml(
  state: ERPState,
  accountCode: string,
  filters: ReportFilterState
): string {
  const account = state.chartOfAccounts.find((a) => a.AccountCode === accountCode) || {
    AccountCode: accountCode,
    AccountName: 'General Account',
    AccountCategory: 'Asset',
    OpeningDr: 0,
    OpeningCr: 0,
  };

  const isDebitNormal = ['Asset', 'Cash', 'Bank', 'Customer', 'Expense'].includes(account.AccountCategory);
  let runningBal = (account.OpeningDr || 0) - (account.OpeningCr || 0);

  const vouchers = state.vouchers
    .filter((v) => v.AccountCode === accountCode && v.Status === '1')
    .sort((a, b) => a.VoucherDate.localeCompare(b.VoucherDate));

  let totalDebit = 0;
  let totalCredit = 0;

  const rowsHtml = vouchers.map((v, idx) => {
    const dr = v.Debit || 0;
    const cr = v.Credit || 0;
    totalDebit += dr;
    totalCredit += cr;

    if (isDebitNormal) {
      runningBal += dr - cr;
    } else {
      runningBal += cr - dr;
    }

    return `
      <tr>
        <td class="text-center font-mono">${idx + 1}</td>
        <td class="font-mono text-center">${v.VoucherDate}</td>
        <td class="font-mono"><strong>${v.VoucherID}</strong></td>
        <td><span style="font-weight:700;font-size:9px;background:#f1f5f9;padding:1px 5px;border-radius:3px;border:1px solid #cbd5e1;">${v.VoucherType}</span></td>
        <td>${v.Narration}</td>
        <td class="text-right font-mono">${dr > 0 ? fmtMoney(dr) : '—'}</td>
        <td class="text-right font-mono">${cr > 0 ? fmtMoney(cr) : '—'}</td>
        <td class="text-right font-mono font-bold">${fmtMoney(Math.abs(runningBal))} ${runningBal >= 0 ? (isDebitNormal ? 'Dr' : 'Cr') : (isDebitNormal ? 'Cr' : 'Dr')}</td>
      </tr>
    `;
  }).join('');

  return `
    <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:10px 14px;border-radius:4px;margin-bottom:12px;display:flex;justify-content:space-between;font-size:10px;">
      <div>
        <span style="color:#64748b;font-size:9px;font-weight:700;text-transform:uppercase;">Ledger Account Particulars</span>
        <div style="font-size:13px;font-weight:800;color:#0f172a;margin-top:2px;">
          ${account.AccountCode} - ${account.AccountName}
        </div>
        <div style="color:#475569;margin-top:2px;">
          Category: <strong>${account.AccountCategory}</strong> | Normal Balance: <strong>${isDebitNormal ? 'Debit (Dr)' : 'Credit (Cr)'}</strong>
        </div>
      </div>
      <div style="text-align:right;">
        <span style="color:#64748b;font-size:9px;font-weight:700;text-transform:uppercase;">Closing Ledger Balance</span>
        <div style="font-size:14px;font-weight:800;color:#4f46e5;margin-top:2px;">
          ${fmtMoney(Math.abs(runningBal))} ${runningBal >= 0 ? (isDebitNormal ? 'Dr' : 'Cr') : (isDebitNormal ? 'Cr' : 'Dr')}
        </div>
        <div style="color:#64748b;font-size:9px;margin-top:2px;">Period: ${filters.dateFrom} to ${filters.dateTo}</div>
      </div>
    </div>

    <table class="print-table">
      <thead>
        <tr>
          <th style="width:30px;" class="text-center">#</th>
          <th style="width:75px;" class="text-center">Date</th>
          <th style="width:105px;">Voucher ID</th>
          <th style="width:65px;">Type</th>
          <th>Narration / Particulars</th>
          <th style="width:85px;" class="text-right">Debit (+)</th>
          <th style="width:85px;" class="text-right">Credit (-)</th>
          <th style="width:110px;" class="text-right">Running Bal</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml.length > 0 ? rowsHtml : `<tr><td colspan="8" class="text-center" style="padding:16px;">No ledger entries found for this period</td></tr>`}
      </tbody>
      <tfoot>
        <tr class="total-row">
          <td colspan="5" class="text-right" style="font-weight:800;font-size:11px;">
            PERIOD TOTALS & MOVEMENTS:
          </td>
          <td class="text-right font-mono" style="font-weight:800;font-size:11px;">${fmtMoney(totalDebit)}</td>
          <td class="text-right font-mono" style="font-weight:800;font-size:11px;">${fmtMoney(totalCredit)}</td>
          <td class="text-right font-mono" style="font-weight:800;font-size:11px;color:#4f46e5;">
            ${fmtMoney(Math.abs(runningBal))}
          </td>
        </tr>
      </tfoot>
    </table>
  `;
}

/**
 * Generates Accounts Receivable Schedule HTML
 */
export function generateReceivablesHtml(state: ERPState): string {
  const customers = state.chartOfAccounts.filter((a) => a.AccountCategory === 'Customer' && a.LevelNo === 3);
  let totalReceivable = 0;

  const rowsHtml = customers.map((c, idx) => {
    const bal = erpStorage.getAccountBalance(c.AccountCode, state);
    totalReceivable += bal;

    return `
      <tr>
        <td class="text-center font-mono">${idx + 1}</td>
        <td class="font-mono"><strong>${c.AccountCode}</strong></td>
        <td><strong>${c.AccountName}</strong></td>
        <td>${c.City || '—'}</td>
        <td class="font-mono">${c.Phone || '—'}</td>
        <td class="text-right font-mono">${fmtMoney(c.CreditLimit || 0)}</td>
        <td class="text-right font-mono font-bold" style="color:#0f172a;">${fmtMoney(bal)}</td>
      </tr>
    `;
  }).join('');

  return `
    <table class="print-table">
      <thead>
        <tr>
          <th style="width:35px;" class="text-center">#</th>
          <th style="width:100px;">Customer Code</th>
          <th>Customer Title</th>
          <th style="width:100px;">City</th>
          <th style="width:110px;">Phone</th>
          <th style="width:100px;" class="text-right">Credit Limit</th>
          <th style="width:120px;" class="text-right">Closing Balance</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
      <tfoot>
        <tr class="total-row">
          <td colspan="6" class="text-right" style="font-weight:800;font-size:11px;">
            TOTAL ACCOUNTS RECEIVABLE:
          </td>
          <td class="text-right font-mono" style="font-weight:800;font-size:12px;color:#4f46e5;">
            ${fmtMoney(totalReceivable)}
          </td>
        </tr>
      </tfoot>
    </table>
  `;
}

/**
 * Generates Accounts Payable Schedule HTML
 */
export function generatePayablesHtml(state: ERPState): string {
  const vendors = state.chartOfAccounts.filter((a) => a.AccountCategory === 'Vendor' && a.LevelNo === 3);
  let totalPayable = 0;

  const rowsHtml = vendors.map((v, idx) => {
    const bal = erpStorage.getAccountBalance(v.AccountCode, state);
    totalPayable += bal;

    return `
      <tr>
        <td class="text-center font-mono">${idx + 1}</td>
        <td class="font-mono"><strong>${v.AccountCode}</strong></td>
        <td><strong>${v.AccountName}</strong></td>
        <td>${v.City || '—'}</td>
        <td class="font-mono">${v.Phone || '—'}</td>
        <td class="font-mono">${v.SaleTaxNo || '—'}</td>
        <td class="text-right font-mono font-bold" style="color:#0f172a;">${fmtMoney(bal)}</td>
      </tr>
    `;
  }).join('');

  return `
    <table class="print-table">
      <thead>
        <tr>
          <th style="width:35px;" class="text-center">#</th>
          <th style="width:100px;">Vendor Code</th>
          <th>Supplier Title</th>
          <th style="width:100px;">City</th>
          <th style="width:110px;">Phone</th>
          <th style="width:110px;">Tax Reg #</th>
          <th style="width:120px;" class="text-right">Closing Payable</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
      <tfoot>
        <tr class="total-row">
          <td colspan="6" class="text-right" style="font-weight:800;font-size:11px;">
            TOTAL ACCOUNTS PAYABLE:
          </td>
          <td class="text-right font-mono" style="font-weight:800;font-size:12px;color:#dc2626;">
            ${fmtMoney(totalPayable)}
          </td>
        </tr>
      </tfoot>
    </table>
  `;
}

/**
 * Generates Profit & Loss Statement HTML
 */
export function generateProfitLossHtml(state: ERPState, filters: ReportFilterState): string {
  const level3Accounts = state.chartOfAccounts.filter((a) => a.LevelNo === 3);
  const revenueAccounts = level3Accounts.filter((a) => a.AccountCategory === 'Income');
  const expenseAccounts = level3Accounts.filter((a) => a.AccountCategory === 'Expense');

  const grossSales = revenueAccounts.reduce(
    (sum, a) => sum + Math.max(0, erpStorage.getAccountBalance(a.AccountCode, state)),
    0
  );
  const totalExpenses = expenseAccounts.reduce(
    (sum, a) => sum + Math.max(0, erpStorage.getAccountBalance(a.AccountCode, state)),
    0
  );
  const netProfit = grossSales - totalExpenses;

  const revRows = revenueAccounts.map((a) => `
    <tr>
      <td class="font-mono">${a.AccountCode}</td>
      <td><strong>${a.AccountName}</strong></td>
      <td class="text-right font-mono">${fmtMoney(Math.max(0, erpStorage.getAccountBalance(a.AccountCode, state)))}</td>
    </tr>
  `).join('');

  const expRows = expenseAccounts.map((a) => `
    <tr>
      <td class="font-mono">${a.AccountCode}</td>
      <td><strong>${a.AccountName}</strong></td>
      <td class="text-right font-mono">${fmtMoney(Math.max(0, erpStorage.getAccountBalance(a.AccountCode, state)))}</td>
    </tr>
  `).join('');

  return `
    <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:8px 12px;border-radius:4px;margin-bottom:14px;font-size:10px;">
      <strong>Statement Period:</strong> ${filters.dateFrom} to ${filters.dateTo} | <strong>Fiscal Year:</strong> FY ${state.activeFiscalYear}
    </div>

    <!-- Operating Revenues -->
    <div style="font-weight:800;font-size:12px;color:#0f172a;margin-bottom:6px;border-bottom:1px solid #0f172a;padding-bottom:3px;">
      OPERATING REVENUES & SALES
    </div>
    <table class="print-table" style="margin-top:4px;">
      <thead>
        <tr>
          <th style="width:110px;">Account Code</th>
          <th>Revenue Stream</th>
          <th style="width:140px;" class="text-right">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${revRows.length > 0 ? revRows : `<tr><td colspan="3" class="text-center">No revenue recorded</td></tr>`}
      </tbody>
      <tfoot>
        <tr class="total-row">
          <td colspan="2" class="text-right">TOTAL OPERATING REVENUES:</td>
          <td class="text-right font-mono font-bold" style="color:#16a34a;">${fmtMoney(grossSales)}</td>
        </tr>
      </tfoot>
    </table>

    <!-- Operating Expenses -->
    <div style="font-weight:800;font-size:12px;color:#0f172a;margin-top:16px;margin-bottom:6px;border-bottom:1px solid #0f172a;padding-bottom:3px;">
      OPERATING & ADMINISTRATIVE EXPENSES
    </div>
    <table class="print-table" style="margin-top:4px;">
      <thead>
        <tr>
          <th style="width:110px;">Account Code</th>
          <th>Expense Particulars</th>
          <th style="width:140px;" class="text-right">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${expRows.length > 0 ? expRows : `<tr><td colspan="3" class="text-center">No expenses recorded</td></tr>`}
      </tbody>
      <tfoot>
        <tr class="total-row">
          <td colspan="2" class="text-right">TOTAL OPERATING EXPENSES:</td>
          <td class="text-right font-mono font-bold" style="color:#dc2626;">${fmtMoney(totalExpenses)}</td>
        </tr>
      </tfoot>
    </table>

    <!-- Net Profit / Loss Banner -->
    <div style="background:#f1f5f9;border:2px solid #0f172a;padding:12px 16px;border-radius:4px;display:flex;justify-content:space-between;align-items:center;margin-top:16px;">
      <div>
        <div style="font-size:13px;font-weight:800;color:#0f172a;text-transform:uppercase;">
          NET OPERATING PROFIT / (LOSS)
        </div>
        <div style="font-size:9.5px;color:#64748b;">(Revenues less all Operating and Administrative Expenses)</div>
      </div>
      <div style="font-size:18px;font-weight:800;font-family:monospace;color:${netProfit >= 0 ? '#16a34a' : '#dc2626'};">
        ${fmtMoney(netProfit)}
      </div>
    </div>
  `;
}
