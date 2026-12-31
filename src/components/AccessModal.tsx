import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { ModalMode } from '../data/gymflowData';
import { authService } from '../services/authService';
import { GymFlowLogo } from './GymFlowLogo';

interface AccessModalProps {
  mode: ModalMode;
  selectedPlan?: string | null;
  onClose: () => void;
  onSwitchMode: (mode: ModalMode) => void;
  onAuthenticated: () => void;
}

export function AccessModal({ mode, selectedPlan, onClose, onSwitchMode, onAuthenticated }: AccessModalProps) {
  const [ownerName, setOwnerName] = useState('');
  const [gymName, setGymName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (mode === 'get-started' && (!ownerName.trim() || !gymName.trim() || !phone.trim())) {
      setError('Enter your name, gym name, and phone number.');
      return;
    }
    if (mode === 'get-started' && (ownerName.trim().length < 2 || ownerName.trim().length > 120 || gymName.trim().length < 2 || gymName.trim().length > 120)) {
      setError('Your name and gym name must be between 2 and 120 characters.');
      return;
    }
    if (mode === 'get-started' && (phone.trim().length < 7 || phone.trim().length > 40)) {
      setError('Enter a phone number between 7 and 40 characters.');
      return;
    }
    if ((mode === 'get-started' || mode === 'login') && (password.length < (mode === 'get-started' ? 12 : 1) || password.length > 128)) {
      setError(mode === 'get-started' ? 'Choose a password between 12 and 128 characters.' : 'Enter your password.');
      return;
    }
    if (mode === 'contact' && !ownerName.trim()) {
      setError('Please enter your name.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      if (mode === 'get-started') {
        await authService.register({
          gym_name: gymName.trim(),
          owner_full_name: ownerName.trim(),
          email: trimmedEmail,
          phone: phone.trim(),
          password,
        });
        onAuthenticated();
      } else if (mode === 'login') {
        await authService.login({ email: trimmedEmail, password });
        onAuthenticated();
      } else {
        setSubmitted(true);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to connect. Please try again.');
    } finally {
      setLoading(false);
    }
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
              Create your GymFlow workspace
            </h2>
            <p className="mt-1.5 text-sm text-zinc-400">
              Create your gym workspace and start managing your members.
            </p>
            {selectedPlan && <p className="mt-2 text-xs text-zinc-500">Selected plan: {selectedPlan}. Subscription billing is not configured in this MVP.</p>}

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
                    Owner Name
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
                  <label htmlFor="gf-phone" className="block text-xs font-medium text-zinc-300">
                    Phone Number
                  </label>
                  <input
                    id="gf-phone"
                    type="tel"
                    required
                    minLength={7}
                    maxLength={40}
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+92 300 1234567"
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
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@yourgym.com"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#16181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#A3E635] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="gf-password" className="block text-xs font-medium text-zinc-300">
                    Password (at least 12 characters)
                  </label>
                  <input
                    id="gf-password"
                    type="password"
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#16181D] px-3.5 py-2.5 text-sm text-white focus:border-[#A3E635] focus:outline-none"
                  />
                </div>

                {error && <p className="text-xs text-rose-400">{error}</p>}

                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[44px] w-full rounded-lg bg-[#A3E635] px-4 text-sm font-semibold text-[#09090B] hover:bg-[#b5f24b] transition-colors"
                >
                  {loading ? 'Creating Workspace…' : 'Create Gym Workspace'}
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
              Sign in to your GymFlow workspace.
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
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@yourgym.com"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#16181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#A3E635] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="gf-login-password" className="block text-xs font-medium text-zinc-300">
                    Password
                  </label>
                  <input
                    id="gf-login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#16181D] px-3.5 py-2.5 text-sm text-white focus:border-[#A3E635] focus:outline-none"
                  />
                </div>

                {error && <p className="text-xs text-rose-400">{error}</p>}

                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[44px] w-full rounded-lg bg-[#A3E635] px-4 text-sm font-semibold text-[#09090B] hover:bg-[#b5f24b] transition-colors"
                >
                  {loading ? 'Signing In…' : 'Sign In'}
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
                Create a workspace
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
              Use GymFlow only with information you are authorized to manage. Gym owners are
              responsible for the accuracy of the records entered by their staff.
            </p>
            <p className="text-zinc-400">
              Member information and financial records should be handled according to your
              organization&apos;s privacy and recordkeeping requirements.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
