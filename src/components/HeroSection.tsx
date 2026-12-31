import { Activity, ArrowRight, BarChart3, CreditCard, Users } from 'lucide-react';
import { ModalMode } from '../data/gymflowData';

interface HeroSectionProps {
  onOpenModal: (mode: ModalMode) => void;
}

const features = [
  [Users, 'Member directory', 'Add and manage your gym members.'],
  [CreditCard, 'Payments and dues', 'Record transactions and track balances.'],
  [Activity, 'Attendance', 'Check members in and review visits.'],
  [BarChart3, 'Reports', 'View figures calculated from your records.'],
] as const;

export function HeroSection({ onOpenModal }: HeroSectionProps) {
  return (
    <section id="top" className="relative overflow-hidden border-b border-white/[0.07] bg-[#09090B] bg-grid-pattern">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/2 h-[540px] w-[900px] -translate-x-1/2 rounded-full bg-[#A3E635]/[0.06] blur-[120px]" />
      <div className="relative mx-auto max-w-[1240px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <p className="mb-4 text-xs font-medium tracking-wide text-zinc-400">GymFlow Platform <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span><span className="text-[#A3E635]">Run Your Gym. Not Your Paperwork.</span></p>
            <h1 className="font-display text-[clamp(2.25rem,3.9vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-white [text-wrap:balance]">Your Gym. <span className="text-[#A3E635]">Your Members.</span> Everything Under Control.</h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-[17px]">Manage memberships, track payments, collect outstanding dues and monitor attendance from one workspace built around your own gym records.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button type="button" onClick={() => onOpenModal('get-started')} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#A3E635] px-5 py-2.5 text-sm font-semibold text-[#09090B] shadow-[0_0_28px_rgba(163,230,53,0.22)] transition hover:bg-[#b5f24b]">Create your workspace <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
              <a href="#features" className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-white/12 bg-white/[0.03] px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-white/25 hover:bg-white/[0.06]">Explore Features</a>
            </div>
            <p className="mt-5 text-xs font-medium text-zinc-500">New workspaces start empty. Your gym owns the records you add.</p>
          </div>
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-white/10 bg-[#111216] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)] sm:p-8">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#A3E635]">Gym operations, in one workspace</p>
              <h2 className="mt-3 max-w-lg font-display text-2xl font-semibold text-white">Work with your gym’s own records from day one.</h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">Create a workspace, add your real members and plans, then record payments and attendance as they happen.</p>
              <div className="mt-7 grid gap-3 sm:grid-cols-2">
                {features.map(([Icon, title, detail]) => <div key={title} className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4"><div className="flex items-center gap-2 text-sm font-medium text-zinc-200"><Icon className="h-4 w-4 text-[#A3E635]" aria-hidden="true" />{title}</div><p className="mt-2 text-xs leading-relaxed text-zinc-500">{detail}</p></div>)}
              </div>
              <button type="button" onClick={() => onOpenModal('get-started')} className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#A3E635] px-4 text-sm font-semibold text-[#09090B] hover:bg-[#b5f24b]">Create your workspace <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
