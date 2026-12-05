import { BarChart3, BellRing, CreditCard, Users } from 'lucide-react';
import { Reveal } from './Reveal';

const CAPABILITIES = [
  {
    title: 'Member Management',
    description: 'Clean member profiles, plan history, and active status records.',
    icon: Users,
  },
  {
    title: 'Payment Tracking',
    description: 'Track collected fees, partial balances, and digital receipts.',
    icon: CreditCard,
  },
  {
    title: 'Smart Analytics',
    description: 'Real-time monthly revenue, expenses, and retention insights.',
    icon: BarChart3,
  },
  {
    title: 'Membership Automation',
    description: 'Automatic expiry dates and timely renewal follow-ups.',
    icon: BellRing,
  },
];

export function TrustStrip() {
  return (
    <section className="border-b border-white/[0.07] bg-[#0C0D10]">
      <div className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <Reveal>
          <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="font-display text-xl font-semibold tracking-tight text-white sm:text-2xl [text-wrap:balance]">
              Everything Your Gym Needs.{' '}
              <span className="text-zinc-400">Nothing It Doesn&apos;t.</span>
            </h2>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map((cap, idx) => {
            const Icon = cap.icon;
            return (
              <Reveal key={cap.title} delay={idx * 0.05}>
                <div className="group h-full bg-[#101115] p-6 transition-colors duration-150 hover:bg-[#14161B]">
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#16181D] text-[#A3E635] transition-colors group-hover:border-[#A3E635]/40">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-sm font-semibold text-white">
                    {cap.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                    {cap.description}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
