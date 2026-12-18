import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Info,
  Minus,
  Plus,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { SBDLiftKey, StrengthAssessment } from '../../types';
import {
  SBD_LIFT_LABELS,
  calculateRpeAdjustedE1RM,
  checkRepeatedPoorPerformance,
  evaluateAssessmentProgression,
  getEffectiveReference,
  getEquipmentIncrement,
  getLiftDisplayName,
  roundToEquipmentIncrement,
} from '../../utils/sbdEngine';
import { generateHITWarmupSets } from '../../utils/warmup';
import { useBackHandler } from '../../utils/backNavigation';

interface SBDAssessmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialLift?: SBDLiftKey;
}

export const SBDAssessmentModal: React.FC<SBDAssessmentModalProps> = ({
  isOpen,
  onClose,
  initialLift = 'squat',
}) => {
  const {
    sbdState,
    sessions,
    allExercises,
    profile,
    submitSbdAssessment,
    resolveSbdAssessment,
    advanceToNextSbdCycle,
  } = useFitness();

  useBackHandler(isOpen, onClose);

  const [activeLift, setActiveLift] = useState<SBDLiftKey>(initialLift);
  const liftCfg = sbdState.programme.lifts[activeLift];
  const effRef = getEffectiveReference(liftCfg);
  const increment = getEquipmentIncrement(sbdState.programme, liftCfg, profile.unit);
  const liftName = getLiftDisplayName(activeLift, liftCfg.variationExerciseId, allExercises);
  const poorCheck = useMemo(
    () => checkRepeatedPoorPerformance(activeLift, sessions, sbdState),
    [activeLift, sessions, sbdState]
  );

  // Assessment Mode (Submaximal default, True 1RM explicit opt-in)
  const [mode, setMode] = useState<'submaximal' | 'true_1rm'>(
    liftCfg.preferredAssessmentMode || 'submaximal'
  );

  // Mode A: Submaximal Heavy Single @ RPE 8-9
  const [subLoad, setSubLoad] = useState<number>(() =>
    roundToEquipmentIncrement(effRef.referenceMax * 0.92, increment)
  );
  const [subReps, setSubReps] = useState<number>(1);
  const [subRpe, setSubRpe] = useState<number>(8.5);
  const [subTech, setSubTech] = useState<'Clean' | 'Controlled' | 'Technical Deviation'>('Clean');
  const [subNotes, setSubNotes] = useState<string>('');

  // Mode B: True 1RM Attempt Recorder
  const [attempts, setAttempts] = useState<
    Array<{ load: number; success: boolean; rpe?: number; notes?: string }>
  >([]);
  const [nextAttemptLoad, setNextAttemptLoad] = useState<number>(() =>
    roundToEquipmentIncrement(effRef.referenceMax * 1.025, increment)
  );
  const [trueNotes, setTrueNotes] = useState<string>('');
  const [syncProfile1RM, setSyncProfile1RM] = useState<boolean>(true);

  // Latest pending/resolved assessment for current cycle & lift
  const [latestAssessmentId, setLatestAssessmentId] = useState<string | null>(null);
  const [manualOverrideVal, setManualOverrideVal] = useState<number>(effRef.referenceMax);

  const cycleAssessmentsForLift = useMemo(
    () =>
      sbdState.assessments.filter(
        (a) => a.cycleId === sbdState.activeCycle.id && a.lift === activeLift
      ),
    [activeLift, sbdState.activeCycle.id, sbdState.assessments]
  );

  const activeAssessment: StrengthAssessment | undefined = useMemo(() => {
    if (latestAssessmentId) {
      const found = sbdState.assessments.find((a) => a.id === latestAssessmentId);
      if (found && found.lift === activeLift) return found;
    }
    return cycleAssessmentsForLift[0];
  }, [activeLift, cycleAssessmentsForLift, latestAssessmentId, sbdState.assessments]);

  const handleSwitchLift = (l: SBDLiftKey) => {
    setActiveLift(l);
    const cfg = sbdState.programme.lifts[l];
    const eff = getEffectiveReference(cfg);
    const inc = getEquipmentIncrement(sbdState.programme, cfg, profile.unit);
    setMode(cfg.preferredAssessmentMode || 'submaximal');
    setSubLoad(roundToEquipmentIncrement(eff.referenceMax * 0.92, inc));
    setSubReps(1);
    setSubRpe(8.5);
    setSubTech('Clean');
    setSubNotes('');
    setAttempts([]);
    setNextAttemptLoad(roundToEquipmentIncrement(eff.referenceMax * 1.025, inc));
    setTrueNotes('');
    setManualOverrideVal(eff.referenceMax);
    setLatestAssessmentId(null);
  };

  useEffect(() => {
    if (!isOpen) return;
    handleSwitchLift(initialLift);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialLift]);

  if (!isOpen) return null;

  // Live non-double-counted preview for Mode A
  const previewE1RM = calculateRpeAdjustedE1RM(subLoad, subReps, subRpe);
  const alreadyCompletedThisCycle = cycleAssessmentsForLift.some(
    (a) => a.userDecision !== 'pending' && a.userDecision !== 'reassess'
  );
  const previewRec = evaluateAssessmentProgression({
    lift: activeLift,
    mode,
    assessed1RM:
      mode === 'submaximal'
        ? previewE1RM.e1RM
        : attempts.some((a) => a.success)
        ? Math.max(...attempts.filter((a) => a.success).map((a) => a.load))
        : effRef.referenceMax,
    previousReferenceMax: effRef.referenceMax,
    increment,
    poorPerformanceFlagged: poorCheck.flagged,
    techniqueRating: mode === 'submaximal' ? subTech : undefined,
    alreadyAssessedThisCycle: alreadyCompletedThisCycle,
  });

  const warmupRamp = generateHITWarmupSets(nextAttemptLoad, profile.unit, false);

  const handleSubmitAssessment = () => {
    const created = submitSbdAssessment({
      lift: activeLift,
      mode,
      submaxAttempt:
        mode === 'submaximal'
          ? {
              load: subLoad,
              reps: subReps,
              rpe: subRpe,
              techniqueRating: subTech,
              notes: subNotes.trim() || undefined,
            }
          : undefined,
      true1RMAttempts: mode === 'true_1rm' ? attempts : undefined,
      testedMax:
        mode === 'true_1rm'
          ? attempts.some((a) => a.success)
            ? Math.max(...attempts.filter((a) => a.success).map((a) => a.load))
            : effRef.referenceMax
          : undefined,
    });
    setLatestAssessmentId(created.id);
    setManualOverrideVal(created.recommendedNextReference);
  };

  const handleAddAttempt = (success: boolean) => {
    setAttempts((prev) => [
      ...prev,
      {
        load: nextAttemptLoad,
        success,
        rpe: success ? 9.5 : 10,
        notes: trueNotes.trim() || undefined,
      },
    ]);
    if (success) {
      setNextAttemptLoad((v) => roundToEquipmentIncrement(v + increment, increment));
    }
  };

  const allEnabledLifts = (['squat', 'bench', 'deadlift'] as SBDLiftKey[]).filter(
    (l) => sbdState.programme.lifts[l]?.enabled
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-canvas border border-line rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto no-scrollbar p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-line">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold block">
              Cycle {sbdState.activeCycle.cycleNumber} Post-Reload Assessment
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-black uppercase text-ink">
              Strength Verification & 2.5–5% Progression
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink"
            aria-label="Close Assessment Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Independent Lift Tabs */}
        <div className="grid grid-cols-3 gap-2">
          {(['squat', 'bench', 'deadlift'] as SBDLiftKey[]).map((l) => {
            const done = sbdState.activeCycle.assessmentStatus[l] === 'completed';
            const active = activeLift === l;
            return (
              <button
                key={l}
                type="button"
                onClick={() => handleSwitchLift(l)}
                className={`min-h-[46px] px-3 py-2 rounded-2xl border font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  active
                    ? 'bg-cta text-cta-ink border-cta shadow-sm'
                    : 'bg-surface text-ink-2 border-ctrl hover:border-gold'
                }`}
              >
                <span>{SBD_LIFT_LABELS[l]}</span>
                {done && <CheckCircle2 className="w-3.5 h-3.5 text-ok" />}
              </button>
            );
          })}
        </div>

        {/* Repeated Poor Performance Advisory Banner (Part 8.4) */}
        {poorCheck.flagged && (
          <div className="p-3.5 rounded-2xl bg-danger-soft border border-danger-border flex items-start gap-2.5 text-xs text-danger">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong className="font-mono uppercase block">
                Repeated High Exertion / Incomplete Volume Flagged
              </strong>
              <p className="text-ink mt-0.5">{poorCheck.summary}</p>
            </div>
          </div>
        )}

        {/* Decision Review Card (if an assessment exists for this lift & isn't being reassessed) */}
        {activeAssessment && activeAssessment.userDecision !== 'reassess' ? (
          <div className="p-4 sm:p-5 rounded-3xl bg-surface border border-gold/60 shadow-sm space-y-4">
            <div className="flex items-start justify-between border-b border-line pb-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold block">
                  {liftName.toUpperCase()} — NEXT CYCLE
                </span>
                <h3 className="font-display text-2xl font-black uppercase text-ink">
                  Cycle {sbdState.activeCycle.cycleNumber + 1} Progression Decision
                </h3>
              </div>
              <span
                className={`px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold border ${
                  activeAssessment.userDecision === 'pending'
                    ? 'bg-gold/15 text-gold-text border-gold/40'
                    : 'bg-ok-soft text-ok border-ok-border'
                }`}
              >
                {activeAssessment.userDecision === 'pending'
                  ? 'Awaiting Approval'
                  : `Approved (${activeAssessment.approvedNextReference} ${profile.unit})`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
              <div className="p-3 rounded-2xl bg-canvas border border-line">
                <span className="text-[10px] text-muted uppercase block">Previous Ref</span>
                <strong className="text-ink text-base tabular-nums">
                  {activeAssessment.previousReferenceMax} {profile.unit}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-canvas border border-line">
                <span className="text-[10px] text-muted uppercase block">
                  {activeAssessment.mode === 'true_1rm' ? 'Tested 1RM' : 'New Est. 1RM'}
                </span>
                <strong className="text-gold-text text-base tabular-nums">
                  {activeAssessment.assessed1RM} {profile.unit}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-canvas border border-line">
                <span className="text-[10px] text-muted uppercase block">Measured Change</span>
                <strong
                  className={`text-base tabular-nums flex items-center gap-1 ${
                    activeAssessment.changePercent > 0
                      ? 'text-ok'
                      : activeAssessment.changePercent < 0
                      ? 'text-danger'
                      : 'text-ink-2'
                  }`}
                >
                  {activeAssessment.changePercent > 0 ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : activeAssessment.changePercent < 0 ? (
                    <TrendingDown className="w-3.5 h-3.5" />
                  ) : null}
                  {activeAssessment.changePercent > 0 ? '+' : ''}
                  {activeAssessment.changePercent}%
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-canvas border border-gold/50">
                <span className="text-[10px] text-muted uppercase block">Suggested Ref</span>
                <strong className="text-ink text-base tabular-nums">
                  {activeAssessment.recommendedNextReference} {profile.unit}
                </strong>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-linen border border-line text-xs space-y-1">
              <div className="font-mono text-[10px] uppercase text-muted font-bold">
                Formula: {activeAssessment.e1rmCalculationFormula}
              </div>
              <p className="text-ink-2 leading-relaxed">
                {activeAssessment.recommendationExplanation}
              </p>
              <p className="text-[11px] font-mono text-gold-text pt-1">
                Next Cycle Week 1 Target ({liftCfg.weeklyPrescriptions[1].hcs.targetPercent}%):{' '}
                <strong>
                  {roundToEquipmentIncrement(
                    (activeAssessment.approvedNextReference ||
                      activeAssessment.recommendedNextReference) *
                      (liftCfg.weeklyPrescriptions[1].hcs.targetPercent / 100),
                    increment
                  )}{' '}
                  {profile.unit}
                </strong>
              </p>
            </div>

            {/* Decision Controls */}
            {activeAssessment.userDecision === 'pending' && (
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-xs font-mono text-ink-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncProfile1RM}
                    onChange={(e) => setSyncProfile1RM(e.target.checked)}
                    className="accent-gold w-4 h-4"
                  />
                  <span>Sync approved reference to Praxis Strength Matrix 1RM</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      resolveSbdAssessment(activeAssessment.id, 'accepted', undefined, syncProfile1RM)
                    }
                    className="min-h-[46px] py-2.5 px-4 rounded-xl bg-gold hover:bg-gold-hover text-gold-ink font-mono text-xs font-bold uppercase tracking-wider"
                  >
                    Accept ({activeAssessment.recommendedNextReference} {profile.unit})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      resolveSbdAssessment(activeAssessment.id, 'maintained', undefined, syncProfile1RM)
                    }
                    className="min-h-[46px] py-2.5 px-4 rounded-xl bg-surface hover:bg-linen border border-ctrl text-ink font-mono text-xs font-bold"
                  >
                    Maintain ({activeAssessment.previousReferenceMax} {profile.unit})
                  </button>
                </div>

                {/* Manual Increase / Decrease & Reassess */}
                <div className="p-3 rounded-2xl bg-canvas border border-ctrl flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <div className="flex items-center gap-2">
                    <span className="text-muted">Manual Ref:</span>
                    <input
                      type="number"
                      step={increment}
                      value={manualOverrideVal}
                      onChange={(e) => setManualOverrideVal(parseFloat(e.target.value) || 0)}
                      className="w-24 px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        resolveSbdAssessment(
                          activeAssessment.id,
                          manualOverrideVal >= activeAssessment.previousReferenceMax
                            ? 'manual_increase'
                            : 'manual_decrease',
                          manualOverrideVal,
                          syncProfile1RM
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-cta text-cta-ink font-bold"
                    >
                      Apply Manual
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveSbdAssessment(activeAssessment.id, 'reassess')}
                      className="px-3 py-1.5 rounded-lg bg-surface border border-ctrl text-ink-2 hover:text-ink flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Reassess
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeAssessment.userDecision !== 'pending' && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-ok flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="w-4 h-4" /> Reference locked for Cycle{' '}
                  {sbdState.activeCycle.cycleNumber + 1}.
                </span>
                <button
                  type="button"
                  onClick={() => resolveSbdAssessment(activeAssessment.id, 'reassess')}
                  className="text-xs font-mono text-gold-text underline"
                >
                  Re-run {SBD_LIFT_LABELS[activeLift]} Assessment
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Input Workflow for Mode A (Submaximal Default) or Mode B (True 1RM Opt-In) */
          <div className="p-4 sm:p-5 rounded-3xl bg-surface border border-line shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <span className="text-[10px] font-mono uppercase text-muted block">
                  Evaluating {liftName}
                </span>
                <strong className="text-sm font-mono text-ink">
                  Current Reference:{' '}
                  {effRef.referenceMax > 0 ? `${effRef.referenceMax} ${profile.unit}` : 'Not configured'}
                </strong>
              </div>

              {/* Mode Selector */}
              <div className="flex p-1 rounded-xl bg-canvas border border-ctrl text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setMode('submaximal')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                    mode === 'submaximal' ? 'bg-cta text-cta-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  Mode A · Submax RPE 8–9
                </button>
                <button
                  type="button"
                  onClick={() => setMode('true_1rm')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                    mode === 'true_1rm' ? 'bg-cta text-cta-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  Mode B · True 1RM Test
                </button>
              </div>
            </div>

            {mode === 'submaximal' ? (
              <div className="space-y-4">
                <p className="text-xs text-ink-2">
                  Default Evidence-Based Protocol: Work up to one crisp, technically clean heavy single around RPE 8–9 without grinding to failure.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                  <div className="p-3 rounded-2xl bg-canvas border border-ctrl">
                    <label className="text-[10px] text-muted uppercase font-bold block mb-1.5">
                      Top Heavy Load ({profile.unit})
                    </label>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSubLoad((v) => Math.max(increment, +(v - increment).toFixed(2)))
                        }
                        className="w-10 h-10 rounded-xl bg-surface border border-ctrl flex items-center justify-center"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="number"
                        step={increment}
                        value={subLoad}
                        onChange={(e) => setSubLoad(parseFloat(e.target.value) || 0)}
                        className="w-24 text-center font-display text-3xl font-black bg-transparent text-ink focus:outline-none tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setSubLoad((v) => +(v + increment).toFixed(2))}
                        className="w-10 h-10 rounded-xl bg-surface border border-ctrl flex items-center justify-center"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-canvas border border-ctrl space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] text-muted uppercase font-bold">
                        Reps Performed
                      </label>
                      <div className="flex gap-1">
                        {[1, 2, 3].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setSubReps(r)}
                            className={`w-8 h-8 rounded-lg font-bold border ${
                              subReps === r
                                ? 'bg-cta text-cta-ink border-cta'
                                : 'bg-surface border-ctrl text-ink-2'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] text-muted uppercase font-bold block mb-1">
                        RPE (Target 8–9)
                      </label>
                      <div className="flex flex-wrap gap-1">
                        {[7.5, 8, 8.5, 9, 9.5].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setSubRpe(r)}
                            className={`px-2.5 py-1 rounded-lg font-bold border text-xs ${
                              subRpe === r
                                ? 'bg-gold text-gold-ink border-gold-hover'
                                : 'bg-surface border-ctrl text-ink-2'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Technique Assessment */}
                <div>
                  <label className="text-[10px] font-mono uppercase text-muted font-bold block mb-1.5">
                    Technique Quality
                  </label>
                  <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                    {(['Clean', 'Controlled', 'Technical Deviation'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setSubTech(t)}
                        className={`py-2 px-2 rounded-xl border font-bold transition-all ${
                          subTech === t
                            ? t === 'Technical Deviation'
                              ? 'bg-danger-soft border-danger-border text-danger'
                              : 'bg-ok-soft border-ok-border text-ok'
                            : 'bg-canvas border-ctrl text-ink-2'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  value={subNotes}
                  onChange={(e) => setSubNotes(e.target.value)}
                  rows={2}
                  placeholder="Optional bar speed, bracing, or fatigue notes..."
                  className="w-full p-2.5 rounded-xl bg-canvas border border-ctrl text-xs text-ink"
                />

                {/* Transparent Live Calculation Preview */}
                <div className="p-3 rounded-2xl bg-linen border border-line text-xs space-y-1">
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-muted">Live e1RM Projection:</span>
                    <strong className="text-gold-text">
                      {previewE1RM.e1RM} {profile.unit} ({previewRec.changePercent > 0 ? '+' : ''}
                      {previewRec.changePercent}%)
                    </strong>
                  </div>
                  <p className="text-[11px] text-ink-2 leading-relaxed">{previewRec.explanation}</p>
                </div>

                <button
                  type="button"
                  onClick={handleSubmitAssessment}
                  disabled={subLoad <= 0}
                  className="w-full min-h-[48px] py-3 rounded-2xl bg-gold hover:bg-gold-hover text-gold-ink font-display text-xl uppercase font-black shadow-md transition-all"
                >
                  Calculate Progression Summary
                </button>
              </div>
            ) : (
              /* MODE B: Optional True 1RM Attempt Interface */
              <div className="space-y-4">
                <div className="p-3 rounded-2xl bg-gold/15 border border-gold/40 text-xs text-gold-deep flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-gold-text" />
                  <span>
                    True 1RM testing is optional and not required every four weeks. Stop immediately if bar path stalls or positioning degrades.
                  </span>
                </div>

                {/* Warmup Ramp Preview */}
                <div className="p-3 rounded-2xl bg-canvas border border-line space-y-1.5">
                  <span className="text-[10px] font-mono uppercase text-muted font-bold block">
                    Suggested Warmup Ramp toward {nextAttemptLoad} {profile.unit}
                  </span>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                    {warmupRamp.map((w) => (
                      <span
                        key={w.setNumber}
                        className="px-2.5 py-1 rounded-lg bg-surface border border-ctrl text-ink-2"
                      >
                        {w.weight} {profile.unit} × {w.reps} ({w.percentage}%)
                      </span>
                    ))}
                  </div>
                </div>

                {/* Attempt Recorder */}
                <div className="p-3 rounded-2xl bg-canvas border border-ctrl space-y-3 text-xs font-mono">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-ink">Log Single Attempt:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setNextAttemptLoad((v) =>
                            Math.max(increment, +(v - increment).toFixed(2))
                          )
                        }
                        className="w-9 h-9 rounded-lg bg-surface border border-ctrl flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        step={increment}
                        value={nextAttemptLoad}
                        onChange={(e) => setNextAttemptLoad(parseFloat(e.target.value) || 0)}
                        className="w-20 text-center py-1.5 rounded-lg bg-surface border border-ctrl font-bold text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => setNextAttemptLoad((v) => +(v + increment).toFixed(2))}
                        className="w-9 h-9 rounded-lg bg-surface border border-ctrl flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddAttempt(true)}
                      className="min-h-[44px] py-2 rounded-xl bg-ok-soft border border-ok-border text-ok font-bold"
                    >
                      + Log Successful Lift
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddAttempt(false)}
                      className="min-h-[44px] py-2 rounded-xl bg-danger-soft border border-danger-border text-danger font-bold"
                    >
                      + Log Missed Attempt
                    </button>
                  </div>

                  {attempts.length > 0 && (
                    <div className="space-y-1 pt-2 border-t border-line">
                      {attempts.map((a, i) => (
                        <div key={i} className="flex items-center justify-between">
                          <span>
                            Attempt {i + 1}: <strong>{a.load} {profile.unit}</strong>
                          </span>
                          <span className={a.success ? 'text-ok font-bold' : 'text-danger font-bold'}>
                            {a.success ? 'Good Lift' : 'Missed'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <textarea
                  value={trueNotes}
                  onChange={(e) => setTrueNotes(e.target.value)}
                  rows={2}
                  placeholder="Attempt notes..."
                  className="w-full p-2.5 rounded-xl bg-canvas border border-ctrl text-xs text-ink"
                />

                <button
                  type="button"
                  onClick={handleSubmitAssessment}
                  disabled={!attempts.some((a) => a.success)}
                  className="w-full min-h-[48px] py-3 rounded-2xl bg-gold hover:bg-gold-hover disabled:opacity-40 text-gold-ink font-display text-xl uppercase font-black shadow-md transition-all"
                >
                  Submit Tested 1RM ({attempts.some((a) => a.success) ? `${Math.max(...attempts.filter((a) => a.success).map((a) => a.load))} ${profile.unit}` : 'Log a good lift first'})
                </button>
              </div>
            )}
          </div>
        )}

        {/* Cycle Completion Footer */}
        <div className="pt-3 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs font-mono text-ink-2">
            Completed Lifts:{' '}
            <strong>
              {allEnabledLifts.filter((l) => sbdState.activeCycle.assessmentStatus[l] === 'completed').length} /{' '}
              {allEnabledLifts.length}
            </strong>
          </div>
          <button
            type="button"
            onClick={() => {
              advanceToNextSbdCycle();
              onClose();
            }}
            className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm"
          >
            <Flame className="w-4 h-4 text-cta-accent" />
            <span>Start Cycle {sbdState.activeCycle.cycleNumber + 1} with Approved References</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
