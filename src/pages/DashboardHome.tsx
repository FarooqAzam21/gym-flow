import {
  ArrowDownRight, ArrowUpRight, CalendarDays, CheckCircle2, Clock3, CreditCard,
  Dumbbell, MoreHorizontal, Plus, UserPlus, Users, Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, StatusBadge } from '../components/dashboard/Ui';
import { useFormatCurrency, useGymData } from '../hooks/useGymData';
import { getApiAccessToken } from '../services/api';
import { attendanceService } from '../services/attendanceService';
import { membershipService } from '../services/membershipService';
import { paymentService } from '../services/paymentService';
import type { ApiAttendanceList, ApiAttendanceStats, ApiMembership, ApiMembershipStats, ApiMonthlyPaymentSummary, ApiPayment, ApiPaymentSummary } from '../types/gym';
import { toLocalDate } from '../utils/date';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const revenueByMonth = [
  { month: 'Jan', membership: 285, other: 42 }, { month: 'Feb', membership: 302, other: 51 },
  { month: 'Mar', membership: 318, other: 46 }, { month: 'Apr', membership: 345, other: 60 },
  { month: 'May', membership: 365, other: 54 }, { month: 'Jun', membership: 425, other: 68 },
];

function RevenueChart({ filter, monthlyValues }: { filter: string; monthlyValues: { month: string; membership: number; other: number }[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const source = monthlyValues.length ? monthlyValues : revenueByMonth;
  const values = filter === '6 months' ? source : source.slice(-3);
  const max = Math.max(1, ...values.map((value) => value.membership + value.other)) * 1.1;
  const points = values.map((value, index) => {
    const x = 26 + index * (348 / Math.max(1, values.length - 1));
    const y = 172 - ((value.membership + value.other) / max) * 146;
    return { x, y, ...value };
  });
  const line = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  const area = `${line} L ${points[points.length - 1].x} 176 L ${points[0].x} 176 Z`;
  return (
    <div className="relative mt-2">
      {hovered !== null && <div className="absolute right-0 top-0 rounded-lg border border-white/10 bg-[#1a1c21] px-3 py-2 text-[11px] text-zinc-300">
        <span className="font-semibold text-white">{values[hovered].month}</span> · Rs. {(values[hovered].membership + values[hovered].other).toLocaleString()}k
      </div>}
      <svg viewBox="0 0 400 210" className="h-[225px] w-full overflow-visible" role="img" aria-label="Monthly revenue chart">
        {[30, 75, 120, 165].map((y) => <g key={y}><line x1="25" x2="385" y1={y} y2={y} stroke="rgba(255,255,255,.07)" strokeDasharray="3 5" /><text x="0" y={y + 4} fill="#656871" fontSize="9">{Math.round(((180 - y) / 150) * max)}k</text></g>)}
        <path d={area} fill="url(#revenue-fill)" />
        <path d={line} fill="none" stroke="#a3e635" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <defs><linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#a3e635" stopOpacity=".22" /><stop offset="100%" stopColor="#a3e635" stopOpacity="0" /></linearGradient></defs>
        {points.map((point, index) => <g key={point.month} onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)}>
          <circle cx={point.x} cy={point.y} r="11" fill="transparent" />
          <circle cx={point.x} cy={point.y} r={hovered === index ? '4.5' : '3'} fill="#a3e635" stroke="#15171c" strokeWidth="2" />
          <text x={point.x} y="199" textAnchor="middle" fill="#777a83" fontSize="10">{point.month}</text>
        </g>)}
      </svg>
    </div>
  );
}

