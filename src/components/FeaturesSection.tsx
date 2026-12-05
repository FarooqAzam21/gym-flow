import {
  Activity,
  BarChart2,
  Bell,
  CalendarCheck,
  CreditCard,
  Layers,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { Reveal } from './Reveal';

const FEATURES = [
  {
    number: '01',
    title: 'Member Management',
    description:
      'Register members, manage profiles, view membership history and track active and inactive members.',
    icon: Users,
  },
  {
    number: '02',
    title: 'Membership Plans',
    description:
      'Create unlimited membership plans with custom durations, prices, facilities and access conditions.',
    icon: Layers,
  },
  {
    number: '03',
    title: 'Dues & Payments',
    description:
      'Track paid, partially paid and unpaid memberships. View outstanding balances, payment history and transaction records.',
    icon: CreditCard,
  },
  {
    number: '04',
    title: 'Attendance Tracking',
    description:
      'Record daily attendance and monitor member visit history.',
    icon: CalendarCheck,
  },
  {
    number: '05',
    title: 'Revenue & Expenses',
    description:
      'Monitor income, operational expenses, monthly performance and profit trends.',
    icon: TrendingUp,
  },
  {
    number: '06',
    title: 'Renewal Reminders',
    description:
      'Identify upcoming expirations and overdue memberships with timely reminders.',
    icon: Bell,
  },
  {
    number: '07',
    title: 'Trainer & Staff Management',
    description:
      'Manage trainers, staff profiles, responsibilities and assigned members.',
    icon: UserCheck,
  },
  {
    number: '08',
    title: 'Workout & Progress Tracking',
    description:
      'Create workout plans and maintain member fitness progress records.',
    icon: Activity,
  },
  {
    number: '09',
    title: 'Reports & Analytics',
    description:
      'Visualize revenue, active members, membership growth, dues and business performance.',
    icon: BarChart2,
  },
];

export function FeaturesSection() {
  return (
    <section id="features" className="border-b border-white/[0.07] bg-[#0B0C0F] py-20 lg:py-24">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-[#A3E635]">
              Platform Capabilities
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight text-white [text-wrap:balance]">
              One Platform. Complete Gym Management.
            </h2>
            <p className="mt-3 text-base text-zinc-400">
              Every core operation — from front-desk check-ins to monthly profit summaries — organized in one place.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <Reveal key={feature.title} delay={(idx % 3) * 0.05}>
                <article className="group flex h-full flex-col justify-between rounded-xl border border-white/[0.08] bg-[#121318] p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#A3E635]/35 hover:bg-[#15171D]">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#181A20] text-[#A3E635] transition-colors duration-150 group-hover:border-[#A3E635]/40 group-hover:bg-[#A3E635]/10">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="font-mono text-xs text-zinc-600 transition-colors group-hover:text-zinc-400 tabular-nums">
                        {feature.number}
                      </span>
                    </div>

                    <h3 className="mt-5 font-display text-base font-semibold text-white">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                      {feature.description}
                    </p>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
