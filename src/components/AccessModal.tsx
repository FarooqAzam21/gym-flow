import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { ModalMode } from '../data/gymflowData';
import { GymFlowLogo } from './GymFlowLogo';

interface AccessModalProps {
  mode: ModalMode;
  selectedPlan?: string | null;
  onClose: () => void;
  onSwitchMode: (mode: ModalMode) => void;
}

export function AccessModal({ mode, selectedPlan, onClose, onSwitchMode }: AccessModalProps) {
  const [ownerName, setOwnerName] = useState('');
  const [gymName, setGymName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setSubmitted(false);
    setError('');
  }, [mode, selectedPlan]);

  useEffect(() => {
    if (!mode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, onClose]);

  if (!mode) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if ((mode === 'get-started' || mode === 'contact') && !ownerName.trim()) {
      setError('Please enter your name.');
      return;
    }
    setError('');
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-white/12 bg-[#111216] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <GymFlowLogo className="scale-90 origin-left" />

        {mode === 'get-started' && (
          <>
            <h2 id="modal-title" className="mt-5 font-display text-xl font-bold text-white">
              {selectedPlan ? `Request ${selectedPlan} Access` : 'Start Managing Your Gym'}
            </h2>
            <p className="mt-1.5 text-sm text-zinc-400">
              GymFlow is rolling out to fitness businesses. Leave your details to reserve early
              access and onboarding.
            </p>

            {submitted ? (
              <div className="mt-6 rounded-xl border border-[#A3E635]/30 bg-[#141A12] p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#A3E635]" />
                  <div>
                    <p className="text-sm font-semibold text-white">Request received</p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                      Thanks, {ownerName}. We&apos;ve added{' '}
                      <span className="font-medium text-white">
                        {gymName.trim() || 'your gym'}
                      </span>{' '}
                      ({email}) to our onboarding queue.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-5 min-h-[40px] w-full rounded-lg bg-[#A3E635] px-4 text-sm font-semibold text-[#09090B] hover:bg-[#b5f24b] transition-colors"
                >
                  Back to Landing Page
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                <div>
                  <label htmlFor="gf-owner" className="block text-xs font-medium text-zinc-300">
                    Your Name
                  </label>
                  <input
                    id="gf-owner"
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g. Tariq Mahmood"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#16181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#A3E635] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="gf-gym" className="block text-xs font-medium text-zinc-300">
                    Gym or Studio Name
                  </label>
                  <input
                    id="gf-gym"
                    type="text"
                    value={gymName}
                    onChange={(e) => setGymName(e.target.value)}
                    placeholder="e.g. IronCore Fitness"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#16181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#A3E635] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="gf-email" className="block text-xs font-medium text-zinc-300">
                    Work Email
                  </label>
                  <input
                    id="gf-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@yourgym.com"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#16181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#A3E635] focus:outline-none"
                  />
                </div>

                {error && <p className="text-xs text-rose-400">{error}</p>}

                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-lg bg-[#A3E635] px-4 text-sm font-semibold text-[#09090B] hover:bg-[#b5f24b] transition-colors"
                >
                  Reserve Early Access
                </button>
              </form>
            )}
          </>
        )}

        {mode === 'login' && (
          <>
            <h2 id="modal-title" className="mt-5 font-display text-xl font-bold text-white">
              Workspace Sign In
            </h2>
            <p className="mt-1.5 text-sm text-zinc-400">
              Owner and staff portals are launching alongside our full platform release. Enter your
              email to receive your workspace activation link once live.
            </p>

            {submitted ? (
              <div className="mt-6 rounded-xl border border-[#A3E635]/30 bg-[#141A12] p-4 text-xs text-zinc-300">
                We&apos;ll notify <strong className="text-white">{email}</strong> as soon as your
                workspace login is activated.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                <div>
                  <label htmlFor="gf-login-email" className="block text-xs font-medium text-zinc-300">
                    Account Email
                  </label>
                  <input
                    id="gf-login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@yourgym.com"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#16181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#A3E635] focus:outline-none"
                  />
                </div>

                {error && <p className="text-xs text-rose-400">{error}</p>}

                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-lg bg-[#A3E635] px-4 text-sm font-semibold text-[#09090B] hover:bg-[#b5f24b] transition-colors"
                >
                  Notify Me at Launch
                </button>
              </form>
            )}

            <p className="mt-4 text-center text-xs text-zinc-500">
              New gym owner?{' '}
              <button
                type="button"
                onClick={() => onSwitchMode('get-started')}
                className="font-medium text-[#A3E635] hover:underline"
              >
                Request early access
              </button>
            </p>
          </>
        )}

        {mode === 'contact' && (
          <>
            <h2 id="modal-title" className="mt-5 font-display text-xl font-bold text-white">
              Contact GymFlow
            </h2>
            <p className="mt-1.5 text-sm text-zinc-400">
              Have questions about multi-branch setups or migrating your existing spreadsheets?
            </p>

            {submitted ? (
              <div className="mt-6 rounded-xl border border-[#A3E635]/30 bg-[#141A12] p-5 text-sm text-zinc-200">
                Message received from <strong className="text-white">{email}</strong>. Our product
                team will get back to you shortly.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                <div>
                  <label htmlFor="gf-c-name" className="block text-xs font-medium text-zinc-300">
                    Full Name
                  </label>
                  <input
                    id="gf-c-name"
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Your name"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#16181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#A3E635] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="gf-c-email" className="block text-xs font-medium text-zinc-300">
                    Email
                  </label>
                  <input
                    id="gf-c-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gym.com"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#16181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#A3E635] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="gf-c-msg" className="block text-xs font-medium text-zinc-300">
                    Message
                  </label>
                  <textarea
                    id="gf-c-msg"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about your gym..."
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#16181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#A3E635] focus:outline-none"
                  />
                </div>
                {error && <p className="text-xs text-rose-400">{error}</p>}
                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-lg bg-[#A3E635] px-4 text-sm font-semibold text-[#09090B] hover:bg-[#b5f24b] transition-colors"
                >
                  Send Message
                </button>
              </form>
            )}
          </>
        )}

        {mode === 'about' && (
          <div className="mt-5 space-y-3 text-sm leading-relaxed text-zinc-300">
            <h2 id="modal-title" className="font-display text-xl font-bold text-white">
              About GymFlow
            </h2>
            <p>
              GymFlow is built for gym owners, strength studios, and fitness centers who want clear
              operational control without drowning in paper registers or fragile spreadsheets.
            </p>
            <p className="text-zinc-400">
              Our mission is simple: help fitness businesses collect dues on time, keep members
              engaged, and understand monthly profitability at a glance.
            </p>
          </div>
        )}

        {mode === 'privacy' && (
          <div className="mt-5 space-y-3 text-sm leading-relaxed text-zinc-300">
            <h2 id="modal-title" className="font-display text-xl font-bold text-white">
              Privacy Policy
            </h2>
            <p className="text-zinc-400">
              GymFlow respects your business and member privacy. Any contact details shared via
              our early-access or inquiry forms are used solely to respond to your onboarding
              request.
            </p>
            <p className="text-zinc-400">
              We never sell, rent, or distribute gym owner or member information to third-party
              advertisers.
            </p>
          </div>
        )}

        {mode === 'terms' && (
          <div className="mt-5 space-y-3 text-sm leading-relaxed text-zinc-300">
            <h2 id="modal-title" className="font-display text-xl font-bold text-white">
              Terms of Service
            </h2>
            <p className="text-zinc-400">
              GymFlow is currently presenting its public product overview ahead of full platform
              availability. Displayed dashboard figures and member tables are illustrative sample
              previews.
            </p>
            <p className="text-zinc-400">
              Final subscription terms and service-level agreements will be provided prior to
              workspace activation.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
