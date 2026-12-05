/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AccessModal } from './components/AccessModal';
import { DashboardPreviewSection } from './components/DashboardPreviewSection';
import { FaqSection } from './components/FaqSection';
import { FeaturesSection } from './components/FeaturesSection';
import { FinalCtaSection } from './components/FinalCtaSection';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { Navbar } from './components/Navbar';
import { PricingSection } from './components/PricingSection';
import { ProblemSolutionSection } from './components/ProblemSolutionSection';
import { TrustStrip } from './components/TrustStrip';
import { ModalMode } from './data/gymflowData';

export default function App() {
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);

  const handleOpenModal = (mode: ModalMode, planName?: string) => {
    setSelectedPlan(planName ?? null);
    setModalMode(mode);
  };

  const handleCloseModal = () => {
    setModalMode(null);
    setSelectedPlan(null);
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      <Navbar onOpenModal={(mode) => handleOpenModal(mode)} />

      <main>
        <HeroSection onOpenModal={(mode) => handleOpenModal(mode)} />
        <TrustStrip />
        <ProblemSolutionSection />
        <FeaturesSection />
        <DashboardPreviewSection />
        <HowItWorksSection />
        <PricingSection onSelectPlan={(mode, plan) => handleOpenModal(mode, plan)} />
        <FaqSection />
        <FinalCtaSection onOpenModal={(mode) => handleOpenModal(mode)} />
      </main>

      <Footer onOpenModal={(mode) => handleOpenModal(mode)} />

      <AccessModal
        mode={modalMode}
        selectedPlan={selectedPlan}
        onClose={handleCloseModal}
        onSwitchMode={(mode) => handleOpenModal(mode)}
      />
    </div>
  );
}
