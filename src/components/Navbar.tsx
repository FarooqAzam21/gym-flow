import { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import { GymFlowLogo } from './GymFlowLogo';
import { ModalMode } from '../data/gymflowData';

interface NavbarProps {
  onOpenModal: (mode: ModalMode) => void;
}

const NAV_LINKS = [
  { label: 'Features', href: '#features' },
  { label: 'Solutions', href: '#solutions' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
];

export function Navbar({ onOpenModal }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLinkClick = () => {
    setMobileOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        scrolled
          ? 'bg-[#09090B]/90 backdrop-blur-md border-b border-white/[0.08]'
          : 'bg-[#09090B]/70 backdrop-blur-sm border-b border-white/[0.04]'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand */}
        <a
          href="#top"
          aria-label="GymFlow Home"
          className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A3E635] rounded-md"
        >
          <GymFlowLogo />
        </a>

        {/* Center: Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap shrink-0 py-1 text-zinc-400 hover:text-white transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A3E635] rounded-sm"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right: Auth / CTA */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onOpenModal('login')}
            className="whitespace-nowrap shrink-0 px-3.5 py-2 text-sm font-medium text-zinc-300 hover:text-white transition-colors duration-150 rounded-lg focus-visible:outline-2 focus-visible:outline-[#A3E635]"
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('get-started')}
            className="whitespace-nowrap shrink-0 px-4 py-2 text-sm font-semibold text-[#09090B] bg-[#A3E635] hover:bg-[#b5f24b] active:scale-[0.98] transition-all duration-150 rounded-lg shadow-[0_0_24px_rgba(163,230,53,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A3E635]"
          >
            Get Started
          </button>
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 text-zinc-300 hover:text-white hover:bg-white/[0.05] transition-colors"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/[0.08] bg-[#09090B]/95 backdrop-blur-lg px-4 py-5">
          <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={handleLinkClick}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-zinc-300 hover:bg-white/[0.05] hover:text-white transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 pt-4 border-t border-white/[0.08] flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenModal('login');
              }}
              className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/12 px-4 text-sm font-medium text-zinc-200 hover:bg-white/[0.05] transition-colors"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenModal('get-started');
              }}
              className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#A3E635] px-4 text-sm font-semibold text-[#09090B] hover:bg-[#b5f24b] transition-colors"
            >
              Get Started
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
