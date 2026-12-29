import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import {
  Wallet,
  Plus,
  Download,
  Search,
  Edit3,
  Trash2,
  X,
  CheckCircle2,
  Clock,
  Tag,
  RefreshCw,
  PieChart,
} from 'lucide-react';
import { API_BASE_URL } from '../config';
import type {
  Expense,
  ExpenseCategory,
  ExpenseSummary,
  ExpensePaymentMethod,
  ExpensePaymentStatus,
  ActivityLog,
} from '../types';

interface ExpensesViewProps {
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  addMutationLog: (
    message: string,
    action: ActivityLog['action'],
    entity: ActivityLog['entity']
  ) => void;
  showToast: (message: string, isError?: boolean) => void;
}

const PAYMENT_METHODS: ExpensePaymentMethod[] = [
  'Cash',
  'UPI',
  'Bank Transfer',
  'Cheque',
  'Other',
];

const PAYMENT_STATUSES: ExpensePaymentStatus[] = ['Paid', 'Pending'];

const CATEGORY_COLORS = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-violet-500',
  'bg-sky-500',
  'bg-rose-500',
  'bg-teal-500',
];

function formatINR(value: number): string {
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function ExpensesView({
  selectedMonth,
  setSelectedMonth,
  addMutationLog,
  showToast,
}: ExpensesViewProps) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  // Filters
  const [filterMode, setFilterMode] = useState<'month' | 'year'>('month');
  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const parsed = parseInt(selectedMonth.substring(0, 4), 10);
    return Number.isNaN(parsed) ? new Date().getFullYear() : parsed;
  });
  const [search, setSearch] = useState<string>('');
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterMethod, setFilterMethod] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');

  const availableYears = Array.from(
    { length: new Date().getFullYear() - 2020 + 2 },
    (_, i) => new Date().getFullYear() + 1 - i
  );

  // Modal state
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [formDate, setFormDate] = useState<string>(() => new Date().toISOString().substring(0, 10));
  const [formCategory, setFormCategory] = useState<string>('');
  const [isAddingCategory, setIsAddingCategory] = useState<boolean>(false);
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formMethod, setFormMethod] = useState<ExpensePaymentMethod>('Cash');
  const [formStatus, setFormStatus] = useState<ExpensePaymentStatus>('Paid');
  const [formPaidTo, setFormPaidTo] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await axios.get<ExpenseCategory[]>(`${API_BASE_URL}/api/expenses/categories`);
      setCategories(res.data);
    } catch (err) {
      console.error('Failed to fetch expense categories', err);
    }
  }, []);

  const fetchExpensesAndSummary = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (filterMode === 'month' && selectedMonth) {
        params.month = selectedMonth;
      } else {
        params.start_date = `${selectedYear}-01-01`;
        params.end_date = `${selectedYear}-12-31`;
      }
      if (filterCategory) params.category = filterCategory;
      if (filterMethod) params.payment_method = filterMethod;
      if (filterStatus) params.payment_status = filterStatus;
      if (search.trim()) params.search = search.trim();

      const summaryParams: Record<string, string> = {};
      if (filterMode === 'month' && selectedMonth) {
        summaryParams.month = selectedMonth;
      } else {
        summaryParams.start_date = `${selectedYear}-01-01`;
        summaryParams.end_date = `${selectedYear}-12-31`;
      }

      const [expRes, sumRes] = await Promise.all([
        axios.get<Expense[]>(`${API_BASE_URL}/api/expenses`, { params }),
        axios.get<ExpenseSummary>(`${API_BASE_URL}/api/expenses/summary`, { params: summaryParams }),
      ]);
      setExpenses(expRes.data);
      setSummary(sumRes.data);
    } catch (err: any) {
      console.error('Failed to fetch expenses', err);
      showToast(err?.response?.data?.detail || 'Failed to load expenses', true);
    } finally {
      setLoading(false);
    }
  }, [filterMode, selectedMonth, selectedYear, filterCategory, filterMethod, filterStatus, search, showToast]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    fetchExpensesAndSummary();
  }, [fetchExpensesAndSummary]);

  const openCreateModal = () => {
    setEditingExpense(null);
    const today = new Date().toISOString().substring(0, 10);
    const defaultDate = today.startsWith(selectedMonth) ? today : `${selectedMonth}-01`;
    setFormDate(defaultDate);
    setFormCategory(categories[0]?.name || 'Office / Misc');
    setIsAddingCategory(false);
    setNewCategoryName('');
    setFormAmount('');
    setFormMethod('Cash');
    setFormStatus('Paid');
    setFormPaidTo('');
    setFormDescription('');
    setModalOpen(true);
  };

  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    setFormDate(exp.date);
    setFormCategory(exp.category);
    setIsAddingCategory(false);
    setNewCategoryName('');
    setFormAmount(String(exp.amount));
    setFormMethod(exp.payment_method);
    setFormStatus(exp.payment_status);
    setFormPaidTo(exp.paid_to || '');
    setFormDescription(exp.description || '');
    setModalOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(formAmount);
    if (!numericAmount || numericAmount <= 0) {
      showToast('Enter a valid amount greater than 0', true);
      return;
    }

    const chosenCategory = isAddingCategory ? newCategoryName.trim() : formCategory.trim();
    if (!chosenCategory) {
      showToast('Please choose or enter an expense category', true);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        date: formDate,
        category: chosenCategory,
        amount: numericAmount,
        payment_method: formMethod,
        payment_status: formStatus,
        paid_to: formPaidTo.trim() || null,
        description: formDescription.trim() || null,
      };

      if (editingExpense) {
        await axios.put(`${API_BASE_URL}/api/expenses/${editingExpense.id}`, payload);
        addMutationLog(
          `Updated ₹${numericAmount.toFixed(2)} expense (${chosenCategory})`,
          'UPDATE',
          'Expense'
        );
        showToast('Expense updated');
      } else {
        await axios.post(`${API_BASE_URL}/api/expenses`, payload);
        addMutationLog(
          `Logged ₹${numericAmount.toFixed(2)} expense (${chosenCategory})`,
          'CREATE',
          'Expense'
        );
        showToast('Expense added');
      }

      setModalOpen(false);
      await fetchCategories();
      await fetchExpensesAndSummary();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to save expense', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (exp: Expense) => {
    const nextStatus: ExpensePaymentStatus = exp.payment_status === 'Paid' ? 'Pending' : 'Paid';
    try {
      await axios.put(`${API_BASE_URL}/api/expenses/${exp.id}`, { payment_status: nextStatus });
      addMutationLog(
        `Marked expense #${exp.id} (${exp.category}) as ${nextStatus}`,
        'UPDATE',
        'Expense'
      );
      showToast(`Marked as ${nextStatus}`);
      await fetchExpensesAndSummary();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to update status', true);
    }
  };

  const handleDeleteExpense = async (exp: Expense) => {
    try {
      await axios.delete(`${API_BASE_URL}/api/expenses/${exp.id}`);
      addMutationLog(
        `Deleted ₹${exp.amount.toFixed(2)} expense (${exp.category})`,
        'DELETE',
        'Expense'
      );
      showToast('Expense deleted');
      setConfirmDeleteId(null);
      await fetchExpensesAndSummary();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to delete expense', true);
    }
  };

  const handleExportCsv = async () => {
    try {
      const params: Record<string, string> = {};
      if (filterMode === 'month' && selectedMonth) {
        params.month = selectedMonth;
      } else {
        params.start_date = `${selectedYear}-01-01`;
        params.end_date = `${selectedYear}-12-31`;
      }
      if (filterCategory) params.category = filterCategory;
      if (filterMethod) params.payment_method = filterMethod;
      if (filterStatus) params.payment_status = filterStatus;
      if (search.trim()) params.search = search.trim();

      const res = await axios.get(`${API_BASE_URL}/api/expenses/export`, {
        params,
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `expenses_${filterMode === 'year' ? selectedYear : selectedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('CSV exported');
    } catch (err) {
      showToast('Failed to export CSV', true);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setFilterCategory('');
    setFilterMethod('');
    setFilterStatus('');
  };

  const hasActiveFilters = Boolean(search.trim() || filterCategory || filterMethod || filterStatus);

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Wallet className="h-6 w-6 text-indigo-400" />
            Business Expenses
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Track standalone business outflows for{' '}
            <b className="text-slate-200">{filterMode === 'year' ? selectedYear : selectedMonth}</b>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-[#0f1626] border border-slate-700/80 rounded-xl p-1">
            <button
              onClick={() => setFilterMode('month')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                filterMode === 'month'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Month
            </button>
            <button
              onClick={() => {
                const yr = parseInt(selectedMonth.substring(0, 4), 10);
                if (!Number.isNaN(yr)) setSelectedYear(yr);
                setFilterMode('year');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                filterMode === 'year'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Year
            </button>
          </div>

          {filterMode === 'month' ? (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="bg-[#0f1626] text-slate-100 rounded-xl px-3 py-2 border border-slate-700/80 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[40px]"
            />
          ) : (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              className="bg-[#0f1626] text-slate-100 rounded-xl px-3 py-2 border border-slate-700/80 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[40px]"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={handleExportCsv}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-medium transition-colors min-h-[40px]"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>

          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 transition-all min-h-[40px]"
          >
            <Plus className="h-4 w-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="glass p-5 rounded-3xl relative overflow-hidden">
          <div className="absolute right-0 top-0 h-24 w-24 bg-indigo-500/5 rounded-full blur-xl" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Expenses</p>
          <p className="text-3xl font-extrabold text-white mt-2">
            {formatINR(summary?.total_amount || 0)}
          </p>
          <div className="mt-3 text-xs text-indigo-400 font-semibold">
            {summary?.count || 0} {summary?.count === 1 ? 'entry' : 'entries'} recorded
          </div>
        </div>

        <div className="glass p-5 rounded-3xl relative overflow-hidden">
          <div className="absolute right-0 top-0 h-24 w-24 bg-emerald-500/5 rounded-full blur-xl" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Paid</p>
          <p className="text-3xl font-extrabold text-emerald-400 mt-2">
            {formatINR(summary?.paid_amount || 0)}
          </p>
          <div className="mt-3 text-xs text-emerald-400/80 font-semibold flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Settled outflows
          </div>
        </div>

        <div className="glass p-5 rounded-3xl relative overflow-hidden">
          <div className="absolute right-0 top-0 h-24 w-24 bg-amber-500/5 rounded-full blur-xl" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pending</p>
          <p className="text-3xl font-extrabold text-amber-300 mt-2">
            {formatINR(summary?.pending_amount || 0)}
          </p>
          <div className="mt-3 text-xs text-amber-400/80 font-semibold flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> Awaiting payment
          </div>
        </div>

        <div className="glass p-5 rounded-3xl relative overflow-hidden">
          <div className="absolute right-0 top-0 h-24 w-24 bg-violet-500/5 rounded-full blur-xl" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Top Category</p>
          <p className="text-xl font-extrabold text-white mt-2 truncate" title={summary?.top_category || 'None'}>
            {summary?.top_category || '—'}
          </p>
          <div className="mt-4 text-xs text-violet-400 font-semibold">
            {summary?.top_category
              ? formatINR(summary.top_category_amount)
              : 'No spend in this period'}
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      {summary && summary.categories.length > 0 && (
        <div className="glass p-5 rounded-3xl">
          <div className="flex items-center gap-2 mb-4">
            <PieChart className="h-4 w-4 text-indigo-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Category Breakdown
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3.5">
            {summary.categories.map((cat, idx) => (
              <div key={cat.category} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200 truncate pr-2">
                    {cat.category}{' '}
                    <span className="text-slate-500 font-normal">({cat.count})</span>
                  </span>
                  <span className="font-mono text-slate-300 whitespace-nowrap">
                    {formatINR(cat.total_amount)} · {cat.percentage.toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}`}
                    style={{ width: `${Math.min(100, Math.max(2, cat.percentage))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="glass p-2.5 sm:p-4 rounded-2xl flex flex-col lg:flex-row lg:items-center gap-2 sm:gap-3">
        <div className="relative flex-1 min-w-0 sm:min-w-[200px]">
          <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search payee, note, or category..."
            className="w-full bg-[#0b101d] border border-slate-700/80 rounded-xl pl-8 sm:pl-9 pr-3 py-1.5 sm:py-2 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="grid grid-cols-3 sm:flex sm:flex-wrap lg:flex-nowrap items-center gap-1.5 sm:gap-3">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="min-w-0 bg-[#0b101d] border border-slate-700/80 rounded-xl px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={filterMethod}
            onChange={(e) => setFilterMethod(e.target.value)}
            className="min-w-0 bg-[#0b101d] border border-slate-700/80 rounded-xl px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Methods</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="min-w-0 bg-[#0b101d] border border-slate-700/80 rounded-xl px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Statuses</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="px-3 py-2 text-xs font-semibold text-slate-400 hover:text-white rounded-xl bg-slate-800/70 hover:bg-slate-700 transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {/* Ledger Table */}
      <div className="glass rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/40 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Paid To</th>
                <th className="py-3.5 px-4">Note</th>
                <th className="py-3.5 px-4">Method</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Amount</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-slate-400">
                    <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-indigo-400" />
                    Loading expenses...
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-slate-500">
                    <Wallet className="h-8 w-8 mx-auto mb-2 text-slate-600 stroke-[1.5]" />
                    <p className="font-semibold text-slate-300">No expenses found</p>
                    <p className="text-xs mt-1">
                      {hasActiveFilters
                        ? 'Try adjusting or clearing your filters.'
                        : 'Click "Add Expense" to log your first business outflow.'}
                    </p>
                  </td>
                </tr>
              ) : (
                expenses.map((exp) => (
                  <tr
                    key={exp.id}
                    className="hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-300 whitespace-nowrap">
                      {exp.date}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold">
                        <Tag className="h-3 w-3" />
                        {exp.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-200 font-medium">
                      {exp.paid_to || <span className="text-slate-600">—</span>}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 max-w-[260px] truncate" title={exp.description || ''}>
                      {exp.description || <span className="text-slate-600">—</span>}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-300 whitespace-nowrap">
                      {exp.payment_method}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        onClick={() => handleToggleStatus(exp)}
                        title="Click to toggle Paid / Pending"
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border transition-colors ${
                          exp.payment_status === 'Paid'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-300 border-amber-500/20 hover:bg-amber-500/20'
                        }`}
                      >
                        {exp.payment_status === 'Paid' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {exp.payment_status}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-white whitespace-nowrap">
                      {formatINR(exp.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {confirmDeleteId === exp.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleDeleteExpense(exp)}
                            className="px-2 py-1 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs font-semibold rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEditModal(exp)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800 transition-colors"
                            title="Edit expense"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(exp.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                            title="Delete expense"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-[#0d1424] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden animate-slide-up">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {editingExpense ? 'Edit Expense' : 'Add Expense'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full bg-[#090e1a] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#090e1a] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                    Category
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsAddingCategory((prev) => !prev)}
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                  >
                    {isAddingCategory ? 'Choose existing' : '+ New Category'}
                  </button>
                </div>
                {isAddingCategory ? (
                  <input
                    type="text"
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="e.g. Machinery Spare Parts"
                    className="w-full bg-[#090e1a] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                ) : (
                  <select
                    required
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full bg-[#090e1a] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Payment Method
                  </label>
                  <select
                    value={formMethod}
                    onChange={(e) => setFormMethod(e.target.value as ExpensePaymentMethod)}
                    className="w-full bg-[#090e1a] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Payment Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as ExpensePaymentStatus)}
                    className="w-full bg-[#090e1a] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {PAYMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Paid To / Vendor <span className="text-slate-600 font-normal normal-case">(optional)</span>
                </label>
                <input
                  type="text"
                  value={formPaidTo}
                  onChange={(e) => setFormPaidTo(e.target.value)}
                  placeholder="e.g. APDCL, Local Diesel Pump"
                  className="w-full bg-[#090e1a] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Note / Description <span className="text-slate-600 font-normal normal-case">(optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Additional details..."
                  className="w-full bg-[#090e1a] border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 transition-all"
                >
                  {submitting
                    ? 'Saving...'
                    : editingExpense
                      ? 'Save Changes'
                      : 'Add Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
