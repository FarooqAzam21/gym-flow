import { ArrowRight } from 'lucide-react';
import { ModalMode } from '../data/gymflowData';
import { Reveal } from './Reveal';

interface PricingSectionProps {
  onSelectPlan: (mode: ModalMode) => void;
}

export function PricingSection({ onSelectPlan }: PricingSectionProps) {
  return <section id="pricing" className="border-b border-white/[0.07] bg-[#09090B] py-20 lg:py-24">
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
      <Reveal>
        <div className="mx-auto max-w-2xl rounded-2xl border border-white/[0.08] bg-[#111216] p-7 text-center sm:p-10">
          <p className="text-xs font-medium tracking-wide text-[#A3E635]">Workspace access</p>
          <h2 className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight text-white [text-wrap:balance]">Start with your gym’s own records.</h2>
          <p className="mt-3 text-base text-zinc-400">GymFlow workspace registration is open. Subscription billing and plan checkout are not configured in this MVP.</p>
          <button type="button" onClick={() => onSelectPlan('get-started')} className="mt-7 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#A3E635] px-5 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-[#b5f24b]">Create a Workspace <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      </Reveal>
    </div>
  </section>;
}
