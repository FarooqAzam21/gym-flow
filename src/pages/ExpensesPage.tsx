import { CalendarDays, Download, Plus, Search, Trash2, TrendingDown, Wallet } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Badge, Button, Card, Field, Modal, PageTitle, SelectField, Table, TableHead, TextAreaField } from '../components/dashboard/Ui';
import { useFormatCurrency, useGymData } from '../hooks/useGymData';
import { getApiAccessToken } from '../services/api';
import { expenseService, payrollService } from '../services/operationsService';
import type { ApiExpense, ApiPayrollPeriod, Expense } from '../types/gym';
import { toLocalDate, toLocalMonth } from '../utils/date';

const categories = ['Rent', 'Electricity', 'Water', 'Internet', 'Equipment', 'Equipment Maintenance', 'Cleaning', 'Marketing', 'Salaries', 'Utilities', 'Other'];
const categoryColors: Record<string, string> = { Rent: 'bg-lime-400', Electricity: 'bg-sky-400', Equipment: 'bg-violet-400', Salaries: 'bg-amber-400', 'Equipment Maintenance': 'bg-rose-400', Marketing: 'bg-cyan-400', Other: 'bg-zinc-400' };

export function ExpensesPage() {
  const { data, updateData } = useGymData();
  const formatCurrency = useFormatCurrency();
  const backendMode = Boolean(getApiAccessToken());
  const [tab, setTab] = useState<'expenses' | 'payroll'>('expenses');
  const [modalOpen, setModalOpen] = useState(false);
  const [payrollModalOpen, setPayrollModalOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All categories');
  const [monthFilter, setMonthFilter] = useState(toLocalMonth(new Date()));
  const [apiExpenses, setApiExpenses] = useState<ApiExpense[]>([]);
  const [payrollPeriods, setPayrollPeriods] = useState<ApiPayrollPeriod[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!backendMode) return;
    setLoading(true);
    Promise.all([
      expenseService.list({ page: 1, page_size: 100, search: query || undefined, category: categoryFilter === 'All categories' ? undefined : categoryFilter, date_from: `${monthFilter}-01`, date_to: `${monthFilter}-31` }),
      payrollService.periods(1, 50),
    ]).then(([expenses, payroll]) => {
      setApiExpenses(expenses.expenses);
      setPayrollPeriods(payroll.periods);
      setError('');
    }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Unable to load financial operations.'))
      .finally(() => setLoading(false));
  }, [backendMode, query, categoryFilter, monthFilter]);

  const mockFiltered = useMemo(() => data.expenses.filter((expense) => `${expense.title} ${expense.category}`.toLowerCase().includes(query.toLowerCase()) && (categoryFilter === 'All categories' || expense.category === categoryFilter) && expense.date.startsWith(monthFilter)).sort((a, b) => b.date.localeCompare(a.date)), [data.expenses, query, categoryFilter, monthFilter]);
  const filteredApi = apiExpenses.filter((expense) => expense.expense_date.startsWith(monthFilter));
  const filtered = backendMode ? filteredApi : mockFiltered;
  const totalThisMonth = backendMode ? filteredApi.reduce((sum, item) => sum + Number(item.amount), 0) : mockFiltered.reduce((sum, item) => sum + item.amount, 0);
  const categoryTotals = categories.map((category) => ({
    category,
    amount: backendMode
      ? filteredApi.filter((item) => item.category === category).reduce((sum, item) => sum + Number(item.amount), 0)
      : mockFiltered.filter((item) => item.category === category).reduce((sum, item) => sum + item.amount, 0),
  })).filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount);
  const maxCategory = Math.max(1, ...categoryTotals.map((item) => item.amount));

  const saveExpense = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (backendMode) {
      try {
        await expenseService.create({
          title: String(form.get('title')).trim(),
          category: String(form.get('category')),
          amount: String(form.get('amount')),
          expense_date: String(form.get('date')),
          payment_method: 'cash',
          description: String(form.get('notes')).trim() || null,
          notes: String(form.get('notes')).trim() || null,
        });
        setModalOpen(false);
        setError('');
      } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to save expense.'); }
      return;
    }
    const expense: Expense = {
      id: `EX-${Date.now()}`,
      title: String(form.get('title')).trim(),
      category: String(form.get('category')),
      amount: Number(form.get('amount')),
      date: String(form.get('date')),
      notes: String(form.get('notes')).trim(),
    };
    updateData((current) => ({ ...current, expenses: [expense, ...current.expenses] }));
    setModalOpen(false);
  };

  const removeExpense = async (id: string, title: string) => {
    if (!window.confirm(`Archive "${title}" expense?`)) return;
    if (backendMode) {
      try { await expenseService.archive(id); setApiExpenses((current) => current.filter((item) => item.id !== id)); }
      catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to archive expense.'); }
      return;
    }
    updateData((current) => ({ ...current, expenses: current.expenses.filter((item) => item.id !== id) }));
  };

  const exportCsv = async () => {
    if (backendMode) {
      try {
        const csv = await expenseService.exportCsv(`${monthFilter}-01`, `${monthFilter}-31`);
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        const link = document.createElement('a'); link.href = url; link.download = 'gymflow-expenses.csv'; link.click(); URL.revokeObjectURL(url);
      } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to export expenses.'); }
      return;
    }
    const rows = [['Date', 'Description', 'Category', 'Amount', 'Notes'], ...mockFiltered.map((item) => [item.date, item.title, item.category, item.amount, item.notes])];
    const url = URL.createObjectURL(new Blob([rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url; link.download = 'gymflow-expenses.csv'; link.click(); URL.revokeObjectURL(url);
  };

  const savePayroll = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await payrollService.create({ start_date: String(form.get('start_date')), end_date: String(form.get('end_date')), payment_date: String(form.get('payment_date')) || undefined });
      setPayrollModalOpen(false);
      setPayrollPeriods((await payrollService.periods(1, 50)).periods);
      setError('');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to create payroll period.'); }
  };

  const generatePayroll = async (periodId: string) => {
    try {
      await payrollService.generate(periodId);
      setPayrollPeriods((await payrollService.periods(1, 50)).periods);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to generate payroll entries.'); }
  };

  const approvePayroll = async (periodId: string) => {
    try {
      await payrollService.approve(periodId);
      setPayrollPeriods((await payrollService.periods(1, 50)).periods);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to approve payroll.'); }
  };

  const payPayroll = async (periodId: string) => {
    if (!window.confirm('Record this approved payroll period as paid?')) return;
    try {
      await payrollService.pay(periodId, { payment_date: toLocalDate(new Date()) });
      setPayrollPeriods((await payrollService.periods(1, 50)).periods);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to record payroll payment.'); }
  };

  return <>
    <PageTitle title="Expenses & Payroll" description="Record operating costs and manage staff payroll." action={<div className="flex gap-2"><Button icon={<Download size={15} />} onClick={() => void exportCsv()}>Export CSV</Button>{tab === 'expenses' ? <Button variant="primary" icon={<Plus size={16} />} onClick={() => setModalOpen(true)}>Add expense</Button> : <Button variant="primary" icon={<Plus size={16} />} onClick={() => setPayrollModalOpen(true)}>New payroll period</Button>}</div>} />
    {error && <p role="alert" className="mb-4 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-xs text-rose-200">{error}</p>}
    <div className="mb-5 flex gap-2"><button onClick={() => setTab('expenses')} className={`rounded-lg px-3 py-2 text-xs ${tab === 'expenses' ? 'bg-lime-400/10 text-lime-300' : 'text-zinc-500 hover:bg-white/[0.04]'}`}>Expenses</button><button onClick={() => setTab('payroll')} className={`rounded-lg px-3 py-2 text-xs ${tab === 'payroll' ? 'bg-lime-400/10 text-lime-300' : 'text-zinc-500 hover:bg-white/[0.04]'}`}>Payroll</button></div>
    {tab === 'expenses' ? <>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="flex items-center justify-between p-5"><div><p className="text-xs text-zinc-500">Total expenses this month</p><p className="mt-2 font-display text-2xl font-bold text-white">{formatCurrency(totalThisMonth)}</p><p className="mt-1 text-[11px] text-zinc-600">{filtered.length} recorded expenses</p></div><div className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-400/10 text-rose-300"><TrendingDown size={21} /></div></Card>
        <Card className="flex items-center justify-between p-5"><div><p className="text-xs text-zinc-500">Top expense category</p><p className="mt-2 font-display text-xl font-bold text-white">{categoryTotals[0]?.category ?? 'No expenses'}</p><p className="mt-1 text-[11px] text-zinc-600">{categoryTotals[0] ? formatCurrency(categoryTotals[0].amount) : 'Add your first expense'}</p></div><div className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-400/10 text-amber-300"><Wallet size={21} /></div></Card>
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1.7fr]">
        <Card className="p-5"><div className="flex items-start justify-between"><div><h2 className="font-display text-sm font-semibold text-white">Expense breakdown</h2><p className="mt-1 text-xs text-zinc-500">By category for selected month</p></div><CalendarDays size={16} /></div><div className="mt-5 space-y-4">{categoryTotals.map((item) => <div key={item.category}><div className="mb-1.5 flex justify-between text-xs"><span className="text-zinc-400">{item.category}</span><span className="text-zinc-300">{formatCurrency(item.amount)}</span></div><div className="h-1.5 rounded-full bg-white/[0.05]"><div className={`h-full rounded-full ${categoryColors[item.category] ?? 'bg-zinc-400'}`} style={{ width: `${(item.amount / maxCategory) * 100}%` }} /></div></div>)}</div></Card>
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"><div><h2 className="text-sm font-semibold text-white">Expense history</h2><p className="mt-1 text-xs text-zinc-500">Review and manage operating expenses.</p></div><div className="flex flex-col gap-2 sm:flex-row"><label className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search expenses" className="w-full bg-transparent text-xs text-white outline-none sm:w-32" /></label><input type="month" value={monthFilter} onChange={(event) => setMonthFilter(event.target.value)} className="rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-zinc-300 [color-scheme:dark]" /><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="rounded-xl border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-zinc-300"><option>All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></div></div>
          {loading ? <p className="p-12 text-center text-sm text-zinc-500">Loading expenses…</p> : <Table minWidth="560px"><TableHead><tr>{['Description', 'Category', 'Date', 'Amount', ''].map((head) => <th key={head} className="px-4 py-3.5 text-left text-xs font-medium first:pl-5">{head}</th>)}</tr></TableHead><tbody>
            {backendMode ? filteredApi.map((expense) => <tr key={expense.id} className="border-t border-white/[0.05]"><td className="px-4 py-3.5 pl-5"><p className="text-xs font-medium text-zinc-200">{expense.title}</p><p className="mt-1 text-[10px] text-zinc-600">{expense.notes || expense.id}</p></td><td className="px-4 py-3.5"><Badge>{expense.category}</Badge></td><td className="px-4 py-3.5 text-xs text-zinc-500">{expense.expense_date}</td><td className="px-4 py-3.5 text-xs font-medium text-zinc-200">{formatCurrency(expense.amount)}</td><td className="px-4 py-3.5 pr-5"><button aria-label={`Archive ${expense.title}`} onClick={() => void removeExpense(expense.id, expense.title)} className="rounded-lg p-2 text-zinc-600 hover:bg-rose-400/10 hover:text-rose-300"><Trash2 size={15} /></button></td></tr>) : mockFiltered.map((expense) => <tr key={expense.id} className="border-t border-white/[0.05]"><td className="px-4 py-3.5 pl-5 text-xs font-medium text-zinc-200">{expense.title}</td><td className="px-4 py-3.5"><Badge>{expense.category}</Badge></td><td className="px-4 py-3.5 text-xs text-zinc-500">{expense.date}</td><td className="px-4 py-3.5 text-xs font-medium text-zinc-200">{formatCurrency(expense.amount)}</td><td className="px-4 py-3.5 pr-5"><button onClick={() => updateData((current) => ({ ...current, expenses: current.expenses.filter((item) => item.id !== expense.id) }))} className="rounded-lg p-2 text-zinc-600 hover:bg-rose-400/10 hover:text-rose-300"><Trash2 size={15} /></button></td></tr>)}
            {!filtered.length && <tr><td colSpan={5} className="px-5 py-12 text-center text-sm text-zinc-500">No expenses match these filters.</td></tr>}
          </tbody></Table>}
        </Card>
      </div>
    </> : <Card className="overflow-hidden"><div className="border-b border-white/[0.06] p-5"><h2 className="text-sm font-semibold text-white">Payroll periods</h2><p className="mt-1 text-xs text-zinc-500">Draft, approval, and recorded payment workflow.</p></div>{!backendMode ? <p className="p-12 text-center text-sm text-zinc-500">Payroll requires an authenticated gym workspace.</p> : payrollPeriods.length ? <Table minWidth="760px"><TableHead><tr>{['Period', 'Status', 'Gross', 'Net', 'Payment date', 'Actions'].map((heading) => <th key={heading} className="px-4 py-3.5 text-left text-xs font-medium first:pl-5">{heading}</th>)}</tr></TableHead><tbody>{payrollPeriods.map((period) => <tr key={period.id} className="border-t border-white/[0.05]"><td className="px-4 py-3.5 pl-5 text-xs text-zinc-300">{period.start_date} — {period.end_date}</td><td className="px-4 py-3.5"><Badge>{period.status}</Badge></td><td className="px-4 py-3.5 text-xs text-zinc-300">{formatCurrency(period.gross_salary)}</td><td className="px-4 py-3.5 text-xs text-zinc-300">{formatCurrency(period.net_salary)}</td><td className="px-4 py-3.5 text-xs text-zinc-500">{period.payment_date ?? '—'}</td><td className="px-4 py-3.5"><div className="flex gap-2">{period.status === 'draft' && <Button onClick={() => void generatePayroll(period.id)}>Generate</Button>}{period.status === 'draft' && <Button onClick={() => void approvePayroll(period.id)}>Approve</Button>}{period.status === 'approved' && <Button variant="primary" onClick={() => void payPayroll(period.id)}>Record paid</Button>}</div></td></tr>)}</tbody></Table> : <p className="p-12 text-center text-sm text-zinc-500">No payroll periods yet.</p>}</Card>}
    <Modal open={modalOpen} title="Add expense" description="Record a payment made by your gym." onClose={() => setModalOpen(false)} onSubmit={saveExpense} submitLabel="Save expense"><div className="space-y-4"><Field label="Expense description" name="title" required placeholder="e.g. Monthly electricity bill" /><div className="grid gap-4 sm:grid-cols-2"><SelectField label="Category" name="category" required defaultValue="Rent">{categories.map((category) => <option key={category}>{category}</option>)}</SelectField><Field label="Amount (Rs.)" name="amount" type="number" min="0.01" step="0.01" required /></div><Field label="Date paid" name="date" type="date" required defaultValue={toLocalDate(new Date())} /><TextAreaField label="Notes" name="notes" rows={2} /></div></Modal>
    <Modal open={payrollModalOpen} title="Create payroll period" description="Create a draft payroll period, then generate staff entries." onClose={() => setPayrollModalOpen(false)} onSubmit={savePayroll} submitLabel="Create period"><div className="grid gap-4 sm:grid-cols-2"><Field label="Start date" name="start_date" type="date" required /><Field label="End date" name="end_date" type="date" required /><Field label="Planned payment date" name="payment_date" type="date" /></div></Modal>
  </>;
}
