import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  AlertCircle,
  Bell,
  Check,
  Clock,
  CreditCard,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  EXPIRING_ALERTS,
  HERO_REVENUE_SERIES_1Y,
  HERO_REVENUE_SERIES_6M,
  ModalMode,
  PAYMENT_RECORDS,
  SAMPLE_MEMBERS,
  formatRs,
} from '../data/gymflowData';

interface HeroSectionProps {
  onOpenModal: (mode: ModalMode) => void;
}

export function HeroSection({ onOpenModal }: HeroSectionProps) {
  const [timeframe, setTimeframe] = useState<'6M' | '1Y'>('6M');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [remindedIds, setRemindedIds] = useState<string[]>([]);

  const series = timeframe === '6M' ? HERO_REVENUE_SERIES_6M : HERO_REVENUE_SERIES_1Y;
  const maxRevenue = Math.max(...series.map((d) => d.revenue));
  const minRevenue = Math.min(...series.map((d) => d.revenue)) * 0.85;

  // Build SVG coordinates for the revenue trend chart
  const svgW = 460;
  const svgH = 124;
  const padX = 10;
  const padTop = 14;
  const padBottom = 10;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padTop - padBottom;

  const points = series.map((point, idx) => {
    const x = padX + (idx / Math.max(series.length - 1, 1)) * plotW;
    const normalized = (point.revenue - minRevenue) / Math.max(maxRevenue - minRevenue, 1);
    const y = padTop + plotH - normalized * plotH;
    return { x, y, ...point };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${svgH} L ${points[0].x.toFixed(1)} ${svgH} Z`;

  const activePoint = hoveredIndex !== null ? points[hoveredIndex] : points[points.length - 1];

  const handleRemind = (id: string) => {
    setRemindedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-white/[0.07] bg-[#09090B] bg-grid-pattern"
    >
      {/* Subtle radial lime ambient accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[540px] w-[900px] -translate-x-1/2 rounded-full bg-[#A3E635]/[0.06] blur-[120px]"
      />

      <div className="relative mx-auto max-w-[1240px] px-4 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-20 lg:px-8 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Copy Column */}
          <div className="lg:col-span-5">
            <p className="mb-4 text-xs font-medium tracking-wide text-zinc-400">
              GymFlow Platform <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>{' '}
              <span className="text-[#A3E635]">Run Your Gym. Not Your Paperwork.</span>
            </p>

            <h1 className="font-display text-[clamp(2.25rem,3.9vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-white [text-wrap:balance]">
              Your Gym.{' '}
              <span className="text-[#A3E635]">Your Members.</span>{' '}
              Everything Under Control.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-[17px]">
              Manage memberships, track payments, collect outstanding dues, monitor attendance and
              grow your fitness business — all from one simple platform.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onOpenModal('get-started')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#A3E635] px-5 py-2.5 text-sm font-semibold text-[#09090B] shadow-[0_0_28px_rgba(163,230,53,0.22)] transition-all duration-150 hover:bg-[#b5f24b] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A3E635]"
              >
                <span>Start Managing Your Gym</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <a
                href="#features"
                className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap shrink-0 rounded-lg border border-white/12 bg-white/[0.03] px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors duration-150 hover:border-white/25 hover:bg-white/[0.06] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A3E635]"
              >
                Explore Features
              </a>
            </div>

            <p className="mt-5 text-xs font-medium text-zinc-500">
              Built for modern gyms and fitness businesses.
            </p>
          </div>

          {/* Right Column: Hero SaaS Dashboard Mockup */}
          <div className="lg:col-span-7">
            <div className="relative rounded-xl border border-white/12 bg-[#111216] shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
              {/* Top Window Header */}
              <div className="flex items-center justify-between gap-4 border-b border-white/[0.07] px-4 py-3 sm:px-5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                  </div>
                  <div className="h-3.5 w-px bg-white/10 shrink-0" aria-hidden="true" />
                  <span className="truncate text-xs font-medium text-zinc-300">
                    IronCore Fitness <span className="text-zinc-600">/</span> Overview
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-400 shrink-0">
                  <span>Dec 2026</span>
                </div>
              </div>

              {/* Dashboard Body */}
              <div className="p-4 sm:p-5 space-y-4">
                {/* 4 KPI Strip */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-white/[0.07] bg-[#16181D] p-3">
                    <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                      <span>Total Members</span>
                      <Users className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                    </div>
                    <div className="mt-1.5 font-mono text-xl font-semibold tracking-tight text-white tabular-nums">
                      248
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-[11px] text-[#A3E635]">
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      <span>+12 this month</span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-white/[0.07] bg-[#16181D] p-3">
                    <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                      <span>Active Plans</span>
                      <TrendingUp className="h-3.5 w-3.5 text-[#A3E635]" aria-hidden="true" />
                    </div>
                    <div className="mt-1.5 font-mono text-xl font-semibold tracking-tight text-white tabular-nums">
                      196
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-400 tabular-nums">
                      79% active rate
                    </div>
                  </div>

                  <div className="rounded-lg border border-amber-500/20 bg-[#16181D] p-3">
                    <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                      <span>Pending Dues</span>
                      <AlertCircle className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    </div>
                    <div className="mt-1.5 font-mono text-lg sm:text-xl font-semibold tracking-tight text-amber-300 tabular-nums">
                      Rs. 85,000
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-400 tabular-nums">
                      14 members due
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#A3E635]/25 bg-[#16181D] p-3">
                    <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                      <span>Monthly Revenue</span>
                      <CreditCard className="h-3.5 w-3.5 text-[#A3E635]" aria-hidden="true" />
                    </div>
                    <div className="mt-1.5 font-mono text-lg sm:text-xl font-semibold tracking-tight text-[#A3E635] tabular-nums">
                      Rs. 425,000
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-[11px] text-zinc-400">
                      <span>+9.4% vs Nov</span>
                    </div>
                  </div>
                </div>

                {/* Middle Row: Revenue Chart + Expirations */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                  {/* Revenue Analytics Chart */}
                  <div className="md:col-span-7 rounded-lg border border-white/[0.07] bg-[#16181D] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="text-xs font-semibold text-white">Revenue Analytics</h2>
                        <p className="mt-0.5 font-mono text-[11px] text-zinc-400 tabular-nums">
                          {activePoint.month}:{' '}
                          <span className="text-[#A3E635] font-medium">
                            {formatRs(activePoint.revenue)}
                          </span>{' '}
                          · {activePoint.members} members
                        </p>
                      </div>
                      <div className="inline-flex rounded-md border border-white/[0.08] bg-[#111216] p-0.5">
                        {(['6M', '1Y'] as const).map((tf) => (
                          <button
                            key={tf}
                            type="button"
                            onClick={() => {
                              setTimeframe(tf);
                              setHoveredIndex(null);
                            }}
                            className={`px-2 py-1 font-mono text-[10px] font-medium rounded transition-colors ${
                              timeframe === tf
                                ? 'bg-[#A3E635] text-[#09090B]'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            {tf}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3">
                      <svg
                        viewBox={`0 0 ${svgW} ${svgH}`}
                        className="h-32 w-full overflow-visible"
                        role="img"
                        aria-label="Monthly revenue growth chart"
                      >
                        <defs>
                          <linearGradient id="heroLimeArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#A3E635" stopOpacity="0.26" />
                            <stop offset="100%" stopColor="#A3E635" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>

                        {/* Horizontal grid lines */}
                        {[0.25, 0.55, 0.85].map((ratio) => (
                          <line
                            key={ratio}
                            x1={padX}
                            x2={svgW - padX}
                            y1={padTop + plotH * ratio}
                            y2={padTop + plotH * ratio}
                            stroke="rgba(255,255,255,0.06)"
                            strokeDasharray="3 3"
                          />
                        ))}

                        <path d={areaPath} fill="url(#heroLimeArea)" />
                        <path
                          d={linePath}
                          fill="none"
                          stroke="#A3E635"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />

                        {points.map((pt, idx) => {
                          const isSelected =
                            hoveredIndex === idx ||
                            (hoveredIndex === null && idx === points.length - 1);
                          return (
                            <g
                              key={pt.month}
                              onMouseEnter={() => setHoveredIndex(idx)}
                              onMouseLeave={() => setHoveredIndex(null)}
                              className="cursor-pointer"
                            >
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={14}
                                fill="transparent"
                              />
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={isSelected ? 4.5 : 2.5}
                                fill={isSelected ? '#A3E635' : '#16181D'}
                                stroke="#A3E635"
                                strokeWidth="1.75"
                              />
                            </g>
                          );
                        })}
                      </svg>

                      <div className="mt-1 flex items-center justify-between px-1 font-mono text-[10px] text-zinc-500">
                        {series.map((item, idx) => (
                          <span
                            key={item.month}
                            className={
                              hoveredIndex === idx ||
                              (hoveredIndex === null && idx === series.length - 1)
                                ? 'text-zinc-200 font-medium'
                                : ''
                            }
                          >
                            {item.month}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Expiration Notifications */}
                  <div className="md:col-span-5 rounded-lg border border-white/[0.07] bg-[#16181D] p-3.5 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        <Bell className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                        <span>Expiration Alerts</span>
                      </h2>
                      <span className="font-mono text-[11px] text-zinc-500">3 urgent</span>
                    </div>

                    <div className="mt-3 divide-y divide-white/[0.06]">
                      {EXPIRING_ALERTS.map((alert) => {
                        const reminded = remindedIds.includes(alert.id);
                        return (
                          <div
                            key={alert.id}
                            className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-zinc-100">
                                {alert.member}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-400">
                                <Clock
                                  className={`h-3 w-3 shrink-0 ${
                                    alert.urgency === 'Overdue'
                                      ? 'text-rose-400'
                                      : 'text-amber-400'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="truncate">{alert.detail}</span>
                              </p>
                            </div>

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span className="font-mono text-[11px] font-medium text-zinc-200 tabular-nums">
                                {alert.amount}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemind(alert.id)}
                                className={`inline-flex items-center gap-1 text-[10px] font-medium transition-colors ${
                                  reminded
                                    ? 'text-[#A3E635]'
                                    : 'text-zinc-400 hover:text-[#A3E635]'
                                }`}
                              >
                                {reminded ? (
                                  <>
                                    <Check className="h-3 w-3" aria-hidden="true" />
                                    <span>Reminded</span>
                                  </>
                                ) : (
                                  <span>Send Reminder</span>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Recent Member Registrations & Recent Payment Activity */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Recent Registrations */}
                  <div className="rounded-lg border border-white/[0.07] bg-[#16181D] p-3.5">
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        <UserPlus className="h-3.5 w-3.5 text-[#A3E635]" aria-hidden="true" />
                        <span>Recent Registrations</span>
                      </h2>
                      <span className="text-[11px] text-zinc-500">Latest</span>
                    </div>
                    <div className="mt-2.5 divide-y divide-white/[0.06]">
                      {SAMPLE_MEMBERS.slice(0, 3).map((member) => (
                        <div
                          key={member.id}
                          className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-zinc-200">{member.name}</p>
                            <p className="text-[11px] text-zinc-500">
                              {member.plan} · {member.joinedDate}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] text-[#A3E635] tabular-nums shrink-0">
                            {formatRs(member.fee)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Recent Payment Activity */}
                  <div className="rounded-lg border border-white/[0.07] bg-[#16181D] p-3.5">
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        <CreditCard className="h-3.5 w-3.5 text-[#A3E635]" aria-hidden="true" />
                        <span>Recent Payments</span>
                      </h2>
                      <span className="text-[11px] text-zinc-500">Receipts</span>
                    </div>
                    <div className="mt-2.5 divide-y divide-white/[0.06]">
                      {PAYMENT_RECORDS.slice(0, 3).map((pay) => (
                        <div
                          key={pay.id}
                          className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-zinc-200">{pay.memberName}</p>
                            <p className="text-[11px] text-zinc-500">
                              {pay.receiptNo} · {pay.method}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-[11px] font-medium text-zinc-100 tabular-nums">
                              {formatRs(pay.amount)}
                            </p>
                            <p
                              className={`text-[10px] font-medium ${
                                pay.status === 'Paid' ? 'text-[#A3E635]' : 'text-amber-400'
                              }`}
                            >
                              {pay.status}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
