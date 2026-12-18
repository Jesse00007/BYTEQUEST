import React, { useState, useEffect } from 'react';
import {
  X,
  ChevronRight,
  ChevronLeft,
  Flame,
  Activity,
  Dumbbell,
  Award,
  Layers,
  Sparkles,
  BookOpen,
  Camera,
  History,
  Settings,
  PieChart,
  TrendingUp,
} from 'lucide-react';
import { PraxisLogo } from '../common/PraxisLogo';
import { useBackHandler } from '../../utils/backNavigation';

interface AppTutorialModalProps {
  isOpen: boolean;
  initialFullGuide?: boolean;
  onClose: () => void;
  onNavigateTab?: (tab: string) => void;
}

interface QuickStep {
  title: string;
  description: string;
  icon: React.ReactNode;
  highlights: string[];
}

interface GuideModule {
  id: number;
  category: 'Training' | 'Tracking & Analytics' | 'Nutrition & Recovery' | 'System & Account';
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  content: string;
  highlights: { title: string; desc: string }[];
  targetTab: string;
  actionText: string;
}

export const AppTutorialModal: React.FC<AppTutorialModalProps> = ({
  isOpen,
  initialFullGuide = false,
  onClose,
  onNavigateTab,
}) => {
  const [viewMode, setViewMode] = useState<'quick' | 'guide'>(initialFullGuide ? 'guide' : 'quick');
  const [quickStepIndex, setQuickStepIndex] = useState(0);
  const [selectedGuideIndex, setSelectedGuideIndex] = useState<number>(0);

  useEffect(() => {
    if (isOpen) {
      setViewMode(initialFullGuide ? 'guide' : 'quick');
      const savedIndex = localStorage.getItem('praxis_tutorial_step');
      if (savedIndex) {
        const parsed = parseInt(savedIndex, 10);
        if (!isNaN(parsed) && parsed >= 0 && parsed < 3) {
          setQuickStepIndex(parsed);
        } else {
          setQuickStepIndex(0);
        }
      } else {
        setQuickStepIndex(0);
      }
    }
  }, [isOpen, initialFullGuide]);

  const handleFinish = () => {
    localStorage.setItem('praxis_tutorial_completed', 'true');
    localStorage.removeItem('praxis_tutorial_step');
    onClose();
  };

  useBackHandler(isOpen, handleFinish);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleFinish();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const quickSteps: QuickStep[] = [
    {
      title: '1. Train with Focus',
      description:
        'Follow your scheduled split or Heavy Duty routine with a clean, distraction-free workout logger.',
      icon: <Dumbbell className="w-7 h-7 text-gold-text" />,
      highlights: [
        'One-tap workout start or resume from your Home screen',
        'Large weight and rep controls built for mid-workout use',
        'Built-in rest timer, tempo cues, and form instructions',
      ],
    },
    {
      title: '2. Track Every Session',
      description:
        'Log working sets, body weight, meals, hydration, and active recovery walks in one place.',
      icon: <TrendingUp className="w-7 h-7 text-ok" />,
      highlights: [
        'Automatic comparison against your previous session for every exercise',
        'Configurable recovery interval counter between workouts',
        'Searchable 130+ exercise library with equipment filters & favourites',
      ],
    },
    {
      title: '3. Improve Over Time',
      description:
        'See real progression trends, 1RM estimates, muscle exposure maps, and milestones as you train.',
      icon: <Award className="w-7 h-7 text-info" />,
      highlights: [
        'Training History & Strength Matrix computed from your logged sets',
        'Optional AI Coach, Food Scanner & Progress Photo comparisons',
        'Export JSON backups anytime or sync via Google Sign-In',
      ],
    },
  ];

  const fullGuideModules: GuideModule[] = [
    {
      id: 1,
      category: 'Training',
      title: 'Home & Recovery Interval',
      subtitle: 'Today’s Workout & Rest Tracking',
      icon: <Activity className="w-5 h-5 text-gold-text" />,
      content:
        'Your Home screen highlights today’s scheduled workout (or resumes an active session) and tracks elapsed time against your configured recovery interval.',
      highlights: [
        {
          title: 'Configurable Rest Window',
          desc: 'Set your preferred rest days (0–14 days) in Settings or from Home based on your split and schedule.',
        },
        {
          title: 'Active Workout Resume',
          desc: 'In-progress workouts stay saved automatically so you never lose logged sets.',
        },
      ],
      targetTab: 'home',
      actionText: 'Go to Home',
    },
    {
      id: 2,
      category: 'Training',
      title: 'Training Splits & Programmes',
      subtitle: 'Heavy Duty 4-Day Rotation & Custom Splits',
      icon: <Layers className="w-5 h-5 text-gold-text" />,
      content:
        'Use Mentzer’s 4-day Ideal Routine or choose from hypertrophy, powerbuilding, and full-body splits—or build your own custom programme.',
      highlights: [
        {
          title: 'Automatic Day Rotation',
          desc: 'Completing a scheduled session automatically advances your rotation to the next day.',
        },
        {
          title: 'Custom Split Builder',
          desc: 'Create, reorder, and edit exercises without overwriting built-in programmes.',
        },
      ],
      targetTab: 'splits',
      actionText: 'Open Training Splits',
    },
    {
      id: 3,
      category: 'Training',
      title: 'Workout Runner & Logging',
      subtitle: 'Simple Controls + Optional Advanced Protocols',
      icon: <Dumbbell className="w-5 h-5 text-ok" />,
      content:
        'Designed for fast logging in the gym: adjust weight and reps with large steppers, check instructions inline, and confirm set effort.',
      highlights: [
        {
          title: 'Effort Verification',
          desc: 'Tag sets as Reached Failure (0 RIR) or Submaximal so progression trends stay accurate.',
        },
        {
          title: 'Expandable Advanced Details',
          desc: 'Access + Add Working Set, warmups, RIR, RPE, tempo, Cluster Protocols, and Plate Calculator when needed.',
        },
      ],
      targetTab: 'workout',
      actionText: 'Open Workout Screen',
    },
    {
      id: 4,
      category: 'Training',
      title: 'Exercise Library',
      subtitle: 'Searchable Movements, Equipment & Cadence',
      icon: <BookOpen className="w-5 h-5 text-info" />,
      content:
        'Browse 130+ exercises filtered by muscle group, equipment type, or your saved favourites, complete with coaching cues and common mistakes.',
      highlights: [
        {
          title: '4-0-2-0 Controlled Cadence',
          desc: '4 seconds lowering under control, 0s bottom pause, 2 seconds controlled lift.',
        },
        {
          title: 'Favourites & Instant Search',
          desc: 'Star go-to movements for quick filtering anytime.',
        },
      ],
      targetTab: 'library',
      actionText: 'Browse Exercises',
    },
    {
      id: 5,
      category: 'Training',
      title: 'Intensity Techniques & SBD Waves',
      subtitle: 'Rest-Pause, Negatives & 4-Week Progression',
      icon: <Flame className="w-5 h-5 text-danger" />,
      content:
        'Log specialised Heavy Duty techniques (Rest-Pause, Pre-Exhaustion, Negative-Only, Static Hold, Forced Reps) or enable the 4-week SBD Strength Engine.',
      highlights: [
        {
          title: 'SBD 4-Week Engine',
          desc: 'Wave periodisation for Squat, Bench, and Deadlift with Cluster, CAT, and Reload weeks.',
        },
        {
          title: 'Recovery Advisories',
          desc: 'Optional early-session prompt lets you log a note if training before your target rest day.',
        },
      ],
      targetTab: 'sbd',
      actionText: 'Open SBD Engine',
    },
    {
      id: 6,
      category: 'Tracking & Analytics',
      title: 'Training History',
      subtitle: 'Session Logs & Overload Comparisons',
      icon: <History className="w-5 h-5 text-gold-text" />,
      content:
        'Inspect every recorded session, filter by exercise or muscle group, and view trends for weight, reps, estimated 1RM, and tonnage.',
      highlights: [
        {
          title: 'Session-by-Session Verdicts',
          desc: 'See clear indicators where weight or reps improved compared to your previous log.',
        },
        {
          title: 'Strength & 1RM Matrix',
          desc: 'Check estimated 1RMs and target weights in Strength & 1RM.',
        },
      ],
      targetTab: 'ledger',
      actionText: 'Open Training History',
    },
    {
      id: 7,
      category: 'Tracking & Analytics',
      title: 'Muscle Recovery Map',
      subtitle: 'Front & Back Muscle Exposure Heatmap',
      icon: <Layers className="w-5 h-5 text-ok" />,
      content:
        'Interactive front and back anatomical view highlighting trained muscles across 7, 30, or 90 days based on your actual workout logs.',
      highlights: [
        {
          title: 'Direct Set Volume',
          desc: 'Tap any muscle group to review recent exercises and training balance.',
        },
        {
          title: 'Strength & 1RM Calibration',
          desc: 'Compare relative lift targets in the Strength & 1RM view.',
        },
      ],
      targetTab: 'anatomy',
      actionText: 'View Muscle Recovery',
    },
    {
      id: 8,
      category: 'Tracking & Analytics',
      title: 'Achievements & Milestones',
      subtitle: 'Ranks, Trophies & Progress Badges',
      icon: <Award className="w-5 h-5 text-gold-text" />,
      content:
        'Earn XP and unlock badges as you record real sessions, complete challenges, and achieve progressive overload milestones.',
      highlights: [
        {
          title: '40+ Technical Milestones',
          desc: 'Tracks verified sets, logged workouts, active recovery walks, and consistency.',
        },
      ],
      targetTab: 'quests',
      actionText: 'Open Achievements',
    },
    {
      id: 9,
      category: 'Nutrition & Recovery',
      title: 'Active Recovery & Walking',
      subtitle: 'Steps, Distance & Rest-Day Movement',
      icon: <Activity className="w-5 h-5 text-info" />,
      content:
        'Log low-intensity walks and weighted vest sessions on rest days to stay active without interfering with strength recovery.',
      highlights: [
        {
          title: 'Daily Step Goal',
          desc: 'Track steps, distance, and duration across the week.',
        },
      ],
      targetTab: 'walking',
      actionText: 'Open Active Recovery',
    },
    {
      id: 10,
      category: 'Nutrition & Recovery',
      title: 'Nutrition & AI Meal Scanner',
      subtitle: 'Calories, Macros, Bodyweight & Hydration',
      icon: <PieChart className="w-5 h-5 text-gold-text" />,
      content:
        'Log daily calories and macros manually or upload/snap a meal photo for editable AI food item breakdown, alongside bodyweight and hydration tracking.',
      highlights: [
        {
          title: 'Editable Food Breakdown',
          desc: 'Review and adjust detected ingredients and portions before saving.',
        },
      ],
      targetTab: 'physique',
      actionText: 'Open Nutrition',
    },
    {
      id: 11,
      category: 'Nutrition & Recovery',
      title: 'Progress Photos & AI Coach',
      subtitle: 'Standardised Poses & Coaching Chat',
      icon: <Camera className="w-5 h-5 text-info" />,
      content:
        'Organise progress photos by standardised pose, compare any two photos side-by-side, or ask the AI Coach questions grounded in your training logs.',
      highlights: [
        {
          title: 'Side-by-Side Photo Vault',
          desc: 'Compare timestamps and bodyweights cleanly in Photo Vault.',
        },
        {
          title: 'Context-Aware AI Coach',
          desc: 'Ask about form, programming, or stalls using your recent history.',
        },
      ],
      targetTab: 'photos',
      actionText: 'Open Photo Vault',
    },
    {
      id: 12,
      category: 'System & Account',
      title: 'Settings, Backups & PWA Install',
      subtitle: 'Themes, JSON Export & Home Screen App',
      icon: <Settings className="w-5 h-5 text-ink-2" />,
      content:
        'Switch between Light, Dark, and Easy-Eye themes, change kg/lbs units, export/import JSON backups, link Google/Passkey sign-in, or install as a mobile PWA.',
      highlights: [
        {
          title: 'Full Backup Portability',
          desc: 'Export your complete data file anytime for safekeeping.',
        },
        {
          title: 'Home Screen Installation',
          desc: 'Install as a standalone mobile web app on iOS or Android.',
        },
      ],
      targetTab: 'settings',
      actionText: 'Open Settings',
    },
  ];

  const categories = [
    'Training',
    'Tracking & Analytics',
    'Nutrition & Recovery',
    'System & Account',
  ] as const;

  const activeQuick = quickSteps[quickStepIndex];
  const activeGuide = fullGuideModules[selectedGuideIndex] || fullGuideModules[0];

  const handleNextQuick = () => {
    if (quickStepIndex < quickSteps.length - 1) {
      const next = quickStepIndex + 1;
      setQuickStepIndex(next);
      localStorage.setItem('praxis_tutorial_step', String(next));
    } else {
      handleFinish();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome and App Guide"
      className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex flex-col justify-end transition-opacity duration-200 animate-in fade-in"
      onClick={handleFinish}
    >
      <div
        className="w-full max-w-xl mx-auto bg-canvas border-t border-line rounded-t-3xl p-5 sm:p-6 shadow-2xl overflow-y-auto max-h-[90vh] no-scrollbar animate-in slide-in-from-bottom duration-200 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 bg-ctrl rounded-full mx-auto" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-line gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <PraxisLogo size="xs" variant="full" />
            <div className="inline-flex rounded-xl bg-surface border border-ctrl p-0.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setViewMode('quick')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  viewMode === 'quick' ? 'bg-cta text-cta-ink font-bold' : 'text-ink-2 hover:text-ink'
                }`}
              >
                Quick Start
              </button>
              <button
                type="button"
                onClick={() => setViewMode('guide')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  viewMode === 'guide' ? 'bg-cta text-cta-ink font-bold' : 'text-ink-2 hover:text-ink'
                }`}
              >
                Full Guide (12)
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleFinish}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-ink-2 hover:text-ink bg-linen border border-ctrl shrink-0"
            aria-label="Close guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {viewMode === 'quick' ? (
          /* 3-STEP CONCISE ONBOARDING */
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-mono text-gold-text font-semibold">
              <span>Step {quickStepIndex + 1} of {quickSteps.length}</span>
              <button
                type="button"
                onClick={() => setViewMode('guide')}
                className="underline hover:text-ink"
              >
                View Full 12-Part Guide →
              </button>
            </div>

            <div className="p-5 rounded-3xl bg-surface border border-line shadow-sm space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="p-3 rounded-2xl bg-canvas border border-ctrl shrink-0">
                  {activeQuick.icon}
                </div>
                <div>
                  <h2 className="font-display text-2xl uppercase font-black text-ink tracking-tight">
                    {activeQuick.title}
                  </h2>
                  <p className="text-sm font-sans text-ink-2 mt-1 leading-relaxed">
                    {activeQuick.description}
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-line">
                {activeQuick.highlights.map((bullet, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs font-sans text-ink">
                    <div className="w-1.5 h-1.5 rounded-full bg-gold mt-1.5 shrink-0" />
                    <span>{bullet}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Progress Dots */}
            <div className="flex items-center justify-center gap-2 pt-1">
              {quickSteps.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setQuickStepIndex(idx);
                    localStorage.setItem('praxis_tutorial_step', String(idx));
                  }}
                  aria-label={`Step ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === quickStepIndex
                      ? 'w-7 bg-gold'
                      : idx < quickStepIndex
                      ? 'w-2.5 bg-gold/45'
                      : 'w-2.5 bg-ctrl'
                  }`}
                />
              ))}
            </div>

            {/* Navigation Buttons */}
            <div className="flex items-center justify-between pt-2 border-t border-line gap-2">
              <button
                type="button"
                onClick={handleFinish}
                className="min-h-[44px] px-3 text-xs font-mono text-muted hover:text-ink"
              >
                Skip
              </button>

              <div className="flex items-center gap-2">
                {quickStepIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuickStepIndex((i) => Math.max(0, i - 1))}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-linen hover:bg-track text-ink-2 border border-ctrl font-mono text-xs font-semibold flex items-center gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleNextQuick}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <span>{quickStepIndex === quickSteps.length - 1 ? 'Start Exploring' : 'Continue'}</span>
                  <ChevronRight className="w-4 h-4 text-cta-accent" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ORGANISED 12-PART FEATURE GUIDE */
          <div className="space-y-4">
            {/* Category-Grouped Selector Pills */}
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {categories.map((cat) => {
                const items = fullGuideModules.filter((m) => m.category === cat);
                return (
                  <div key={cat} className="space-y-1">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-muted font-bold block px-1">
                      {cat}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {items.map((mod) => {
                        const modIdx = fullGuideModules.findIndex((m) => m.id === mod.id);
                        const isSelected = modIdx === selectedGuideIndex;
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => setSelectedGuideIndex(modIdx)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono transition-all border ${
                              isSelected
                                ? 'bg-cta text-cta-ink border-cta font-bold'
                                : 'bg-surface text-ink-2 border-ctrl hover:border-gold hover:text-ink'
                            }`}
                          >
                            {mod.id}. {mod.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Guide Card */}
            <div className="p-4 sm:p-5 rounded-3xl bg-surface border border-line shadow-sm space-y-3">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-2xl bg-canvas border border-ctrl shrink-0">
                  {activeGuide.icon}
                </div>
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-gold-text font-bold block">
                    {activeGuide.category} · {activeGuide.id} of 12
                  </span>
                  <h2 className="font-display text-xl uppercase font-bold text-ink">
                    {activeGuide.title}
                  </h2>
                  <p className="text-xs font-mono text-muted">{activeGuide.subtitle}</p>
                </div>
              </div>

              <p className="text-xs text-ink-2 leading-relaxed font-sans">{activeGuide.content}</p>

              <div className="space-y-2">
                {activeGuide.highlights.map((h, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-canvas border border-ctrl flex items-start gap-2.5"
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-gold mt-1.5 shrink-0" />
                    <div>
                      <span className="text-xs font-semibold text-ink block">{h.title}</span>
                      <span className="text-xs font-sans text-muted block mt-0.5">{h.desc}</span>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (onNavigateTab) onNavigateTab(activeGuide.targetTab);
                  handleFinish();
                }}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-linen hover:bg-track border border-ctrl text-xs font-mono font-bold text-gold-text flex items-center justify-center gap-1.5 transition-all"
              >
                <span>{activeGuide.actionText}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-line">
              <button
                type="button"
                onClick={() =>
                  setSelectedGuideIndex((i) => (i > 0 ? i - 1 : fullGuideModules.length - 1))
                }
                className="min-h-[42px] px-3 py-2 rounded-xl bg-surface border border-ctrl text-xs font-mono text-ink-2 hover:text-ink flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <button
                type="button"
                onClick={handleFinish}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-cta text-cta-ink text-xs font-mono font-bold uppercase"
              >
                Done
              </button>
              <button
                type="button"
                onClick={() =>
                  setSelectedGuideIndex((i) => (i < fullGuideModules.length - 1 ? i + 1 : 0))
                }
                className="min-h-[42px] px-3 py-2 rounded-xl bg-surface border border-ctrl text-xs font-mono text-ink-2 hover:text-ink flex items-center gap-1"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
