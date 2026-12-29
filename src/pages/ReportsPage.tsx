import { BarChart3, CalendarDays, Download, FileText, TrendingUp, Wallet, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Card, PageTitle } from '../components/dashboard/Ui';
import { useFormatCurrency, useGymData } from '../hooks/useGymData';
import { getApiAccessToken } from '../services/api';
import { paymentService } from '../services/paymentService';
import { reportsService } from '../services/operationsService';
import type { ApiMonthlyPaymentSummary, ApiPaymentSummary } from '../types/gym';
import { toLocalDate, toLocalMonth } from '../utils/date';

function decimalToCents(value: string): bigint {
  const [wholePart, fractionalPart = ''] = value.split('.');
  const negative = wholePart.startsWith('-');
  const whole = BigInt(negative ? wholePart.slice(1) : wholePart);
  const cents = whole * 100n + BigInt(fractionalPart.padEnd(2, '0').slice(0, 2));
  return negative ? -cents : cents;
}

function centsToDecimal(cents: bigint): string {
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  const whole = absolute / 100n;
  const fraction = String(absolute % 100n).padStart(2, '0');
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export function ReportsPage() {
  const { data } = useGymData();
  const formatCurrency = useFormatCurrency();
  const backendMode = Boolean(getApiAccessToken());
  const [paymentSummary, setPaymentSummary] = useState<ApiPaymentSummary | null>(null);
  const [monthlyCollections, setMonthlyCollections] = useState<Record<string, ApiMonthlyPaymentSummary>>({});
  const [paymentError, setPaymentError] = useState('');
  const [reportSummary, setReportSummary] = useState<Record<string, unknown> | null>(null);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [from, setFrom] = useState(() => {
    const date = new Date();
    date.setMonth(date.getMonth() - 5, 1);
    return toLocalMonth(date);
  });
  const [to, setTo] = useState(toLocalMonth(new Date()));
  const start = `${from}-01`;
  const endDate = new Date(`${to}-01T00:00:00`);
  endDate.setMonth(endDate.getMonth() + 1);
  const end = toLocalDate(endDate);
  useEffect(() => {
    if (!backendMode) return undefined;
    const keys: string[] = [];
    const cursor = new Date(`${from}-01T00:00:00`);
    const lastMonth = new Date(`${to}-01T00:00:00`);
    while (cursor <= lastMonth && keys.length < 36) {
      keys.push(toLocalMonth(cursor));
      cursor.setMonth(cursor.getMonth() + 1);
    }
    if (cursor <= lastMonth) {
      setPaymentError('Select a report period of 36 months or less.');
      return undefined;
    }
    let active = true;
    setPaymentsLoading(true);
    setPaymentError('');
    Promise.all([
      paymentService.summary(),
      ...keys.map((month) => {
        const [year, monthNumber] = month.split('-').map(Number);
        return paymentService.monthlySummary(year, monthNumber);
      }),
    ]).then(([summaryResult, ...monthResults]) => {
      if (!active) return;
      setPaymentSummary(summaryResult as ApiPaymentSummary);
      setMonthlyCollections(Object.fromEntries((monthResults as ApiMonthlyPaymentSummary[]).map((item) => [`${item.year}-${String(item.month).padStart(2, '0')}`, item])));
    }).catch((reason: unknown) => {
      if (active) setPaymentError(reason instanceof Error ? reason.message : 'Unable to load payment reports.');
    }).finally(() => { if (active) setPaymentsLoading(false); });
    return () => { active = false; };
  }, [backendMode, from, to]);
  useEffect(() => {
    if (!backendMode) return undefined;
    let active = true;
    reportsService.summary(start, end)
      .then((result) => { if (active) setReportSummary(result); })
      .catch((reason: unknown) => { if (active) setPaymentError(reason instanceof Error ? reason.message : 'Unable to load operational reports.'); });
    return () => { active = false; };
  }, [backendMode, start, end]);
  const payments = data.payments.filter((payment) => payment.date >= start && payment.date < end);
  const expenses = data.expenses.filter((expense) => expense.date >= start && expense.date < end);
  const revenueCents = backendMode
    ? Object.values(monthlyCollections).reduce((sum, item) => sum + decimalToCents(item.net_collected), 0n)
    : null;
  const mockRevenue = payments.reduce((sum, payment) => sum + payment.paidAmount, 0);
  const revenueAmount = backendMode
    ? centsToDecimal(revenueCents ?? 0n)
    : mockRevenue;
  const spent = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const dues = backendMode
    ? Number(paymentSummary?.total_outstanding ?? 0)
    : data.payments.reduce((sum, payment) => sum + Math.max(payment.amount - payment.paidAmount, 0), 0);
  const profit = backendMode ? null : mockRevenue - spent;
  const months = useMemo(() => {
    const result: { month: string; label: string; paid: number; costs: number; registrations: number }[] = [];
    const cursor = new Date(`${from}-01T00:00:00`);
    const lastMonth = new Date(`${to}-01T00:00:00`);
    while (cursor <= lastMonth) {
      const month = toLocalMonth(cursor);
      const paid = backendMode
        ? Number(monthlyCollections[month]?.net_collected ?? 0)
        : data.payments.filter((payment) => payment.date.startsWith(month)).reduce((sum, payment) => sum + payment.paidAmount, 0);
      const costs = data.expenses.filter((expense) => expense.date.startsWith(month)).reduce((sum, expense) => sum + expense.amount, 0);
      const registrations = data.members.filter((member) => member.startDate.startsWith(month)).length;
      result.push({ month, label: cursor.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }), paid, costs, registrations });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    return result;
  }, [from, to, data.payments, data.expenses, data.members, backendMode, monthlyCollections]);
  const maxRevenue = Math.max(1, ...months.map((item) => item.paid));
  const popularity = data.plans.map((plan) => ({ name: plan.name, count: data.members.filter((member) => member.planId === plan.id).length })).sort((a, b) => b.count - a.count);
  const maxPopularity = Math.max(1, ...popularity.map((item) => item.count));
  const attendanceByMonth = months.map((item) => ({ ...item, visits: data.attendance.filter((record) => record.date.startsWith(item.month)).length }));
  const maxVisits = Math.max(1, ...attendanceByMonth.map((item) => item.visits));
  const expenseCategories = ['Rent', 'Electricity', 'Equipment', 'Salaries', 'Maintenance', 'Marketing', 'Other'].map((category) => ({ category, amount: expenses.filter((item) => item.category === category).reduce((sum, item) => sum + item.amount, 0) })).filter((item) => item.amount > 0);
  const statistics: { label: string; amount: string; tone: string; icon: LucideIcon }[] = [
    { label: 'Revenue in period', amount: formatCurrency(revenueAmount, paymentSummary?.currency), tone: 'text-lime-300 bg-lime-400/10', icon: Wallet },
    { label: 'Outstanding dues', amount: formatCurrency(backendMode ? paymentSummary?.total_outstanding ?? '0' : dues, paymentSummary?.currency), tone: 'text-amber-300 bg-amber-400/10', icon: TrendingUp },
    { label: 'Members in directory', amount: String(reportSummary?.total_members ?? data.members.length), tone: 'text-sky-300 bg-sky-400/10', icon: BarChart3 },
    { label: 'Operational surplus', amount: backendMode && reportSummary ? formatCurrency(String(reportSummary.operational_surplus ?? '0'), String(reportSummary.currency ?? paymentSummary?.currency ?? 'PKR')) : profit === null ? 'Unavailable without live expense data' : formatCurrency(profit), tone: backendMode ? 'text-violet-300 bg-violet-400/10' : profit === null || profit >= 0 ? 'text-violet-300 bg-violet-400/10' : 'text-rose-300 bg-rose-400/10', icon: FileText },
  ];

  const exportCsv = () => {
    if (backendMode) {
      void reportsService.exportCsv(start, end).then((csv) => {
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        const link = document.createElement('a'); link.href = url; link.download = 'gymflow-payment-history.csv'; link.click(); URL.revokeObjectURL(url);
      }).catch((reason: unknown) => setPaymentError(reason instanceof Error ? reason.message : 'Unable to export payment report.'));
      return;
    }
    const rows = [['Month', 'Revenue', 'Expenses', 'Estimated profit', 'Member registrations', 'Attendance visits'], ...months.map((item) => [item.month, item.paid, item.costs, item.paid - item.costs, item.registrations, attendanceByMonth.find((visit) => visit.month === item.month)?.visits ?? 0])];
    const url = URL.createObjectURL(new Blob([rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url; link.download = 'gymflow-analytics.csv'; link.click(); URL.revokeObjectURL(url);
  };

  return <>
    <PageTitle title="Reports & Analytics" description="Understand collections, outstanding dues, member growth and gym activity." action={<div className="flex gap-2"><Button icon={<Download size={15} />} onClick={exportCsv}>Export CSV</Button><Button icon={<FileText size={15} />} onClick={() => window.print()}>Export PDF</Button></div>} />
    {paymentError && <p role="alert" className="mb-4 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-xs text-rose-200">{paymentError}</p>}
    <Card className="mb-5 flex flex-wrap items-end gap-3 p-4">
      <div className="mr-auto flex items-center gap-2 text-xs text-zinc-400"><CalendarDays size={15} className="text-zinc-500" />Report period</div>
      <label className="text-[10px] text-zinc-500">From<input type="month" value={from} max={to} onChange={(event) => setFrom(event.target.value)} className="mt-1 block rounded-lg border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-zinc-200 outline-none [color-scheme:dark]" /></label>
      <label className="text-[10px] text-zinc-500">To<input type="month" value={to} min={from} onChange={(event) => setTo(event.target.value)} className="mt-1 block rounded-lg border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-zinc-200 outline-none [color-scheme:dark]" /></label>
      <Badge tone="blue">{from} — {to}</Badge>
    </Card>
    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
      {statistics.map(({ label, amount, tone, icon: Icon }) => <Card key={label} className="p-4"><div className="flex items-center justify-between"><span className="text-xs text-zinc-400">{label}</span><span className={`grid h-8 w-8 place-items-center rounded-lg ${tone}`}><Icon size={16} /></span></div><p className="mt-3 font-display text-xl font-bold text-white">{amount}</p></Card>)}
    </div>
    <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
      <Card className="p-5">
        <div className="flex items-start justify-between"><div><h2 className="font-display text-sm font-semibold text-white">Revenue & member growth</h2><p className="mt-1 text-xs text-zinc-500">Collected revenue and new registrations by month</p></div><Badge tone="green">Monthly</Badge></div>
        <div className="mt-6 flex h-48 items-end gap-2 border-b border-white/[0.07] pb-6 sm:gap-4">
          {months.map((item) => <div key={item.month} className="flex h-full flex-1 flex-col items-center justify-end gap-2"><div className="flex h-full w-full items-end justify-center gap-1"><div title={`Revenue ${formatCurrency(item.paid)}`} className="w-4 max-w-[38%] rounded-t-md bg-lime-400/80 transition hover:bg-lime-300 sm:w-7" style={{ height: `${Math.max(4, (item.paid / maxRevenue) * 100)}%` }} /><div title={`${item.registrations} registrations`} className="w-2 max-w-[18%] rounded-t-md bg-sky-400/50 sm:w-3" style={{ height: `${Math.max(4, item.registrations * 13)}%` }} /></div><span className="text-[10px] text-zinc-600">{item.label}</span></div>)}
        </div>
        <div className="mt-4 flex gap-4 text-[10px] text-zinc-500"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-lime-400" />{backendMode ? 'Net completed collections' : 'Revenue'}</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-sky-400" />Registrations</span></div>
        {backendMode && paymentsLoading && <p className="mt-3 text-[10px] text-zinc-600">Updating transaction reports…</p>}
        {backendMode && Object.values(monthlyCollections).length > 0 && <div className="mt-5 border-t border-white/[0.06] pt-4"><p className="mb-3 text-[10px] font-medium uppercase tracking-wide text-zinc-500">Latest monthly payment-method breakdown</p><div className="flex flex-wrap gap-2">{Object.values(monthlyCollections).at(-1)?.methods.map((method) => <Badge key={method.payment_method} tone="blue">{method.payment_method.replaceAll('_', ' ')} · {formatCurrency(Number(method.net_collected))}</Badge>)}</div></div>}
        <p className="mt-5 border-t border-white/[0.06] pt-4 text-xs text-zinc-500">Collections in selected period: <strong className="text-zinc-200">{formatCurrency(revenueAmount, paymentSummary?.currency)}</strong></p>
      </Card>
      <Card className="p-5">
        <h2 className="font-display text-sm font-semibold text-white">Membership popularity</h2><p className="mt-1 text-xs text-zinc-500">Current member distribution by plan</p>
        <div className="mt-5 space-y-4">{popularity.length ? popularity.map((item) => <div key={item.name}><div className="mb-1.5 flex justify-between gap-2 text-xs"><span className="truncate text-zinc-400">{item.name}</span><span className="text-zinc-300">{item.count}</span></div><div className="h-1.5 rounded-full bg-white/[0.05]"><div className="h-full rounded-full bg-lime-400" style={{ width: `${(item.count / maxPopularity) * 100}%` }} /></div></div>) : <p className="py-8 text-center text-xs text-zinc-500">Create plans to see popularity.</p>}</div>
        <div className="mt-5 border-t border-white/[0.06] pt-4 text-xs text-zinc-500">Total members: <strong className="text-zinc-200">{data.members.length}</strong></div>
      </Card>
    </div>
    <div className="mt-5 grid gap-5 xl:grid-cols-2">
      <Card className="p-5">
        <div className="flex items-start justify-between"><div><h2 className="font-display text-sm font-semibold text-white">Attendance trends</h2><p className="mt-1 text-xs text-zinc-500">Visits recorded per month</p></div><Badge>{attendanceByMonth.reduce((sum, item) => sum + item.visits, 0)} visits</Badge></div>
        <div className="mt-5 flex h-36 items-end gap-3 border-b border-white/[0.07] pb-5 sm:gap-5">{attendanceByMonth.map((item) => <div key={item.month} className="flex h-full flex-1 flex-col items-center justify-end gap-2"><div title={`${item.visits} visits`} className="w-full max-w-9 rounded-t-md bg-sky-400/70 transition hover:bg-sky-300" style={{ height: `${Math.max(5, (item.visits / maxVisits) * 100)}%` }} /><span className="text-[10px] text-zinc-600">{item.label}</span></div>)}</div>
      </Card>
      <Card className="p-5">
        <div className="flex items-start justify-between"><div><h2 className="font-display text-sm font-semibold text-white">Expense breakdown</h2><p className="mt-1 text-xs text-zinc-500">Selected report period</p></div><span className="font-semibold text-zinc-200">{formatCurrency(spent)}</span></div>
        <div className="mt-5 space-y-3">{expenseCategories.length ? expenseCategories.map((item, index) => <div key={item.category} className="flex items-center gap-3"><span className={`h-2.5 w-2.5 rounded-full ${['bg-lime-400', 'bg-sky-400', 'bg-violet-400', 'bg-amber-400', 'bg-rose-400', 'bg-cyan-400', 'bg-zinc-400'][index % 7]}`} /><span className="flex-1 text-xs text-zinc-400">{item.category}</span><span className="text-xs font-medium text-zinc-200">{formatCurrency(item.amount)}</span><span className="w-10 text-right text-[10px] text-zinc-600">{spent ? Math.round(item.amount / spent * 100) : 0}%</span></div>) : <p className="py-8 text-center text-xs text-zinc-500">No expenses in the selected period.</p>}</div>
        {backendMode && <p className="mt-4 text-[10px] leading-relaxed text-zinc-600">Payments and dues are live. Expense entries remain in the local demo data and are not used to calculate backend revenue or profit.</p>}
        {!backendMode && <div className="mt-5 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5"><div className="flex justify-between text-xs"><span className="text-zinc-500">Estimated profit (revenue − expenses)</span><span className={profit !== null && profit >= 0 ? 'font-semibold text-lime-300' : 'font-semibold text-rose-300'}>{formatCurrency(profit ?? 0)}</span></div></div>}
      </Card>
    </div>
    <Card className="mt-5 overflow-hidden">
      <div className="border-b border-white/[0.06] p-5"><h2 className="font-display text-sm font-semibold text-white">Membership expiration</h2><p className="mt-1 text-xs text-zinc-500">Members whose plans have expired or are nearing renewal</p></div>
      <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">{data.members.filter((member) => member.status === 'Expired' || (new Date(`${member.expiryDate}T00:00:00`).getTime() - Date.now() <= 14 * 86400000 && new Date(`${member.expiryDate}T00:00:00`).getTime() > Date.now())).slice(0, 9).map((member) => <div key={member.id} className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-white/[0.02] p-3"><div><p className="text-xs font-medium text-zinc-200">{member.name}</p><p className="mt-1 text-[10px] text-zinc-600">{data.plans.find((plan) => plan.id === member.planId)?.name ?? 'Membership'} · {member.expiryDate}</p></div><Badge tone={member.status === 'Expired' ? 'red' : 'amber'}>{member.status === 'Expired' ? 'Expired' : 'Renew soon'}</Badge></div>)}{!data.members.some((member) => member.status === 'Expired' || new Date(`${member.expiryDate}T00:00:00`).getTime() - Date.now() <= 14 * 86400000) && <p className="px-2 py-4 text-xs text-zinc-500">No memberships expiring soon.</p>}</div>
    </Card>
  </>;
}
