import React, { useState, useMemo, useEffect } from 'react';
import {
  ShieldCheck,
  Flame,
  ChevronDown,
  CheckCircle2,
  Settings,
  HelpCircle,
  Users,
  LogIn,
  TrendingUp,
  Award,
  ArrowRight,
  Play,
  BookOpen,
  History,
  PieChart,
  Dumbbell,
  Layers,
  Activity,
  PlusCircle,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { useAuth } from '../../context/AuthContext';
import { MENTZER_QUOTES } from '../../data/trainingQuotes';
import { PraxisLogo } from '../common/PraxisLogo';
import { HydrationTracker } from '../hydration/HydrationTracker';
import { MobileAppBanner } from '../common/MobileAppBanner';
import { ThemeModeSwitcher } from '../common/ThemeModeSwitcher';
import { RecoveryWindowModal } from '../modals/RecoveryWindowModal';
import { SBD_LIFT_LABELS, SBD_PHASE_BY_WEEK, getSbdLiftsForSplitDay, getEffectiveReference } from '../../utils/sbdEngine';
import { buildExercisePrescriptionSnapshot } from '../../utils/prescriptionWeight';
import { computeAllMuscleExposure, formatHoursUntilAvailable } from '../../utils/recoveryEngine';
import { kgToDisplayWeight } from '../../utils/units';
import { useBackHandler } from '../../utils/backNavigation';

export const DashboardView: React.FC = () => {
  const {
    profile,
    sessions,
    activeWorkoutSession,
    daysResting,
    restDaysTarget,
    isSystemPrimed,
    dayMuscleReadiness,
    muscleGroupRecovery,
    restDisciplinePercent,
    activeSplitId,
    setActiveSplitId,
    activeSplitProgram,
    splits,
    currentSplitDay,
    allExercises,
    sbdState,
    oneRepMaxes,
    setActiveTab,
    setActiveExerciseIndex,
    startActiveWorkoutSession,
  } = useFitness();

  const [quoteIndex] = useState(() => Math.floor(Math.random() * MENTZER_QUOTES.length));
  const [splitDropdownOpen, setSplitDropdownOpen] = useState(false);
  const [showAllPlannedExercises, setShowAllPlannedExercises] = useState(false);
  const [showMoreSections, setShowMoreSections] = useState(false);
  const [showAllMuscleGroups, setShowAllMuscleGroups] = useState(false);
  const [hydrationModalOpen, setHydrationModalOpen] = useState(false);
  const [recoveryModalOpen, setRecoveryModalOpen] = useState(false);
  const [showQuote, setShowQuote] = useState(false);

  useBackHandler(hydrationModalOpen, () => setHydrationModalOpen(false));

  useEffect(() => {
    if (!hydrationModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHydrationModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hydrationModalOpen]);

  const { user, traineeProfile, signInWithGoogle } = useAuth();

  const activeSplit = splits.find((s) => s.id === activeSplitId) || splits[0] || null;
  const daySbdLifts = getSbdLiftsForSplitDay(currentSplitDay, sbdState.programme);

  // Greeting
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const rawName =
    traineeProfile?.displayName ||
    user?.displayName ||
    user?.email?.split('@')[0] ||
    '';
  const firstName = rawName.trim().split(' ')[0] || '';

  const currentDateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  // Active workout progress summary (only if activeWorkoutSession exists)
  const activeSessionProgress = useMemo(() => {
    if (!activeWorkoutSession) return null;
    const completedAccessorySets = activeWorkoutSession.exercises.filter(
      (ex) => ex.sets && ex.sets.length > 0
    ).length;
    const totalAccessories = activeWorkoutSession.exercises.length;
    const sbdSetsDone = (activeWorkoutSession.sbdBlocks || []).reduce(
      (sum, b) => sum + (b.completedRepsTotal > 0 ? 1 : 0) + (b.catRecords?.length || 0),
      0
    );
    return {
      splitName: activeWorkoutSession.splitName,
      status: activeWorkoutSession.status === 'PAUSED' ? 'PAUSED' : 'ACTIVE',
      completedAccessorySets,
      totalAccessories,
      sbdSetsDone,
    };
  }, [activeWorkoutSession]);

  // Planned exercises preview with prescriptions for the selected split day
  const plannedExercisePreview = useMemo(() => {
    if (!currentSplitDay) return [];
    return (currentSplitDay.recommendedExerciseIds || []).map((id, idx) => {
      const def = allExercises.find((e) => e.id === id);
      const snap = buildExercisePrescriptionSnapshot({
        day: currentSplitDay,
        index: idx,
        exercise: def,
        exerciseId: id,
      });
      return {
        key: snap.exerciseEntryId,
        name: def?.name || id,
        sets: snap.prescribedSets,
        reps: snap.prescribedReps,
      };
    });
  }, [currentSplitDay, allExercises]);

  // Real strength benchmarks (S / B / D) — explicit "Not configured" when 0
  const strengthBenchmarks = useMemo(() => {
    const lifts = (['squat', 'bench', 'deadlift'] as const).map((lift) => {
      const cfg = sbdState.programme.lifts[lift];
      const eff = getEffectiveReference(cfg);
      const val = eff.referenceMax > 0 ? eff.referenceMax : oneRepMaxes[lift] || 0;
      return {
        key: lift,
        label: SBD_LIFT_LABELS[lift],
        displayVal: val > 0 ? kgToDisplayWeight(val, profile.unit) : null,
      };
    });
    return lifts;
  }, [sbdState.programme.lifts, oneRepMaxes, profile.unit]);

  // Muscle-specific exposure summary across 15 canonical groups
  const muscleSummary = useMemo(() => {
    const map = computeAllMuscleExposure({
      sessions,
      allExercises,
      profile,
      windowDays: 14,
    });
    const list = Object.values(map);
    const fatigued = list.filter((m) => m.status === 'FATIGUED');
    const recovering = list.filter((m) => m.status === 'RECOVERING');
    const readyOrFresh = list.filter(
      (m) => m.status === 'READY' || m.status === 'FRESH'
    );
    return {
      fatigued,
      recovering,
      readyOrFresh,
    };
  }, [sessions, allExercises, profile]);

  // Real performance snapshot from recorded sessions
  const performanceSnapshot = useMemo(() => {
    const totalSessions = sessions.length;
    const lastSession = sessions[0] || null;
    const totalPrOrProgress = sessions.reduce(
      (sum, s) => sum + s.exercises.filter((e) => e.verdict === 'PROGRESS').length,
      0
    );
    const totalSetsLogged = sessions.reduce(
      (sum, s) => sum + s.exercises.reduce((eSum, ex) => eSum + (ex.sets?.length || 0), 0),
      0
    );
    return {
      totalSessions,
      lastSession,
      totalPrOrProgress,
      totalSetsLogged,
    };
  }, [sessions]);

  // Per-muscle & ring readiness calculations
  const isDayReady = !dayMuscleReadiness.hasRestingTargetMuscles;
  const restingMuscleGroups = useMemo(
    () => muscleGroupRecovery.filter((m) => m.isResting),
    [muscleGroupRecovery]
  );
  const availableMuscleGroups = useMemo(
    () => muscleGroupRecovery.filter((m) => !m.isResting),
    [muscleGroupRecovery]
  );

  // Recovery SVG circle math
  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = useMemo(() => {
    if (sessions.length === 0 || restDaysTarget <= 0 || isDayReady) return 1;
    const minPct = dayMuscleReadiness.restingMuscles.reduce(
      (min, m) => Math.min(min, (m.estimatedRecoveryPercent ?? 0) / 100),
      1
    );
    return Math.max(0.05, Math.min(1, minPct));
  }, [sessions.length, restDaysTarget, isDayReady, dayMuscleReadiness.restingMuscles]);
  const strokeDashoffset = circumference - progressRatio * circumference;
  const remainingDays = Math.max(0, +(restDaysTarget - daysResting).toFixed(1));

  const nextWorkoutEyebrow =
    sessions.length === 0
      ? 'Baseline Session'
      : isDayReady
      ? 'Next Workout · Available'
      : `Target Muscles Resting · ${formatHoursUntilAvailable(
          dayMuscleReadiness.maxHoursUntilAvailable
        )} Left`;

  const handleOpenWorkout = () => {
    if (!activeWorkoutSession) {
      setActiveExerciseIndex(0);
    }
    setActiveTab('workout');
  };

  const handleStartExtraSession = () => {
    startActiveWorkoutSession(currentSplitDay, false, undefined, {
      isExtraUnscheduled: true,
    });
    setActiveExerciseIndex(0);
    setActiveTab('workout');
  };

  const visibleExercises = showAllPlannedExercises
    ? plannedExercisePreview
    : plannedExercisePreview.slice(0, 4);

  return (
    <div className="flex flex-col min-h-screen px-4 sm:px-6 pt-4 pb-32 max-w-5xl mx-auto w-full">
      {/* 1. Compact Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-line mb-4 gap-2">
        <PraxisLogo size="md" variant="full" showTagline={true} />
        <div className="flex items-center gap-1.5 shrink-0">
          <ThemeModeSwitcher variant="compact" />

          {user ? (
            <button
              type="button"
              onClick={() => setActiveTab('community')}
              className="min-w-[44px] min-h-[44px] p-2 rounded-xl bg-surface border border-gold/60 text-gold-text hover:border-gold shadow-sm active:scale-95 transition-all flex items-center justify-center"
              title="Community & Profile"
              aria-label="Community & Profile"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account'}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : (
                <Users className="w-4 h-4 text-gold-text" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-sans text-xs font-semibold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all whitespace-nowrap shrink-0"
              title="Sign in with Google"
            >
              <LogIn className="w-4 h-4 text-cta-accent" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent('open-praxis-tutorial', { detail: { reset: false } }))
            }
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-gold-text hover:border-gold shadow-sm active:scale-95 transition-all"
            aria-label="App Guide & Help"
            title="App Guide & Help"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink shadow-sm active:scale-95 transition-all"
            aria-label="Settings & Account"
            title="Settings & Account"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Greeting Strip */}
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div>
          <span className="text-xs font-mono text-muted block">{currentDateStr}</span>
          <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight text-ink leading-tight">
            {firstName ? `${timeGreeting}, ${firstName}` : timeGreeting}
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {user && (
            <button
              type="button"
              onClick={() => setActiveTab('community')}
              className="px-3 py-1.5 rounded-lg bg-surface border border-ctrl text-xs font-mono text-gold-text hover:border-gold transition-colors whitespace-nowrap"
            >
              Community →
            </button>
          )}
        </div>
      </div>

      {/* Dedicated Mobile App Banner */}
      <MobileAppBanner />

      {/* Main Responsive Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Primary Training Action, Strength Benchmarks & Recent Activity */}
        <div className="lg:col-span-7 space-y-5">
          {/* Primary Training Card (Active/Paused Session OR Next Workout) */}
          <section>
            {activeSessionProgress ? (
              <div className="bg-surface border-2 border-gold rounded-3xl p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-gold-text font-bold mb-1">
                      <Play className="w-3 h-3 fill-current" />
                      <span>
                        {activeSessionProgress.status === 'PAUSED'
                          ? 'Session Paused · Saved Draft'
                          : 'Session Active · In Progress'}
                      </span>
                    </span>
                    <h2 className="font-display text-2xl sm:text-3xl uppercase font-black text-ink tracking-tight">
                      {activeSessionProgress.splitName}
                    </h2>
                    <p className="text-xs font-sans text-ink-2 mt-1 tabular-nums">
                      {activeSessionProgress.completedAccessorySets} of {activeSessionProgress.totalAccessories} exercises logged
                      {activeSessionProgress.sbdSetsDone > 0
                        ? ` · ${activeSessionProgress.sbdSetsDone} SBD block set(s) saved`
                        : ''}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-gold/15 border border-gold/40 text-gold-text shrink-0">
                    <Dumbbell className="w-5 h-5" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleOpenWorkout}
                  className="w-full min-h-[52px] py-3.5 px-6 rounded-2xl bg-cta hover:bg-cta-hover active:scale-[0.98] text-cta-ink font-display text-xl sm:text-2xl uppercase tracking-wider font-extrabold shadow-md transition-all flex items-center justify-center gap-2.5"
                >
                  <Play className="w-5 h-5 text-cta-accent fill-cta-accent" />
                  <span>Resume Workout</span>
                </button>
              </div>
            ) : activeSplit ? (
              <div className="bg-surface border border-line rounded-3xl p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1 text-[11px] font-mono">
                      <span className="uppercase tracking-wider text-gold-text font-bold">
                        {nextWorkoutEyebrow}
                      </span>
                      <span className="text-muted">·</span>
                      <span className="text-muted">{activeSplitProgram.shortName}</span>
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl uppercase font-black text-ink tracking-tight leading-none">
                      {activeSplit.name}
                    </h2>
                    <p className="text-xs font-sans text-ink-2 mt-1.5">
                      {activeSplit.focus} · {plannedExercisePreview.length} exercise{plannedExercisePreview.length === 1 ? '' : 's'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('splits')}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-canvas border border-ctrl text-xs font-mono text-ink-2 hover:text-ink hover:border-gold flex items-center gap-1 shrink-0 whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5 text-gold-text" />
                    <span>Splits</span>
                  </button>
                </div>

                {/* Expandable Exercise Preview */}
                {plannedExercisePreview.length > 0 && (
                  <div className="p-3 rounded-2xl bg-canvas border border-ctrl space-y-1.5">
                    {visibleExercises.map((ex, idx) => (
                      <div
                        key={ex.key}
                        className="flex items-center justify-between gap-2 text-xs font-sans text-ink py-0.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 rounded-md bg-surface border border-ctrl text-[10px] font-mono font-bold text-ink-2 flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <span className="truncate font-medium">{ex.name}</span>
                        </div>
                        <span className="text-[11px] font-mono text-muted shrink-0 tabular-nums">
                          {ex.sets} × {ex.reps}
                        </span>
                      </div>
                    ))}
                    {plannedExercisePreview.length > 4 && (
                      <button
                        type="button"
                        onClick={() => setShowAllPlannedExercises((v) => !v)}
                        className="text-[11px] font-mono text-gold-text hover:underline pl-7 pt-0.5"
                      >
                        {showAllPlannedExercises
                          ? 'Show fewer exercises'
                          : `Show all ${plannedExercisePreview.length} exercises`}
                      </button>
                    )}
                  </div>
                )}

                {/* Train Different Day Switcher */}
                {splits.length > 1 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setSplitDropdownOpen((prev) => !prev)}
                      className="w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl bg-canvas border border-ctrl text-xs font-mono text-ink-2 hover:border-gold transition-all"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span className="text-muted uppercase text-[10px]">Train Different Day:</span>
                        <strong className="text-gold-text uppercase font-sans text-sm font-semibold truncate">
                          {activeSplit.name}
                        </strong>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-muted shrink-0 transition-transform ${
                          splitDropdownOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {splitDropdownOpen && (
                      <div className="mt-2 bg-surface border border-ctrl rounded-2xl p-2 shadow-xl space-y-1">
                        {splits.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setActiveSplitId(s.id);
                              setSplitDropdownOpen(false);
                              setShowAllPlannedExercises(false);
                            }}
                            className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-mono flex items-center justify-between gap-2 transition-colors ${
                              s.id === activeSplitId
                                ? 'bg-cta text-cta-ink font-bold'
                                : 'text-ink-2 hover:bg-linen'
                            }`}
                          >
                            <span className="truncate">{s.name}</span>
                            <span className="text-[10px] opacity-75 truncate max-w-[160px]">{s.focus}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleOpenWorkout}
                    className="w-full min-h-[52px] py-3.5 px-6 rounded-2xl bg-cta hover:bg-cta-hover active:scale-[0.98] text-cta-ink font-display text-xl sm:text-2xl uppercase tracking-wider font-extrabold shadow-md transition-all flex items-center justify-center gap-2.5"
                  >
                    <span>Open Workout Runner</span>
                    <Flame className="w-5 h-5 text-cta-accent fill-cta-accent" />
                  </button>

                  {(!isDayReady || !isSystemPrimed) && sessions.length > 0 && (
                    <button
                      type="button"
                      onClick={handleStartExtraSession}
                      className="w-full min-h-[42px] py-2 px-4 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-xs font-mono text-ink-2 hover:text-ink flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-gold-text" />
                      <span>Log Extra Unscheduled Session (Keeps Rotation)</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-surface border border-line rounded-3xl p-5 text-center space-y-3">
                <p className="text-sm font-sans text-ink-2">
                  You haven&apos;t configured a training programme yet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('splits')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-display uppercase font-bold text-sm transition-colors"
                >
                  Build My Programme
                </button>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Recovery Ring & Per-Muscle Recovery Summary */}
        <div className="lg:col-span-5 space-y-5">
          {/* Recovery Interval + Per-Muscle Recovery Summary */}
          <section className="bg-surface border border-line rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-muted block">
                  Recovery Schedule
                </span>
                <h2 className="font-display text-xl font-bold uppercase text-ink">
                  Your Recovery
                </h2>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-canvas border border-ctrl text-xs font-mono text-ink-2">
                <ShieldCheck className="w-3.5 h-3.5 text-gold-text" />
                <strong className="text-gold-text tabular-nums">{restDisciplinePercent}%</strong>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-center gap-4">
              {/* Circular Progress Ring */}
              <div className="relative flex items-center justify-center shrink-0">
                <svg className="w-40 h-40 -rotate-90" viewBox="0 0 200 200">
                  <circle
                    cx="100"
                    cy="100"
                    r={radius}
                    stroke="currentColor"
                    strokeWidth="12"
                    fill="transparent"
                    className="text-track"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r={radius}
                    stroke="currentColor"
                    strokeWidth="12"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    fill="transparent"
                    className={`transition-all duration-700 ease-out ${
                      isDayReady ? 'text-ok' : 'text-gold'
                    }`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-muted">
                    {currentSplitDay.name}
                  </span>
                  <div className="flex items-baseline gap-1 my-0.5">
                    <span className="font-display text-3xl font-black text-ink tabular-nums">
                      {sessions.length === 0
                        ? 'Available'
                        : isDayReady
                        ? 'Available'
                        : formatHoursUntilAvailable(dayMuscleReadiness.maxHoursUntilAvailable)}
                    </span>
                  </div>
                  <div
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold uppercase ${
                      isDayReady
                        ? 'bg-ok-soft text-ok border-ok-border'
                        : 'bg-gold/15 text-gold-text border-gold/40'
                    }`}
                  >
                    {isDayReady ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Target Ready</span>
                      </>
                    ) : (
                      <>
                        <Flame className="w-3 h-3" />
                        <span>Resting</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 w-full space-y-2.5 text-center sm:text-left lg:text-left">
                <p className="text-xs font-sans text-ink-2 leading-relaxed">
                  {dayMuscleReadiness.summaryText}
                </p>

                <div className="grid grid-cols-2 gap-2 text-left">
                  <div className="p-2.5 rounded-xl bg-canvas border border-ctrl">
                    <span className="text-[10px] font-mono uppercase text-muted block">
                      Since Last Log
                    </span>
                    <span className="font-mono text-sm font-bold text-ink tabular-nums">
                      {sessions.length === 0 ? 'No logs yet' : `${daysResting}d (${Math.round(daysResting * 24)}h)`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRecoveryModalOpen(true)}
                    className="p-2.5 rounded-xl bg-canvas border border-ctrl hover:border-gold text-left transition-colors group"
                  >
                    <span className="text-[10px] font-mono uppercase text-muted flex items-center justify-between gap-1">
                      <span>Window</span>
                      <span className="text-gold-text font-bold group-hover:underline">Edit</span>
                    </span>
                    <span className="font-mono text-sm font-bold text-ink tabular-nums">
                      {restDaysTarget === 0 ? 'Flexible' : `${restDaysTarget}d (${Math.round(restDaysTarget * 24)}h)`}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Independent Per-Muscle Recovery Summary */}
            <div className="pt-3 border-t border-line space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-muted flex items-center gap-1.5 font-bold">
                  <Activity className="w-3.5 h-3.5 text-gold-text" />
                  <span>Muscle Recovery</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('anatomy')}
                  className="text-xs font-mono font-semibold text-gold-text hover:underline whitespace-nowrap"
                >
                  Anatomy Map →
                </button>
              </div>

              {sessions.length === 0 ? (
                <p className="text-xs font-sans text-muted">
                  All muscle groups are Available. Per-muscle timers start once you complete working sets.
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-ink-2">
                      Resting ({restingMuscleGroups.length}) · Available ({availableMuscleGroups.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAllMuscleGroups((v) => !v)}
                      className="text-[11px] text-gold-text font-bold hover:underline"
                    >
                      {showAllMuscleGroups ? 'Show Less' : 'Show All'}
                    </button>
                  </div>

                  {restingMuscleGroups.length > 0 && !showAllMuscleGroups && (
                    <div className="flex flex-wrap gap-1.5">
                      {restingMuscleGroups.map((m) => (
                        <span
                          key={m.groupKey}
                          className="px-2 py-1 rounded-lg bg-gold/15 border border-gold/40 text-[10px] font-mono font-bold text-gold-text tabular-nums"
                        >
                          {m.label} · {formatHoursUntilAvailable(m.hoursUntilAvailable)} left
                        </span>
                      ))}
                    </div>
                  )}

                  {restingMuscleGroups.length === 0 && !showAllMuscleGroups && (
                    <div className="p-2.5 rounded-xl bg-ok-soft border border-ok-border text-xs font-mono text-ok font-semibold">
                      Scheduled recovery complete — all muscle groups are Available.
                    </div>
                  )}

                  {showAllMuscleGroups && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      {muscleGroupRecovery.map((m) => (
                        <div
                          key={m.groupKey}
                          className={`px-2.5 py-2 rounded-xl border text-[11px] font-mono flex items-center justify-between gap-1 ${
                            m.isResting
                              ? 'bg-gold/10 border-gold/35 text-ink'
                              : 'bg-canvas border-ctrl text-ink-2'
                          }`}
                        >
                          <span className="font-bold truncate">{m.label}</span>
                          <span
                            className={`text-[10px] font-bold shrink-0 tabular-nums ${
                              m.isResting ? 'text-gold-text' : 'text-ok'
                            }`}
                          >
                            {m.isResting
                              ? formatHoursUntilAvailable(m.hoursUntilAvailable)
                              : 'Available'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Organized Expandable Secondary Section: Performance & More */}
      <section className="mt-5 bg-surface border border-line rounded-3xl shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMoreSections((v) => !v)}
          className="w-full min-h-[54px] px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-linen/50 transition-colors"
        >
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold block">
              Benchmarks · SBD Status · Quick Tools
            </span>
            <h2 className="font-display text-xl font-bold uppercase text-ink tracking-tight">
              Performance &amp; More
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-muted shrink-0">
            <span>{showMoreSections ? 'Collapse' : 'Expand'}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${showMoreSections ? 'rotate-180' : ''}`}
            />
          </div>
        </button>

        {showMoreSections && (
          <div className="p-5 pt-2 border-t border-line space-y-5 animate-in fade-in duration-150">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-5">
                {/* Strength Benchmarks (Honest S / B / D 1RM Status) */}
                <div className="bg-canvas border border-line rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-muted block">
                        Strength Benchmarks
                      </span>
                      <h3 className="font-display text-lg font-bold uppercase text-ink">
                        Squat · Bench · Deadlift 1RM
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('matrix')}
                      className="text-xs font-mono font-semibold text-gold-text hover:underline whitespace-nowrap shrink-0"
                    >
                      Strength Matrix →
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {strengthBenchmarks.map((lift) => (
                      <button
                        key={lift.key}
                        type="button"
                        onClick={() => setActiveTab('matrix')}
                        className="p-3 rounded-2xl bg-surface border border-ctrl hover:border-gold text-left transition-colors"
                      >
                        <span className="text-[10px] font-mono uppercase text-muted block">
                          {lift.label}
                        </span>
                        {lift.displayVal !== null ? (
                          <span className="font-display text-xl sm:text-2xl font-black text-ink tabular-nums block mt-0.5">
                            {lift.displayVal}{' '}
                            <span className="text-xs font-mono font-semibold text-muted">
                              {profile.unit}
                            </span>
                          </span>
                        ) : (
                          <span className="text-xs font-mono text-muted block mt-1">
                            Not configured
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Performance Snapshot & SBD Status */}
                <div className="bg-canvas border border-line rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-muted block">
                        Recent Activity
                      </span>
                      <h3 className="font-display text-lg font-bold uppercase text-ink">
                        Performance Summary
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('ledger')}
                      className="text-xs font-mono font-semibold text-gold-text hover:underline whitespace-nowrap shrink-0"
                    >
                      View History →
                    </button>
                  </div>

                  {performanceSnapshot.totalSessions === 0 ? (
                    <div className="p-4 rounded-xl bg-surface border border-ctrl text-center">
                      <p className="text-xs font-sans text-ink-2">
                        Complete your first workout to track overload trends, sets, and personal records.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      <div className="p-3 rounded-xl bg-surface border border-ctrl text-center">
                        <span className="text-[10px] font-mono uppercase text-muted block">Workouts</span>
                        <span className="font-display text-2xl font-black text-ink tabular-nums">
                          {performanceSnapshot.totalSessions}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-surface border border-ctrl text-center">
                        <span className="text-[10px] font-mono uppercase text-muted block">Sets Logged</span>
                        <span className="font-display text-2xl font-black text-ink tabular-nums">
                          {performanceSnapshot.totalSetsLogged}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-surface border border-ctrl text-center">
                        <span className="text-[10px] font-mono uppercase text-muted block">Progressions</span>
                        <span className="font-display text-2xl font-black text-ok tabular-nums">
                          {performanceSnapshot.totalPrOrProgress}
                        </span>
                      </div>
                    </div>
                  )}

                  {sbdState.programme.enabled && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('sbd')}
                      className="w-full p-3.5 rounded-2xl bg-surface hover:bg-linen border border-gold/40 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-gold/15 border border-gold/40 flex items-center justify-center text-gold-text shrink-0">
                          {sbdState.programme.cycleStatus === 'awaiting_assessment' ? (
                            <Award className="w-5 h-5" />
                          ) : (
                            <TrendingUp className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="text-[11px] font-mono uppercase tracking-wider text-gold-text font-bold block truncate">
                            {sbdState.programme.cycleStatus === 'awaiting_assessment'
                              ? `SBD Cycle ${sbdState.activeCycle.cycleNumber} Complete · Assessment Ready`
                              : `SBD Wave · Cycle ${sbdState.activeCycle.cycleNumber} · Week ${sbdState.activeCycle.currentWeek} of 4`}
                          </span>
                          <span className="font-sans text-xs text-ink font-medium block truncate">
                            {SBD_PHASE_BY_WEEK[sbdState.activeCycle.currentWeek]}
                            {daySbdLifts.length > 0
                              ? ` · ${daySbdLifts.map((l) => SBD_LIFT_LABELS[l]).join(' + ')}`
                              : ' · Accessory Day'}
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-gold-text shrink-0 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  )}
                </div>
              </div>

              {/* Quick Tools & Hydration */}
              <div className="lg:col-span-5 space-y-3">
                <span className="text-xs font-mono uppercase tracking-wider text-muted font-bold px-1 block">
                  Quick Tools &amp; Shortcuts
                </span>

                <HydrationTracker compact={true} onOpenFull={() => setHydrationModalOpen(true)} />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('library')}
                    className="min-h-[54px] p-3 rounded-2xl bg-canvas hover:bg-linen border border-ctrl hover:border-gold shadow-sm flex items-center gap-2.5 transition-all active:scale-95"
                  >
                    <BookOpen className="w-4 h-4 text-gold-text shrink-0" />
                    <span className="text-xs font-sans font-semibold text-ink">Exercises</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('physique')}
                    className="min-h-[54px] p-3 rounded-2xl bg-canvas hover:bg-linen border border-ctrl hover:border-gold shadow-sm flex items-center gap-2.5 transition-all active:scale-95"
                  >
                    <PieChart className="w-4 h-4 text-ok shrink-0" />
                    <span className="text-xs font-sans font-semibold text-ink">Nutrition</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('ledger')}
                    className="min-h-[54px] p-3 rounded-2xl bg-canvas hover:bg-linen border border-ctrl hover:border-gold shadow-sm flex items-center gap-2.5 transition-all active:scale-95"
                  >
                    <History className="w-4 h-4 text-info shrink-0" />
                    <span className="text-xs font-sans font-semibold text-ink">History</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="min-h-[54px] p-3 rounded-2xl bg-canvas hover:bg-linen border border-ctrl hover:border-gold shadow-sm flex items-center gap-2.5 transition-all active:scale-95"
                  >
                    <Settings className="w-4 h-4 text-ink-2 shrink-0" />
                    <span className="text-xs font-sans font-semibold text-ink">Account</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Training Note / Quote */}
            <div className="pt-2 border-t border-line text-center">
              <button
                type="button"
                onClick={() => setShowQuote((q) => !q)}
                className="text-xs font-mono text-muted hover:text-ink transition-colors inline-flex items-center gap-1"
              >
                <span>{showQuote ? 'Hide Heavy Duty Principle' : 'Daily Training Principle'}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showQuote ? 'rotate-180' : ''}`} />
              </button>

              {showQuote && (
                <p className="text-xs text-ink-2 italic font-sans px-4 pt-2 leading-relaxed animate-in fade-in max-w-2xl mx-auto">
                  &ldquo;{MENTZER_QUOTES[quoteIndex]}&rdquo;
                  <span className="block not-italic text-[10px] font-mono uppercase tracking-widest text-muted mt-1">
                    — Mike Mentzer, Heavy Duty
                  </span>
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Hydration Tracker Modal */}
      {hydrationModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-md animate-in fade-in"
          onClick={() => setHydrationModalOpen(false)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg">
            <HydrationTracker onClose={() => setHydrationModalOpen(false)} />
          </div>
        </div>
      )}

      {/* Recovery Window Editor Modal */}
      <RecoveryWindowModal
        isOpen={recoveryModalOpen}
        onClose={() => setRecoveryModalOpen(false)}
      />
    </div>
  );
};
