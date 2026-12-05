import { ModalMode } from '../data/gymflowData';
import { GymFlowLogo } from './GymFlowLogo';

interface FooterProps {
  onOpenModal: (mode: ModalMode) => void;
}

export function Footer({ onOpenModal }: FooterProps) {
  return (
    <footer className="bg-[#08090B] py-14 text-sm text-zinc-400">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand Summary */}
          <div className="md:col-span-5">
            <a
              href="#top"
              className="inline-block rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A3E635]"
            >
              <GymFlowLogo />
            </a>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-zinc-400">
              Run Your Gym. Not Your Paperwork. All-in-one gym management software for memberships,
              payments, attendance, trainers, and financial clarity.
            </p>
          </div>

          {/* Product Links */}
          <div className="md:col-span-2">
            <h3 className="font-display text-xs font-semibold tracking-wide text-white">
              Product
            </h3>
            <ul className="mt-4 space-y-2.5">
              <li>
                <a href="#features" className="hover:text-white transition-colors">
                  Features
                </a>
              </li>
              <li>
                <a href="#solutions" className="hover:text-white transition-colors">
                  Solutions
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-white transition-colors">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-white transition-colors">
                  Pricing
                </a>
              </li>
            </ul>
          </div>

          {/* Company Links */}
          <div className="md:col-span-2">
            <h3 className="font-display text-xs font-semibold tracking-wide text-white">
              Company
            </h3>
            <ul className="mt-4 space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('about')}
                  className="hover:text-white transition-colors"
                >
                  About
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('contact')}
                  className="hover:text-white transition-colors"
                >
                  Contact
                </button>
              </li>
              <li>
                <a href="#faq" className="hover:text-white transition-colors">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          {/* Legal Links */}
          <div className="md:col-span-3">
            <h3 className="font-display text-xs font-semibold tracking-wide text-white">
              Legal
            </h3>
            <ul className="mt-4 space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('privacy')}
                  className="hover:text-white transition-colors"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenModal('terms')}
                  className="hover:text-white transition-colors"
                >
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/[0.07] pt-8 text-xs text-zinc-500 sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} GymFlow. All rights reserved.</p>
          <p>Built for modern gyms and fitness businesses.</p>
        </div>
      </div>
    </footer>
  );
}
