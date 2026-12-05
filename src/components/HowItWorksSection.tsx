import { HOW_IT_WORKS_STEPS } from '../data/gymflowData';
import { Reveal } from './Reveal';

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="border-b border-white/[0.07] bg-[#0B0C0F] py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-medium tracking-wide text-[#A3E635]">
              Simple Onboarding
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight text-white [text-wrap:balance]">
              Get Your Gym Organized in Three Simple Steps.
            </h2>
          </div>
        </Reveal>

        <div className="relative mt-14 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Subtle connecting guide line on desktop */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-11 left-[16%] right-[16%] h-px bg-gradient-to-r from-white/[0.06] via-[#A3E635]/30 to-white/[0.06]"
          />

          {HOW_IT_WORKS_STEPS.map((item, idx) => (
            <Reveal key={item.step} delay={idx * 0.08}>
              <div className="relative flex h-full flex-col rounded-xl border border-white/[0.08] bg-[#121318] p-6 sm:p-7">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#A3E635]/35 bg-[#161A14] font-mono text-sm font-semibold text-[#A3E635] tabular-nums">
                    {item.step}
                  </span>
                  <span className="text-xs font-medium text-zinc-500">
                    Step {Number(item.step)}
                  </span>
                </div>

                <h3 className="mt-5 font-display text-lg font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  {item.description}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
