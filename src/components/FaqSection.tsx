import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FAQ_ITEMS } from '../data/gymflowData';
import { Reveal } from './Reveal';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleIndex = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  return (
    <section id="faq" className="border-b border-white/[0.07] bg-[#0B0C0F] py-20 lg:py-24">
      <div className="mx-auto max-w-[900px] px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="text-center">
            <p className="text-xs font-medium tracking-wide text-[#A3E635]">
              Questions &amp; Answers
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight text-white [text-wrap:balance]">
              Frequently Asked Questions
            </h2>
            <p className="mt-3 text-base text-zinc-400">
              Everything gym owners ask before moving off spreadsheets and paper logs.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 divide-y divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#111216]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.question}>
                <button
                  type="button"
                  onClick={() => toggleIndex(idx)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${idx}`}
                  id={`faq-trigger-${idx}`}
                  className="flex min-h-[56px] w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.02] sm:px-6 sm:py-5 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#A3E635]"
                >
                  <span className="font-display text-sm font-semibold text-white sm:text-base">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#A3E635]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div
                    id={`faq-panel-${idx}`}
                    role="region"
                    aria-labelledby={`faq-trigger-${idx}`}
                    className="px-5 pb-5 text-sm leading-relaxed text-zinc-400 sm:px-6 sm:pb-6"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