function MetricCard({ title, value, change, icon: Icon, tone, description }: { title: string; value: string; change: string; icon: typeof Users; tone: string; description: string }) {
  const up = !change.startsWith('-');
  return <Card className="p-5">
    <div className="flex items-start justify-between">
      <div className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon size={18} /></div>
      <button className="rounded-lg p-1 text-zinc-600 hover:bg-white/[0.05] hover:text-zinc-300" aria-label={`${title} options`}><MoreHorizontal size={18} /></button>
    </div>
    <p className="mt-4 text-[13px] text-zinc-400">{title}</p>
    <div className="mt-1 flex flex-wrap items-baseline gap-2">
      <h2 className="font-display text-[25px] font-bold tracking-tight text-white">{value}</h2>
      <span className={`inline-flex items-center gap-0.5 text-[11px] font-medium ${up ? 'text-lime-300' : 'text-rose-300'}`}>{up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{change.replace('-', '')}</span>
    </div>
    <p className="mt-1 text-[11px] text-zinc-600">{description}</p>
  </Card>;
}

export function DashboardHome() {
  const { data } = useGymData();
  const formatCurrency = useFormatCurrency();
  const navigate = useNavigate();
  const [chartFilter, setChartFilter] = useState('6 months');
  const [membershipStats, setMembershipStats] = useState<ApiMembershipStats | null>(null);
  const [upcomingMemberships, setUpcomingMemberships] = useState<ApiMembership[]>([]);
  const [recentMemberships, setRecentMemberships] = useState<ApiMembership[]>([]);
  const [paymentSummary, setPaymentSummary] = useState<ApiPaymentSummary | null>(null);
  const [recentApiPayments, setRecentApiPayments] = useState<ApiPayment[]>([]);
  const [monthlyRevenue, setMonthlyRevenue] = useState<{ month: string; membership: number; other: number }[]>([]);
  const [membershipError, setMembershipError] = useState('');
  const [attendanceStats, setAttendanceStats] = useState<ApiAttendanceStats | null>(null);
  const [currentAttendance, setCurrentAttendance] = useState<ApiAttendanceList | null>(null);
  const [recentCheckIns, setRecentCheckIns] = useState<ApiAttendanceList | null>(null);
  const [attendanceError, setAttendanceError] = useState('');
  const backendMode = Boolean(getApiAccessToken());
  const today = new Date();
  const upcoming = useMemo(() => data.members.filter((member) => {
    const remaining = Math.ceil((new Date(`${member.expiryDate}T00:00:00`).getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000);
    return remaining >= 0 && remaining <= 14;
  }).slice(0, 4), [data.members]);
  useEffect(() => {
    if (!backendMode) return undefined;
    let active = true;
    const reportMonths = Array.from({ length: 6 }, (_, index) => {
      const month = new Date();
      month.setDate(1);
      month.setMonth(month.getMonth() - (5 - index));
      return { year: month.getFullYear(), month: month.getMonth() + 1 };
    });
    Promise.all([
      membershipService.stats(),
      membershipService.expiring(7, 4),
      membershipService.list({ page: 1, page_size: 4, sort_by: 'created_at', sort_order: 'desc' }),
      paymentService.summary(),
      paymentService.list({ page: 1, page_size: 4 }),
      ...reportMonths.map(({ year, month }) => paymentService.monthlySummary(year, month)),
    ]).then(([stats, expiring, recent, payments, recentTransactions, ...collectionReports]) => {
      if (!active) return;
      setMembershipStats(stats);
      setUpcomingMemberships(expiring.memberships);
      setRecentMemberships(recent.memberships);
      setPaymentSummary(payments);
      setRecentApiPayments(recentTransactions.payments);
      setMonthlyRevenue((collectionReports as ApiMonthlyPaymentSummary[]).map((report) => ({
        month: new Date(report.year, report.month - 1).toLocaleDateString('en-US', { month: 'short' }),
        membership: Number(report.net_collected) / 1000,
        other: 0,
      })));
      setMembershipError('');
    }).catch((error: unknown) => {
      if (active) setMembershipError(error instanceof Error ? error.message : 'Unable to load membership dashboard data.');
    });
    return () => { active = false; };
  }, [backendMode]);
  useEffect(() => {
    if (!backendMode) return undefined;
    let active = true;
    attendanceService.stats().then(async (stats) => {
      const gymToday = new Intl.DateTimeFormat('en-CA', {
        timeZone: stats.gym_timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
      const [current, daily] = await Promise.all([
        attendanceService.current(1, 100),
        attendanceService.daily(gymToday, 1, 100),
      ]);
      if (!active) return;
      setAttendanceStats(stats);
      setCurrentAttendance(current);
      setRecentCheckIns(daily);
      setAttendanceError('');
    }).catch((error: unknown) => {
      if (active) setAttendanceError(error instanceof Error ? error.message : 'Unable to load attendance dashboard data.');
    });
    return () => { active = false; };
  }, [backendMode]);
  const recentPayments = [...data.payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const recentActivities = [
    { icon: UserPlus, tone: 'text-lime-300 bg-lime-400/10', title: 'New member registered', detail: 'Daniyal Khan joined Monthly Membership', when: 'Today, 9:34 AM' },
    { icon: CreditCard, tone: 'text-sky-300 bg-sky-400/10', title: 'Payment received', detail: 'Ayesha Khan paid Rs. 48,000 via bank transfer', when: 'Today, 8:42 AM' },
    ...(!backendMode ? [{ icon: CheckCircle2, tone: 'text-violet-300 bg-violet-400/10', title: 'Attendance checked in', detail: 'Hamza Ali checked in at Iron House Fitness', when: 'Today, 7:15 AM' }] : []),
    { icon: Wallet, tone: 'text-amber-300 bg-amber-400/10', title: 'Payment reminder sent', detail: 'Reminder sent to 12 members with dues', when: 'Yesterday, 5:20 PM' },
  ];

  return <>
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-1 text-xs text-zinc-500">Dashboard / Overview</p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-[30px]">Good Morning, Admin <span aria-hidden="true">☀️</span></h1>
        <p className="mt-1 text-sm text-zinc-400">Here's what's happening at your gym today.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#121419] px-3 py-2.5 text-xs text-zinc-300">
          <CalendarDays size={15} className="text-zinc-500" />
          <input type="date" defaultValue={toLocalDate(today)} className="w-[116px] bg-transparent text-xs text-zinc-300 outline-none [color-scheme:dark]" aria-label="Dashboard date" />
        </label>
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => navigate('/dashboard/members')}>Add member</Button>
      </div>
    </div>

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard title="Total Members" value="248" change="+12.8%" icon={Users} tone="bg-lime-400/10 text-lime-300" description="vs. previous month" />
      <MetricCard title="Active Memberships" value={membershipStats ? String(membershipStats.active_memberships) : '196'} change="+8.2%" icon={Dumbbell} tone="bg-sky-400/10 text-sky-300" description="current active plans" />
      <MetricCard title="Today's Collections" value={paymentSummary ? formatCurrency(paymentSummary.today_collected, paymentSummary.currency) : 'Rs. 0'} change="Today" icon={Wallet} tone="bg-violet-400/10 text-violet-300" description="completed transactions, net of refunds" />
      <MetricCard title="Outstanding Dues" value={paymentSummary ? formatCurrency(paymentSummary.total_outstanding, paymentSummary.currency) : 'Rs. 0'} change={paymentSummary ? `${paymentSummary.unpaid_memberships} unpaid` : 'Current'} icon={Clock3} tone="bg-amber-400/10 text-amber-300" description={paymentSummary ? `${paymentSummary.partially_paid_memberships} partially paid · ${paymentSummary.overdue_memberships} overdue` : 'Membership balances'} />
    </div>

    {backendMode && <Card className="mt-5 p-5 sm:p-6">
      <div className="flex items-center justify-between"><div><h2 className="font-display text-base font-semibold text-white">Attendance Overview</h2><p className="mt-1 text-xs text-zinc-500">Live check-ins and weekly visit trend</p></div><button onClick={() => navigate('/dashboard/attendance')} className="text-xs text-lime-300 hover:text-lime-200">View attendance</button></div>
      {attendanceError && <p role="alert" className="mt-3 text-xs text-rose-300">{attendanceError}</p>}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr_1.5fr]">
        <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-4"><p className="text-xs text-zinc-500">Today’s attendance</p><p className="mt-1 text-2xl font-semibold text-white">{attendanceStats?.today_total_check_ins ?? 0}</p><p className="mt-1 text-[10px] text-zinc-600">{attendanceStats?.unique_members_present_today ?? 0} unique members present</p></div>
        <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-4"><p className="text-xs text-zinc-500">Currently checked in</p><p className="mt-1 text-2xl font-semibold text-white">{attendanceStats?.currently_checked_in ?? 0}</p><p className="mt-1 text-[10px] text-zinc-600">Members on site now</p></div>
        <div className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-4"><p className="text-xs text-zinc-500">Weekly attendance trend</p><div className="mt-3 flex h-12 items-end gap-2">{(attendanceStats?.weekly_attendance_trend ?? []).map((point) => {
          const maximum = Math.max(1, ...(attendanceStats?.weekly_attendance_trend ?? []).map((item) => item.check_ins));
          return <div key={point.date} className="flex flex-1 flex-col items-center gap-1"><div className="w-full rounded-t bg-lime-400/70" style={{ height: `${Math.max(3, (point.check_ins / maximum) * 34)}px` }} title={`${point.check_ins} check-ins`} /><span className="text-[9px] text-zinc-600">{new Date(`${point.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'narrow' })}</span></div>;
        })}</div></div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.05] pt-3">
        <span className="text-[10px] font-medium uppercase tracking-wide text-zinc-600">Recent check-ins</span>
        {(recentCheckIns?.records ?? []).slice(0, 5).map((record) => <span key={record.id} className="text-xs text-zinc-400">{record.member_full_name} <span className="text-zinc-600">{new Date(record.check_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: record.gym_timezone })}</span></span>)}
        {!recentCheckIns?.records.length && <span className="text-xs text-zinc-600">No check-ins recorded today.</span>}
      </div>
      {currentAttendance && <span className="sr-only">{currentAttendance.total} active attendance sessions loaded.</span>}
    </Card>}

    <div className="mt-5 grid gap-5 xl:grid-cols-[1.65fr_1fr]">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="font-display text-base font-semibold text-white">Revenue Analytics</h2><p className="mt-1 text-xs text-zinc-500">Track your gym's revenue over time</p></div>
          <select value={chartFilter} onChange={(event) => setChartFilter(event.target.value)} className="rounded-lg border border-white/[0.08] bg-[#0d0f12] px-3 py-2 text-xs text-zinc-300 outline-none"><option>6 months</option><option>3 months</option></select>
        </div>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-xs text-zinc-500">Net collections this month</p><p className="mt-1 font-display text-2xl font-bold text-white">{paymentSummary ? formatCurrency(paymentSummary.month_collected, paymentSummary.currency) : 'Rs. 0'}</p></div>
          <div className="flex gap-4 text-[11px]"><span className="flex items-center gap-1.5 text-zinc-400"><i className="h-2 w-2 rounded-full bg-lime-400" />Completed transactions</span><span className="flex items-center gap-1.5 text-zinc-400"><i className="h-2 w-2 rounded-full bg-zinc-500" />Refunds deducted</span></div>
        </div>
        <RevenueChart filter={chartFilter} monthlyValues={backendMode ? monthlyRevenue : []} />
      </Card>
      <Card className="p-5 sm:p-6">
        <div className="flex items-center justify-between"><div><h2 className="font-display text-base font-semibold text-white">Membership Overview</h2><p className="mt-1 text-xs text-zinc-500">Current member status</p></div><button onClick={() => navigate('/dashboard/memberships')} className="text-xs text-lime-300 hover:text-lime-200">View all</button></div>
        <div className="mt-5 flex items-center gap-5">
          <div className="relative grid h-36 w-36 shrink-0 place-items-center rounded-full" style={{ background: 'conic-gradient(#a3e635 0 72%, #fbbf24 72% 82%, #fb7185 82% 92%, #303238 92% 100%)' }}>
            <div className="grid h-[102px] w-[102px] place-items-center rounded-full bg-[#121419]"><div className="text-center"><p className="font-display text-2xl font-bold text-white">248</p><p className="text-[10px] text-zinc-500">Total members</p></div></div>
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            {[['Active memberships', String(membershipStats?.active_memberships ?? 196), 'bg-lime-400'], ['Expiring soon', String(membershipStats?.expiring_memberships ?? 24), 'bg-amber-400'], ['Expired memberships', String(membershipStats?.expired_memberships ?? 18), 'bg-rose-400'], ['Paused memberships', String(membershipStats?.paused_memberships ?? 0), 'bg-zinc-500']].map(([label, count, color]) => <div key={label} className="flex items-center justify-between gap-2 text-xs"><span className="flex items-center gap-2 text-zinc-400"><i className={`h-2 w-2 shrink-0 rounded-full ${color}`} />{label}</span><span className="font-semibold tabular-nums text-zinc-200">{count}</span></div>)}
          </div>
        </div>
        <div className="mt-6 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"><div className="flex items-center justify-between"><span className="text-xs text-zinc-400">Member retention</span><Badge tone="green">+4.8%</Badge></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full w-[78%] rounded-full bg-lime-400" /></div></div>
      </Card>
    </div>

    <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-5 py-5"><div><h2 className="font-display text-base font-semibold text-white">Recent Payments</h2><p className="mt-1 text-xs text-zinc-500">Latest transactions from your members</p></div><button onClick={() => navigate('/dashboard/payments')} className="text-xs text-lime-300 hover:text-lime-200">View all</button></div>
        <div className="dashboard-scroll overflow-x-auto">
          <table className="w-full min-w-[610px] text-left text-xs">
            <thead className="border-y border-white/[0.06] bg-white/[0.02] text-[10px] uppercase tracking-wide text-zinc-500"><tr>{['Member name', 'Membership', 'Amount', 'Payment date', 'Status'].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>{backendMode ? recentApiPayments.map((payment) => <tr key={payment.id} className="border-b border-white/[0.045] last:border-0"><td className="px-5 py-3.5 font-medium text-zinc-200">{payment.member_full_name}</td><td className="px-5 py-3.5 text-zinc-400">{payment.plan_name}</td><td className="px-5 py-3.5 font-medium tabular-nums text-zinc-200">{formatCurrency(Number(payment.net_amount))}</td><td className="px-5 py-3.5 text-zinc-500">{new Date(payment.transaction_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</td><td className="px-5 py-3.5"><StatusBadge status={payment.status.replaceAll('_', ' ')} /></td></tr>) : recentPayments.slice(0, 4).map((payment) => {
              const member = data.members.find((item) => item.id === payment.memberId);
              const plan = data.plans.find((item) => item.id === member?.planId);
              return <tr key={payment.id} className="border-b border-white/[0.045] last:border-0"><td className="px-5 py-3.5 font-medium text-zinc-200">{member?.name ?? 'Former member'}</td><td className="px-5 py-3.5 text-zinc-400">{plan?.name ?? 'Membership'}</td><td className="px-5 py-3.5 font-medium tabular-nums text-zinc-200">{formatCurrency(payment.paidAmount)}</td><td className="px-5 py-3.5 text-zinc-500">{new Date(`${payment.date}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</td><td className="px-5 py-3.5"><StatusBadge status={payment.status} /></td></tr>;
            })}</tbody>
          </table>
        </div>
      </Card>
      <Card className="p-5">
        <div className="flex items-center justify-between"><div><h2 className="font-display text-base font-semibold text-white">Upcoming Renewals</h2><p className="mt-1 text-xs text-zinc-500">Memberships expiring soon</p></div><Badge tone="amber">{backendMode ? upcomingMemberships.length : upcoming.length} this week</Badge></div>
        <div className="mt-3 divide-y divide-white/[0.05]">
          {backendMode ? upcomingMemberships.length ? upcomingMemberships.map((membership) => <div key={membership.id} className="flex items-center gap-3 py-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[0.06] text-xs font-semibold text-zinc-300">{membership.member_full_name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-xs font-medium text-zinc-200">{membership.member_full_name}</p><p className="mt-1 truncate text-[10px] text-zinc-500">{membership.plan_name_snapshot}</p></div>
            <div className="text-right"><p className="text-[11px] font-medium text-amber-300">{new Date(`${membership.end_date}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</p><p className="mt-1 text-[10px] text-zinc-600">Expiry date</p></div>
          </div>) : <p className="py-8 text-center text-xs text-zinc-500">No upcoming renewals.</p> : upcoming.length ? upcoming.map((member) => {
            const plan = data.plans.find((item) => item.id === member.planId);
            return <div key={member.id} className="flex items-center gap-3 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[0.06] text-xs font-semibold text-zinc-300">{member.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span>
              <div className="min-w-0 flex-1"><p className="truncate text-xs font-medium text-zinc-200">{member.name}</p><p className="mt-1 truncate text-[10px] text-zinc-500">{plan?.name ?? 'Membership'}</p></div>
              <div className="text-right"><p className="text-[11px] font-medium text-amber-300">{new Date(`${member.expiryDate}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</p><p className="mt-1 text-[10px] text-zinc-600">Expiry date</p></div>
            </div>;
          }) : <p className="py-8 text-center text-xs text-zinc-500">No upcoming renewals.</p>}
        </div>
      </Card>
    </div>

    <Card className="mt-5 p-5 sm:p-6">
      <div className="flex items-center justify-between"><div><h2 className="font-display text-base font-semibold text-white">Recent Activity</h2><p className="mt-1 text-xs text-zinc-500">A live timeline of activity at your gym</p></div><button onClick={() => navigate('/dashboard/attendance')} className="text-xs text-lime-300 hover:text-lime-200">See attendance</button></div>
      {membershipError && <p role="alert" className="mt-3 text-xs text-rose-300">{membershipError}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {recentMemberships.map((membership) => <div key={membership.id} className="flex gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-lime-400/10 text-lime-300"><UserPlus size={15} /></span>
          <div className="min-w-0"><p className="text-xs font-medium text-zinc-200">Membership assigned</p><p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-zinc-500">{membership.member_full_name} · {membership.plan_name_snapshot}</p><p className="mt-2 text-[10px] text-zinc-600">{new Date(membership.created_at).toLocaleString()}</p></div>
        </div>)}
        {recentActivities.map(({ icon: Icon, tone, title, detail, when }) => <div key={title} className="flex gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${tone}`}><Icon size={15} /></span><div className="min-w-0"><p className="text-xs font-medium text-zinc-200">{title}</p><p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-zinc-500">{detail}</p><p className="mt-2 text-[10px] text-zinc-600">{when}</p></div></div>)}
      </div>
    </Card>
  </>;
}
