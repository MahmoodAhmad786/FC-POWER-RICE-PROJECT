import { ChartAccount, TAccountClass } from '../types/erp';

export const ACCOUNT_CLASSES: {
  id: TAccountClass;
  label: string;
  shortCode: string;
  defaultPrefix: string;
  statement: 'B' | 'P';
  defaultNormal: 'D' | 'C';
  color: string;
}[] = [
  {
    id: 'Assets A',
    label: 'Assets (A)',
    shortCode: 'A',
    defaultPrefix: '01',
    statement: 'B',
    defaultNormal: 'D',
    color: 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-500/20',
  },
  {
    id: 'Liabilities L',
    label: 'Liabilities (L)',
    shortCode: 'L',
    defaultPrefix: '02',
    statement: 'B',
    defaultNormal: 'C',
    color: 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20',
  },
  {
    id: 'Capital C',
    label: 'Capital (C)',
    shortCode: 'C',
    defaultPrefix: '03',
    statement: 'B',
    defaultNormal: 'C',
    color: 'bg-purple-50 text-purple-700 border-purple-200 ring-purple-500/20',
  },
  {
    id: 'Revenue R',
    label: 'Revenue (R)',
    shortCode: 'R',
    defaultPrefix: '04',
    statement: 'P',
    defaultNormal: 'C',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20',
  },
  {
    id: 'Expenses E',
    label: 'Expenses (E)',
    shortCode: 'E',
    defaultPrefix: '05',
    statement: 'P',
    defaultNormal: 'D',
    color: 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20',
  },
];

export const ACCOUNT_CATEGORIES = [
  'Cash',
  'Bank',
  'Customer',
  'Vendor',
  'Director',
  'Payroll',
  'Other',
  'Inventory',
  'Assets',
] as const;

export type TAccountCategoryItem = (typeof ACCOUNT_CATEGORIES)[number];

export const ACCOUNT_CATEGORY_META: Record<
  string,
  { label: string; color: string; bg: string; text: string; border: string; defaultBSPL: 'B' | 'P'; defaultClass: TAccountClass }
> = {
  Cash: {
    label: 'Cash',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bg: 'bg-emerald-100',
    text: 'text-emerald-800',
    border: 'border-emerald-200',
    defaultBSPL: 'B',
    defaultClass: 'Assets A',
  },
  Bank: {
    label: 'Bank',
    color: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    bg: 'bg-cyan-100',
    text: 'text-cyan-800',
    border: 'border-cyan-200',
    defaultBSPL: 'B',
    defaultClass: 'Assets A',
  },
  Customer: {
    label: 'Customer',
    color: 'bg-blue-50 text-blue-700 border-blue-200',
    bg: 'bg-blue-100',
    text: 'text-blue-800',
    border: 'border-blue-200',
    defaultBSPL: 'B',
    defaultClass: 'Assets A',
  },
  Vendor: {
    label: 'Vendor',
    color: 'bg-amber-50 text-amber-700 border-amber-200',
    bg: 'bg-amber-100',
    text: 'text-amber-800',
    border: 'border-amber-200',
    defaultBSPL: 'B',
    defaultClass: 'Liabilities L',
  },
  Director: {
    label: 'Director',
    color: 'bg-purple-50 text-purple-700 border-purple-200',
    bg: 'bg-purple-100',
    text: 'text-purple-800',
    border: 'border-purple-200',
    defaultBSPL: 'B',
    defaultClass: 'Capital C',
  },
  Payroll: {
    label: 'Payroll',
    color: 'bg-rose-50 text-rose-700 border-rose-200',
    bg: 'bg-rose-100',
    text: 'text-rose-800',
    border: 'border-rose-200',
    defaultBSPL: 'P',
    defaultClass: 'Expenses E',
  },
  Other: {
    label: 'Other',
    color: 'bg-slate-100 text-slate-700 border-slate-200',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-200',
    defaultBSPL: 'B',
    defaultClass: 'Assets A',
  },
  Inventory: {
    label: 'Inventory',
    color: 'bg-teal-50 text-teal-700 border-teal-200',
    bg: 'bg-teal-100',
    text: 'text-teal-800',
    border: 'border-teal-200',
    defaultBSPL: 'B',
    defaultClass: 'Assets A',
  },
  Assets: {
    label: 'Assets',
    color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    bg: 'bg-indigo-100',
    text: 'text-indigo-800',
    border: 'border-indigo-200',
    defaultBSPL: 'B',
    defaultClass: 'Assets A',
  },
};

