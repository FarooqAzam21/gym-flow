import { X } from 'lucide-react';
import { useEffect, type FormEvent, type ReactNode } from 'react';

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: ReactNode;
};

export function Button({ variant = 'secondary', icon, className = '', children, ...props }: ButtonProps) {
  const styles = {
    primary: 'bg-lime-400 text-zinc-950 hover:bg-lime-300 border-lime-400 font-semibold',
    secondary: 'bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08] border-white/[0.08]',
    ghost: 'bg-transparent text-zinc-400 hover:text-white hover:bg-white/[0.06] border-transparent',
    danger: 'bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 border-rose-500/20',
  };
  return (
    <button className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`} {...props}>
      {icon}{children}
    </button>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-white/[0.07] bg-[#121419] ${className}`}>{children}</section>;
}

export function PageTitle({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-1 text-xs font-medium text-zinc-500">Dashboard / <span className="text-zinc-300">{title}</span></p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-[28px]">{title}</h1>
        <p className="mt-1 text-sm text-zinc-400">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Badge({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'green' | 'amber' | 'red' | 'blue' }) {
  const tones = {
    default: 'bg-white/[0.06] text-zinc-300',
    green: 'bg-lime-400/10 text-lime-300',
    amber: 'bg-amber-400/10 text-amber-300',
    red: 'bg-rose-400/10 text-rose-300',
    blue: 'bg-sky-400/10 text-sky-300',
  };
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium ${tones[tone]}`}>{children}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const tone = /paid|active|completed/i.test(status) ? 'green' : /overdue|expired|unpaid|inactive/i.test(status) ? 'red' : /partial|pending|leave|soon/i.test(status) ? 'amber' : 'default';
  return <Badge tone={tone}>{status}</Badge>;
}

export function Modal({ open, title, description, onClose, children, onSubmit, submitLabel = 'Save changes', wide = false }: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitLabel?: string;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <form onSubmit={onSubmit} className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#15171c] shadow-2xl ${wide ? 'max-w-3xl' : 'max-w-xl'}`}>
        <div className="flex items-start justify-between border-b border-white/[0.07] px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">{title}</h2>
            {description && <p className="mt-1 text-sm text-zinc-400">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg p-2 text-zinc-400 hover:bg-white/[0.06] hover:text-white"><X size={18} /></button>
        </div>
        <div className="dashboard-scroll overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        <div className="flex justify-end gap-2 border-t border-white/[0.07] px-5 py-4 sm:px-6">
          <Button type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">{submitLabel}</Button>
        </div>
      </form>
    </div>
  );
}

export function Field({ label, className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-medium text-zinc-400">{label}</span>
      <input className="w-full rounded-xl border border-white/[0.09] bg-[#0d0f12] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-lime-400/60 focus:ring-2 focus:ring-lime-400/10 placeholder:text-zinc-600" {...props} />
    </label>
  );
}

export function SelectField({ label, className = '', children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-medium text-zinc-400">{label}</span>
      <select className="w-full rounded-xl border border-white/[0.09] bg-[#0d0f12] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-lime-400/60" {...props}>{children}</select>
    </label>
  );
}

export function TextAreaField({ label, className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-medium text-zinc-400">{label}</span>
      <textarea className="w-full rounded-xl border border-white/[0.09] bg-[#0d0f12] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-lime-400/60 placeholder:text-zinc-600" {...props} />
    </label>
  );
}

export function Table({ children, minWidth = '760px' }: { children: ReactNode; minWidth?: string }) {
  return <div className="dashboard-scroll overflow-x-auto"><table className="w-full text-left text-sm" style={{ minWidth }}>{children}</table></div>;
}

export function TableHead({ children }: { children: ReactNode }) {
  return <thead className="bg-white/[0.025] text-[11px] font-medium uppercase tracking-wide text-zinc-500">{children}</thead>;
}
