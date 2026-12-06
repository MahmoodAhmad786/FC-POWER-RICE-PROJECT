import React, { useState } from 'react';
import {
  Sliders,
  CheckCircle2,
  X,
  AlertCircle,
  HelpCircle,
  ArrowRight,
} from 'lucide-react';
import { ProductControl } from '../../types/erp';
import { erpStorage, ERPState } from '../../services/storageService';
import { AccountSearchCombobox } from '../common/AccountSearchCombobox';

interface ControlAccountsProps {
  state: ERPState;
  isOpen: boolean;
  onClose: () => void;
}

export const ControlAccountsModal: React.FC<ControlAccountsProps> = ({
  state,
  isOpen,
  onClose,
}) => {
  const [formData, setFormData] = useState<ProductControl>({ ...state.productControl });
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  // Level 3 postable accounts
  const postableAccounts = state.chartOfAccounts.filter((a) => a.LevelNo === 3);

  const handleAccountSelect = (fieldCode: keyof ProductControl, fieldName: keyof ProductControl, accCode: string) => {
    const acc = postableAccounts.find((a) => a.AccountCode === accCode);
    setFormData((prev) => ({
      ...prev,
      [fieldCode]: accCode,
      [fieldName]: acc ? acc.AccountName : '',
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    erpStorage.saveProductControl(formData);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-400" />
            <div>
              <h2 className="font-bold text-sm">System Control Accounts Configuration</h2>
              <p className="text-[11px] text-slate-400">
                Maps default General Ledger accounts for automated sales, purchases, returns & inventory postings
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <form onSubmit={handleSave} className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
          {savedSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Control accounts configuration saved successfully!</span>
            </div>
          )}

          <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-amber-900 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed">
              <strong>Automated Ledger Engine Rule:</strong> Whenever an invoice, bill, return, or voucher is saved, the system automatically posts balanced debit and credit records using these configured control accounts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Sales Control Account */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <label className="block font-bold text-slate-800">
                1. Sales Revenue Account (Cr. on Sale Invoice)
              </label>
              <AccountSearchCombobox
                accounts={state.chartOfAccounts}
                levelNo={3}
                filterCategory="Income"
                value={formData.SaleAccountCode}
                onChange={(acc) => handleAccountSelect('SaleAccountCode', 'saleaccountname', acc.AccountCode)}
                placeholder="Search Revenue Account..."
                showBalance={false}
              />
              <p className="text-[10px] text-slate-500">Gross sales credits will post to this revenue account.</p>
            </div>

            {/* Purchase Control Account */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <label className="block font-bold text-slate-800">
                2. Purchase Account / Cost of Purchases
              </label>
              <AccountSearchCombobox
                accounts={state.chartOfAccounts}
                levelNo={3}
                filterCategory="Expense"
                value={formData.PurchaseAccountCode}
                onChange={(acc) => handleAccountSelect('PurchaseAccountCode', 'purchaseaccountname', acc.AccountCode)}
                placeholder="Search Purchase Expense Account..."
                showBalance={false}
              />
              <p className="text-[10px] text-slate-500">Expense control account for purchase transactions.</p>
            </div>

            {/* Sale Return Account */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <label className="block font-bold text-slate-800">
                3. Sale Return & Allowances (Contra Revenue)
              </label>
              <AccountSearchCombobox
                accounts={state.chartOfAccounts}
                levelNo={3}
                filterCategory={['Income', 'Expense']}
                value={formData.SrAccountCode}
                onChange={(acc) => handleAccountSelect('SrAccountCode', 'sraccountname', acc.AccountCode)}
                placeholder="Search Sale Return Account..."
                showBalance={false}
              />
              <p className="text-[10px] text-slate-500">Debited when customers return goods.</p>
            </div>

            {/* Purchase Return Account */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <label className="block font-bold text-slate-800">
                4. Purchase Return Account (Contra Cost)
              </label>
              <AccountSearchCombobox
                accounts={state.chartOfAccounts}
                levelNo={3}
                filterCategory="Expense"
                value={formData.PrAccountCode}
                onChange={(acc) => handleAccountSelect('PrAccountCode', 'praccountname', acc.AccountCode)}
                placeholder="Search Purchase Return Account..."
                showBalance={false}
              />
              <p className="text-[10px] text-slate-500">Credited when returning items to suppliers.</p>
            </div>

            {/* Merchandise Inventory Control */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <label className="block font-bold text-slate-800">
                5. Merchandise Inventory Control (Asset)
              </label>
              <AccountSearchCombobox
                accounts={state.chartOfAccounts}
                levelNo={3}
                filterCategory="Asset"
                value={formData.InventoryAccountCode}
                onChange={(acc) => handleAccountSelect('InventoryAccountCode', 'inventroyaccountname', acc.AccountCode)}
                placeholder="Search Inventory Asset Account..."
                showBalance={false}
              />
              <p className="text-[10px] text-slate-500">Main balance sheet asset tracking current inventory value.</p>
            </div>

            {/* Cash in Hand / Till Account */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <label className="block font-bold text-slate-800">
                6. Default Cash Account (Cash Book)
              </label>
              <AccountSearchCombobox
                accounts={state.chartOfAccounts}
                levelNo={3}
                filterCategory="Cash"
                value={formData.CashAccount || ''}
                onChange={(acc) => handleAccountSelect('CashAccount', 'CashName', acc.AccountCode)}
                placeholder="Search Cash Account..."
                showBalance={false}
              />
              <p className="text-[10px] text-slate-500">Used for counter cash sales and petty cash expenses.</p>
            </div>

            {/* Freight Inward Account */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <label className="block font-bold text-slate-800">
                7. Freight & Carriage Account
              </label>
              <AccountSearchCombobox
                accounts={state.chartOfAccounts}
                levelNo={3}
                filterCategory="Expense"
                value={formData.FreightAccountCode || ''}
                onChange={(acc) => handleAccountSelect('FreightAccountCode', 'FreighAccountName', acc.AccountCode)}
                placeholder="Search Freight Account..."
                showBalance={false}
              />
              <p className="text-[10px] text-slate-500">Shipping, carriage and delivery charges.</p>
            </div>

            {/* Discount Allowed Account */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <label className="block font-bold text-slate-800">
                8. Discount Allowed Account (Expense)
              </label>
              <AccountSearchCombobox
                accounts={state.chartOfAccounts}
                levelNo={3}
                filterCategory="Expense"
                value={formData.DiscountAccountCode || ''}
                onChange={(acc) => handleAccountSelect('DiscountAccountCode', 'DiscountAccountName', acc.AccountCode)}
                placeholder="Search Discount Account..."
                showBalance={false}
              />
              <p className="text-[10px] text-slate-500">Customer line discounts and bill discounts.</p>
            </div>

            {/* Sales Tax Output (GST/VAT) */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <label className="block font-bold text-slate-800">
                9. Sales Tax (GST / VAT) Output Liability
              </label>
              <AccountSearchCombobox
                accounts={state.chartOfAccounts}
                levelNo={3}
                filterCategory="Liability"
                value={formData.SaleTaxAccountCode || ''}
                onChange={(acc) => handleAccountSelect('SaleTaxAccountCode', 'SaleTaxAccountName', acc.AccountCode)}
                placeholder="Search Sales Tax Liability Account..."
                showBalance={false}
              />
              <p className="text-[10px] text-slate-500">Tax collected from buyers for tax authority deposit.</p>
            </div>

            {/* Cheque in Hand / Clearing Account */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
              <label className="block font-bold text-slate-800">
                10. Cheques in Hand / Clearing A/c
              </label>
              <AccountSearchCombobox
                accounts={state.chartOfAccounts}
                levelNo={3}
                filterCategory={['Asset', 'Cash']}
                value={formData.ChequeAccount || ''}
                onChange={(acc) => handleAccountSelect('ChequeAccount', 'ChequeAccountName', acc.AccountCode)}
                placeholder="Search Clearing Account..."
                showBalance={false}
              />
              <p className="text-[10px] text-slate-500">Holds uncleared customer cheques before bank deposit.</p>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <span className="text-[11px] text-slate-500">ProductControl Table: saller.ProductControl</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded text-slate-600 hover:bg-slate-100 font-medium cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold shadow-xs cursor-pointer"
              >
                Save Control Accounts
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
