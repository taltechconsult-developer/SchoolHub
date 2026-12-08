import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Landmark,
  Mail,
  Plus,
  Printer,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Invoice, PaymentMethod, PaymentRecord } from '../shared/types';
import { apiRequest, canUser, formatNgn, formatShortDate, type WorkspaceData } from '../lib/api';

interface FinanceViewProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}

const DEFAULT_INCOME_CATEGORIES = [
  'Tuition & School Fees',
  'Admission Fees',
  'Examination Fees',
  'Uniform Sales',
  'Transportation Fees',
  'Meal Fees',
  'Extracurricular Activities',
  'Other School Income',
];

const DEFAULT_EXPENSE_CATEGORIES = [
  'Staff Salaries',
  'Electricity & Utilities',
  'Maintenance',
  'Learning Materials',
  'Transportation',
  'Rent',
  'Security & Cleaning',
  'Administrative Expenses',
];

const inputClass =
  'w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]';

function formatAxisNaira(val: number): string {
  if (val >= 1_000_000) return `₦${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `₦${Math.round(val / 1_000)}k`;
  return `₦${val}`;
}

export const FinanceView: React.FC<FinanceViewProps> = ({ token, data, onRefresh }) => {
  const incomes = useMemo(() => data.incomeTransactions ?? [], [data.incomeTransactions]);
  const expenses = useMemo(() => data.expenseTransactions ?? [], [data.expenseTransactions]);
  const accounts = useMemo(() => data.cashAccounts ?? [], [data.cashAccounts]);
  const transfers = useMemo(() => data.accountTransfers ?? [], [data.accountTransfers]);
  const reconciliations = useMemo(() => data.bankReconciliations ?? [], [data.bankReconciliations]);
  const invoices = useMemo(() => data.invoices ?? [], [data.invoices]);
  const canWrite = canUser(data.user, 'finance:write');

  const incomeCategories =
    data.school?.incomeCategories && data.school.incomeCategories.length > 0
      ? data.school.incomeCategories
      : DEFAULT_INCOME_CATEGORIES;
  const expenseCategories =
    data.school?.expenseCategories && data.school.expenseCategories.length > 0
      ? data.school.expenseCategories
      : DEFAULT_EXPENSE_CATEGORIES;

  const [tab, setTab] = useState<'overview' | 'income' | 'expenses' | 'accounts' | 'reports'>('overview');
  const [period, setPeriod] = useState<'all' | 'annual' | 'term' | 'month' | 'week' | 'today'>('all');
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const [txSearch, setTxSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showReconcileModal, setShowReconcileModal] = useState(false);
  const [reverseIncomeId, setReverseIncomeId] = useState<string | null>(null);
  const [reverseIncomeReason, setReverseIncomeReason] = useState('');
  const [confirmReverseExpenseId, setConfirmReverseExpenseId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [incForm, setIncForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: incomeCategories[3] || incomeCategories[0],
    payer: '',
    amountNgn: '',
    method: 'Bank Transfer' as PaymentMethod,
    cashAccountId: accounts[0]?.id || '',
    reference: '',
    attachmentRef: '',
    invoiceId: '',
    notes: '',
  });

  const [expForm, setExpForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: expenseCategories[1] || expenseCategories[0],
    payee: '',
    amountNgn: '',
    method: 'Bank Transfer' as PaymentMethod,
    cashAccountId: accounts[0]?.id || '',
    reference: '',
    attachmentRef: '',
    description: '',
  });

  const [accForm, setAccForm] = useState({
    name: '',
    accountType: 'Bank' as 'Bank' | 'Cash',
    bankName: '',
    accountNumberMasked: '',
    openingBalanceNgn: '',
  });

  const [trfForm, setTrfForm] = useState({
    fromAccountId: accounts[0]?.id || '',
    toAccountId: accounts[1]?.id || accounts[0]?.id || '',
    amountNgn: '',
    date: new Date().toISOString().slice(0, 10),
    reference: '',
    notes: '',
  });

  const [recForm, setRecForm] = useState({
    cashAccountId: accounts[0]?.id || '',
    statementDate: new Date().toISOString().slice(0, 10),
    bankStatementBalanceNgn: '',
    notes: '',
  });

  useEffect(() => {
    if (accounts.length === 0) return;
    setIncForm((prev) =>
      prev.cashAccountId && accounts.some((a) => a.id === prev.cashAccountId)
        ? prev
        : { ...prev, cashAccountId: accounts[0].id }
    );
    setExpForm((prev) =>
      prev.cashAccountId && accounts.some((a) => a.id === prev.cashAccountId)
        ? prev
        : { ...prev, cashAccountId: accounts[0].id }
    );
    setTrfForm((prev) => {
      const nextFrom =
        prev.fromAccountId && accounts.some((a) => a.id === prev.fromAccountId)
          ? prev.fromAccountId
          : accounts[0].id;
      const nextTo =
        prev.toAccountId && accounts.some((a) => a.id === prev.toAccountId)
          ? prev.toAccountId
          : accounts[1]?.id || accounts[0].id;
      return prev.fromAccountId === nextFrom && prev.toAccountId === nextTo
        ? prev
        : { ...prev, fromAccountId: nextFrom, toAccountId: nextTo };
    });
    setRecForm((prev) =>
      prev.cashAccountId && accounts.some((a) => a.id === prev.cashAccountId)
        ? prev
        : { ...prev, cashAccountId: accounts[0].id }
    );
  }, [accounts]);

  const filterByPeriod = (dateStr: string) => {
    if (period === 'all') return true;
    const txDate = new Date(dateStr);
    const refNow = new Date();
    const diffDays = Math.abs((refNow.getTime() - txDate.getTime()) / (1000 * 60 * 60 * 24));
    if (period === 'today') return diffDays <= 1;
    if (period === 'week') return diffDays <= 7;
    if (period === 'month') return diffDays <= 31;
    if (period === 'term') return diffDays <= 95;
    return diffDays <= 365;
  };

  const periodIncomes = useMemo(
    () => incomes.filter((i) => filterByPeriod(i.date)),
    [incomes, period]
  );
  const periodExpenses = useMemo(
    () =>
      expenses.filter(
        (e) => e.approvalStatus !== 'Reversed' && filterByPeriod(e.date)
      ),
    [expenses, period]
  );

  const filteredIncomes = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return periodIncomes.filter((i) => {
      if (catFilter !== 'ALL' && i.category !== catFilter) return false;
      if (methodFilter !== 'ALL' && i.method !== methodFilter) return false;
      if (
        q &&
        !i.payer.toLowerCase().includes(q) &&
        !i.reference.toLowerCase().includes(q) &&
        !i.notes.toLowerCase().includes(q) &&
        !i.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [periodIncomes, txSearch, catFilter, methodFilter]);

  const filteredExpenses = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return expenses.filter((e) => {
      if (!filterByPeriod(e.date)) return false;
      if (catFilter !== 'ALL' && e.category !== catFilter) return false;
      if (methodFilter !== 'ALL' && e.method !== methodFilter) return false;
      if (
        q &&
        !e.payee.toLowerCase().includes(q) &&
        !e.reference.toLowerCase().includes(q) &&
        !e.description.toLowerCase().includes(q) &&
        !e.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [expenses, period, txSearch, catFilter, methodFilter]);

  const reversedIncomeIds = useMemo(
    () => new Set(incomes.filter((i) => i.reversedId).map((i) => i.reversedId!)),
    [incomes]
  );

  const totalPeriodIncome = periodIncomes.reduce((s, i) => s + i.amountNgn, 0);
  const totalPeriodExpense = periodExpenses.reduce((s, e) => s + e.amountNgn, 0);
  const netCashMovement = totalPeriodIncome - totalPeriodExpense;
  const totalActualBalance = accounts.reduce((s, a) => s + a.currentBalanceNgn, 0);
  const totalReceivables = invoices.reduce((s, i) => s + i.balanceNgn, 0);

  const monthlySeries = useMemo(() => {
    const now = new Date();
    const shortFmt = new Intl.DateTimeFormat('en-US', { month: 'short' });
    const fullFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });
    const slots = [-3, -2, -1, 0].map((offset) => {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return {
        key,
        label: shortFmt.format(d),
        fullLabel: fullFmt.format(d),
      };
    });
    return slots.map((slot) => {
      const inc = incomes
        .filter((i) => i.date.startsWith(slot.key))
        .reduce((s, i) => s + i.amountNgn, 0);
      const exp = expenses
        .filter((e) => e.approvalStatus !== 'Reversed' && e.date.startsWith(slot.key))
        .reduce((s, e) => s + e.amountNgn, 0);
      return {
        key: slot.key,
        label: slot.label,
        fullLabel: slot.fullLabel,
        income: inc,
        expense: exp,
      };
    });
  }, [incomes, expenses]);

  const rawMaxChartVal = Math.max(
    100_000,
    ...monthlySeries.flatMap((m) => [m.income, m.expense])
  );
  const chartCeiling = Math.ceil(rawMaxChartVal / 100_000) * 100_000;

  const activeMonthItem =
    monthlySeries.find((m) => m.key === hoveredMonth) ||
    monthlySeries[monthlySeries.length - 1];

  const incomeByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const i of periodIncomes) {
      map.set(i.category, (map.get(i.category) || 0) + i.amountNgn);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [periodIncomes]);

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of periodExpenses) {
      map.set(e.category, (map.get(e.category) || 0) + e.amountNgn);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [periodExpenses]);

  const incomeByMethod = useMemo(() => {
    const map = new Map<string, number>();
    for (const i of periodIncomes) {
      if (i.amountNgn > 0) {
        map.set(i.method, (map.get(i.method) || 0) + i.amountNgn);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [periodIncomes]);

  const handleRecordIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/finance/income', {
        method: 'POST',
        token,
        body: {
          ...incForm,
          amountNgn: Number(incForm.amountNgn),
          invoiceId: incForm.invoiceId || undefined,
          attachmentRef: incForm.attachmentRef || undefined,
        },
      });
      setShowIncomeModal(false);
      setIncForm({ ...incForm, payer: '', amountNgn: '', reference: '', attachmentRef: '', invoiceId: '', notes: '' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save income.');
    }
  };

  const handleReverseIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseIncomeId) return;
    setError(null);
    try {
      await apiRequest(`/api/finance/income/${reverseIncomeId}/reverse`, {
        method: 'POST',
        token,
        body: { reason: reverseIncomeReason },
      });
      setReverseIncomeId(null);
      setReverseIncomeReason('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reverse income record.');
    }
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/finance/expenses', {
        method: 'POST',
        token,
        body: {
          ...expForm,
          amountNgn: Number(expForm.amountNgn),
          attachmentRef: expForm.attachmentRef || undefined,
        },
      });
      setShowExpenseModal(false);
      setExpForm({ ...expForm, payee: '', amountNgn: '', reference: '', attachmentRef: '', description: '' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save expense.');
    }
  };

  const handleExpenseStatus = async (id: string, approvalStatus: 'Approved' | 'Reversed') => {
    setError(null);
    try {
      await apiRequest(`/api/finance/expenses/${id}/status`, {
        method: 'PATCH',
        token,
        body: { approvalStatus },
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update expense status.');
    }
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/finance/accounts', {
        method: 'POST',
        token,
        body: { ...accForm, openingBalanceNgn: Number(accForm.openingBalanceNgn) || 0 },
      });
      setShowAccountModal(false);
      setAccForm({
        name: '',
        accountType: 'Bank',
        bankName: '',
        accountNumberMasked: '',
        openingBalanceNgn: '',
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add account.');
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/finance/transfers', {
        method: 'POST',
        token,
        body: { ...trfForm, amountNgn: Number(trfForm.amountNgn) },
      });
      setShowTransferModal(false);
      setTrfForm({ ...trfForm, amountNgn: '', reference: '', notes: '' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete account transfer.');
    }
  };

  const handleReconcile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/finance/reconciliations', {
        method: 'POST',
        token,
        body: {
          ...recForm,
          bankStatementBalanceNgn: Number(recForm.bankStatementBalanceNgn),
        },
      });
      setShowReconcileModal(false);
      setRecForm({ ...recForm, bankStatementBalanceNgn: '', notes: '' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log reconciliation.');
    }
  };

  const exportStatementCsv = () => {
    const lines = ['Type,Date,Category,Party,Method,Amount (NGN),Reference,Supporting Ref'];
    for (const i of periodIncomes) {
      lines.push(
        `Income,${i.date},"${i.category.replace(/"/g, '""')}","${i.payer.replace(/"/g, '""')}",${i.method},${i.amountNgn},${i.reference},"${i.attachmentRef || ''}"`
      );
    }
    for (const e of periodExpenses) {
      lines.push(
        `Expense,${e.date},"${e.category.replace(/"/g, '""')}","${e.payee.replace(/"/g, '""')}",${e.method},-${e.amountNgn},${e.reference},"${e.attachmentRef || ''}"`
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.school?.code || 'school'}-financial-statement.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">Financial Management & Cash Flow</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track school inflows, operational expenditures, inter-account transfers, and reconciled bank balances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as typeof period)}
            className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
          >
            <option value="all">Full Ledger</option>
            <option value="annual">Annual (365 Days)</option>
            <option value="term">Termly (Current Term / 90d)</option>
            <option value="month">Monthly (30 Days)</option>
            <option value="week">Weekly (7 Days)</option>
            <option value="today">Daily (Today)</option>
          </select>
          {canWrite && (
            <>
              <button
                onClick={() => setShowIncomeModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F4C46] bg-[#0F4C46]/8 border border-[#0F4C46]/25 rounded-lg hover:bg-[#0F4C46]/15 cursor-pointer transition-colors"
              >
                <ArrowDownLeft className="w-3.5 h-3.5" />
                Record Income
              </button>
              <button
                onClick={() => setShowExpenseModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-950 hover:bg-slate-800 rounded-lg shadow-xs cursor-pointer transition-colors"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                Record Expense
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>
      )}

      {/* Financial Accuracy KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-xs font-medium text-slate-500">Cash/Bank Inflows</p>
          <p className="text-xl font-bold text-emerald-700 font-display tabular-nums mt-1.5">
            {formatNgn(totalPeriodIncome)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100">Selected period</p>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-xs font-medium text-slate-500">Recorded Expenses</p>
          <p className="text-xl font-bold text-slate-950 font-display tabular-nums mt-1.5">
            {formatNgn(totalPeriodExpense)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100">Non-reversed items</p>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-xs font-medium text-slate-500">Net Cash Movement</p>
          <p
            className={`text-xl font-bold font-display tabular-nums mt-1.5 ${
              netCashMovement >= 0 ? 'text-[#0F4C46]' : 'text-red-700'
            }`}
          >
            {formatNgn(netCashMovement)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100">Income minus expenses</p>
        </div>
        <div className="p-4 bg-slate-950 text-white border border-slate-800 rounded-xl shadow-xs">
          <p className="text-xs font-medium text-teal-300">Actual Bank & Cash</p>
          <p className="text-xl font-bold font-display tabular-nums mt-1.5">
            {formatNgn(totalActualBalance)}
          </p>
          <p className="text-xs text-slate-400 mt-1.5 pt-1.5 border-t border-slate-800">
            Opening bal + net flows
          </p>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500">Unpaid Receivables</p>
          <p className="text-xl font-bold text-amber-700 font-display tabular-nums mt-1.5">
            {formatNgn(totalReceivables)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100">
            Not yet received in cash
          </p>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full w-fit overflow-x-auto">
        {[
          { id: 'overview', label: 'Cash-Flow Overview' },
          { id: 'income', label: `Income (${periodIncomes.length})` },
          { id: 'expenses', label: `Expenses (${expenses.length})` },
          { id: 'accounts', label: `Bank, Transfers & Reconciliation (${accounts.length})` },
          { id: 'reports', label: 'Statements & Reversals' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id as typeof tab);
              setCatFilter('ALL');
            }}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-base font-bold text-slate-950">Monthly Revenue vs Expenditure</h2>
                  <p className="text-xs text-slate-500">
                    Reconciled school cash movements in Nigerian Naira (₦)
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#0F4C46] rounded-xs inline-block" /> Income
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-slate-400 rounded-xs inline-block" /> Expenses
                  </span>
                </div>
              </div>

              <div className="mb-4 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">{activeMonthItem.fullLabel}</span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
                  <span className="text-emerald-700 font-semibold">
                    In: {formatNgn(activeMonthItem.income)}
                  </span>
                  <span className="text-slate-600 font-semibold">
                    Out: {formatNgn(activeMonthItem.expense)}
                  </span>
                  <span
                    className={`font-bold ${
                      activeMonthItem.income - activeMonthItem.expense >= 0
                        ? 'text-[#0F4C46]'
                        : 'text-red-700'
                    }`}
                  >
                    Net: {formatNgn(activeMonthItem.income - activeMonthItem.expense)}
                  </span>
                </div>
              </div>

              <div className="w-full overflow-x-auto">
                <svg viewBox="0 0 560 220" className="w-full min-w-[380px] h-52 sm:h-56 overflow-visible" role="img" aria-label="Monthly Revenue vs Expenditure chart">
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = 180 - ratio * 150;
                    const val = Math.round(chartCeiling * ratio);
                    return (
                      <g key={ratio}>
                        <line
                          x1="64"
                          y1={y}
                          x2="544"
                          y2={y}
                          stroke={ratio === 0 ? '#CBD5E1' : '#E2E8F0'}
                          strokeWidth={ratio === 0 ? 1.2 : 1}
                          strokeDasharray={ratio === 0 ? undefined : '3 3'}
                        />
                        <text
                          x="56"
                          y={y + 4}
                          textAnchor="end"
                          className="fill-slate-500 text-[10px] font-mono"
                        >
                          {formatAxisNaira(val)}
                        </text>
                      </g>
                    );
                  })}

                  {monthlySeries.map((m, idx) => {
                    const slotWidth = 480 / monthlySeries.length;
                    const centerX = 64 + slotWidth * idx + slotWidth / 2;
                    const incHeight = Math.max(4, (m.income / chartCeiling) * 150);
                    const expHeight = Math.max(4, (m.expense / chartCeiling) * 150);
                    const isActive = activeMonthItem.key === m.key;

                    return (
                      <g
                        key={m.key}
                        onMouseEnter={() => setHoveredMonth(m.key)}
                        className="cursor-pointer"
                      >
                        {isActive && (
                          <rect
                            x={centerX - 44}
                            y={22}
                            width={88}
                            height={158}
                            rx={6}
                            fill="#F1F5F9"
                            opacity={0.75}
                          />
                        )}
                        <rect
                          x={centerX - 28}
                          y={180 - incHeight}
                          width={24}
                          height={incHeight}
                          rx={4}
                          fill={isActive ? '#0B3B36' : '#0F4C46'}
                        />
                        <rect
                          x={centerX + 4}
                          y={180 - expHeight}
                          width={24}
                          height={expHeight}
                          rx={4}
                          fill={isActive ? '#64748B' : '#94A3B8'}
                        />
                        <text
                          x={centerX}
                          y={202}
                          textAnchor="middle"
                          className={`text-[11px] font-semibold ${
                            isActive ? 'fill-slate-950' : 'fill-slate-500'
                          }`}
                        >
                          {m.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <h3 className="text-sm font-bold text-slate-950 mb-3">Collection Channel Mix</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {incomeByMethod.map(([method, val]) => (
                  <div key={method} className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <p className="text-[11px] font-medium text-slate-500">{method}</p>
                    <p className="text-sm font-bold font-mono tabular-nums text-slate-950 mt-0.5">
                      {formatNgn(val)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-950">Income by Category</h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {formatNgn(totalPeriodIncome)}
                </span>
              </div>
              <div className="space-y-3">
                {incomeByCategory.map(([cat, val]) => {
                  const pct = totalPeriodIncome > 0 ? Math.max(4, Math.round((val / totalPeriodIncome) * 100)) : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 font-medium">{cat}</span>
                        <span className="font-mono font-semibold tabular-nums text-slate-950">
                          {formatNgn(val)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div style={{ width: `${pct}%` }} className="h-full bg-[#0F4C46] rounded-full" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-950">Expenses by Category</h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {formatNgn(totalPeriodExpense)}
                </span>
              </div>
              <div className="space-y-3">
                {expenseByCategory.map(([cat, val]) => {
                  const pct = totalPeriodExpense > 0 ? Math.max(4, Math.round((val / totalPeriodExpense) * 100)) : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 font-medium">{cat}</span>
                        <span className="font-mono font-semibold tabular-nums text-slate-950">
                          {formatNgn(val)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div style={{ width: `${pct}%` }} className="h-full bg-slate-500 rounded-full" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {(tab === 'income' || tab === 'expenses') && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={txSearch}
              onChange={(e) => setTxSearch(e.target.value)}
              placeholder={`Search ${tab === 'income' ? 'payer' : 'vendor/payee'}, reference, notes...`}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Categories</option>
            {(tab === 'income' ? [...incomeCategories, 'Refund / Reversal'] : expenseCategories).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Channels</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="POS">POS</option>
            <option value="Cash">Cash</option>
            <option value="Paystack">Paystack</option>
            <option value="Flutterwave">Flutterwave</option>
          </select>
        </div>
      )}

      {tab === 'income' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Category & Notes</th>
                  <th className="py-3 px-4">Payer</th>
                  <th className="py-3 px-4">Method & Ref</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  {canWrite && <th className="py-3 px-4 text-right">Control</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredIncomes.map((i) => {
                  const isReversed = reversedIncomeIds.has(i.id);
                  return (
                    <tr key={i.id} className="hover:bg-slate-50/75 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatShortDate(i.date)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-950">{i.category}</p>
                        <p className="text-xs text-slate-500">
                          {i.notes}
                          {i.attachmentRef ? ` · Voucher: ${i.attachmentRef}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{i.payer}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {i.method} · <span className="font-mono">{i.reference}</span>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                          i.amountNgn < 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatNgn(i.amountNgn)}
                      </td>
                      {canWrite && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {!i.isReversal && !isReversed && i.amountNgn > 0 ? (
                            <button
                              onClick={() => setReverseIncomeId(i.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Reverse
                            </button>
                          ) : isReversed ? (
                            <span className="text-xs text-slate-400">Reversed</span>
                          ) : (
                            <span className="text-xs text-red-700">Offset</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'expenses' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Category & Description</th>
                  <th className="py-3 px-4">Payee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  {canWrite && <th className="py-3 px-4 text-right">Control</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpenses.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/75 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {formatShortDate(e.date)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-950">{e.category}</p>
                      <p className="text-xs text-slate-500">
                        {e.description}
                        {e.attachmentRef ? ` · Voucher: ${e.attachmentRef}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{e.payee}</td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      <span
                        className={
                          e.approvalStatus === 'Approved'
                            ? 'text-emerald-700'
                            : e.approvalStatus === 'Pending'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }
                      >
                        {e.approvalStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-950">
                      {formatNgn(e.amountNgn)}
                    </td>
                    {canWrite && (
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        {e.approvalStatus === 'Pending' && (
                          <button
                            onClick={() => handleExpenseStatus(e.id, 'Approved')}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {e.approvalStatus !== 'Reversed' && (
                          confirmReverseExpenseId === e.id ? (
                            <span className="inline-flex items-center gap-1.5">
                              <button
                                onClick={async () => {
                                  await handleExpenseStatus(e.id, 'Reversed');
                                  setConfirmReverseExpenseId(null);
                                }}
                                className="px-2.5 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded cursor-pointer transition-colors duration-100"
                              >
                                Confirm Reverse
                              </button>
                              <button
                                onClick={() => setConfirmReverseExpenseId(null)}
                                className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              onClick={() => setConfirmReverseExpenseId(e.id)}
                              className="px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded cursor-pointer transition-colors duration-100"
                            >
                              Reverse
                            </button>
                          )
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'accounts' && (
        <div className="space-y-6">
          {canWrite && (
            <div className="flex flex-wrap justify-end gap-2">
              {accounts.length >= 2 && (
                <button
                  onClick={() => setShowTransferModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Transfer Between Accounts
                </button>
              )}
              <button
                onClick={() => setShowReconcileModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F4C46] bg-[#0F4C46]/8 border border-[#0F4C46]/25 hover:bg-[#0F4C46]/15 rounded-lg cursor-pointer"
              >
                <Scale className="w-3.5 h-3.5" />
                Log Bank Reconciliation
              </button>
              <button
                onClick={() => setShowAccountModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Cash / Bank Account
              </button>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-5">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#0F4C46]/10 text-[#0F4C46] flex items-center justify-center shrink-0">
                      <Landmark className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-950">{acc.name}</h3>
                      <p className="text-xs text-slate-500">
                        {acc.accountType}{' '}
                        {acc.bankName ? `· ${acc.bankName} ${acc.accountNumberMasked || ''}` : ''}
                      </p>
                    </div>
                  </div>
                  <p className="text-lg font-bold font-mono tabular-nums text-slate-950">
                    {formatNgn(acc.currentBalanceNgn)}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <p className="text-slate-500">Opening Balance</p>
                    <p className="font-mono font-semibold tabular-nums text-slate-800 mt-0.5">
                      {formatNgn(acc.openingBalanceNgn)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Total Inflows</p>
                    <p className="font-mono font-semibold tabular-nums text-emerald-700 mt-0.5">
                      +{formatNgn(acc.totalInflowNgn)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Total Outflows</p>
                    <p className="font-mono font-semibold tabular-nums text-slate-700 mt-0.5">
                      -{formatNgn(acc.totalOutflowNgn)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-950">Inter-Account Transfers</h3>
                <span className="text-xs font-mono text-slate-500">{transfers.length}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-4">Date & Ref</th>
                      <th className="py-2.5 px-4">Route</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transfers.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-slate-500">
                          No inter-account transfers logged yet.
                        </td>
                      </tr>
                    ) : (
                      transfers.map((tr) => {
                        const fromName = accounts.find((a) => a.id === tr.fromAccountId)?.name || tr.fromAccountId;
                        const toName = accounts.find((a) => a.id === tr.toAccountId)?.name || tr.toAccountId;
                        return (
                          <tr key={tr.id}>
                            <td className="py-2.5 px-4">
                              <p className="font-mono text-slate-900">{tr.reference}</p>
                              <p className="text-slate-500">{formatShortDate(tr.date)}</p>
                            </td>
                            <td className="py-2.5 px-4">
                              <p className="font-medium text-slate-900">
                                {fromName} → {toName}
                              </p>
                              <p className="text-slate-500">{tr.notes}</p>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-950">
                              {formatNgn(tr.amountNgn)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-950">Bank & Cash Reconciliations</h3>
                <span className="text-xs font-mono text-slate-500">{reconciliations.length}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-4">Account & Date</th>
                      <th className="py-2.5 px-4 text-right">Statement / Ledger</th>
                      <th className="py-2.5 px-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reconciliations.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-slate-500">
                          No bank statement reconciliations recorded yet.
                        </td>
                      </tr>
                    ) : (
                      reconciliations.map((r) => {
                        const accName = accounts.find((a) => a.id === r.cashAccountId)?.name || r.cashAccountId;
                        return (
                          <tr key={r.id}>
                            <td className="py-2.5 px-4">
                              <p className="font-semibold text-slate-950">{accName}</p>
                              <p className="text-slate-500">
                                {formatShortDate(r.statementDate)} · By {r.reconciledBy}
                              </p>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono">
                              <p className="text-slate-950">{formatNgn(r.bankStatementBalanceNgn)}</p>
                              <p className="text-slate-500">Ledger: {formatNgn(r.ledgerBalanceNgn)}</p>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <span
                                className={`font-semibold ${
                                  r.status === 'Balanced' ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                {r.status}
                                {r.status === 'Discrepancy' ? ` (${formatNgn(r.discrepancyNgn)})` : ''}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-950">Cash-Flow & Financial Summary</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Exportable statement reconciling opening balances, period receipts, expenses, and unpaid student receivables.
                </p>
              </div>
              <button
                onClick={exportStatementCsv}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer shrink-0 w-full sm:w-auto"
              >
                <Download className="w-3.5 h-3.5" />
                Export Statement CSV
              </button>
            </div>
            <div className="divide-y divide-slate-100 text-sm">
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-slate-600">Opening Cash & Bank Balances</span>
                <span className="font-mono font-semibold tabular-nums text-slate-950">
                  {formatNgn(accounts.reduce((s, a) => s + a.openingBalanceNgn, 0))}
                </span>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-slate-600">Cash & Bank Inflows Received (Selected Period)</span>
                <span className="font-mono font-semibold tabular-nums text-emerald-700">
                  +{formatNgn(totalPeriodIncome)}
                </span>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-slate-600">Approved & Pending Operational Expenses</span>
                <span className="font-mono font-semibold tabular-nums text-slate-950">
                  -{formatNgn(totalPeriodExpense)}
                </span>
              </div>
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 font-bold bg-slate-50 px-3.5 rounded-lg">
                <span className="text-slate-950">Net Cash Movement (Period)</span>
                <span className="font-mono tabular-nums text-slate-950">{formatNgn(netCashMovement)}</span>
              </div>
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 font-bold">
                <span className="text-slate-950">Closing Actual Cash & Bank Balance (All Periods)</span>
                <span className="font-mono tabular-nums text-[#0F4C46]">
                  {formatNgn(totalActualBalance)}
                </span>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-amber-800">
                <span>Outstanding Student Fee Receivables (Accrued / Uncollected)</span>
                <span className="font-mono font-semibold tabular-nums">{formatNgn(totalReceivables)}</span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <h3 className="text-sm font-bold text-slate-950">Audit-Protected Refunds & Reversals</h3>
            {incomes.filter((i) => i.isReversal).length === 0 &&
            expenses.filter((e) => e.approvalStatus === 'Reversed').length === 0 ? (
              <p className="text-xs text-slate-500">No reversed income or expense records in this ledger.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {incomes
                  .filter((i) => i.isReversal)
                  .map((r) => (
                    <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-red-700">{r.reference} · {r.payer}</p>
                        <p className="text-slate-500">{formatShortDate(r.date)} · {r.notes}</p>
                      </div>
                      <span className="font-mono font-semibold text-red-700">{formatNgn(r.amountNgn)}</span>
                    </div>
                  ))}
                {expenses
                  .filter((e) => e.approvalStatus === 'Reversed')
                  .map((e) => (
                    <div key={e.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-red-700">Reversed Expense: {e.reference} · {e.payee}</p>
                        <p className="text-slate-500">{formatShortDate(e.date)} · {e.description}</p>
                      </div>
                      <span className="font-mono font-semibold text-slate-600 line-through">
                        {formatNgn(e.amountNgn)}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Income Modal */}
      {showIncomeModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Record School Income</h2>
              <button
                onClick={() => setShowIncomeModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRecordIncome} className="space-y-3.5">
              <select
                value={incForm.category}
                onChange={(e) => setIncForm({ ...incForm, category: e.target.value })}
                className={inputClass}
              >
                {incomeCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                required
                value={incForm.payer}
                onChange={(e) => setIncForm({ ...incForm, payer: e.target.value })}
                placeholder="Payer / Source"
                className={inputClass}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  type="number"
                  min={1}
                  value={incForm.amountNgn}
                  onChange={(e) => setIncForm({ ...incForm, amountNgn: e.target.value })}
                  placeholder="Amount (₦)"
                  className={inputClass}
                />
                <input
                  type="date"
                  value={incForm.date}
                  onChange={(e) => setIncForm({ ...incForm, date: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={incForm.method}
                  onChange={(e) => setIncForm({ ...incForm, method: e.target.value as PaymentMethod })}
                  className={inputClass}
                >
                  <option>Bank Transfer</option>
                  <option>POS</option>
                  <option>Cash</option>
                  <option>Paystack</option>
                  <option>Flutterwave</option>
                </select>
                <select
                  value={incForm.cashAccountId}
                  onChange={(e) => setIncForm({ ...incForm, cashAccountId: e.target.value })}
                  className={inputClass}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                value={incForm.attachmentRef}
                onChange={(e) => setIncForm({ ...incForm, attachmentRef: e.target.value })}
                placeholder="Supporting Voucher / Teller No (optional)"
                className={inputClass}
              />
              <input
                value={incForm.notes}
                onChange={(e) => setIncForm({ ...incForm, notes: e.target.value })}
                placeholder="Notes / Reference"
                className={inputClass}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowIncomeModal(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Save Income
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reverse Income Modal */}
      {reverseIncomeId && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Reverse Income Entry</h2>
              <button
                onClick={() => setReverseIncomeId(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Reversing posts an offsetting negative entry while keeping the original financial record permanently traceable.
            </p>
            <form onSubmit={handleReverseIncome} className="space-y-3">
              <textarea
                required
                minLength={5}
                rows={3}
                value={reverseIncomeReason}
                onChange={(e) => setReverseIncomeReason(e.target.value)}
                placeholder="Audit reason for reversing this inflow..."
                className={inputClass}
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReverseIncomeId(null)} className="px-4 py-2 text-sm text-slate-600 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer">
                  Confirm Reversal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expense Modal */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Record Operational Expense</h2>
              <button
                onClick={() => setShowExpenseModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRecordExpense} className="space-y-3.5">
              <select
                value={expForm.category}
                onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                className={inputClass}
              >
                {expenseCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                required
                value={expForm.payee}
                onChange={(e) => setExpForm({ ...expForm, payee: e.target.value })}
                placeholder="Vendor / Payee"
                className={inputClass}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  type="number"
                  min={1}
                  value={expForm.amountNgn}
                  onChange={(e) => setExpForm({ ...expForm, amountNgn: e.target.value })}
                  placeholder="Amount (₦)"
                  className={inputClass}
                />
                <input
                  type="date"
                  value={expForm.date}
                  onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={expForm.method}
                  onChange={(e) => setExpForm({ ...expForm, method: e.target.value as PaymentMethod })}
                  className={inputClass}
                >
                  <option>Bank Transfer</option>
                  <option>POS</option>
                  <option>Cash</option>
                </select>
                <select
                  value={expForm.cashAccountId}
                  onChange={(e) => setExpForm({ ...expForm, cashAccountId: e.target.value })}
                  className={inputClass}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                value={expForm.attachmentRef}
                onChange={(e) => setExpForm({ ...expForm, attachmentRef: e.target.value })}
                placeholder="Supporting Voucher / Invoice Ref (optional)"
                className={inputClass}
              />
              <input
                value={expForm.description}
                onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                placeholder="Description"
                className={inputClass}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-slate-950 hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Account Modal */}
      {showAccountModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Add Cash or Bank Account</h2>
              <button
                onClick={() => setShowAccountModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddAccount} className="space-y-3.5">
              <input
                required
                value={accForm.name}
                onChange={(e) => setAccForm({ ...accForm, name: e.target.value })}
                placeholder="Account Label (e.g. Capital Reserve)"
                className={inputClass}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={accForm.accountType}
                  onChange={(e) =>
                    setAccForm({ ...accForm, accountType: e.target.value as 'Bank' | 'Cash' })
                  }
                  className={inputClass}
                >
                  <option value="Bank">Bank Account</option>
                  <option value="Cash">Cash Safe</option>
                </select>
                <input
                  type="number"
                  value={accForm.openingBalanceNgn}
                  onChange={(e) => setAccForm({ ...accForm, openingBalanceNgn: e.target.value })}
                  placeholder="Opening Balance (₦)"
                  className={inputClass}
                />
              </div>
              {accForm.accountType === 'Bank' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={accForm.bankName}
                    onChange={(e) => setAccForm({ ...accForm, bankName: e.target.value })}
                    placeholder="Bank Name (GTBank)"
                    className={inputClass}
                  />
                  <input
                    value={accForm.accountNumberMasked}
                    onChange={(e) =>
                      setAccForm({ ...accForm, accountNumberMasked: e.target.value })
                    }
                    placeholder="Masked No (****1234)"
                    className={inputClass}
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inter-Account Transfer Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Inter-Account Transfer</h2>
              <button onClick={() => setShowTransferModal(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleTransfer} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">From Account</label>
                <select
                  value={trfForm.fromAccountId}
                  onChange={(e) => setTrfForm({ ...trfForm, fromAccountId: e.target.value })}
                  className={inputClass}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatNgn(a.currentBalanceNgn)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">To Account</label>
                <select
                  value={trfForm.toAccountId}
                  onChange={(e) => setTrfForm({ ...trfForm, toAccountId: e.target.value })}
                  className={inputClass}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatNgn(a.currentBalanceNgn)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="number"
                  min={1}
                  value={trfForm.amountNgn}
                  onChange={(e) => setTrfForm({ ...trfForm, amountNgn: e.target.value })}
                  placeholder="Amount (₦)"
                  className={inputClass}
                />
                <input
                  type="date"
                  value={trfForm.date}
                  onChange={(e) => setTrfForm({ ...trfForm, date: e.target.value })}
                  className={inputClass}
                />
              </div>
              <input
                value={trfForm.notes}
                onChange={(e) => setTrfForm({ ...trfForm, notes: e.target.value })}
                placeholder="Notes / Reason (e.g. Petty cash replenishment)"
                className={inputClass}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowTransferModal(false)} className="px-4 py-2 text-sm text-slate-600 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer">
                  Record Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bank Reconciliation Modal */}
      {showReconcileModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Log Bank / Cash Reconciliation</h2>
              <button onClick={() => setShowReconcileModal(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleReconcile} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Account</label>
                <select
                  value={recForm.cashAccountId}
                  onChange={(e) => setRecForm({ ...recForm, cashAccountId: e.target.value })}
                  className={inputClass}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} — Ledger: {formatNgn(a.currentBalanceNgn)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Statement Balance (₦)</label>
                  <input
                    required
                    type="number"
                    value={recForm.bankStatementBalanceNgn}
                    onChange={(e) => setRecForm({ ...recForm, bankStatementBalanceNgn: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Statement Date</label>
                  <input
                    type="date"
                    value={recForm.statementDate}
                    onChange={(e) => setRecForm({ ...recForm, statementDate: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <input
                value={recForm.notes}
                onChange={(e) => setRecForm({ ...recForm, notes: e.target.value })}
                placeholder="Reconciliation notes (optional)"
                className={inputClass}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowReconcileModal(false)} className="px-4 py-2 text-sm text-slate-600 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer">
                  Compare & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

interface FeesViewProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}

export const FeesView: React.FC<FeesViewProps> = ({ token, data, onRefresh }) => {
  const school = data.school!;
  const invoices = useMemo(() => data.invoices ?? [], [data.invoices]);
  const payments = useMemo(() => data.payments ?? [], [data.payments]);
  const feeStructures = useMemo(() => data.feeStructures ?? [], [data.feeStructures]);
  const students = useMemo(() => data.students ?? [], [data.students]);
  const classes = useMemo(() => data.classes ?? [], [data.classes]);
  const accounts = useMemo(() => data.cashAccounts ?? [], [data.cashAccounts]);
  const currentSession = (data.sessions ?? []).find((s) => s.isCurrent) || (data.sessions ?? [])[0];
  const currentTerm = (data.terms ?? []).find((t) => t.isCurrent) || (data.terms ?? [])[0];
  const canManage = canUser(data.user, 'fees:manage');

  const [tab, setTab] = useState<'invoices' | 'payments' | 'structures'>('invoices');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [receiptModal, setReceiptModal] = useState<PaymentRecord | null>(null);
  const [reverseTarget, setReverseTarget] = useState<PaymentRecord | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [showNewInvoice, setShowNewInvoice] = useState(false);
  const [showBulkInvoice, setShowBulkInvoice] = useState(false);
  const [showNewFee, setShowNewFee] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [payForm, setPayForm] = useState({
    amountNgn: '',
    method: 'Bank Transfer' as PaymentMethod,
    cashAccountId: accounts[0]?.id || '',
    reference: '',
    date: new Date().toISOString().slice(0, 10),
  });

  const [invForm, setInvForm] = useState({
    studentId: students[0]?.id || '',
    description: feeStructures[0]?.name || 'Term Tuition Fee',
    amountNgn: String(feeStructures[0]?.amountNgn || 280000),
    discountNgn: '0',
    dueDate: '2026-12-30',
  });

  const [bulkForm, setBulkForm] = useState({
    classId: 'ALL',
    includeOptional: false,
    dueDate: '2026-12-30',
  });

  const [feeForm, setFeeForm] = useState({
    name: '',
    classId: 'ALL',
    amountNgn: '',
    optional: false,
  });

  useEffect(() => {
    if (students.length > 0) {
      setInvForm((prev) =>
        prev.studentId && students.some((s) => s.id === prev.studentId)
          ? prev
          : { ...prev, studentId: students[0].id }
      );
    }
  }, [students]);

  useEffect(() => {
    if (accounts.length > 0) {
      setPayForm((prev) =>
        prev.cashAccountId && accounts.some((a) => a.id === prev.cashAccountId)
          ? prev
          : { ...prev, cashAccountId: accounts[0].id }
      );
    }
  }, [accounts]);

  const filteredInvoices = invoices.filter(
    (inv) => statusFilter === 'ALL' || inv.status === statusFilter
  );

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    setError(null);
    try {
      const res = await apiRequest<{ payment: PaymentRecord }>('/api/finance/payments', {
        method: 'POST',
        token,
        body: {
          invoiceId: payInvoice.id,
          amountNgn: Number(payForm.amountNgn),
          method: payForm.method,
          cashAccountId: payForm.cashAccountId,
          reference: payForm.reference,
          date: payForm.date,
        },
      });
      setPayInvoice(null);
      setReceiptModal(res.payment);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed.');
    }
  };

  const handleGatewayVerify = async (gateway: 'Paystack' | 'Flutterwave') => {
    if (!payInvoice) return;
    setError(null);
    try {
      const res = await apiRequest<{ payment: PaymentRecord; verifiedReference: string }>(
        '/api/finance/gateway/verify',
        {
          method: 'POST',
          token,
          body: {
            invoiceId: payInvoice.id,
            amountNgn: Number(payForm.amountNgn || payInvoice.balanceNgn),
            gateway,
            cashAccountId: payForm.cashAccountId || accounts[0]?.id,
          },
        }
      );
      setPayInvoice(null);
      setNotice(`Server verified ${gateway} transaction ${res.verifiedReference}.`);
      setReceiptModal(res.payment);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gateway verification failed.');
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/finance/invoices', {
        method: 'POST',
        token,
        body: {
          studentId: invForm.studentId,
          termId: currentTerm?.id || '',
          sessionId: currentSession?.id || '',
          items: [{ description: invForm.description, amountNgn: Number(invForm.amountNgn) }],
          discountNgn: Number(invForm.discountNgn) || 0,
          dueDate: invForm.dueDate,
        },
      });
      setShowNewInvoice(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invoice creation failed.');
    }
  };

  const handleBulkGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ created: number; skipped: number }>('/api/finance/invoices/bulk', {
        method: 'POST',
        token,
        body: {
          classId: bulkForm.classId,
          termId: currentTerm?.id || '',
          sessionId: currentSession?.id || '',
          includeOptional: bulkForm.includeOptional,
          dueDate: bulkForm.dueDate,
        },
      });
      setShowBulkInvoice(false);
      setNotice(`Bulk invoice run complete: ${res.created} generated, ${res.skipped} already billed or skipped.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk invoice generation failed.');
    }
  };

  const handleSendReminder = async (inv: Invoice) => {
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/finance/invoices/${inv.id}/remind`, {
        method: 'POST',
        token,
        body: {},
      });
      setNotice(`Payment reminder dispatched for ${inv.invoiceNo}.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send fee reminder.');
    }
  };

  const handleExportPaymentsCsv = async () => {
    setError(null);
    try {
      const res = await fetch('/api/finance/payments/export', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Unable to export payments CSV.');
      const text = await res.text();
      const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${school.code.toLowerCase()}-payments-history.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed.');
    }
  };

  const handleCreateFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/finance/fee-structures', {
        method: 'POST',
        token,
        body: {
          ...feeForm,
          termId: currentTerm?.id || '',
          amountNgn: Number(feeForm.amountNgn),
        },
      });
      setShowNewFee(false);
      setFeeForm({ name: '', classId: 'ALL', amountNgn: '', optional: false });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add fee structure.');
    }
  };

  const handleReversePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget) return;
    setError(null);
    try {
      await apiRequest(`/api/finance/payments/${reverseTarget.id}/reverse`, {
        method: 'POST',
        token,
        body: { reason: reverseReason },
      });
      setReverseTarget(null);
      setReverseReason('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reversal failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">Fees, Invoices & Receipts</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Configure fee schedules, bulk-bill classes, record or verify online payments, and print digital receipts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canUser(data.user, 'finance:read') && (
            <button
              onClick={handleExportPaymentsCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Payments CSV
            </button>
          )}
          {canManage && (
            <>
              <button
                onClick={() => setShowNewFee(true)}
                className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                Add Fee Item
              </button>
              <button
                onClick={() => setShowBulkInvoice(true)}
                className="px-3 py-2 text-xs font-semibold text-[#0F4C46] bg-[#0F4C46]/8 border border-[#0F4C46]/25 rounded-lg hover:bg-[#0F4C46]/15 cursor-pointer whitespace-nowrap shrink-0"
              >
                Bulk Generate Invoices
              </button>
              <button
                onClick={() => setShowNewInvoice(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Issue Invoice
              </button>
            </>
          )}
        </div>
      </div>

      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900 no-print">
          {notice}
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 no-print">
          {error}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 no-print">
        <div className="flex flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full w-fit overflow-x-auto">
          <button
            onClick={() => setTab('invoices')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              tab === 'invoices' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Invoices ({invoices.length})
          </button>
          <button
            onClick={() => setTab('payments')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              tab === 'payments' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Payments & Receipts ({payments.length})
          </button>
          <button
            onClick={() => setTab('structures')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              tab === 'structures' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Fee Structures ({feeStructures.length})
          </button>
        </div>

        {tab === 'invoices' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
          >
            <option value="ALL">All Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Overdue">Overdue</option>
          </select>
        )}
      </div>

      {tab === 'invoices' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)] no-print">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Invoice No</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4 text-right">Total Due</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                  <th className="py-3 px-4">Status</th>
                  {canManage && <th className="py-3 px-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((inv) => {
                  const stu = students.find((s) => s.id === inv.studentId);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/75 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {inv.invoiceNo}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-950">{stu?.fullName || inv.studentId}</p>
                        <p className="text-xs text-slate-500">
                          {inv.items.map((it) => it.description).join(' · ')}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                        {formatNgn(inv.totalDueNgn)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                        {formatNgn(inv.amountPaidNgn)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-950">
                        {formatNgn(inv.balanceNgn)}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span
                          className={
                            inv.status === 'Paid'
                              ? 'text-emerald-700'
                              : inv.status === 'Partial'
                              ? 'text-amber-700'
                              : 'text-red-700'
                          }
                        >
                          {inv.status}
                        </span>
                      </td>
                      {canManage && (
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          {inv.balanceNgn > 0 ? (
                            <>
                              <button
                                onClick={() => handleSendReminder(inv)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                                title="Send Guardian SMS / Notification Reminder"
                              >
                                <Mail className="w-3 h-3" />
                                Remind
                              </button>
                              <button
                                onClick={() => {
                                  setPayInvoice(inv);
                                  setPayForm({
                                    ...payForm,
                                    amountNgn: String(inv.balanceNgn),
                                    cashAccountId: accounts[0]?.id || '',
                                  });
                                }}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-md cursor-pointer"
                              >
                                Collect / Pay
                              </button>
                            </>
                          ) : (
                            <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)] no-print">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Receipt No</th>
                  <th className="py-3 px-4">Student & Date</th>
                  <th className="py-3 px-4">Method & Reference</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Receipt / Reversal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => {
                  const stu = students.find((s) => s.id === p.studentId);
                  const reversed = payments.some((x) => x.reversedPaymentId === p.id);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/75 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">{p.receiptNo}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-950">{stu?.fullName || p.studentId}</p>
                        <p className="text-xs text-slate-500">{formatShortDate(p.date)}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {p.method} · <span className="font-mono">{p.reference}</span>
                        {p.isReversal && (
                          <p className="text-red-700 mt-0.5 font-medium">Reversal: {p.reversalReason}</p>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                          p.amountNgn < 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatNgn(p.amountNgn)}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => setReceiptModal(p)}
                          className="px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                        >
                          View Receipt
                        </button>
                        {!p.isReversal && !reversed && canUser(data.user, 'finance:write') && (
                          <button
                            onClick={() => setReverseTarget(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reverse
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'structures' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)] no-print">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Fee Name</th>
                  <th className="py-3 px-4">Applicable Class</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {feeStructures.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/75 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-950">{f.name}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {f.classId === 'ALL'
                        ? 'All Classes'
                        : classes.find((c) => c.id === f.classId)?.name || f.classId}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {f.optional ? 'Optional Add-On' : 'Mandatory'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-950">
                      {formatNgn(f.amountNgn)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record / Gateway Verify Payment Modal */}
      {payInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl space-y-4 modal-panel-fast">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-950">Collect or Verify Fee Payment</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {payInvoice.invoiceNo} · Outstanding: {formatNgn(payInvoice.balanceNgn)}
                </p>
              </div>
              <button
                onClick={() => setPayInvoice(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRecordPayment} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount Paid (₦) — Supports Partial or Full
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  max={payInvoice.balanceNgn}
                  value={payForm.amountNgn}
                  onChange={(e) => setPayForm({ ...payForm, amountNgn: e.target.value })}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={payForm.method}
                  onChange={(e) => setPayForm({ ...payForm, method: e.target.value as PaymentMethod })}
                  className={inputClass}
                >
                  <option>Bank Transfer</option>
                  <option>POS</option>
                  <option>Cash</option>
                  <option>Paystack</option>
                  <option>Flutterwave</option>
                </select>
                <select
                  value={payForm.cashAccountId}
                  onChange={(e) => setPayForm({ ...payForm, cashAccountId: e.target.value })}
                  className={inputClass}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                value={payForm.reference}
                onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
                placeholder="Bank / Paystack / POS Reference"
                className={inputClass}
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPayInvoice(null)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Record & Issue Receipt
                </button>
              </div>
            </form>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F4C46]" />
                Or Server-Verify Online Checkout Gateway
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleGatewayVerify('Paystack')}
                  className="px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  Verify via Paystack
                </button>
                <button
                  type="button"
                  onClick={() => handleGatewayVerify('Flutterwave')}
                  className="px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  Verify via Flutterwave
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Official Digital Payment Receipt Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto modal-backdrop-fast print-modal-overlay">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-7 space-y-5 max-h-[92vh] overflow-y-auto shadow-2xl print-sheet modal-panel-fast">
            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#0F4C46] font-semibold">
                  Official School Receipt
                </p>
                <h2 className="text-lg font-bold text-slate-950 mt-0.5">{school.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {school.address}, {school.state} · {school.phone}
                </p>
              </div>
              <button
                onClick={() => setReceiptModal(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer no-print"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt No</span>
                <span className="font-mono font-bold text-slate-950">{receiptModal.receiptNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Student</span>
                <span className="font-semibold text-slate-950">
                  {students.find((s) => s.id === receiptModal.studentId)?.fullName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Date</span>
                <span className="text-slate-800">{formatShortDate(receiptModal.date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Method / Reference</span>
                <span className="font-mono text-xs text-slate-800">
                  {receiptModal.method} · {receiptModal.reference}
                </span>
              </div>
            </div>

            <div className="p-4 border border-[#0F4C46]/25 bg-[#0F4C46]/5 rounded-xl flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-800">Amount Received</span>
              <span className="text-xl font-bold font-mono text-[#0F4C46] tabular-nums">
                {formatNgn(receiptModal.amountNgn)}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-200 pt-3">
              <span>Recorded By: {receiptModal.recordedBy}</span>
              <span className="font-mono">Tenant: {school.code}</span>
            </div>

            <div className="flex justify-end gap-2 pt-1 no-print">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Receipt
              </button>
              <button
                onClick={() => setReceiptModal(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Controlled Payment Reversal Modal */}
      {reverseTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto space-y-4 shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">
                Reverse Payment {reverseTarget.receiptNo}
              </h2>
              <button
                onClick={() => setReverseTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Financial records cannot be silently deleted. Reversing {formatNgn(reverseTarget.amountNgn)} creates an offsetting reversal record, recalculates the student's invoice balance, and writes an audit entry.
            </p>
            <form onSubmit={handleReversePayment} className="space-y-4">
              <textarea
                required
                minLength={5}
                rows={3}
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder="Reason for refund or reversal..."
                className={inputClass}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReverseTarget(null)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                >
                  Confirm Reversal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Generate Class Invoices Modal */}
      {showBulkInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Bulk Generate Term Invoices</h2>
              <button onClick={() => setShowBulkInvoice(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Automatically creates {currentTerm?.name} ({currentSession?.name}) fee invoices from your Fee Structures for active students without an existing term invoice.
            </p>
            <form onSubmit={handleBulkGenerate} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Class</label>
                <select
                  value={bulkForm.classId}
                  onChange={(e) => setBulkForm({ ...bulkForm, classId: e.target.value })}
                  className={inputClass}
                >
                  <option value="ALL">All Active Classes</option>
                  {classes.filter((c) => !c.archived).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Due Date</label>
                <input
                  type="date"
                  value={bulkForm.dueDate}
                  onChange={(e) => setBulkForm({ ...bulkForm, dueDate: e.target.value })}
                  className={inputClass}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={bulkForm.includeOptional}
                  onChange={(e) => setBulkForm({ ...bulkForm, includeOptional: e.target.checked })}
                />
                Include optional add-on fees
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowBulkInvoice(false)} className="px-4 py-2 text-sm text-slate-600 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer">
                  Generate Class Invoices
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Invoice Modal */}
      {showNewInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Issue Student Invoice</h2>
              <button
                onClick={() => setShowNewInvoice(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateInvoice} className="space-y-3.5">
              <select
                value={invForm.studentId}
                onChange={(e) => setInvForm({ ...invForm, studentId: e.target.value })}
                className={inputClass}
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.admissionNo})
                  </option>
                ))}
              </select>
              <input
                required
                value={invForm.description}
                onChange={(e) => setInvForm({ ...invForm, description: e.target.value })}
                placeholder="Fee Description"
                className={inputClass}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  type="number"
                  value={invForm.amountNgn}
                  onChange={(e) => setInvForm({ ...invForm, amountNgn: e.target.value })}
                  placeholder="Amount (₦)"
                  className={inputClass}
                />
                <input
                  type="number"
                  min={0}
                  value={invForm.discountNgn}
                  onChange={(e) => setInvForm({ ...invForm, discountNgn: e.target.value })}
                  placeholder="Scholarship / Discount (₦)"
                  className={inputClass}
                />
              </div>
              <input
                type="date"
                value={invForm.dueDate}
                onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })}
                className={inputClass}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewInvoice(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Issue Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Fee Structure Modal */}
      {showNewFee && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Add Fee Structure Item</h2>
              <button
                onClick={() => setShowNewFee(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateFee} className="space-y-3.5">
              <input
                required
                value={feeForm.name}
                onChange={(e) => setFeeForm({ ...feeForm, name: e.target.value })}
                placeholder="Fee Name (e.g. Science Laboratory Levy)"
                className={inputClass}
              />
              <select
                value={feeForm.classId}
                onChange={(e) => setFeeForm({ ...feeForm, classId: e.target.value })}
                className={inputClass}
              >
                <option value="ALL">All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                required
                type="number"
                min={1}
                value={feeForm.amountNgn}
                onChange={(e) => setFeeForm({ ...feeForm, amountNgn: e.target.value })}
                placeholder="Amount (₦)"
                className={inputClass}
              />
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={feeForm.optional}
                  onChange={(e) => setFeeForm({ ...feeForm, optional: e.target.checked })}
                />
                Optional charge
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewFee(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Save Fee Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
