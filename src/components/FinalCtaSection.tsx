import { ArrowRight } from 'lucide-react';
import { ModalMode } from '../data/gymflowData';
import { Reveal } from './Reveal';

interface FinalCtaSectionProps {
  onOpenModal: (mode: ModalMode) => void;
}

export function FinalCtaSection({ onOpenModal }: FinalCtaSectionProps) {
  return (
    <section className="relative overflow-hidden border-b border-white/[0.07] bg-[#09090B] bg-grid-pattern py-24 lg:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[420px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#A3E635]/[0.09] blur-[130px]"
      />

      <div className="relative mx-auto max-w-[900px] px-4 text-center sm:px-6 lg:px-8">
        <Reveal>
          <p className="text-xs font-medium tracking-wide text-[#A3E635]">
            Run Your Gym. Not Your Paperwork.
          </p>
          <h2 className="mt-4 font-display text-[clamp(2rem,3.6vw,3rem)] font-bold tracking-tight text-white [text-wrap:balance]">
            Spend Less Time Managing.{' '}
            <span className="text-[#A3E635]">More Time Growing.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
            Everything you need to run your gym smoothly, from member registrations to monthly
            revenue.
          </p>

          <div className="mt-9 flex justify-center">
            <button
              type="button"
              onClick={() => onOpenModal('get-started')}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#A3E635] px-7 py-3 text-sm font-semibold text-[#09090B] shadow-[0_0_32px_rgba(163,230,53,0.25)] transition-all duration-150 hover:bg-[#b5f24b] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A3E635]"
            >
              <span>Get Started with GymFlow</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
