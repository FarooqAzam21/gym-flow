import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Layers,
  LayoutDashboard,
  Receipt,
  Search,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  ATTENDANCE_RECORDS,
  HERO_REVENUE_SERIES_6M,
  MEMBERSHIP_PLANS,
  PAYMENT_RECORDS,
  SAMPLE_MEMBERS,
  formatRs,
} from '../data/gymflowData';
import { GymFlowLogo } from './GymFlowLogo';
import { Reveal } from './Reveal';

type DashboardTab = 'overview' | 'members' | 'plans' | 'payments' | 'attendance' | 'revenue';

const SIDEBAR_ITEMS: { id: DashboardTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'members', label: 'Members', icon: Users },
  { id: 'plans', label: 'Plans', icon: Layers },
  { id: 'payments', label: 'Payments & Dues', icon: CreditCard },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'revenue', label: 'Revenue', icon: BarChart3 },
];

const PEAK_HOURS = [
  { hour: '6AM', count: 34 },
  { hour: '8AM', count: 48 },
  { hour: '10AM', count: 22 },
  { hour: '12PM', count: 16 },
  { hour: '4PM', count: 29 },
  { hour: '6PM', count: 64 },
  { hour: '8PM', count: 52 },
];

export function DashboardPreviewSection() {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState<'All' | 'Active' | 'Expiring' | 'Overdue'>('All');
  const [collectedPaymentIds, setCollectedPaymentIds] = useState<string[]>([]);
  const [floatingReminderSent, setFloatingReminderSent] = useState(false);

  const filteredMembers = useMemo(() => {
    return SAMPLE_MEMBERS.filter((m) => {
      const matchesFilter = memberFilter === 'All' || m.status === memberFilter;
      const q = memberSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.plan.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [memberSearch, memberFilter]);

  const collectedDelta = useMemo(() => {
    return PAYMENT_RECORDS.reduce((acc, p) => {
      if (collectedPaymentIds.includes(p.id)) {
        return acc + p.amount;
      }
      return acc;
    }, 0);
  }, [collectedPaymentIds]);

  const currentPendingDues = 85000 - collectedDelta;
  const currentMonthlyRevenue = 425000 + collectedDelta;

  const handleMarkCollected = (id: string) => {
    setCollectedPaymentIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  return (
    <section className="relative overflow-hidden border-b border-white/[0.07] bg-[#09090B] bg-grid-fine py-20 lg:py-28">
      {/* Subtle radial glow behind product frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[600px] w-[1000px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#A3E635]/[0.05] blur-[140px]"
      />

      <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-medium tracking-wide text-[#A3E635]">
              Interactive Product Preview
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.85rem,3.2vw,2.75rem)] font-bold tracking-tight text-white [text-wrap:balance]">
              Your Entire Gym. One Powerful Dashboard.
            </h2>
            <p className="mt-3 text-base text-zinc-400">
              Switch between modules below to inspect how GymFlow organizes members, plans, dues,
              attendance, and monthly revenue in real time.
            </p>
          </div>
        </Reveal>

        {/* Product Workspace Frame + Overlapping Depth Panels */}
        <Reveal delay={0.08}>
          <div className="relative mt-14 lg:mx-4">
            {/* Overlapping Floating Panel 1 (Top Right on Desktop) */}
            <div
              className="hidden xl:block absolute -top-7 -right-6 z-20 w-72 rounded-xl border border-[#A3E635]/30 bg-[#141714]/95 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.75)] backdrop-blur-md"
              aria-label="Automated Renewal Alert Preview"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Bell className="h-3.5 w-3.5 text-[#A3E635]" aria-hidden="true" />
                  <span>Renewal Alert</span>
                </span>
                <span className="font-mono text-[10px] text-amber-400">Due in 3 days</span>
              </div>
              <p className="mt-2 text-xs text-zinc-300">
                <strong className="font-medium text-white">Zainab Mansoor</strong> · 6-Month Plan
              </p>
              <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.08] pt-2.5">
                <span className="font-mono text-xs font-semibold text-[#A3E635] tabular-nums">
                  Rs. 27,000
                </span>
                <button
                  type="button"
                  onClick={() => setFloatingReminderSent(true)}
                  className="rounded-md bg-[#A3E635]/15 px-2.5 py-1 text-[11px] font-medium text-[#A3E635] hover:bg-[#A3E635]/25 transition-colors"
                >
                  {floatingReminderSent ? 'Reminder Queued' : 'Notify Member'}
                </button>
              </div>
            </div>

            {/* Overlapping Floating Panel 2 (Bottom Right on Desktop) */}
            <div
              className="hidden xl:block absolute -bottom-7 -right-4 z-20 w-80 rounded-xl border border-white/15 bg-[#15171C]/95 p-4 shadow-[0_24px_60px_rgba(0,0,0,0.8)] backdrop-blur-md"
              aria-label="Digital Payment Receipt Preview"
            >
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Receipt className="h-3.5 w-3.5 text-[#A3E635]" aria-hidden="true" />
                  <span>Payment Receipt</span>
                </span>
                <span className="font-mono text-[11px] text-zinc-400">RCP-4821</span>
              </div>
              <div className="mt-2.5 space-y-1.5 text-xs">
                <div className="flex justify-between text-zinc-400">
                  <span>Member</span>
                  <span className="font-medium text-zinc-200">Hamza Tariq</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Plan</span>
                  <span className="text-zinc-200">Annual Pro (12 Mo)</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Collected</span>
                  <span className="font-mono font-semibold text-[#A3E635] tabular-nums">
                    Rs. 48,000
                  </span>
                </div>
              </div>
            </div>

            {/* Main Application Window */}
            <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0F1014] shadow-[0_32px_100px_rgba(0,0,0,0.8)]">
              {/* Top App Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] bg-[#121318] px-4 py-3 sm:px-6">
                <div className="flex items-center gap-4">
                  <GymFlowLogo className="scale-90 origin-left" />
                  <span className="hidden sm:inline-block h-4 w-px bg-white/10" aria-hidden="true" />
                  <span className="hidden sm:inline-block text-xs text-zinc-400">
                    IronCore Fitness <span className="text-zinc-600">/</span>{' '}
                    <span className="text-zinc-200 capitalize">{activeTab}</span>
                  </span>
                </div>

                <div className="flex items-center gap-4 text-xs text-zinc-400">
                  <span className="hidden sm:inline font-mono tabular-nums">
                    Active: <strong className="text-white">196</strong> / 248
                  </span>
                  <span className="font-mono text-[#A3E635] tabular-nums">
                    {formatRs(currentMonthlyRevenue)}
                  </span>
                </div>
              </div>

              {/* Mobile / Tablet Horizontal Nav Tabs */}
              <div className="flex items-center gap-1 overflow-x-auto border-b border-white/[0.08] bg-[#101116] px-3 py-2 lg:hidden">
                {SIDEBAR_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#A3E635] text-[#09090B]'
                          : 'text-zinc-400 hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Main Workspace Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
                {/* Desktop Sidebar */}
                <aside
                  aria-label="Dashboard Preview Navigation"
                  className="hidden lg:flex lg:col-span-3 flex-col justify-between border-r border-white/[0.08] bg-[#111216] p-4"
                >
                  <div className="space-y-1">
                    <p className="px-3 pb-2 text-[11px] font-medium text-zinc-500">
                      Workspace Modules
                    </p>
                    {SIDEBAR_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveTab(item.id)}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                            active
                              ? 'bg-[#A3E635]/12 text-[#A3E635] border border-[#A3E635]/25'
                              : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100 border border-transparent'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{item.label}</span>
                          </span>
                          {item.id === 'payments' && currentPendingDues > 0 && (
                            <span className="font-mono text-[11px] text-amber-400 tabular-nums">
                              {PAYMENT_RECORDS.filter(
                                (p) => p.status !== 'Paid' && !collectedPaymentIds.includes(p.id)
                              ).length}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-lg border border-white/[0.07] bg-[#16181D] p-3.5">
                    <p className="text-xs font-medium text-zinc-200">Lahore · Main Branch</p>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      3 Trainers · 4 Active Plans
                    </p>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div className="h-full w-[79%] rounded-full bg-[#A3E635]" />
                    </div>
                    <p className="mt-1.5 font-mono text-[10px] text-zinc-400 tabular-nums">
                      79% active renewal rate
                    </p>
                  </div>
                </aside>

                {/* Main Content Viewport */}
                <div className="lg:col-span-9 p-4 sm:p-6 bg-[#0F1014]">
                  {activeTab === 'overview' && (
                    <div className="space-y-6">
                      {/* KPI Summary */}
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-lg border border-white/[0.08] bg-[#14161B] p-4">
                          <span className="text-xs text-zinc-400">Total Members</span>
                          <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
                            248
                          </p>
                          <span className="mt-1 block text-[11px] text-[#A3E635]">
                            +12 registered in Dec
                          </span>
                        </div>
                        <div className="rounded-lg border border-white/[0.08] bg-[#14161B] p-4">
                          <span className="text-xs text-zinc-400">Active Memberships</span>
                          <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
                            196
                          </p>
                          <span className="mt-1 block text-[11px] text-zinc-400">
                            52 inactive / paused
                          </span>
                        </div>
                        <div className="rounded-lg border border-amber-500/20 bg-[#14161B] p-4">
                          <span className="text-xs text-zinc-400">Pending Dues</span>
                          <p className="mt-1.5 font-mono text-xl sm:text-2xl font-semibold text-amber-300 tabular-nums">
                            {formatRs(currentPendingDues)}
                          </p>
                          <span className="mt-1 block text-[11px] text-zinc-400">
                            Tracked across balances
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#A3E635]/25 bg-[#14161B] p-4">
                          <span className="text-xs text-zinc-400">Monthly Revenue</span>
                          <p className="mt-1.5 font-mono text-xl sm:text-2xl font-semibold text-[#A3E635] tabular-nums">
                            {formatRs(currentMonthlyRevenue)}
                          </p>
                          <span className="mt-1 block text-[11px] text-zinc-400">
                            Net profit: Rs. 261,000
                          </span>
                        </div>
                      </div>

                      {/* Member Directory Snapshot + Revenue Bars */}
                      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                        <div className="xl:col-span-7 rounded-lg border border-white/[0.08] bg-[#14161B] overflow-hidden">
                          <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                            <h3 className="text-xs font-semibold text-white">
                              Member Operations Snapshot
                            </h3>
                            <button
                              type="button"
                              onClick={() => setActiveTab('members')}
                              className="text-xs font-medium text-[#A3E635] hover:underline"
                            >
                              View all members
                            </button>
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-white/[0.06] text-zinc-500">
                                <tr>
                                  <th className="px-4 py-2.5 font-medium">Member</th>
                                  <th className="px-4 py-2.5 font-medium">Plan</th>
                                  <th className="px-4 py-2.5 font-medium text-right">Due</th>
                                  <th className="px-4 py-2.5 font-medium text-right">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/[0.05]">
                                {SAMPLE_MEMBERS.slice(0, 5).map((m) => (
                                  <tr key={m.id} className="hover:bg-white/[0.02]">
                                    <td className="px-4 py-2.5">
                                      <p className="font-medium text-zinc-200">{m.name}</p>
                                      <p className="font-mono text-[10px] text-zinc-500">{m.id}</p>
                                    </td>
                                    <td className="px-4 py-2.5 text-zinc-300">{m.plan}</td>
                                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-200">
                                      {m.due > 0 ? formatRs(m.due) : '—'}
                                    </td>
                                    <td className="px-4 py-2.5 text-right">
                                      <span
                                        className={`inline-flex items-center gap-1 font-medium ${
                                          m.status === 'Active'
                                            ? 'text-[#A3E635]'
                                            : m.status === 'Expiring'
                                            ? 'text-amber-400'
                                            : 'text-rose-400'
                                        }`}
                                      >
                                        {m.status === 'Active' && (
                                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                        )}
                                        {m.status === 'Expiring' && (
                                          <Clock className="h-3 w-3" aria-hidden="true" />
                                        )}
                                        {m.status === 'Overdue' && (
                                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                        )}
                                        <span>{m.status}</span>
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        <div className="xl:col-span-5 rounded-lg border border-white/[0.08] bg-[#14161B] p-4 flex flex-col justify-between">
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="text-xs font-semibold text-white">
                                6-Month Revenue Trend
                              </h3>
                              <p className="text-[11px] text-zinc-400">
                                Revenue vs. operating costs
                              </p>
                            </div>
                            <TrendingUp className="h-4 w-4 text-[#A3E635]" aria-hidden="true" />
                          </div>

                          <div className="mt-5 flex items-end justify-between gap-2.5 h-40 pt-4">
                            {HERO_REVENUE_SERIES_6M.map((pt) => {
                              const revPct = Math.round((pt.revenue / 450000) * 100);
                              const expPct = Math.round((pt.expenses / 450000) * 100);
                              return (
                                <div
                                  key={pt.month}
                                  className="flex flex-1 flex-col items-center gap-2 h-full justify-end"
                                >
                                  <div className="flex w-full items-end justify-center gap-1 h-28">
                                    <div
                                      style={{ height: `${revPct}%` }}
                                      className="w-3 rounded-t bg-[#A3E635]"
                                      title={`${pt.month} Revenue: ${formatRs(pt.revenue)}`}
                                    />
                                    <div
                                      style={{ height: `${expPct}%` }}
                                      className="w-2.5 rounded-t bg-zinc-700"
                                      title={`${pt.month} Expenses: ${formatRs(pt.expenses)}`}
                                    />
                                  </div>
                                  <span className="font-mono text-[10px] text-zinc-400">
                                    {pt.month}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[11px] text-zinc-400">
                            <span className="flex items-center gap-1.5">
                              <span className="h-2 w-2 rounded-xs bg-[#A3E635]" /> Revenue
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span className="h-2 w-2 rounded-xs bg-zinc-600" /> Expenses
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'members' && (
                    <div className="space-y-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="relative flex-1 max-w-xs">
                          <Search
                            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
                            aria-hidden="true"
                          />
                          <input
                            type="text"
                            value={memberSearch}
                            onChange={(e) => setMemberSearch(e.target.value)}
                            placeholder="Search member or ID..."
                            aria-label="Search members"
                            className="w-full rounded-lg border border-white/10 bg-[#14161B] py-2 pl-8 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-[#A3E635] focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#14161B] p-1">
                          {(['All', 'Active', 'Expiring', 'Overdue'] as const).map((status) => (
                            <button
                              key={status}
                              type="button"
                              onClick={() => setMemberFilter(status)}
                              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                                memberFilter === status
                                  ? 'bg-[#A3E635] text-[#09090B]'
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#14161B]">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-white/[0.07] text-zinc-400">
                            <tr>
                              <th className="px-4 py-3 font-medium">Member</th>
                              <th className="px-4 py-3 font-medium">Plan</th>
                              <th className="px-4 py-3 font-medium">Trainer</th>
                              <th className="px-4 py-3 font-medium">Expiry</th>
                              <th className="px-4 py-3 font-medium text-right">Fee</th>
                              <th className="px-4 py-3 font-medium text-right">Pending Due</th>
                              <th className="px-4 py-3 font-medium text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {filteredMembers.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={7}
                                  className="px-4 py-10 text-center text-zinc-400"
                                >
                                  No members match your current filter.
                                </td>
                              </tr>
                            ) : (
                              filteredMembers.map((m) => (
                                <tr key={m.id} className="hover:bg-white/[0.02]">
                                  <td className="px-4 py-3">
                                    <p className="font-medium text-white">{m.name}</p>
                                    <p className="font-mono text-[10px] text-zinc-500">
                                      {m.id} · {m.phone}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 text-zinc-300">{m.plan}</td>
                                  <td className="px-4 py-3 text-zinc-400">{m.trainer}</td>
                                  <td className="px-4 py-3 font-mono text-[11px] text-zinc-400">
                                    {m.expiryDate}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-300">
                                    {formatRs(m.fee)}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-300">
                                    {m.due > 0 ? formatRs(m.due) : 'Rs. 0'}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <span
                                      className={`font-medium ${
                                        m.status === 'Active'
                                          ? 'text-[#A3E635]'
                                          : m.status === 'Expiring'
                                          ? 'text-amber-400'
                                          : 'text-rose-400'
                                      }`}
                                    >
                                      {m.status}
                                    </span>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {activeTab === 'plans' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-white">
                            Configured Membership Plans
                          </h3>
                          <p className="text-xs text-zinc-400">
                            Monthly, quarterly, six-month, and annual tiers with custom pricing.
                          </p>
                        </div>
                        <span className="font-mono text-xs text-[#A3E635] tabular-nums">
                          196 Active Subscriptions
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {MEMBERSHIP_PLANS.map((plan) => (
                          <div
                            key={plan.id}
                            className="rounded-lg border border-white/[0.08] bg-[#14161B] p-4 flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <h4 className="text-sm font-semibold text-white">{plan.name}</h4>
                                  <p className="text-xs text-zinc-400">
                                    Duration: {plan.duration}
                                  </p>
                                </div>
                                <span className="font-mono text-base font-semibold text-[#A3E635] tabular-nums">
                                  {formatRs(plan.price)}
                                </span>
                              </div>
                              <ul className="mt-3 space-y-1.5 border-t border-white/[0.06] pt-3">
                                {plan.facilities.map((fac) => (
                                  <li
                                    key={fac}
                                    className="flex items-center gap-2 text-xs text-zinc-300"
                                  >
                                    <Check
                                      className="h-3.5 w-3.5 text-[#A3E635] shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>{fac}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs">
                              <span className="text-zinc-400">Active Members</span>
                              <span className="font-mono font-medium text-white tabular-nums">
                                {plan.activeMembers}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTab === 'payments' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-lg border border-white/[0.08] bg-[#14161B] p-3.5">
                          <span className="text-xs text-zinc-400">Collected This Month</span>
                          <p className="mt-1 font-mono text-xl font-semibold text-[#A3E635] tabular-nums">
                            {formatRs(currentMonthlyRevenue)}
                          </p>
                        </div>
                        <div className="rounded-lg border border-amber-500/25 bg-[#14161B] p-3.5">
                          <span className="text-xs text-zinc-400">Outstanding Dues</span>
                          <p className="mt-1 font-mono text-xl font-semibold text-amber-300 tabular-nums">
                            {formatRs(currentPendingDues)}
                          </p>
                        </div>
                        <div className="rounded-lg border border-white/[0.08] bg-[#14161B] p-3.5">
                          <span className="text-xs text-zinc-400">Collection Rate</span>
                          <p className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                            {Math.round(
                              (currentMonthlyRevenue /
                                (currentMonthlyRevenue + currentPendingDues)) *
                                100
                            )}
                            %
                          </p>
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#14161B]">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-white/[0.07] text-zinc-400">
                            <tr>
                              <th className="px-4 py-3 font-medium">Receipt</th>
                              <th className="px-4 py-3 font-medium">Member</th>
                              <th className="px-4 py-3 font-medium">Method</th>
                              <th className="px-4 py-3 font-medium text-right">Amount</th>
                              <th className="px-4 py-3 font-medium text-right">Status / Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {PAYMENT_RECORDS.map((pay) => {
                              const isCollected =
                                pay.status === 'Paid' || collectedPaymentIds.includes(pay.id);
                              return (
                                <tr key={pay.id} className="hover:bg-white/[0.02]">
                                  <td className="px-4 py-3 font-mono text-zinc-300">
                                    {pay.receiptNo}
                                  </td>
                                  <td className="px-4 py-3">
                                    <p className="font-medium text-white">{pay.memberName}</p>
                                    <p className="text-[11px] text-zinc-500">
                                      {pay.plan} · {pay.date}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 text-zinc-400">{pay.method}</td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-white">
                                    {formatRs(pay.amount)}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    {isCollected ? (
                                      <span className="inline-flex items-center gap-1 font-medium text-[#A3E635]">
                                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                        <span>Paid</span>
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleMarkCollected(pay.id)}
                                        className="rounded-md bg-[#A3E635]/15 px-2.5 py-1 text-[11px] font-medium text-[#A3E635] hover:bg-[#A3E635] hover:text-[#09090B] transition-colors"
                                      >
                                        Record Payment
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

                  {activeTab === 'attendance' && (
                    <div className="space-y-5">
                      <div className="rounded-lg border border-white/[0.08] bg-[#14161B] p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-xs font-semibold text-white">
                              Daily Floor Traffic by Hour
                            </h3>
                            <p className="text-[11px] text-zinc-400">
                              Today&apos;s check-ins: 118 members · Peak hour 6:00 PM
                            </p>
                          </div>
                          <span className="font-mono text-xs text-[#A3E635] tabular-nums">
                            118 check-ins
                          </span>
                        </div>
                        <div className="mt-4 flex items-end justify-between gap-3 h-28 pt-2">
                          {PEAK_HOURS.map((slot) => (
                            <div
                              key={slot.hour}
                              className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end"
                            >
                              <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                                {slot.count}
                              </span>
                              <div
                                style={{ height: `${Math.round((slot.count / 64) * 100)}%` }}
                                className={`w-full max-w-[32px] rounded-t ${
                                  slot.count >= 50 ? 'bg-[#A3E635]' : 'bg-zinc-700'
                                }`}
                              />
                              <span className="font-mono text-[10px] text-zinc-500">
                                {slot.hour}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#14161B]">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-white/[0.07] text-zinc-400">
                            <tr>
                              <th className="px-4 py-2.5 font-medium">Member</th>
                              <th className="px-4 py-2.5 font-medium">Check-In</th>
                              <th className="px-4 py-2.5 font-medium">Assigned Trainer</th>
                              <th className="px-4 py-2.5 font-medium">Workout Focus</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {ATTENDANCE_RECORDS.map((row) => (
                              <tr key={row.id} className="hover:bg-white/[0.02]">
                                <td className="px-4 py-2.5 font-medium text-white">
                                  {row.memberName}{' '}
                                  <span className="text-zinc-500 font-normal">· {row.plan}</span>
                                </td>
                                <td className="px-4 py-2.5 font-mono text-[#A3E635] tabular-nums">
                                  {row.checkInTime}
                                </td>
                                <td className="px-4 py-2.5 text-zinc-300">{row.trainer}</td>
                                <td className="px-4 py-2.5 text-zinc-400">{row.sessionType}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {activeTab === 'revenue' && (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-lg border border-white/[0.08] bg-[#14161B] p-4">
                          <span className="text-xs text-zinc-400">Dec Gross Revenue</span>
                          <p className="mt-1 font-mono text-xl font-semibold text-white tabular-nums">
                            {formatRs(425000)}
                          </p>
                        </div>
                        <div className="rounded-lg border border-white/[0.08] bg-[#14161B] p-4">
                          <span className="text-xs text-zinc-400">Dec Operating Expenses</span>
                          <p className="mt-1 font-mono text-xl font-semibold text-zinc-300 tabular-nums">
                            {formatRs(164000)}
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#A3E635]/30 bg-[#14161B] p-4">
                          <span className="text-xs text-zinc-400">Net Profit Margin</span>
                          <p className="mt-1 font-mono text-xl font-semibold text-[#A3E635] tabular-nums">
                            {formatRs(261000)} (61.4%)
                          </p>
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#14161B]">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-white/[0.07] text-zinc-400">
                            <tr>
                              <th className="px-4 py-3 font-medium">Month (2026)</th>
                              <th className="px-4 py-3 font-medium text-right">Active Members</th>
                              <th className="px-4 py-3 font-medium text-right">Revenue</th>
                              <th className="px-4 py-3 font-medium text-right">Expenses</th>
                              <th className="px-4 py-3 font-medium text-right">Net Profit</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {HERO_REVENUE_SERIES_6M.map((row) => (
                              <tr key={row.month} className="hover:bg-white/[0.02]">
                                <td className="px-4 py-3 font-medium text-white">{row.month}</td>
                                <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-300">
                                  {row.members}
                                </td>
                                <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-200">
                                  {formatRs(row.revenue)}
                                </td>
                                <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-400">
                                  {formatRs(row.expenses)}
                                </td>
                                <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-[#A3E635]">
                                  {formatRs(row.revenue - row.expenses)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
