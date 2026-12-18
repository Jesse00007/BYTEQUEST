import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Flame,
  RotateCcw,
  BookOpen,
  Layers,
  TrendingUp,
  ChevronDown,
  ArrowLeft,
  SlidersHorizontal,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { getRandomBibleVerse, BibleVerse } from '../../data/bibleVerses';
import { FrictionGateModal } from '../modals/FrictionGateModal';
import { RecoveryWindowModal } from '../modals/RecoveryWindowModal';
import {
  SBD_LIFT_LABELS,
  calculateSBDLoad,
  getEffectiveReference,
  getEquipmentIncrement,
  getLiftDisplayName,
  getSbdLiftsForSplitDay,
} from '../../utils/sbdEngine';
import { buildExtendedPrescriptionPlan } from '../../utils/protocolEngine';
import {
  buildExercisePrescriptionSnapshot,
  resolveExerciseWorkingWeight,
} from '../../utils/prescriptionWeight';
import {
  assessDayMuscleReadiness,
  formatHoursUntilAvailable,
} from '../../utils/recoveryEngine';
import { SplitDayDefinition } from '../../types';

export const PreWorkoutView: React.FC = () => {
  const {
    sessions,
    activeSplitProgram,
    currentSplitDay,
    setActiveSplitId,
    profile,
    allExercises,
    daysResting,
    restDaysTarget,
    dayMuscleReadiness,
    startActiveWorkoutSession,
    startExtraProtocolWorkoutSession,
    setActiveTab,
    sbdState,
    recordSbdReadiness,
    customExerciseRatios,
  } = useFitness();

  const [currentVerse, setCurrentVerse] = useState<BibleVerse>(() => getRandomBibleVerse());
  const [showFrictionModal, setShowFrictionModal] = useState(false);
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [showReadinessDrawer, setShowReadinessDrawer] = useState(false);
  const [showExtraTemplates, setShowExtraTemplates] = useState(false);
  const [showVerseDrawer, setShowVerseDrawer] = useState(false);

  const [readinessGeneral, setReadinessGeneral] = useState<number>(
    sbdState.lastReadinessCheck?.generalReadiness ?? 8
  );
  const [readinessFatigue, setReadinessFatigue] = useState<number>(
    sbdState.lastReadinessCheck?.fatigue ?? 3
  );
  const [readinessSoreness, setReadinessSoreness] = useState<number>(
    sbdState.lastReadinessCheck?.muscleSoreness ?? 3
  );
  const [readinessPrep, setReadinessPrep] = useState<number>(
    sbdState.lastReadinessCheck?.perceivedPreparedness ?? 8
  );
  const [readinessSaved, setReadinessSaved] = useState<boolean>(false);

  const mappedSbdLifts = getSbdLiftsForSplitDay(currentSplitDay, sbdState.programme);
  const currentSbdWeek = sbdState.activeCycle.currentWeek;

  const isDayReady = !dayMuscleReadiness.hasRestingTargetMuscles;

  const availableDays = activeSplitProgram.days.filter(
    (d) =>
      d.id !== currentSplitDay.id &&
      !assessDayMuscleReadiness({
        day: d,
        allExercises,
        sessions,
        profile,
      }).hasRestingTargetMuscles
  );

  const handleRefreshVerse = () => {
    setCurrentVerse(getRandomBibleVerse());
  };

  const handleInitiateClick = () => {
    if (!isDayReady) {
      setShowFrictionModal(true);
    } else {
      startActiveWorkoutSession(currentSplitDay, false);
    }
  };

  const handleConfirmOverride = (reason: string) => {
    setShowFrictionModal(false);
    startActiveWorkoutSession(currentSplitDay, true, reason);
  };

  const handleStartExtraUnscheduledDay = (day: SplitDayDefinition) => {
    startActiveWorkoutSession(day, false, undefined, { isExtraUnscheduled: true });
  };

  const totalDays = Math.max(1, activeSplitProgram.days.length);
  const currentRotationIndex = ((profile.lastSplitIndex || 0) % totalDays) + 1;

  const plannedExercises = currentSplitDay.recommendedExerciseIds.map((exId, idx) => {
    const def = allExercises.find((e) => e.id === exId);
    const snapshot = buildExercisePrescriptionSnapshot({
      day: currentSplitDay,
      index: idx,
      exercise: def,
      exerciseId: exId,
    });
    const resolved = resolveExerciseWorkingWeight({
      exercise: def,
      exerciseId: exId,
      exerciseEntryId: snapshot.exerciseEntryId,
      prescription: snapshot,
      profile,
      customRatios: customExerciseRatios,
      sessions,
    });

    return {
      entryId: snapshot.exerciseEntryId || `${exId}-${idx}`,
      id: exId,
      name: def?.name || exId,
      muscle: def?.category ? def.category.toUpperCase() : 'GENERAL',
      targetWeight: resolved.weight,
      isWeightConfigured: resolved.isConfigured,
      weightSourceLabel: resolved.detailText,
      isCalibrated: resolved.source === 'one_rep_max',
      prescribedSets: snapshot.prescribedSets || 1,
      prescribedReps: snapshot.prescribedReps || '6-10',
      tempo: snapshot.tempo || '4-0-2-0',
      restIntervalSec: snapshot.restIntervalSec ?? 180,
      equipment: def?.equipment || 'machine',
    };
  });

  return (
    <div className="flex flex-col min-h-screen px-4 pt-4 pb-32 max-w-lg mx-auto w-full">
      {/* Top Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-line mb-4 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink shadow-sm shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted block">
              {activeSplitProgram.shortName} · Day {currentRotationIndex} of {totalDays}
            </span>
            <h1 className="font-display text-2xl font-black uppercase tracking-tight text-ink truncate">
              Today&apos;s Workout
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('splits')}
          className="min-h-[44px] px-3 py-1.5 rounded-xl bg-surface border border-ctrl text-xs font-mono text-ink hover:border-gold shadow-sm flex items-center gap-1.5 active:scale-95 transition-all shrink-0"
        >
          <Layers className="w-4 h-4 text-gold-text" />
          <span>Splits</span>
        </button>
      </header>

      {/* 1. Primary Workout Overview Card & CTA */}
      <section className="bg-surface border border-line rounded-3xl p-5 mb-4 shadow-sm flex flex-col">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-line mb-3">
          <div>
            <span className="text-xs font-mono uppercase tracking-wider text-gold-text font-bold block mb-0.5">
              Scheduled Routine
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-black uppercase text-ink tracking-tight leading-none">
              {currentSplitDay.name}
            </h2>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[11px] font-mono uppercase text-muted block">Sequence</span>
            <span className="text-xs font-mono font-bold text-ink">
              {plannedExercises.length} Exercise{plannedExercises.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <p className="text-xs text-ink-2 font-sans mb-4 leading-relaxed">
          {currentSplitDay.description}
        </p>

        {/* Planned Exercise Sequence */}
        <div className="space-y-2 mb-5">
          {plannedExercises.map((ex, idx) => (
            <div
              key={ex.entryId}
              className="flex items-center justify-between p-3 rounded-2xl bg-canvas border border-ctrl gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-6 h-6 rounded-lg bg-surface border border-ctrl text-ink-2 text-xs font-mono flex items-center justify-center font-bold shrink-0">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <span className="font-display text-base font-bold uppercase text-ink block tracking-tight leading-snug truncate">
                    {ex.name}
                  </span>
                  <span className="text-[11px] font-mono text-muted uppercase block truncate">
                    {ex.muscle} · {ex.prescribedSets}×{ex.prescribedReps} · {ex.tempo} · {ex.restIntervalSec}s rest
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span
                  className={`text-xs font-mono font-bold block ${
                    ex.isWeightConfigured ? 'text-gold-text' : 'text-muted'
                  }`}
                >
                  {ex.isWeightConfigured ? `${ex.targetWeight} ${profile.unit}` : 'Set weight'}
                </span>
                <span
                  className="text-[10px] font-mono text-muted block max-w-[140px] truncate"
                  title={ex.weightSourceLabel}
                >
                  {ex.weightSourceLabel}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Dominant Primary CTA */}
        <button
          type="button"
          onClick={handleInitiateClick}
          className={`w-full min-h-[54px] py-4 px-6 rounded-2xl font-display text-2xl uppercase tracking-wider font-black shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 ${
            isDayReady
              ? 'bg-cta hover:bg-cta-hover text-cta-ink'
              : 'bg-gold hover:bg-gold-hover text-gold-ink'
          }`}
        >
          <span>Start Workout</span>
          <Flame
            className={`w-6 h-6 fill-current ${isDayReady ? 'text-cta-accent' : 'text-gold-ink'}`}
          />
        </button>

        <span className="text-[11px] font-mono text-muted text-center block mt-2">
          Controlled tempo · Focus on quality working sets
        </span>
      </section>

      {/* 2. Per-Muscle Recovery Schedule Banner */}
      <section
        className={`rounded-2xl p-4 mb-4 border shadow-sm transition-all ${
          isDayReady ? 'bg-ok-soft border-ok-border' : 'bg-gold/15 border-gold/40'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {isDayReady ? (
              <div className="w-9 h-9 rounded-xl bg-ok-solid/15 border border-ok-border flex items-center justify-center text-ok shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-xl bg-gold/20 border border-gold/50 flex items-center justify-center text-gold-text shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <span className="text-[11px] font-mono uppercase tracking-wider text-ink-2 block">
                Target Muscle Readiness
              </span>
              <h3
                className={`font-display text-lg uppercase font-bold tracking-tight ${
                  isDayReady ? 'text-ok' : 'text-gold-text'
                }`}
              >
                {sessions.length === 0
                  ? 'Available · Baseline Session'
                  : restDaysTarget === 0
                  ? 'Available · Flexible Schedule (0d)'
                  : isDayReady
                  ? 'Available · Scheduled Recovery Complete'
                  : `Resting · Time Until Available: ${formatHoursUntilAvailable(
                      dayMuscleReadiness.maxHoursUntilAvailable
                    )}`}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right font-mono">
              <span className="text-xs font-bold text-ink block">
                {restDaysTarget}d Window
              </span>
              <span className="text-[11px] text-muted">
                {Math.round(restDaysTarget * 24)}h per muscle
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowRecoveryModal(true)}
              aria-label="Change recovery window"
              className="min-w-[40px] min-h-[40px] px-2.5 py-1.5 rounded-xl bg-surface/90 hover:bg-surface border border-ctrl text-xs font-mono font-bold text-ink flex items-center gap-1 transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-gold-text" />
              <span>Edit</span>
            </button>
          </div>
        </div>

        <p className="text-[11px] text-ink-2 font-mono mt-2.5 pt-2 border-t border-line/60 leading-relaxed">
          {dayMuscleReadiness.summaryText}
        </p>

        {!isDayReady && availableDays.length > 0 && (
          <div className="mt-2.5 pt-2.5 border-t border-gold/30 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-2 font-bold mr-1">
              Switch Focus (Available):
            </span>
            {availableDays.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveSplitId(d.id)}
                className="px-2.5 py-1 rounded-lg bg-surface hover:bg-canvas border border-ctrl text-[11px] font-mono font-bold text-ink transition-colors"
              >
                {d.name} →
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 3. Optional SBD Block Preview + Self-Reported Readiness */}
      {mappedSbdLifts.length > 0 && (
        <section className="bg-surface border border-gold/50 rounded-2xl p-4 mb-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-line pb-2">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-gold-text font-bold flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                SBD Cycle {sbdState.activeCycle.cycleNumber} · Week {currentSbdWeek}/4
              </span>
              <h3 className="font-display text-lg font-black uppercase text-ink">
                {mappedSbdLifts.map((l) => SBD_LIFT_LABELS[l]).join(' + ')} Strength Block
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('sbd')}
              className="text-xs font-mono font-bold text-gold-text hover:underline"
            >
              SBD Overview →
            </button>
          </div>

          <div className="space-y-2">
            {mappedSbdLifts.map((lk) => {
              const cfg = sbdState.programme.lifts[lk];
              const eff = getEffectiveReference(cfg);
              const inc = getEquipmentIncrement(sbdState.programme, cfg, profile.unit);
              const wkSpec =
                sbdState.activeCycle.weekSnapshots[lk]?.[currentSbdWeek] ||
                cfg.weeklyPrescriptions[currentSbdWeek];
              const wkPlan = buildExtendedPrescriptionPlan({
                prescription: wkSpec,
                referenceMax: eff.referenceMax,
                unit: profile.unit,
                increment: inc,
              });
              const load = calculateSBDLoad(eff.referenceMax, wkPlan.targetPercent, inc);
              const catLoad = calculateSBDLoad(eff.referenceMax, wkSpec.cat.targetPercent, inc);
              return (
                <div
                  key={lk}
                  className="p-3 rounded-xl bg-canvas border border-ctrl text-xs font-mono space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <strong className="text-ink uppercase">
                      {getLiftDisplayName(lk, cfg.variationExerciseId, allExercises)}
                    </strong>
                    <strong className="text-gold-text tabular-nums">
                      {load.roundedWorkingLoad} {profile.unit} ({load.targetPercent}%)
                    </strong>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted">
                    <span>{wkPlan.modeLabel}</span>
                    <span>
                      {wkSpec.cat.enabled && wkSpec.protocol !== 'reload'
                        ? `CAT ${wkSpec.cat.sets}×${wkSpec.cat.repsPerSet} @ ${catLoad.roundedWorkingLoad} ${profile.unit}`
                        : wkSpec.protocol === 'reload'
                        ? 'CAT omitted (Reload)'
                        : 'No CAT'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Optional Subjective Self-Check (Collapsible) */}
      <section className="mb-3 bg-surface border border-line rounded-2xl overflow-hidden shadow-sm">
        <button
          type="button"
          onClick={() => setShowReadinessDrawer((v) => !v)}
          className="w-full min-h-[46px] flex items-center justify-between px-4 py-3 text-xs font-sans font-semibold text-ink-2 hover:text-ink"
        >
          <span>Optional Self-Reported Readiness Check ({readinessSaved ? 'Saved' : '1–10 scale'})</span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${showReadinessDrawer ? 'rotate-180' : ''}`}
          />
        </button>

        {showReadinessDrawer && (
          <div className="px-4 pb-4 pt-2 border-t border-line space-y-3 text-xs font-mono">
            {[
              { label: 'General Readiness', val: readinessGeneral, set: setReadinessGeneral },
              { label: 'Perceived Fatigue', val: readinessFatigue, set: setReadinessFatigue },
              { label: 'Muscle Soreness', val: readinessSoreness, set: setReadinessSoreness },
              { label: 'Motivation / Focus', val: readinessPrep, set: setReadinessPrep },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-2">
                <span className="text-xs text-ink-2 font-sans">{item.label}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={item.val}
                    onChange={(e) => item.set(parseInt(e.target.value, 10))}
                    className="w-28 accent-gold"
                  />
                  <span className="w-6 text-right font-bold text-ink tabular-nums">{item.val}</span>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                recordSbdReadiness({
                  generalReadiness: readinessGeneral,
                  fatigue: readinessFatigue,
                  muscleSoreness: readinessSoreness,
                  perceivedPreparedness: readinessPrep,
                  timestamp: new Date().toISOString(),
                });
                setReadinessSaved(true);
              }}
              className="w-full min-h-[42px] py-2 rounded-xl bg-cta text-cta-ink font-bold text-xs uppercase tracking-wider"
            >
              {readinessSaved ? 'Snapshot Saved ✓' : 'Save Readiness Note'}
            </button>
          </div>
        )}
      </section>

      {/* Collapsible Extra Templates */}
      <section className="mb-3 bg-surface border border-line rounded-2xl overflow-hidden shadow-sm">
        <button
          type="button"
          onClick={() => setShowExtraTemplates((v) => !v)}
          className="w-full min-h-[46px] flex items-center justify-between px-4 py-3 text-xs font-sans font-semibold text-ink-2 hover:text-ink"
        >
          <span>Extra Unscheduled Session Templates</span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${showExtraTemplates ? 'rotate-180' : ''}`}
          />
        </button>

        {showExtraTemplates && (
          <div className="px-4 pb-4 pt-2 border-t border-line space-y-3">
            <p className="text-xs text-muted font-sans">
              Extra unscheduled workouts record into your history, analytics, and muscle recovery without advancing your scheduled split day index.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeSplitProgram.days.map((day) => (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => handleStartExtraUnscheduledDay(day)}
                  className="min-h-[52px] p-3 rounded-xl bg-canvas border border-ctrl hover:border-gold text-left transition"
                >
                  <p className="text-xs font-bold uppercase text-ink truncate">
                    Extra: {day.name}
                  </p>
                  <p className="text-[11px] text-muted mt-0.5 truncate">
                    {day.recommendedExerciseIds.length} exercises · Keeps split rotation
                  </p>
                </button>
              ))}
              <button
                type="button"
                onClick={() => startExtraProtocolWorkoutSession({ mode: 'timed_commercial_gym' })}
                className="min-h-[52px] p-3 rounded-xl bg-canvas border border-ctrl hover:border-gold text-left transition"
              >
                <p className="text-xs font-bold uppercase text-ink">
                  Commercial-Gym 30m Cluster
                </p>
                <p className="text-[11px] text-muted mt-0.5">4 editable 5–6m exercise blocks</p>
              </button>
              <button
                type="button"
                onClick={() =>
                  startExtraProtocolWorkoutSession({
                    mode: 'four_quarter_powerbuilding',
                    sbdLift: mappedSbdLifts[0] || 'bench',
                  })
                }
                className="min-h-[52px] p-3 rounded-xl bg-canvas border border-ctrl hover:border-gold text-left transition"
              >
                <p className="text-xs font-bold uppercase text-ink">
                  4-Quarter Powerbuilding
                </p>
                <p className="text-[11px] text-muted mt-0.5">
                  Cluster → CAT → HSCS → JSCS
                </p>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Collapsible Daily Scripture / Motivation */}
      <section className="bg-surface border border-line rounded-2xl overflow-hidden shadow-sm">
        <button
          type="button"
          onClick={() => setShowVerseDrawer((v) => !v)}
          className="w-full min-h-[46px] flex items-center justify-between px-4 py-3 text-xs font-sans font-semibold text-ink-2 hover:text-ink"
        >
          <span className="flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-gold-text" />
            <span>Daily Motivation & Scripture ({currentVerse.reference})</span>
          </span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${showVerseDrawer ? 'rotate-180' : ''}`}
          />
        </button>

        {showVerseDrawer && (
          <div className="px-4 pb-4 pt-2 border-t border-line space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-gold-text">
                {currentVerse.reference}
              </span>
              <button
                type="button"
                onClick={handleRefreshVerse}
                className="p-2 rounded-lg bg-canvas border border-ctrl text-ink-2 hover:text-ink"
                title="Refresh Verse"
                aria-label="Refresh Verse"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="font-sans italic text-sm text-ink leading-relaxed">
              &ldquo;{currentVerse.text}&rdquo;
            </p>
            {currentVerse.reflection && (
              <p className="text-xs font-sans text-ink-2 pt-2 border-t border-line leading-normal">
                {currentVerse.reflection}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Recovery Override Friction Modal */}
      <FrictionGateModal
        isOpen={showFrictionModal}
        elapsedDays={daysResting}
        requiredDays={restDaysTarget}
        splitName={currentSplitDay.name}
        restingMuscles={dayMuscleReadiness.restingMuscles}
        maxHoursUntilAvailable={dayMuscleReadiness.maxHoursUntilAvailable}
        availableDays={availableDays}
        onSelectAvailableDay={(dayId) => {
          setActiveSplitId(dayId);
          setShowFrictionModal(false);
        }}
        onCancel={() => setShowFrictionModal(false)}
        onConfirmOverride={handleConfirmOverride}
        onChangeRecoveryWindow={() => {
          setShowFrictionModal(false);
          setShowRecoveryModal(true);
        }}
      />

      {/* Recovery Window Editor Modal */}
      <RecoveryWindowModal
        isOpen={showRecoveryModal}
        onClose={() => setShowRecoveryModal(false)}
      />
    </div>
  );
};