/**
 * Determine AccountType class for any account:
 * 'Assets A' | 'Liabilities L' | 'Capital C' | 'Revenue R' | 'Expenses E'
 */
export function getAccountTypeClass(acc: Partial<ChartAccount>): TAccountClass {
  const t = acc.AccountType;
  if (t === 'Assets A' || t === 'Liabilities L' || t === 'Capital C' || t === 'Revenue R' || t === 'Expenses E') {
    return t;
  }
  if (t === 'A') return 'Assets A';
  if (t === 'L') return 'Liabilities L';
  if (t === 'C' && (acc.AccountCategory === 'Capital' || acc.AccountCategory === 'Director' || acc.AccountName?.toLowerCase().includes('capital') || acc.AccountName?.toLowerCase().includes('equity'))) {
    return 'Capital C';
  }
  if (t === 'R') return 'Revenue R';
  if (t === 'E') return 'Expenses E';

  const category = acc.AccountCategory;
  if (category === 'Asset' || category === 'Assets' || category === 'Cash' || category === 'Bank' || category === 'Customer' || category === 'Inventory') {
    return 'Assets A';
  }
  if (category === 'Expense' || category === 'Payroll') {
    return 'Expenses E';
  }
  if (category === 'Income') {
    return 'Revenue R';
  }
  if (category === 'Capital' || category === 'Director') {
    return 'Capital C';
  }
  if (category === 'Liability' || category === 'Vendor') {
    return 'Liabilities L';
  }

  const name = (acc.AccountName || '').toLowerCase();
  const code = (acc.AccountCode || '').trim();

  if (name.includes('capital') || name.includes('equity') || name.includes('retained earnings') || name.includes('shareholder')) {
    return 'Capital C';
  }

  // Prefix checking
  if (code.startsWith('01')) {
    return 'Assets A';
  }
  if (code.startsWith('02-003') || code.startsWith('02003')) {
    return 'Capital C';
  }
  if (code.startsWith('02')) {
    return 'Liabilities L';
  }
  if (code.startsWith('03')) {
    if (name.includes('revenue') || name.includes('sales') || name.includes('income') || name.includes('earning')) {
      return 'Revenue R';
    }
    return 'Revenue R';
  }
  if (code.startsWith('04') || code.startsWith('05')) {
    return 'Expenses E';
  }

  if (category === 'Liability') {
    return 'Liabilities L';
  }

  return 'Assets A';
}

/**
 * Parses any account code into its 3 levels:
 * Level 1 (2 digits), Level 2 (3 digits), Level 3 (4 digits)
 */
export function parseAccountCode(code: string): {
  l1: string;
  l2: string;
  l3: string;
  cleanDigits: string;
} {
  const trimmed = (code || '').trim();
  if (trimmed.includes('-')) {
    const parts = trimmed.split('-');
    const l1 = (parts[0] || '01').padStart(2, '0');
    const l2 = (parts[1] || '000').padStart(3, '0');
    const l3 = (parts[2] || '0000').padStart(4, '0');
    return { l1, l2, l3, cleanDigits: `${l1}${l2}${l3}` };
  } else {
    const clean = trimmed.replace(/[^0-9]/g, '');
    const l1 = clean.slice(0, 2).padEnd(2, '0') || '01';
    const l2 = clean.slice(2, 5).padEnd(3, '0') || '000';
    const l3 = clean.slice(5, 9).padEnd(4, '0') || '0000';
    return { l1, l2, l3, cleanDigits: `${l1}${l2}${l3}` };
  }
}

/**
 * Suggests Next/Max Account Code for Level 1:
 * e.g. for Asset suggests 010000000
 */
