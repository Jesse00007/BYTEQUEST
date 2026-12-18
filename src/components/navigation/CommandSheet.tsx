import React, { useState, useMemo, useEffect } from 'react';
import {
  Gauge,
  History,
  BookOpen,
  PieChart,
  Trophy,
  Layers,
  Camera,
  Settings,
  X,
  Users,
  Footprints,
  Droplets,
  TrendingUp,
  Dumbbell,
  Sparkles,
  Search,
  HelpCircle,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { ActiveTab } from '../../types';
import { PraxisLogo } from '../common/PraxisLogo';
import { ThemeModeSwitcher } from '../common/ThemeModeSwitcher';
import { useBackHandler } from '../../utils/backNavigation';

interface ToolItem {
  id: ActiveTab | 'hydration' | 'tutorial';
  title: string;
  description: string;
  keywords: string;
  icon: React.FC<{ className?: string }>;
  accentColor: string;
}

interface ToolCategory {
  label: string;
  items: ToolItem[];
}

export const CommandSheet: React.FC = () => {
  const { activeTab, commandSheetOpen, setCommandSheetOpen, setActiveTab } = useFitness();
  const [searchQuery, setSearchQuery] = useState('');

  const categories: ToolCategory[] = useMemo(
    () => [
      {
        label: 'Training',
        items: [
          {
            id: 'workout',
            title: 'Start Workout',
            description: 'Active session runner & set logger',
            keywords: 'train workout start session log reps failure',
            icon: Dumbbell,
            accentColor: 'text-gold-text border-gold/40 bg-gold/15',
          },
          {
            id: 'splits',
            title: 'Training Splits',
            description: 'Programmes, rotations & custom splits',
            keywords: 'splits routine program mentzer schedule',
            icon: Layers,
            accentColor: 'text-gold-text border-gold/40 bg-gold/15',
          },
          {
            id: 'sbd',
            title: 'SBD Strength Engine',
            description: '4-week progression waves & cluster sets',
            keywords: 'squat bench deadlift strength wave sbd cluster',
            icon: TrendingUp,
            accentColor: 'text-gold-text border-gold/40 bg-gold/15',
          },
        ],
      },
      {
        label: 'Progress & Performance',
        items: [
          {
            id: 'ledger',
            title: 'Training History',
            description: 'Past sessions, trends & overload logs',
            keywords: 'history ledger workouts logs trends',
            icon: History,
            accentColor: 'text-info border-info-border bg-info-soft',
          },
          {
            id: 'matrix',
            title: 'Strength & 1RM',
            description: 'Estimated maxes & target weights',
            keywords: 'strength 1rm matrix targets percentages',
            icon: Gauge,
            accentColor: 'text-gold-text border-gold/40 bg-gold/15',
          },
          {
            id: 'anatomy',
            title: 'Muscle Recovery',
            description: 'Front & back muscle exposure map',
            keywords: 'anatomy muscles recovery heatmap',
            icon: Layers,
            accentColor: 'text-ok border-ok-border bg-ok-soft',
          },
          {
            id: 'quests',
            title: 'Achievements',
            description: 'Milestones, trophies & ranks',
            keywords: 'achievements quests trophies xp rank',
            icon: Trophy,
            accentColor: 'text-gold-text border-gold/40 bg-gold/15',
          },
        ],
      },
      {
        label: 'Explore',
        items: [
          {
            id: 'library',
            title: 'Exercise Library',
            description: 'Movement guide, equipment & cadence',
            keywords: 'exercises library movements form cadence core 30',
            icon: BookOpen,
            accentColor: 'text-gold-text border-gold/40 bg-gold/15',
          },
          {
            id: 'coach',
            title: 'AI Coach',
            description: 'Ask questions about training & form',
            keywords: 'ai coach chat help analyst questions',
            icon: Sparkles,
            accentColor: 'text-gold-text border-gold/40 bg-gold/15',
          },
          {
            id: 'physique',
            title: 'Nutrition',
            description: 'Calories, macros, meal scanner & weight',
            keywords: 'nutrition macros calories food scanner weight physique',
            icon: PieChart,
            accentColor: 'text-ok border-ok-border bg-ok-soft',
          },
          {
            id: 'hydration',
            title: 'Hydration',
            description: 'Daily water intake tracker',
            keywords: 'water hydration drink fluids',
            icon: Droplets,
            accentColor: 'text-info border-info-border bg-info-soft',
          },
          {
            id: 'walking',
            title: 'Active Recovery',
            description: 'Rest-day steps, walks & distance',
            keywords: 'walking steps cardio recovery',
            icon: Footprints,
            accentColor: 'text-info border-info-border bg-info-soft',
          },
        ],
      },
      {
        label: 'Community & Account',
        items: [
          {
            id: 'community',
            title: 'Community',
            description: 'Shared logs, PRs & discussions',
            keywords: 'community social collective prs friends',
            icon: Users,
            accentColor: 'text-gold-text border-gold/40 bg-gold/15',
          },
          {
            id: 'photos',
            title: 'Photo Vault',
            description: 'Progress photos & comparison view',
            keywords: 'photos progress pictures vault physique',
            icon: Camera,
            accentColor: 'text-info border-info-border bg-info-soft',
          },
          {
            id: 'settings',
            title: 'Settings',
            description: 'Theme, recovery days, backups & account',
            keywords: 'settings preferences theme backup security reset',
            icon: Settings,
            accentColor: 'text-ink-2 border-ctrl bg-linen',
          },
          {
            id: 'tutorial',
            title: 'App Guide & Help',
            description: 'Quick overview & full feature walkthrough',
            keywords: 'help tutorial guide walkthrough onboarding',
            icon: HelpCircle,
            accentColor: 'text-gold-text border-gold/40 bg-gold/15',
          },
        ],
      },
    ],
    []
  );

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories
      .map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            item.keywords.toLowerCase().includes(q)
        ),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [categories, searchQuery]);

  useEffect(() => {
    if (!commandSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCommandSheetOpen(false);
        setSearchQuery('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandSheetOpen, setCommandSheetOpen]);

  useBackHandler(commandSheetOpen, () => {
    setCommandSheetOpen(false);
    setSearchQuery('');
  });

  if (!commandSheetOpen) return null;

  const handleClose = () => {
    setCommandSheetOpen(false);
    setSearchQuery('');
  };

  const handleSelectTool = (id: ToolItem['id']) => {
    if (id === 'hydration') {
      handleClose();
      window.dispatchEvent(new CustomEvent('open-praxis-hydration'));
      return;
    }
    if (id === 'tutorial') {
      handleClose();
      window.dispatchEvent(new CustomEvent('open-praxis-tutorial', { detail: { reset: false, fullGuide: true } }));
      return;
    }
    setActiveTab(id);
    handleClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="All Features Directory"
      className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm flex flex-col justify-end transition-opacity duration-200 animate-in fade-in"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-2xl mx-auto bg-canvas border-t border-ctrl rounded-t-3xl p-4 sm:p-6 shadow-2xl overflow-y-auto max-h-[88vh] no-scrollbar animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Grab Handle */}
        <div className="w-12 h-1.5 bg-ctrl rounded-full mx-auto mb-3.5" />

        {/* Sheet Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-line mb-3.5 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <PraxisLogo size="sm" variant="mark" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display font-black text-xl uppercase tracking-wider text-ink">
                  PRAXIS <span className="text-gold-text">DIRECTORY</span>
                </span>
              </div>
              <p className="text-xs text-muted font-sans truncate">
                All training, tracking, and account tools
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-2 hover:text-ink bg-linen hover:bg-track active:scale-95 transition-all shrink-0"
            aria-label="Close directory"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Input */}
        <div className="relative mb-4">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search features..."
            className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-surface border border-ctrl text-sm text-ink placeholder-muted focus:outline-none focus:border-gold"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted hover:text-ink"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Display Mode Bar */}
        <div className="flex items-center justify-between gap-3 mb-5 px-1">
          <span className="text-xs font-mono uppercase tracking-wider text-muted font-semibold">
            Display Mode
          </span>
          <ThemeModeSwitcher variant="segmented" />
        </div>

        {/* Categorized Grid */}
        {filteredCategories.length === 0 ? (
          <div className="py-10 text-center space-y-3 bg-surface border border-line rounded-2xl p-6 mb-4">
            <p className="text-sm text-ink-2 font-sans">
              No features match &ldquo;{searchQuery}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-4 py-2 rounded-xl bg-linen hover:bg-track border border-ctrl text-xs font-mono font-semibold text-ink"
            >
              Clear Search
            </button>
          </div>
        ) : (
          <div className="space-y-6 pb-6">
            {filteredCategories.map((category) => (
              <div key={category.label} className="space-y-2.5">
                <h2 className="text-xs font-mono uppercase tracking-widest text-muted font-bold px-1">
                  {category.label}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {category.items.map((tool) => {
                    const Icon = tool.icon;
                    const isCurrent = activeTab === tool.id;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => handleSelectTool(tool.id)}
                        className={`flex items-center gap-3.5 p-3.5 rounded-2xl border shadow-sm active:scale-[0.98] transition-all text-left group min-h-[64px] ${
                          isCurrent
                            ? 'bg-surface border-gold ring-1 ring-gold/40'
                            : 'bg-surface border-line hover:border-gold'
                        }`}
                      >
                        <div
                          className={`p-2.5 rounded-xl border shrink-0 ${tool.accentColor} transition-transform group-hover:scale-105`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-lg uppercase tracking-tight text-ink font-bold group-hover:text-gold-text transition-colors truncate">
                              {tool.title}
                            </span>
                            {isCurrent && (
                              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-gold/15 text-gold-text font-bold shrink-0">
                                Active
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-sans text-muted block truncate">
                            {tool.description}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
