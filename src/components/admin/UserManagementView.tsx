import React, { useState } from 'react';
import {
  Users,
  ShieldCheck,
  CheckCircle2,
  Lock,
  UserPlus,
  RefreshCw,
  Search,
  Sliders,
  Check,
  Building,
  KeyRound,
  FileText,
  BadgeCheck,
  AlertCircle,
  Eye,
  LogOut,
  Save,
  Calendar,
} from 'lucide-react';
import { ERPState, erpStorage, ROLE_MENU_ACCESS_CONFIG } from '../../services/storageService';
import { ERPUser, ALL_SYSTEM_FORMS, FormPermissionDefinition } from '../../types/auth';

interface UserManagementViewProps {
  state: ERPState;
  onNavigate?: (tab: string) => void;
}

export const UserManagementView: React.FC<UserManagementViewProps> = ({ state, onNavigate }) => {
  const users = state.users || erpStorage.getUsers();
  const currentUser = state.currentUser || erpStorage.getCurrentUser();

  const [selectedUserId, setSelectedUserId] = useState<string>(currentUser.id);
  const [searchFilter, setSearchFilter] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [isNewUserModalOpen, setIsNewUserModalOpen] = useState(false);

  // New user form state
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('123');
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState('Sales Cashier');
  const [newUserColor, setNewUserColor] = useState('bg-indigo-600');
  const [newRestrictBackDate, setNewRestrictBackDate] = useState(false);
  const [newRestrictOldReport, setNewRestrictOldReport] = useState(false);
  const [newMinAllowedDate, setNewMinAllowedDate] = useState(() => new Date().toISOString().split('T')[0]);

  const selectedUser = users.find((u) => u.id === selectedUserId) || currentUser;
  const todayIso = new Date().toISOString().split('T')[0];

  const handleToggleDateRestriction = (
    field: 'restrictBackDateEntry' | 'restrictOldReportData',
    checked: boolean
  ) => {
    const nextBackDate =
      field === 'restrictBackDateEntry' ? checked : Boolean(selectedUser.restrictBackDateEntry);
    const nextOldReport =
      field === 'restrictOldReportData' ? checked : Boolean(selectedUser.restrictOldReportData);
    const nextMinDate =
      selectedUser.minAllowedDate || (nextBackDate || nextOldReport ? todayIso : undefined);

    erpStorage.setUserDateRestrictions(selectedUser.id, {
      restrictBackDateEntry: nextBackDate,
      restrictOldReportData: nextOldReport,
      minAllowedDate: nextMinDate,
    });
  };

  const handleUpdateMinAllowedDate = (dateVal: string) => {
    erpStorage.setUserDateRestrictions(selectedUser.id, {
      restrictBackDateEntry: Boolean(selectedUser.restrictBackDateEntry),
      restrictOldReportData: Boolean(selectedUser.restrictOldReportData),
      minAllowedDate: dateVal || undefined,
    });
  };

  // Categories in system
  const categories: Array<FormPermissionDefinition['category']> = [
    'Core',
    'Sales',
    'Purchasing',
    'Financials',
    'Inventory',
    'Masters',
    'Reports',
    'Administration',
  ];

  // Forms filtered by category and search
  const filteredForms = ALL_SYSTEM_FORMS.filter((form) => {
    const matchesCat = filterCategory === 'ALL' || form.category === filterCategory;
    const matchesSearch =
      form.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      form.code.toLowerCase().includes(searchFilter.toLowerCase()) ||
      form.shortLabel.toLowerCase().includes(searchFilter.toLowerCase());
    return matchesCat && matchesSearch;
  });

  // Check if form is allowed for selected user
  const isFormAllowed = (formId: string) => {
    if (selectedUser.isSystemAdmin || selectedUser.role === 'Super Administrator') return true;
    return selectedUser.allowedForms.includes(formId);
  };

  // Toggle single form permission
  const handleToggleForm = (formId: string) => {
    if (selectedUser.isSystemAdmin && formId === 'user_management') {
      return;
    }

    let updatedForms: string[];
    if (selectedUser.allowedForms.includes(formId)) {
      updatedForms = selectedUser.allowedForms.filter((id) => id !== formId);
    } else {
      updatedForms = [...selectedUser.allowedForms, formId];
    }

    erpStorage.setUserAllowedForms(selectedUser.id, updatedForms);
  };

  // Apply default forms for current role
  const handleResetToRoleDefaults = () => {
    const defaultForms = ROLE_MENU_ACCESS_CONFIG[selectedUser.role] || [];
    erpStorage.setUserAllowedForms(selectedUser.id, defaultForms);
  };

  // Grant all forms
  const handleGrantAll = () => {
    const allIds = ALL_SYSTEM_FORMS.map((f) => f.id);
    erpStorage.setUserAllowedForms(selectedUser.id, allIds);
  };

  // Revoke all forms
  const handleRevokeAll = () => {
    erpStorage.setUserAllowedForms(selectedUser.id, []);
  };

  // Switch active user session & open their Module Form Shortcuts
  const handleSwitchSession = (userId: string) => {
    erpStorage.setCurrentUser(userId);
    setSelectedUserId(userId);
    if (onNavigate) {
      onNavigate('app_shortcuts');
    }
  };

  // Create new user
  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !newFullName.trim()) return;

    const roleDefaults = ROLE_MENU_ACCESS_CONFIG[newRole] || [];
    const newUser: ERPUser = {
      id: `user-${Date.now()}`,
      username: newUsername.trim().toLowerCase(),
      password: newPassword.trim() || '123',
      fullName: newFullName.trim(),
      email: newEmail.trim() || `${newUsername.trim().toLowerCase()}@apexmart.com`,
      role: newRole,
      avatarColor: newUserColor,
      allowedForms: [...roleDefaults],
      isActive: true,
      isSystemAdmin: newRole === 'Super Administrator',
      restrictBackDateEntry: newRestrictBackDate,
      restrictOldReportData: newRestrictOldReport,
      minAllowedDate:
        newRestrictBackDate || newRestrictOldReport ? newMinAllowedDate || todayIso : undefined,
    };

    erpStorage.addUser(newUser);
    setSelectedUserId(newUser.id);
    setIsNewUserModalOpen(false);
    setNewRestrictBackDate(false);
    setNewRestrictOldReport(false);
    setNewMinAllowedDate(todayIso);

    // Reset inputs
    setNewUsername('');
    setNewPassword('123');
    setNewFullName('');
    setNewEmail('');
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Banner / Breadcrumb */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
              Role Based Access Control (RBAC)
            </span>
            <span className="text-xs text-slate-500 font-mono">SA11-SEC-AUTH</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">User Roles & Form Permissions</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Configure granular access levels where users access only authorized forms. When an account logs in, the left sidebar navigation dynamically renders only their granted forms.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => setIsNewUserModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs shadow-xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create New User</span>
          </button>
        </div>
      </div>

      {/* Main Grid: User List (Left) + Form Permissions Matrix (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Users Directory (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                System Users ({users.length})
              </h2>
              <p className="text-xs text-slate-500">Select a user to inspect and modify permissions</p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
            {users.map((user) => {
              const isSelected = user.id === selectedUser.id;
              const isCurrentSession = user.id === currentUser.id;
              const allowedCount = user.isSystemAdmin ? ALL_SYSTEM_FORMS.length : user.allowedForms.length;

              return (
                <div
                  key={user.id}
                  onClick={() => setSelectedUserId(user.id)}
                  className={`p-3.5 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-indigo-50/70 border-l-4 border-indigo-600'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full ${user.avatarColor} text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-xs`}
                    >
                      {user.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-slate-900 text-xs truncate">
                          {user.fullName}
                        </span>
                        {isCurrentSession && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            Logged In
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="font-medium text-slate-700">{user.role}</span>
                        <span>•</span>
                        <span className="font-mono text-indigo-600 font-semibold">
                          {allowedCount} forms
                        </span>
                        {(user.restrictBackDateEntry || user.restrictOldReportData) && (
                          <>
                            <span>•</span>
                            <span className="font-mono text-amber-700 font-semibold">
                              Cutoff: {user.minAllowedDate || todayIso}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isCurrentSession && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSwitchSession(user.id);
                        }}
                        title={`Switch active login to ${user.fullName}`}
                        className="px-2.5 py-1 rounded bg-slate-100 hover:bg-emerald-600 hover:text-white text-slate-700 text-[11px] font-medium transition-colors border border-slate-200 cursor-pointer flex items-center gap-1"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Login</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Permission Matrix for Selected User (8 cols) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col">
          {/* Header of Selected User */}
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 rounded-full ${selectedUser.avatarColor} text-white font-bold flex items-center justify-center text-sm shadow-sm shrink-0`}
              >
                {selectedUser.username.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-bold text-slate-900">{selectedUser.fullName}</h2>
                  <span className="px-2 py-0.5 rounded text-xs font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200">
                    {selectedUser.role}
                  </span>
                  {selectedUser.id === currentUser.id && (
                    <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                      Current Active User
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500 mt-1 flex items-center gap-3 flex-wrap">
                  <span>Username: <strong className="font-mono text-slate-700">@{selectedUser.username}</strong></span>
                  <span>•</span>
                  <span>Email: {selectedUser.email}</span>
                  <span>•</span>
                  <span>
                    Access: <strong className="text-indigo-600">{selectedUser.isSystemAdmin ? 'All System Forms (Administrator)' : `${selectedUser.allowedForms.length} of ${ALL_SYSTEM_FORMS.length} forms`}</strong>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {selectedUser.id !== currentUser.id && (
                <button
                  onClick={() => handleSwitchSession(selectedUser.id)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Switch Login To This User</span>
                </button>
              )}
            </div>
          </div>

          {/* Date Security & Back-Date / Report Cutoff Controls */}
          <div className="p-4 bg-slate-50/70 border-b border-slate-200 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
                <div>
                  <h3 className="font-bold text-slate-900">
                    Date Security, Back-Date Entry &amp; Old Report Data Cutoff
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Block back-dated transactions across all data entry forms and hide historical report data before the given date.
                  </p>
                </div>
              </div>

              {(selectedUser.restrictBackDateEntry || selectedUser.restrictOldReportData) && (
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-mono text-[11px] font-bold">
                  Active Cutoff: {selectedUser.minAllowedDate || todayIso}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-white cursor-pointer hover:border-indigo-300 transition-colors">
                <input
                  type="checkbox"
                  checked={Boolean(selectedUser.restrictBackDateEntry)}
                  onChange={(e) =>
                    handleToggleDateRestriction('restrictBackDateEntry', e.target.checked)
                  }
                  className="mt-0.5 w-4 h-4 rounded text-indigo-600 border-slate-300 cursor-pointer"
                />
                <div>
                  <div className="font-semibold text-slate-900">Restrict Back-Date Entry</div>
                  <div className="text-[11px] text-slate-500">
                    Disallow entry before cutoff date in all forms
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-white cursor-pointer hover:border-indigo-300 transition-colors">
                <input
                  type="checkbox"
                  checked={Boolean(selectedUser.restrictOldReportData)}
                  onChange={(e) =>
                    handleToggleDateRestriction('restrictOldReportData', e.target.checked)
                  }
                  className="mt-0.5 w-4 h-4 rounded text-indigo-600 border-slate-300 cursor-pointer"
                />
                <div>
                  <div className="font-semibold text-slate-900">Hide Old Report Data</div>
                  <div className="text-[11px] text-slate-500">
                    Hide records before cutoff date in all reports
                  </div>
                </div>
              </label>

              <div className="p-2.5 rounded-lg border border-slate-200 bg-white space-y-1">
                <label className="block font-semibold text-slate-700 text-[11px]">
                  Given Cutoff / Minimum Allowed Date
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={selectedUser.minAllowedDate || todayIso}
                    onChange={(e) => handleUpdateMinAllowedDate(e.target.value)}
                    disabled={
                      !selectedUser.restrictBackDateEntry && !selectedUser.restrictOldReportData
                    }
                    className="flex-1 px-2 py-1 border border-slate-300 rounded font-mono text-xs bg-white disabled:bg-slate-100 disabled:text-slate-400 outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    disabled={
                      !selectedUser.restrictBackDateEntry && !selectedUser.restrictOldReportData
                    }
                    onClick={() => handleUpdateMinAllowedDate(todayIso)}
                    className="px-2 py-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 disabled:opacity-50 cursor-pointer"
                  >
                    Today
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions Bar */}
          <div className="p-3 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-slate-600 font-semibold">Bulk Actions:</span>
              <button
                onClick={handleResetToRoleDefaults}
                className="px-2.5 py-1 rounded bg-white hover:bg-slate-200 text-slate-700 border border-slate-300 font-medium transition-colors flex items-center gap-1 cursor-pointer"
                title="Reset to default forms specified for this role"
              >
                <RefreshCw className="w-3 h-3 text-indigo-600" />
                <span>Reset to Role Defaults</span>
              </button>
              <button
                onClick={handleGrantAll}
                className="px-2.5 py-1 rounded bg-white hover:bg-slate-200 text-slate-700 border border-slate-300 font-medium transition-colors flex items-center gap-1 cursor-pointer"
              >
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>Grant All Forms</span>
              </button>
              <button
                onClick={handleRevokeAll}
                className="px-2.5 py-1 rounded bg-white hover:bg-slate-200 text-slate-700 border border-slate-300 font-medium transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Lock className="w-3 h-3 text-rose-600" />
                <span>Revoke All Except Dashboard</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Search forms..."
                className="pl-8 pr-3 py-1 bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none w-44"
              />
            </div>
          </div>

          {/* Category Tabs Filter */}
          <div className="px-4 py-2 bg-white border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto scrollbar-none text-xs">
            <button
              onClick={() => setFilterCategory('ALL')}
              className={`px-3 py-1 rounded-full font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filterCategory === 'ALL'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Categories ({ALL_SYSTEM_FORMS.length})
            </button>
            {categories.map((cat) => {
              const countInCat = ALL_SYSTEM_FORMS.filter((f) => f.category === cat).length;
              return (
                <button
                  key={cat}
                  onClick={() => setFilterCategory(cat)}
                  className={`px-3 py-1 rounded-full font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    filterCategory === cat
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat} ({countInCat})
                </button>
              );
            })}
          </div>

          {/* Form Checklist Table */}
          <div className="p-4 overflow-y-auto max-h-[480px] divide-y divide-slate-100">
            {filteredForms.map((form) => {
              const allowed = isFormAllowed(form.id);

              return (
                <div
                  key={form.id}
                  onClick={() => handleToggleForm(form.id)}
                  className={`py-3 px-3 rounded-lg flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                    allowed
                      ? 'bg-emerald-50/40 hover:bg-emerald-50/80'
                      : 'hover:bg-slate-50 opacity-70 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={allowed}
                      onChange={() => handleToggleForm(form.id)}
                      disabled={selectedUser.isSystemAdmin}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-slate-900">{form.name}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-200 text-slate-700">
                          {form.code}
                        </span>
                        <span className="px-1.5 py-0.2 text-[10px] font-medium rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {form.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">{form.description}</p>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    {allowed ? (
                      <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200">
                        <Check className="w-3.5 h-3.5" />
                        <span>Authorized in Menu</span>
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                        Hidden from Menu
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Live Notice */}
          <div className="p-3 bg-amber-50 border-t border-amber-200 text-amber-900 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Changes to user form access are saved immediately to local storage and dynamically update the Left Sidebar Menu for that user.
            </span>
          </div>
        </div>
      </div>

      {/* Create New User Modal */}
      {isNewUserModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-indigo-600" />
                Add New Role-Based User
              </h3>
              <button
                onClick={() => setIsNewUserModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-semibold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Username *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. sales_operator"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kamran Malik"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="e.g. kamran@apexmart.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Logon Password
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 123"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Role Template
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white cursor-pointer"
                >
                  <option value="Sales Cashier">Sales Cashier (Sale Invoice + Sale Return only)</option>
                  <option value="Purchase Officer">Purchase Officer (Purchase Bill + Purchase Return only)</option>
                  <option value="Senior Accountant">Senior Accountant (Vouchers, COA, Cheques, Reports)</option>
                  <option value="Warehouse Storekeeper">Warehouse Storekeeper (Inventory, Items, Catalog)</option>
                  <option value="Compliance & Audit Officer">Compliance & Audit Officer (Unpost, Summary, Statements)</option>
                  <option value="Super Administrator">Super Administrator (Full System Access)</option>
                  <option value="Custom User">Custom User (Specify custom forms after creation)</option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Initial menu permissions will be automatically mapped to this role's template.
                </p>
              </div>

              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5">
                <div className="font-semibold text-xs text-slate-800 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  <span>Date Restriction Options (Optional)</span>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newRestrictBackDate}
                    onChange={(e) => setNewRestrictBackDate(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-indigo-600 border-slate-300"
                  />
                  <span>Restrict back-date entry in all Data Entry forms</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newRestrictOldReport}
                    onChange={(e) => setNewRestrictOldReport(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-indigo-600 border-slate-300"
                  />
                  <span>Do not view old data in reports before given date</span>
                </label>
                {(newRestrictBackDate || newRestrictOldReport) && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Given Cutoff Date
                    </label>
                    <input
                      type="date"
                      value={newMinAllowedDate}
                      onChange={(e) => setNewMinAllowedDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-mono outline-none"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Avatar Color
                </label>
                <div className="flex items-center gap-2">
                  {['bg-indigo-600', 'bg-emerald-600', 'bg-blue-600', 'bg-purple-600', 'bg-amber-600', 'bg-rose-600', 'bg-teal-600'].map(
                    (color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setNewUserColor(color)}
                        className={`w-6 h-6 rounded-full ${color} transition-transform ${
                          newUserColor === color ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : ''
                        }`}
                      />
                    )
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewUserModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-medium hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
                >
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