export function suggestLevel1Code(accountType: TAccountClass, allAccounts: ChartAccount[]): string {
  const match = ACCOUNT_CLASSES.find((c) => c.id === accountType);
  const defaultPrefix = match?.defaultPrefix || '01';

  // Find if any Level 1 accounts exist matching this type or prefix
  const level1Accounts = allAccounts.filter((a) => a.LevelNo === 1);
  const sameTypeL1 = level1Accounts.filter((a) => getAccountTypeClass(a) === accountType);

  if (sameTypeL1.length === 0) {
    return `${defaultPrefix}0000000`;
  }

  // Check if defaultPrefix0000000 already exists
  const targetDefault = `${defaultPrefix}0000000`;
  const exists = allAccounts.some((a) => parseAccountCode(a.AccountCode).cleanDigits === targetDefault);
  if (!exists) {
    return targetDefault;
  }

  // Find max Level 1 prefix among same type
  const prefixes = sameTypeL1.map((a) => parseInt(parseAccountCode(a.AccountCode).l1, 10)).filter((n) => !isNaN(n));
  const maxPrefix = Math.max(parseInt(defaultPrefix, 10), ...prefixes);
  const nextPrefixStr = String(maxPrefix).padStart(2, '0');
  const candidate = `${nextPrefixStr}0000000`;
  const candExists = allAccounts.some((a) => parseAccountCode(a.AccountCode).cleanDigits === candidate);
  if (!candExists) {
    return candidate;
  }

  const nextAvailablePrefix = String(maxPrefix + 1).padStart(2, '0');
  return `${nextAvailablePrefix}0000000`;
}

/**
 * Suggests Next Group Account ID for Level 2:
 * User selects Level 1 Account -> suggests next Group ID like 010010000, 010020000, etc.
 */
export function suggestLevel2Code(level1AccountCode: string, allAccounts: ChartAccount[]): string {
  const { l1 } = parseAccountCode(level1AccountCode);

  // Find all Level 2 accounts whose Level 1 prefix matches or whose MasterCode is level1AccountCode
  const level2Accounts = allAccounts.filter(
    (a) =>
      a.LevelNo === 2 &&
      (a.MasterCode === level1AccountCode || parseAccountCode(a.AccountCode).l1 === l1)
  );

  const existingSeqs = level2Accounts
    .map((a) => parseInt(parseAccountCode(a.AccountCode).l2, 10))
    .filter((n) => !isNaN(n) && n > 0);

  const maxSeq = existingSeqs.length > 0 ? Math.max(...existingSeqs) : 0;
  const nextSeq = maxSeq + 1;
  const nextSeqStr = String(nextSeq).padStart(3, '0');

  return `${l1}${nextSeqStr}0000`;
}

/**
 * Suggests Max / Next Account ID for Level 3:
 * User selects Level 2 Account -> suggests next postable Ledger ID like 010010001, 010010006, etc.
 */
export function suggestLevel3Code(level2AccountCode: string, allAccounts: ChartAccount[]): string {
  const { l1, l2 } = parseAccountCode(level2AccountCode);

  // Find all Level 3 accounts under this Level 2
  const level3Accounts = allAccounts.filter(
    (a) =>
      a.LevelNo === 3 &&
      (a.MasterCode === level2AccountCode ||
        (parseAccountCode(a.AccountCode).l1 === l1 && parseAccountCode(a.AccountCode).l2 === l2))
  );

  const existingSeqs = level3Accounts
    .map((a) => parseInt(parseAccountCode(a.AccountCode).l3, 10))
    .filter((n) => !isNaN(n) && n > 0);

  const maxSeq = existingSeqs.length > 0 ? Math.max(...existingSeqs) : 0;
  const nextSeq = maxSeq + 1;
  const nextSeqStr = String(nextSeq).padStart(4, '0');

  return `${l1}${l2}${nextSeqStr}`;
}

/**
 * Formats a 9-digit account code into standard hyphenated format (e.g. 010010001 -> 01-001-0001)
 */
export function formatWithHyphens(code: string): string {
  const { l1, l2, l3 } = parseAccountCode(code);
  return `${l1}-${l2}-${l3}`;
}
