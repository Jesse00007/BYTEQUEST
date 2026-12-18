import React from 'react';
import { Home, Dumbbell, TrendingUp, Compass } from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { ActiveTab } from '../../types';
import { PraxisLogo } from '../common/PraxisLogo';

export const CommandDock: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    commandSheetOpen,
    setCommandSheetOpen,
    activeWorkoutSession,
  } = useFitness();

  // Minimize dock into unobtrusive focus mode while actively logging a workout
  const isWorkoutFocusMode = activeTab === 'workout' && Boolean(activeWorkoutSession);

  if (isWorkoutFocusMode) {
    return null;
  }

  const isHomeActive = activeTab === 'home' && !commandSheetOpen;
  const isTrainActive =
    ['workout', 'splits', 'sbd'].includes(activeTab) && !commandSheetOpen;
  const isProgressActive =
    ['ledger', 'matrix', 'anatomy', 'quests'].includes(activeTab) && !commandSheetOpen;
  const isExploreActive =
    ['library', 'coach', 'physique', 'walking'].includes(activeTab) && !commandSheetOpen;
  const isMoreActive =
    commandSheetOpen || ['community', 'photos', 'settings'].includes(activeTab);

  const navItems: {
    id: string;
    tab: ActiveTab;
    icon: React.FC<{ className?: string }>;
    label: string;
    isActive: boolean;
  }[] = [
    { id: 'home', tab: 'home', icon: Home, label: 'Home', isActive: isHomeActive },
    { id: 'train', tab: 'workout', icon: Dumbbell, label: 'Train', isActive: isTrainActive },
    { id: 'progress', tab: 'ledger', icon: TrendingUp, label: 'Progress', isActive: isProgressActive },
    { id: 'explore', tab: 'library', icon: Compass, label: 'Explore', isActive: isExploreActive },
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-40 bg-surface/95 backdrop-blur-md rounded-full px-1.5 sm:px-3 py-1.5 border border-ctrl shadow-xl shadow-black/10 dark:shadow-black/50 flex items-center gap-0.5 sm:gap-1.5 w-max max-w-[calc(100vw-12px)] overflow-hidden"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setCommandSheetOpen(false);
              setActiveTab(item.tab);
            }}
            aria-current={item.isActive ? 'page' : undefined}
            className={`shrink-0 min-h-[48px] min-w-[46px] sm:min-w-[64px] flex flex-col items-center justify-center rounded-full px-2 sm:px-3.5 transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
              item.isActive
                ? 'bg-cta text-cta-ink font-bold shadow-md'
                : 'text-ink-2 hover:text-ink hover:bg-linen'
            }`}
            title={item.label}
          >
            <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${item.isActive ? 'text-cta-accent' : ''}`} />
            <span className="text-[10px] sm:text-[11px] font-sans font-semibold tracking-tight mt-0.5 leading-none whitespace-nowrap">
              {item.label}
            </span>
            {item.isActive && (
              <span
                aria-hidden="true"
                className="w-3.5 h-0.5 rounded-full bg-cta-accent mt-0.5"
              />
            )}
          </button>
        );
      })}

      {/* More / All Features Directory */}
      <button
        type="button"
        onClick={() => setCommandSheetOpen(!commandSheetOpen)}
        aria-expanded={commandSheetOpen}
        aria-label="Open All Features Directory"
        className={`shrink-0 min-h-[48px] min-w-[46px] sm:min-w-[64px] flex flex-col items-center justify-center rounded-full px-2 sm:px-3.5 transition-all duration-150 active:scale-95 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
          isMoreActive
            ? 'bg-gold/20 border-gold text-ink font-bold shadow-sm'
            : 'bg-canvas hover:bg-linen border-gold/40 text-ink-2 hover:text-ink'
        }`}
        title="More features"
      >
        <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center">
          <PraxisLogo size="xs" variant="mark" />
        </div>
        <span className="text-[10px] sm:text-[11px] font-sans font-semibold tracking-tight mt-0.5 leading-none whitespace-nowrap">
          More
        </span>
        {isMoreActive && (
          <span aria-hidden="true" className="w-3.5 h-0.5 rounded-full bg-gold mt-0.5" />
        )}
      </button>
    </nav>
  );
};
