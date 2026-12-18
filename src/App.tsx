/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { FitnessProvider, useFitness } from './context/FitnessContext';
import { CommandDock } from './components/navigation/CommandDock';
import { CommandSheet } from './components/navigation/CommandSheet';
import { DashboardView } from './components/dashboard/DashboardView';
import { AppTutorialModal } from './components/modals/AppTutorialModal';
import { WelcomeMessageModal } from './components/common/WelcomeMessageModal';
import { AuthOpenerScreen } from './components/auth/AuthOpenerScreen';
import { PraxisLogo } from './components/common/PraxisLogo';
import { HydrationTracker } from './components/hydration/HydrationTracker';
import { useAppBackNavigation, useBackHandler } from './utils/backNavigation';

const WorkoutRunner = lazy(() =>
  import('./components/workout/WorkoutRunner').then((m) => ({ default: m.WorkoutRunner }))
);
const WalkingView = lazy(() =>
  import('./components/walking/WalkingView').then((m) => ({ default: m.WalkingView }))
);
const AiCoachView = lazy(() =>
  import('./components/coach/AiCoachView').then((m) => ({ default: m.AiCoachView }))
);
const CommunityView = lazy(() =>
  import('./components/community/CommunityView').then((m) => ({ default: m.CommunityView }))
);
const StrengthMatrix = lazy(() =>
  import('./components/matrix/StrengthMatrix').then((m) => ({ default: m.StrengthMatrix }))
);
const ProgressLedger = lazy(() =>
  import('./components/ledger/ProgressLedger').then((m) => ({ default: m.ProgressLedger }))
);
const ExerciseLibrary = lazy(() =>
  import('./components/library/ExerciseLibrary').then((m) => ({ default: m.ExerciseLibrary }))
);
const PhysiqueNutrition = lazy(() =>
  import('./components/physique/PhysiqueNutrition').then((m) => ({ default: m.PhysiqueNutrition }))
);
const AnatomyHeatmap = lazy(() =>
  import('./components/anatomy/AnatomyHeatmap').then((m) => ({ default: m.AnatomyHeatmap }))
);
const PhotoVault = lazy(() =>
  import('./components/photos/PhotoVault').then((m) => ({ default: m.PhotoVault }))
);
const QuestsView = lazy(() =>
  import('./components/gamification/QuestsView').then((m) => ({ default: m.QuestsView }))
);
const SettingsModal = lazy(() =>
  import('./components/settings/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const SplitsManagerView = lazy(() =>
  import('./components/splits/SplitsManagerView').then((m) => ({ default: m.SplitsManagerView }))
);
const SBDDashboardView = lazy(() =>
  import('./components/sbd/SBDDashboardView').then((m) => ({ default: m.SBDDashboardView }))
);

const ViewLoadingFallback: React.FC = () => (
  <div className="flex-1 flex flex-col items-center justify-center py-24 px-4 text-center">
    <div className="w-6 h-6 border-2 border-gold border-t-transparent rounded-full animate-spin mb-3" />
    <span className="font-mono text-xs uppercase tracking-widest text-muted">
      Loading View...
    </span>
  </div>
);

const AppContent: React.FC = () => {
  const { activeTab, setActiveTab, isDemoMode, exitDemoMode } = useFitness();
  const { user, loading, welcomeToast, dismissWelcomeToast } = useAuth();
  const [guestDismissed, setGuestDismissed] = React.useState<boolean>(
    () => localStorage.getItem('praxis_guest_dismissed') === 'true'
  );
  const [isHydrationOpen, setIsHydrationOpen] = React.useState<boolean>(false);
  const [showDirectEntry, setShowDirectEntry] = React.useState<boolean>(false);
  const [bypassLoading, setBypassLoading] = React.useState<boolean>(false);

  const [isTutorialOpen, setIsTutorialOpen] = React.useState<boolean>(() => {
    // Check if first launch and not yet completed
    return localStorage.getItem('praxis_tutorial_completed') !== 'true';
  });
  const [tutorialFullGuide, setTutorialFullGuide] = React.useState<boolean>(false);

  useAppBackNavigation(activeTab, setActiveTab);
  useBackHandler(isHydrationOpen, () => setIsHydrationOpen(false));

  React.useEffect(() => {
    const handleOpenTutorial = (e: Event) => {
      const customEvent = e as CustomEvent<{ reset?: boolean; fullGuide?: boolean }>;
      setTutorialFullGuide(Boolean(customEvent?.detail?.fullGuide));
      setIsTutorialOpen(true);
    };

    const handleOpenHydration = () => {
      setIsHydrationOpen(true);
    };

    // Show instant bypass if loading is slow on mobile network
    const timer = setTimeout(() => {
      setShowDirectEntry(true);
    }, 1500);

    window.addEventListener('open-praxis-tutorial', handleOpenTutorial);
    window.addEventListener('open-praxis-hydration', handleOpenHydration);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('open-praxis-tutorial', handleOpenTutorial);
      window.removeEventListener('open-praxis-hydration', handleOpenHydration);
    };
  }, []);

  React.useEffect(() => {
    if (!isHydrationOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsHydrationOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isHydrationOpen]);

  // 1. Initial Authentication & Systems Loader (with fast bypass)
  if (loading && !bypassLoading) {
    return (
      <div className="min-h-screen bg-canvas text-ink flex flex-col items-center justify-center p-6 text-center select-none">
        <PraxisLogo size="lg" variant="hero" className="animate-pulse" />
        <span className="font-mono text-xs uppercase tracking-[0.28em] text-muted mt-6 animate-pulse">
          Loading PRAXIS FITNESS...
        </span>

        {showDirectEntry && (
          <button
            onClick={() => setBypassLoading(true)}
            className="mt-6 min-h-[44px] px-4 py-2.5 rounded-xl bg-surface border border-ctrl text-xs font-mono text-gold-text hover:text-ink hover:border-gold shadow-sm transition-all animate-in fade-in active:scale-95 cursor-pointer"
          >
            Continue Offline →
          </button>
        )}
      </div>
    );
  }

  // 2. Sign In / Create Account Opener on first app launch
  if (!user && !guestDismissed) {
    return (
      <AuthOpenerScreen
        onSuccess={() => {
          localStorage.setItem('praxis_guest_dismissed', 'true');
          setGuestDismissed(true);
          setActiveTab('home');
        }}
        onContinueAsGuest={() => {
          localStorage.setItem('praxis_guest_dismissed', 'true');
          setGuestDismissed(true);
          setActiveTab('home');
        }}
      />
    );
  }

  const renderActiveView = () => {
    switch (activeTab) {
      case 'home':
        return <DashboardView />;
      case 'workout':
        return <WorkoutRunner />;
      case 'splits':
        return <SplitsManagerView />;
      case 'sbd':
        return <SBDDashboardView />;
      case 'walking':
        return <WalkingView />;
      case 'coach':
        return <AiCoachView />;
      case 'community':
        return <CommunityView />;
      case 'matrix':
        return <StrengthMatrix />;
      case 'ledger':
        return <ProgressLedger />;
      case 'library':
        return <ExerciseLibrary />;
      case 'physique':
        return <PhysiqueNutrition />;
      case 'anatomy':
        return <AnatomyHeatmap />;
      case 'photos':
        return <PhotoVault />;
      case 'quests':
        return <QuestsView />;
      case 'settings':
        return <SettingsModal />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-canvas text-ink font-sans antialiased flex flex-col justify-between relative selection:bg-gold/30 selection:text-ink">
      {isDemoMode && (
        <div
          role="status"
          className="sticky top-0 z-40 w-full bg-gold text-gold-ink border-b border-gold-deep/30 px-4 py-2 flex items-center justify-between gap-3 text-xs font-mono shadow-sm"
        >
          <span className="font-bold uppercase tracking-wide truncate">
            Demo Mode Active · Sample data only (personal logs untouched)
          </span>
          <button
            type="button"
            onClick={exitDemoMode}
            className="px-3 py-1 rounded-lg bg-cta text-cta-ink font-bold uppercase tracking-wider shrink-0 hover:bg-cta-hover transition-colors"
          >
            Exit Demo
          </button>
        </div>
      )}

      {/* Active Screen View */}
      <main className="flex-1 w-full min-w-0 flex flex-col">
        <Suspense fallback={<ViewLoadingFallback />}>
          {renderActiveView()}
        </Suspense>
      </main>

      {/* Global Navigation: Floating Command Dock */}
      <CommandDock />

      {/* Central Command Sheet Modal Drawer */}
      <CommandSheet />

      {/* Personalized Login Welcome Modal (suppressed while tutorial overlay is active) */}
      <WelcomeMessageModal
        data={isTutorialOpen ? null : welcomeToast}
        onClose={dismissWelcomeToast}
        onExploreCommunity={() => setActiveTab('community')}
      />

      {/* Interactive App Tutorial & Feature Guide Modal */}
      <AppTutorialModal
        isOpen={isTutorialOpen}
        initialFullGuide={tutorialFullGuide}
        onClose={() => {
          setIsTutorialOpen(false);
          setTutorialFullGuide(false);
          if (welcomeToast?.loginCount === 1) {
            dismissWelcomeToast();
          }
        }}
        onNavigateTab={(tab) => {
          setActiveTab(tab as any);
        }}
      />

      {/* Global Hydration Protocol Modal */}
      {isHydrationOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-md animate-in fade-in"
          onClick={() => setIsHydrationOpen(false)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg">
            <HydrationTracker onClose={() => setIsHydrationOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <FitnessProvider>
          <AppContent />
        </FitnessProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
