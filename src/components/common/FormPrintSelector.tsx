import React from 'react';
import { Printer, FileText, Receipt, Languages } from 'lucide-react';
import { PrintLanguage, PrintPaperFormat } from '../../services/printService';
import {
  FormPrintPreference,
  InventoryFormCode,
  saveFormPrintPreference,
} from '../../services/inventoryPrintTemplates';

interface FormPrintSelectorProps {
  formCode: InventoryFormCode;
  value: FormPrintPreference;
  onChange: (next: FormPrintPreference) => void;
  label?: string;
  compact?: boolean;
}

export const FormPrintSelector: React.FC<FormPrintSelectorProps> = ({
  formCode,
  value,
  onChange,
  label,
  compact = false,
}) => {
  const updatePref = (partial: Partial<FormPrintPreference>) => {
    const next: FormPrintPreference = {
      paperFormat: partial.paperFormat ?? value.paperFormat,
      language: partial.language ?? value.language,
    };
    saveFormPrintPreference(formCode, next);
    onChange(next);
  };

  const formats: { id: PrintPaperFormat; label: string; icon: React.ReactNode }[] = [
    { id: 'A4', label: 'A4 Report', icon: <FileText className="w-3 h-3" /> },
    { id: 'A5', label: 'A5 Slip', icon: <FileText className="w-3 h-3" /> },
    { id: 'THERMAL', label: 'Thermal 80mm', icon: <Receipt className="w-3 h-3" /> },
  ];

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-2 ${
        compact ? 'px-2.5 py-1' : 'px-3 py-1.5'
      } bg-slate-50 border border-slate-200 rounded-lg text-xs`}
    >
      <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
        <Printer className="w-3.5 h-3.5 text-indigo-600" />
        <span>{label || 'Print Format'}:</span>
      </span>

      <div className="inline-flex items-center bg-white border border-slate-200 rounded-md p-0.5 shadow-2xs">
        {formats.map((fmt) => {
          const active = value.paperFormat === fmt.id;
          return (
            <button
              key={fmt.id}
              type="button"
              onClick={() => updatePref({ paperFormat: fmt.id })}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
              title={`Select ${fmt.label} layout for ${formCode}`}
            >
              {fmt.icon}
              <span>{fmt.label}</span>
            </button>
          );
        })}
      </div>

      <div className="inline-flex items-center bg-white border border-slate-200 rounded-md p-0.5 shadow-2xs">
        <span className="px-1.5 text-slate-400" title="Print Language">
          <Languages className="w-3.5 h-3.5" />
        </span>
        {(['en', 'ur'] as PrintLanguage[]).map((lang) => {
          const active = value.language === lang;
          return (
            <button
              key={lang}
              type="button"
              onClick={() => updatePref({ language: lang })}
              className={`px-2 py-1 rounded text-[11px] font-semibold transition cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
              title={lang === 'ur' ? 'Print in Urdu (اردو)' : 'Print in English'}
            >
              {lang === 'ur' ? 'اردو' : 'EN'}
            </button>
          );
        })}
      </div>
    </div>
  );
};
