/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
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
import { GymDataProvider } from './hooks/useGymData';
import { DashboardLayout } from './layouts/DashboardLayout';

const DashboardHome = lazy(() => import('./pages/DashboardHome').then((module) => ({ default: module.DashboardHome })));
const MembersPage = lazy(() => import('./pages/MembersPage').then((module) => ({ default: module.MembersPage })));
const PlansPage = lazy(() => import('./pages/PlansPage').then((module) => ({ default: module.PlansPage })));
const MembershipsPage = lazy(() => import('./pages/MembershipsPage').then((module) => ({ default: module.MembershipsPage })));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage').then((module) => ({ default: module.PaymentsPage })));
const AttendancePage = lazy(() => import('./pages/AttendancePage').then((module) => ({ default: module.AttendancePage })));
const StaffPage = lazy(() => import('./pages/StaffPage').then((module) => ({ default: module.StaffPage })));
const WorkoutsPage = lazy(() => import('./pages/WorkoutsPage').then((module) => ({ default: module.WorkoutsPage })));
const ExpensesPage = lazy(() => import('./pages/ExpensesPage').then((module) => ({ default: module.ExpensesPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((module) => ({ default: module.ReportsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })));

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<MarketingLanding />} />
      <Route path="/dashboard" element={<GymDataProvider><Suspense fallback={<div className="grid min-h-48 place-items-center text-sm text-zinc-500">Loading workspace…</div>}><DashboardLayout /></Suspense></GymDataProvider>}>
        <Route index element={<DashboardHome />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="plans" element={<PlansPage />} />
        <Route path="memberships" element={<MembershipsPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="workouts" element={<WorkoutsPage />} />
        <Route path="expenses" element={<ExpensesPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function MarketingLanding() {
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
