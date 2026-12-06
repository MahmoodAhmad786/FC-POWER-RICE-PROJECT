import React, { useState } from 'react';
import {
  Store,
  Lock,
  User,
  Calendar,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  Check,
} from 'lucide-react';
import { ERPState, erpStorage } from '../../services/storageService';
import { ERPUser, ALL_SYSTEM_FORMS } from '../../types/auth';

interface LoginViewProps {
  state: ERPState;
  onLoginSuccess: (user: ERPUser) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ state, onLoginSuccess }) => {
  const users = state.users || erpStorage.getUsers();
  const initialUser = state.currentUser || users[0];

  const [username, setUsername] = useState<string>(initialUser?.username || 'admin');
  const [password, setPassword] = useState<string>(initialUser?.password || '123');
  const [selectedFiscalYear, setSelectedFiscalYear] = useState<string>(state.activeFiscalYear);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!username.trim()) {
      setErrorMessage('Please enter your username.');
      return;
    }
    const result = erpStorage.authenticateUser(username, password, selectedFiscalYear);
    if (!result.success || !result.user) {
      setErrorMessage(result.error || 'Unable to sign in with the provided credentials.');
      return;
    }
    onLoginSuccess(result.user);
  };

  const handleSelectProfile = (user: ERPUser) => {
    setUsername(user.username);
    setPassword(user.password || '123');
    setErrorMessage(null);
  };

  const handleQuickLogon = (user: ERPUser) => {
    setErrorMessage(null);
    const loggedIn = erpStorage.loginByUserId(user.id, selectedFiscalYear);
    if (!loggedIn) {
      setErrorMessage('This user profile is inactive.');
      return;
    }
    onLoginSuccess(loggedIn);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col justify-between">
      {/* Top Minimal Brand Header */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
            <Store className="w-4 h-4" />
          </div>
          <span className="text-base font-bold tracking-tight text-white whitespace-nowrap">
            {state.company?.Name || 'Apex Mart Retail ERP'}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
          <span>Local Accounting & Perpetual Inventory</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">FY {selectedFiscalYear}</span>
        </div>
      </header>

      {/* Main Centered Logon Workspace */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Panel: User Credentials Sign-In Form (5 Cols) */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="mb-6">
                <p className="text-xs font-medium text-indigo-600 mb-1">Operator Authentication</p>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Sign in to ERP Workspace
                </h1>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Enter your operator credentials to load your authorized module forms, vouchers, and reports.
                </p>
              </div>

              {errorMessage && (
                <div className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="erp-login-username"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    User ID / Username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      id="erp-login-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. admin, cashier, accountant"
                      autoComplete="username"
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="erp-login-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      id="erp-login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      autoComplete="current-password"
                      className="w-full pl-9 pr-10 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="erp-login-fy"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Active Fiscal Period
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <select
                      id="erp-login-fy"
                      value={selectedFiscalYear}
                      onChange={(e) => setSelectedFiscalYear(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20 transition-colors cursor-pointer"
                    >
                      {state.fiscalYears.map((fy) => (
                        <option key={fy.year} value={fy.year}>
                          FY {fy.year} {fy.status === '1' ? '(Open Period)' : '(Closed)'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full mt-2 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                >
                  <span>Logon & Open Authorized Forms</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
              <span>Role-Based Form Security</span>
              <span className="font-mono tabular-nums">Default PIN: 123</span>
            </div>
          </section>

          {/* Right Panel: Quick Role Logon Directory (7 Cols) */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Configured User Accounts & Role Rights</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Select an account to populate credentials or click Open Session to verify user-specific form shortcuts immediately after logon.
                  </p>
                </div>
                <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
                  {users.length} Users
                </span>
              </div>

              <div className="divide-y divide-slate-100 mt-2 max-h-[380px] overflow-y-auto">
                {users.map((u) => {
                  const isSelected = username.toLowerCase() === u.username.toLowerCase();
                  const formCount =
                    u.isSystemAdmin || u.role === 'Super Administrator'
                      ? ALL_SYSTEM_FORMS.length
                      : u.allowedForms.length;

                  return (
                    <div
                      key={u.id}
                      onClick={() => handleSelectProfile(u)}
                      className={`py-3 px-3 -mx-1 rounded-lg flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg ${u.avatarColor} text-white font-bold text-xs flex items-center justify-center shrink-0`}
                        >
                          {u.username.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {u.fullName}
                            </span>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate mt-0.5">
                            <span className="font-medium text-slate-700">{u.role}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">@{u.username}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formCount} {formCount === 1 ? 'form' : 'forms'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleQuickLogon(u);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-600 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Open Session
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-500">
              Only modules and forms granted to the logged-on user in User Roles & Form Permissions are shown after logon.
            </div>
          </section>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="px-6 py-3 border-t border-slate-200 bg-white text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
        <span>{state.company?.Name || 'Apex Mart Retail ERP'}</span>
        <span>Authorized Personnel Access Only</span>
      </footer>
    </div>
  );
};
