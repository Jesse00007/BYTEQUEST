import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Timer,
} from 'lucide-react';
import {
  CommercialGymExerciseBlock,
  ExerciseDefinition,
  ProtocolRunRecord,
  ProtocolTerminationCategory,
  WeightUnit,
} from '../../types';
import { buildProtocolExecutionPlan, getProtocolSafetyWarnings } from '../../utils/protocolEngine';
import { formatDurationSec } from '../../utils/sbdEngine';

interface ProtocolExecutionViewProps {
  run: ProtocolRunRecord;
  onUpdateRun: (updated: ProtocolRunRecord) => void;
  unit: WeightUnit;
  increment: number;
  allExercises: ExerciseDefinition[];
}

export const ProtocolExecutionView: React.FC<ProtocolExecutionViewProps> = ({
  run,
  onUpdateRun,
  unit,
  increment,
  allExercises,
}) => {
  const isCommercial = run.protocolId === 'timed_commercial_gym';
  const isHscs = run.protocolId === 'hscs';
  const isJscs = run.protocolId === 'jscs';

  const [blocks, setBlocks] = useState<CommercialGymExerciseBlock[]>(
    () => run.performedConfig.commercialBlocks || []
  );
  const [activeBlockIdx, setActiveBlockIdx] = useState(0);
  const [subPickerOpen, setSubPickerOpen] = useState(false);
  const [subSearch, setSubSearch] = useState('');

  // Timers
  const [overallStartedAtMs, setOverallStartedAtMs] = useState<number | null>(() =>
    run.repSequence.length > 0 ? Date.now() - run.elapsedDurationSec * 1000 : null
  );
  const [blockStartedAtMs, setBlockStartedAtMs] = useState<number | null>(null);
  const [restRemainingSec, setRestRemainingSec] = useState<number>(0);
  const [restActive, setRestActive] = useState(false);
  const [, setTick] = useState(0);

  // Per-bout controls
  const [workingWeight, setWorkingWeight] = useState<number>(run.workingLoad || 40);
  const [hscsRepsTarget, setHscsRepsTarget] = useState<number>(
    run.performedConfig.stepDownSequence?.[0] || 5
  );
  const [hscsRestSec, setHscsRestSec] = useState<number>(run.performedConfig.intraRestSec || 15);
  const [amrapInput, setAmrapInput] = useState<string>(
    run.amrapReps !== undefined ? String(run.amrapReps) : ''
  );
  const [terminationNote, setTerminationNote] = useState(run.terminationReason || '');
  const [showFinishForm, setShowFinishForm] = useState(false);

  useEffect(() => {
    if (!overallStartedAtMs && !blockStartedAtMs && !restActive) return;
    const id = window.setInterval(() => {
      setTick((t) => t + 1);
      if (restActive) {
        setRestRemainingSec((prev) => {
          if (prev <= 1) {
            setRestActive(false);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [overallStartedAtMs, blockStartedAtMs, restActive]);

  const nowMs = Date.now();
  const overallElapsedSec = overallStartedAtMs
    ? Math.max(0, Math.floor((nowMs - overallStartedAtMs) / 1000))
    : run.elapsedDurationSec || 0;
  const totalSessionCapSec =
    run.timeWindowSec || (run.performedConfig.commercialSessionDurationMin || 30) * 60;
  const overallRemainingSec = Math.max(0, totalSessionCapSec - overallElapsedSec);

  const currentCommercialBlock = blocks[activeBlockIdx];
  const blockElapsedSec = blockStartedAtMs
    ? Math.max(0, Math.floor((nowMs - blockStartedAtMs) / 1000))
    : 0;
  const blockCapSec = currentCommercialBlock?.durationSec || 300;
  const blockRemainingSec = Math.max(0, blockCapSec - blockElapsedSec);

  const plan = useMemo(
    () =>
      buildProtocolExecutionPlan({
        config: run.performedConfig,
        referenceMax: run.referenceStrength || 100,
        unit,
        increment,
      }),
    [increment, run.performedConfig, run.referenceStrength, unit]
  );

  const exerciseDef = useMemo(
    () => allExercises.find((e) => e.id === run.exerciseId),
    [allExercises, run.exerciseId]
  );

  const warnings = useMemo(
    () =>
      getProtocolSafetyWarnings({
        config: run.performedConfig,
        exercise: exerciseDef,
      }),
    [exerciseDef, run.performedConfig]
  );

  const startClockIfNeeded = () => {
    if (!overallStartedAtMs) setOverallStartedAtMs(Date.now());
    if (!blockStartedAtMs) setBlockStartedAtMs(Date.now());
  };

  const logBout = (repsCompleted: number, isAmrap = false) => {
    startClockIfNeeded();
    const blockWeight = isCommercial
      ? currentCommercialBlock?.workingLoad || workingWeight
      : workingWeight;
    const nextStepIdx = run.repSequence.length + 1;
    const entry = {
      stepIndex: nextStepIdx,
      clusterIndex: isCommercial ? activeBlockIdx + 1 : nextStepIdx,
      reps: repsCompleted,
      targetPercent: run.performedConfig.targetPercent,
      actualLoad: blockWeight,
      restTakenSec: isHscs
        ? hscsRestSec
        : isCommercial
        ? currentCommercialBlock?.restBetweenBoutsSec || 20
        : run.performedConfig.intraRestSec,
      status: 'completed' as const,
      isAmrap,
      timestamp: new Date().toISOString(),
    };

    const nextSeq = [...run.repSequence, entry];
    const completedRepsTotal = nextSeq.reduce((sum, r) => sum + r.reps, 0);
    const totalVolume = nextSeq.reduce((sum, r) => sum + r.reps * r.actualLoad, 0);

    onUpdateRun({
      ...run,
      workingLoad: blockWeight,
      repSequence: nextSeq,
      completedRepsTotal,
      clustersOrSetsCompleted: nextSeq.length,
      totalVolume: Math.round(totalVolume * 100) / 100,
      elapsedDurationSec: overallElapsedSec,
      amrapReps: isAmrap ? repsCompleted : run.amrapReps,
    });

    if (!isAmrap) {
      const restDuration = isHscs
        ? hscsRestSec
        : isCommercial
        ? currentCommercialBlock?.restBetweenBoutsSec || 20
        : plan.steps[nextStepIdx - 1]?.restAfterSec || run.performedConfig.intraRestSec || 15;
      if (restDuration > 0) {
        setRestRemainingSec(restDuration);
        setRestActive(true);
      }
    }
  };

  const handleTerminateOrComplete = (category: ProtocolTerminationCategory) => {
    const parsedAmrap = parseInt(amrapInput, 10);
    const nextAmrap = Number.isFinite(parsedAmrap) && parsedAmrap > 0 ? parsedAmrap : run.amrapReps;
    onUpdateRun({
      ...run,
      terminationCategory: category,
      terminationReason: terminationNote.trim() || undefined,
      amrapReps: nextAmrap,
      elapsedDurationSec: overallElapsedSec,
      completedAt: new Date().toISOString(),
    });
    setRestActive(false);
    setShowFinishForm(false);
  };

  const handleSubstituteCommercialExercise = (ex: ExerciseDefinition) => {
    const nextBlocks = blocks.map((b, i) =>
      i === activeBlockIdx ? { ...b, exerciseId: ex.id, exerciseName: ex.name } : b
    );
    setBlocks(nextBlocks);
    onUpdateRun({
      ...run,
      performedConfig: {
        ...run.performedConfig,
        commercialBlocks: nextBlocks,
      },
      exerciseName: nextBlocks.map((b) => b.exerciseName).join(' · '),
    });
    setSubPickerOpen(false);
    setSubSearch('');
  };

  const updateCurrentCommercialLoad = (nextLoad: number) => {
    const safe = Math.max(0, Math.round(nextLoad * 100) / 100);
    const nextBlocks = blocks.map((b, i) =>
      i === activeBlockIdx ? { ...b, workingLoad: safe } : b
    );
    setBlocks(nextBlocks);
    setWorkingWeight(safe);
    onUpdateRun({
      ...run,
      performedConfig: {
        ...run.performedConfig,
        commercialBlocks: nextBlocks,
      },
    });
  };

  const filteredExercises = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return (
      q
        ? allExercises.filter(
            (e) => e.name.toLowerCase().includes(q) || e.category.toLowerCase().includes(q)
          )
        : allExercises
    ).slice(0, 20);
  }, [allExercises, subSearch]);

  const currentCommercialBouts = useMemo(
    () => run.repSequence.filter((r) => r.clusterIndex === activeBlockIdx + 1),
    [activeBlockIdx, run.repSequence]
  );

  return (
    <div className="bg-surface border border-line rounded-3xl p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-gold-text">
            {run.protocolId.replace(/_/g, ' ')} Protocol Execution
          </p>
          <h3 className="text-lg font-black uppercase tracking-tight text-ink">
            {run.protocolName}
          </h3>
          {!isCommercial && (
            <p className="text-xs font-bold text-muted">{run.exerciseName}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-2 rounded-xl bg-linen border border-line text-right">
            <p className="text-[10px] font-bold uppercase text-muted">
              {run.timeWindowSec ? 'Window Left' : 'Elapsed'}
            </p>
            <p className="text-sm font-black font-mono text-ink">
              {run.timeWindowSec
                ? formatDurationSec(overallRemainingSec)
                : formatDurationSec(overallElapsedSec)}
            </p>
          </div>
          {!overallStartedAtMs ? (
            <button
              type="button"
              onClick={startClockIfNeeded}
              className="min-h-[44px] px-3.5 rounded-xl bg-cta text-cta-ink text-xs font-black uppercase flex items-center gap-1.5"
            >
              <Play className="w-4 h-4" /> Start Clock
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowFinishForm(!showFinishForm)}
              className="min-h-[44px] px-3.5 rounded-xl border border-danger/40 bg-danger-soft text-danger text-xs font-black uppercase flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5" /> Finish / Stop
            </button>
          )}
        </div>
      </div>

      {/* Contextual Warnings */}
      {warnings.map((w, i) => (
        <div
          key={i}
          className="rounded-xl p-3 border bg-gold-soft border-gold/30 text-gold-text flex items-start gap-2 text-xs"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-black uppercase text-[10px]">{w.title}</p>
            <p className="leading-relaxed">{w.message}</p>
          </div>
        </div>
      ))}

      {/* Intra-Bout Rest Countdown Banner */}
      {restActive && restRemainingSec > 0 && (
        <div className="bg-cta text-cta-ink rounded-2xl p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Timer className="w-5 h-5" />
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest opacity-80">
                Intra-Cluster Rest Countdown
              </p>
              <p className="text-xl font-black font-mono">
                {formatDurationSec(restRemainingSec)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRestRemainingSec((s) => s + 5)}
              className="min-h-[40px] px-2.5 rounded-lg bg-white/15 text-xs font-bold"
            >
              +5s
            </button>
            <button
              type="button"
              onClick={() => {
                setRestActive(false);
                setRestRemainingSec(0);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-white text-black text-xs font-black uppercase"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {/* TIMED COMMERCIAL-GYM BLOCK EXECUTION */}
      {isCommercial && blocks.length > 0 && currentCommercialBlock ? (
        <div className="space-y-3">
          {/* Block Switcher Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {blocks.map((blk, idx) => {
              const boutsCount = run.repSequence.filter((r) => r.clusterIndex === idx + 1).length;
              const isCur = idx === activeBlockIdx;
              return (
                <button
                  key={blk.id}
                  type="button"
                  onClick={() => {
                    setActiveBlockIdx(idx);
                    setBlockStartedAtMs(Date.now());
                    setWorkingWeight(blk.workingLoad || workingWeight);
                  }}
                  className={`min-h-[52px] p-2.5 rounded-xl border text-left transition ${
                    isCur
                      ? 'bg-cta text-cta-ink border-cta'
                      : 'bg-linen text-ink border-line hover:border-ctrl'
                  }`}
                >
                  <p className="text-[10px] font-black uppercase opacity-75">
                    Block {idx + 1} · {Math.round(blk.durationSec / 60)}m
                  </p>
                  <p className="text-xs font-black truncate">{blk.exerciseName}</p>
                  <p className="text-[10px] opacity-80">{boutsCount} bouts</p>
                </button>
              );
            })}
          </div>

          {/* Current Block Active Card */}
          <div className="bg-linen border border-line rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-gold-text">
                  Active Block ({activeBlockIdx + 1}/{blocks.length})
                </p>
                <h4 className="text-base font-black text-ink">
                  {currentCommercialBlock.exerciseName}
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-surface border border-line text-xs font-mono font-black text-ink">
                  {formatDurationSec(blockRemainingSec)} left
                </span>
                <button
                  type="button"
                  onClick={() => setSubPickerOpen(!subPickerOpen)}
                  className="min-h-[38px] px-2.5 rounded-lg border border-ctrl bg-surface text-xs font-bold text-ink flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Swap
                </button>
              </div>
            </div>

            {subPickerOpen && (
              <div className="bg-surface border border-line rounded-xl p-3 space-y-2">
                <input
                  type="text"
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  placeholder="Substitute with any available exercise..."
                  className="w-full min-h-[40px] px-3 rounded-lg border border-ctrl bg-linen text-ink text-xs"
                />
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {filteredExercises.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handleSubstituteCommercialExercise(ex)}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-track text-xs font-bold text-ink flex justify-between"
                    >
                      <span>{ex.name}</span>
                      <span className="text-[10px] text-muted uppercase">{ex.equipment}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div className="bg-surface border border-line rounded-xl p-2.5">
                <p className="text-[10px] font-bold uppercase text-muted">Load ({unit})</p>
                <input
                  type="number"
                  step={increment}
                  value={currentCommercialBlock.workingLoad ?? workingWeight}
                  onChange={(e) =>
                    updateCurrentCommercialLoad(parseFloat(e.target.value) || 0)
                  }
                  className="w-full mt-1 font-black text-sm text-ink bg-transparent focus:outline-none"
                />
              </div>
              <div className="bg-surface border border-line rounded-xl p-2.5">
                <p className="text-[10px] font-bold uppercase text-muted">Reps / Bout</p>
                <p className="mt-1 font-black text-sm text-ink">
                  {currentCommercialBlock.repsPerBout} reps
                </p>
              </div>
              <div className="bg-surface border border-line rounded-xl p-2.5">
                <p className="text-[10px] font-bold uppercase text-muted">Bout Rest</p>
                <p className="mt-1 font-black text-sm text-ink">
                  {currentCommercialBlock.restBetweenBoutsSec}s
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => logBout(currentCommercialBlock.repsPerBout)}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-cta text-cta-ink text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                Log Bout ({currentCommercialBlock.repsPerBout} reps @{' '}
                {currentCommercialBlock.workingLoad ?? workingWeight} {unit})
              </button>
              {activeBlockIdx < blocks.length - 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = activeBlockIdx + 1;
                    setActiveBlockIdx(nextIdx);
                    setBlockStartedAtMs(Date.now());
                    setWorkingWeight(blocks[nextIdx].workingLoad || workingWeight);
                    setRestActive(false);
                  }}
                  className="min-h-[48px] px-4 rounded-xl border border-ctrl bg-surface text-xs font-black uppercase text-ink flex items-center gap-1.5"
                >
                  Next Block <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-muted pt-1">
              <span>
                Block Bouts: <strong className="text-ink">{currentCommercialBouts.length}</strong> (
                {currentCommercialBouts.reduce((s, r) => s + r.reps, 0)} reps)
              </span>
              <span>
                Session Total: <strong className="text-ink">{run.completedRepsTotal} reps</strong> ·{' '}
                <strong className="text-ink">
                  {run.totalVolume} {unit}
                </strong>
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* INDIVIDUAL EXERCISE PROTOCOL EXECUTION (HSCS / JSCS / Standalone Clusters) */
        <div className="bg-linen border border-line rounded-2xl p-4 space-y-3.5">
          {/* Sequence Strip */}
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-ink-2">
              {isHscs
                ? `HSCS (${run.performedConfig.rmReferenceLabel || '10-15RM'}) · Target: ${hscsRepsTarget} reps · Rest: ${hscsRestSec}s`
                : isJscs
                ? `JSCS (${run.performedConfig.rmReferenceLabel || '15RM'}) · 5 reps · ${run.performedConfig.intraRestSec}s → Technical Failure`
                : plan.modeLabel}
            </span>
            <span className="font-black text-ink">
              {run.repSequence.length} bouts · {run.completedRepsTotal} reps
            </span>
          </div>

          {/* HSCS Step-Down Controls */}
          {isHscs && (
            <div className="space-y-2 bg-surface border border-line rounded-xl p-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted">
                HSCS Adaptive Step-Down (Drop Reps When Fatigue Mounts)
              </p>
              <div className="flex flex-wrap gap-2">
                {[5, 4, 3].map((rTarget) => (
                  <button
                    key={rTarget}
                    type="button"
                    onClick={() => setHscsRepsTarget(rTarget)}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-black transition ${
                      hscsRepsTarget === rTarget
                        ? 'bg-cta text-cta-ink border-cta'
                        : 'bg-linen text-ink border-line'
                    }`}
                  >
                    {rTarget} Reps
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setHscsRestSec(hscsRestSec === 15 ? 20 : 15)}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-black transition ${
                    hscsRestSec >= 20
                      ? 'bg-gold text-gold-ink border-gold'
                      : 'bg-linen text-ink border-line'
                  }`}
                >
                  Rest: {hscsRestSec}s {hscsRestSec === 15 ? '→ Boost to 20s' : '(Boosted)'}
                </button>
              </div>
            </div>
          )}

          {/* Working Load Adjuster */}
          <div className="flex items-center justify-between gap-2 bg-surface border border-line rounded-xl px-3 py-2">
            <span className="text-xs font-bold text-muted">Working Weight ({unit})</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWorkingWeight((w) => Math.max(0, w - increment))}
                className="min-h-[38px] min-w-[38px] rounded-lg border border-ctrl bg-linen font-black text-ink"
              >
                −
              </button>
              <input
                type="number"
                step={increment}
                value={workingWeight}
                onChange={(e) => setWorkingWeight(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-20 text-center font-black text-sm text-ink bg-transparent"
              />
              <button
                type="button"
                onClick={() => setWorkingWeight((w) => w + increment)}
                className="min-h-[38px] min-w-[38px] rounded-lg border border-ctrl bg-linen font-black text-ink"
              >
                +
              </button>
            </div>
          </div>

          {/* Primary Log Bout Action */}
          <button
            type="button"
            onClick={() =>
              logBout(
                isHscs
                  ? hscsRepsTarget
                  : isJscs
                  ? run.performedConfig.repsPerCluster || 5
                  : plan.steps[run.repSequence.length]?.repsInStep ||
                    run.performedConfig.repsPerCluster ||
                    5
              )
            }
            className="w-full min-h-[50px] rounded-xl bg-cta text-cta-ink text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2"
          >
            <Flame className="w-4 h-4" />
            Log Bout #{run.repSequence.length + 1} (
            {isHscs ? hscsRepsTarget : run.performedConfig.repsPerCluster || 5} reps @ {workingWeight}{' '}
            {unit})
          </button>

          {/* Optional AMRAP Finisher */}
          {run.performedConfig.allowOptionalAmrap && (
            <div className="flex items-center gap-2 bg-surface border border-line rounded-xl p-2.5">
              <input
                type="number"
                min={1}
                max={50}
                value={amrapInput}
                onChange={(e) => setAmrapInput(e.target.value)}
                placeholder="Optional final AMRAP reps..."
                className="flex-1 min-h-[40px] px-3 rounded-lg border border-ctrl bg-linen text-ink text-xs font-bold"
              />
              <button
                type="button"
                onClick={() => {
                  const n = parseInt(amrapInput, 10);
                  if (Number.isFinite(n) && n > 0) logBout(n, true);
                }}
                className="min-h-[40px] px-3.5 rounded-lg bg-gold text-gold-ink text-xs font-black uppercase"
              >
                Log AMRAP
              </button>
            </div>
          )}
        </div>
      )}

      {/* Finish / Termination Sheet */}
      {showFinishForm && (
        <div className="bg-linen border border-danger/30 rounded-2xl p-4 space-y-3">
          <p className="text-xs font-black uppercase text-danger">
            Complete or Terminate Protocol Early
          </p>
          <input
            type="text"
            value={terminationNote}
            onChange={(e) => setTerminationNote(e.target.value)}
            placeholder="Optional note (e.g. technical failure reached, voluntary stop to preserve quality)..."
            className="w-full min-h-[42px] px-3 rounded-xl border border-ctrl bg-surface text-ink text-xs"
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => handleTerminateOrComplete('completed')}
              className="min-h-[44px] px-3 rounded-xl bg-ok-soft text-ok text-xs font-black uppercase"
            >
              Completed Plan
            </button>
            <button
              type="button"
              onClick={() => handleTerminateOrComplete('technical_failure')}
              className="min-h-[44px] px-3 rounded-xl bg-gold-soft text-gold-text text-xs font-black uppercase"
            >
              Tech Failure
            </button>
            <button
              type="button"
              onClick={() => handleTerminateOrComplete('voluntary_termination')}
              className="min-h-[44px] px-3 rounded-xl bg-surface border border-ctrl text-ink text-xs font-black uppercase"
            >
              Voluntary Stop
            </button>
            <button
              type="button"
              onClick={() => handleTerminateOrComplete('time_expired')}
              className="min-h-[44px] px-3 rounded-xl bg-surface border border-line text-muted text-xs font-black uppercase"
            >
              Time Cap Hit
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
