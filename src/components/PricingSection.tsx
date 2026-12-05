import { ArrowRight, Check } from 'lucide-react';
import { ModalMode, PRICING_TIERS } from '../data/gymflowData';
import { Reveal } from './Reveal';

interface PricingSectionProps {
  onSelectPlan: (mode: ModalMode, planName: string) => void;
}

export function PricingSection({ onSelectPlan }: PricingSectionProps) {
  return (
    <section id="pricing" className="border-b border-white/[0.07] bg-[#09090B] py-20 lg:py-24">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-medium tracking-wide text-[#A3E635]">
              Flexible Plans
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight text-white [text-wrap:balance]">
              Simple Pricing. Complete Control.
            </h2>
            <p className="mt-3 text-base text-zinc-400">
              Transparent plans structured around your gym&apos;s stage. Launch pricing will be
              announced soon.
            </p>
          </div>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
          {PRICING_TIERS.map((tier, idx) => (
            <Reveal key={tier.id} delay={idx * 0.07}>
              <div
                className={`flex h-full flex-col justify-between rounded-xl p-6 sm:p-8 transition-colors duration-200 ${
                  tier.recommended
                    ? 'border border-[#A3E635]/45 bg-[#121611] shadow-[0_0_60px_rgba(163,230,53,0.08)]'
                    : 'border border-white/[0.08] bg-[#111216] hover:border-white/15'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-xl font-bold text-white">{tier.name}</h3>
                    {tier.badge && (
                      <span className="text-xs font-semibold text-[#A3E635] whitespace-nowrap shrink-0">
                        {tier.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm text-zinc-400">{tier.audience}</p>

                  <div className="mt-6 border-y border-white/[0.08] py-5">
                    <span className="font-display text-2xl font-bold tracking-tight text-white">
                      Coming Soon
                    </span>
                    <p className="mt-1 text-xs text-zinc-500">
                      Early-access gyms receive priority onboarding
                    </p>
                  </div>

                  <ul className="mt-6 space-y-3.5">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm text-zinc-300">
                        <Check
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            tier.recommended ? 'text-[#A3E635]' : 'text-zinc-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPlan('get-started', tier.name)}
                  className={`mt-8 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A3E635] ${
                    tier.recommended
                      ? 'bg-[#A3E635] text-[#09090B] hover:bg-[#b5f24b] shadow-[0_0_24px_rgba(163,230,53,0.18)]'
                      : 'border border-white/12 bg-white/[0.04] text-white hover:border-white/25 hover:bg-white/[0.08]'
                  }`}
                >
                  <span>Request Early Access</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
