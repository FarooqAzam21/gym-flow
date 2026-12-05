import { CheckCircle2, XCircle } from 'lucide-react';
import { GYMFLOW_SOLUTIONS, TRADITIONAL_PAIN_POINTS } from '../data/gymflowData';
import { Reveal } from './Reveal';

export function ProblemSolutionSection() {
  return (
    <section id="solutions" className="border-b border-white/[0.07] bg-[#09090B] py-20 lg:py-24">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-medium tracking-wide text-[#A3E635]">
              Operational Clarity
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight text-white [text-wrap:balance]">
              Still Managing Your Gym With Spreadsheets?
            </h2>
            <p className="mt-3 text-base text-zinc-400">
              Replace scattered notebooks and manual calculations with one structured operating system.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          {/* Left: Traditional Gym Management */}
          <Reveal delay={0.05}>
            <div className="flex h-full flex-col justify-between rounded-xl border border-white/[0.08] bg-[#101114] p-6 sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-4 border-b border-white/[0.07] pb-5">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-zinc-200">
                      Traditional Gym Management
                    </h3>
                    <p className="mt-1 text-sm text-zinc-500">
                      Registers, disconnected spreadsheets &amp; manual follow-ups
                    </p>
                  </div>
                  <span className="text-xs font-medium text-rose-400/90 whitespace-nowrap shrink-0">
                    Manual Workflow
                  </span>
                </div>

                <ul className="mt-6 space-y-4">
                  {TRADITIONAL_PAIN_POINTS.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm sm:text-base text-zinc-400">
                      <XCircle
                        className="mt-0.5 h-5 w-5 shrink-0 text-rose-400/75"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 border-t border-white/[0.06] pt-4 text-xs text-zinc-500">
                Result: Missed renewals, untracked dues, and hours spent reconciling accounts.
              </div>
            </div>
          </Reveal>

          {/* Right: GymFlow */}
          <Reveal delay={0.1}>
            <div className="relative flex h-full flex-col justify-between rounded-xl border border-[#A3E635]/35 bg-[#121512] p-6 sm:p-8 shadow-[0_0_50px_rgba(163,230,53,0.06)]">
              <div>
                <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-white">
                      GymFlow
                    </h3>
                    <p className="mt-1 text-sm text-zinc-400">
                      Centralized operations built for modern fitness centers
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#A3E635] whitespace-nowrap shrink-0">
                    Unified System
                  </span>
                </div>

                <ul className="mt-6 space-y-4">
                  {GYMFLOW_SOLUTIONS.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm sm:text-base text-zinc-100">
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0 text-[#A3E635]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 border-t border-white/[0.08] pt-4 text-xs font-medium text-[#A3E635]">
                Result: Predictable collections, zero forgotten expirations, and full visibility.
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
