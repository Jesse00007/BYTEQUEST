import React, { useState, useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  History,
  Layers,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { ClusterProtocolId, ProtocolRunRecord, SBDLiftKey, SBDSessionBlockRecord, SBDWeekNumber } from '../../types';
import {
  SBD_LIFT_LABELS,
  SBD_PHASE_BY_WEEK,
  calculateSBDLoad,
  checkRepeatedPoorPerformance,
  getEffectiveReference,
  getEquipmentIncrement,
  getLiftDisplayName,
} from '../../utils/sbdEngine';
import {
  buildExtendedPrescriptionPlan,
  evaluateProtocolProgression,
  isExtendedClusterProtocol,
} from '../../utils/protocolEngine';
import { getProtocolDisplayName } from '../../data/clusterProtocols';
import { SBDAssessmentModal } from './SBDAssessmentModal';
import { formatLocalDateDisplay } from '../../utils/dateUtils';

interface ChartPoint {
  label: string;
  value: number;
}

const RealDataSparkChart: React.FC<{
  title: string;
  unit: string;
  points: ChartPoint[];
  emptyMessage: string;
  colorClass?: string;
}> = ({ title, unit, points, emptyMessage, colorClass = 'text-gold-text' }) => {
  if (points.length === 0) {
    return (
      <div className="p-4 rounded-2xl bg-canvas border border-line space-y-1.5">
        <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-ink block">
          {title}
        </span>
        <p className="text-xs text-muted py-4 text-center font-mono">{emptyMessage}</p>
      </div>
    );
  }

  const vals = points.map((p) => p.value);
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const range = Math.max(1, maxVal - minVal);
  const latest = points[points.length - 1];

  return (
    <div className="p-4 rounded-2xl bg-canvas border border-line space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-ink">
          {title}
        </span>
        <span className={`font-mono text-sm font-bold tabular-nums ${colorClass}`}>
          {latest.value}
          {unit}
        </span>
      </div>

      {points.length === 1 ? (
        <div className="py-3 flex items-center justify-between text-xs font-mono text-ink-2 border-t border-line">
          <span>Logged Point ({points[0].label})</span>
          <strong className="text-ink">
            {points[0].value}
            {unit}
          </strong>
        </div>
      ) : (
        <svg viewBox="0 0 260 68" className="w-full h-16 overflow-visible">
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={colorClass}
            points={points
              .map((p, idx) => {
                const x = (idx / Math.max(1, points.length - 1)) * 244 + 8;
                const y = 54 - ((p.value - minVal) / range) * 40;
                return `${x},${y}`;
              })
              .join(' ')}
          />
          {points.map((p, idx) => {
            const x = (idx / Math.max(1, points.length - 1)) * 244 + 8;
            const y = 54 - ((p.value - minVal) / range) * 40;
            return (
              <circle
                key={`${p.label}-${idx}`}
                cx={x}
                cy={y}
                r="3.5"
                fill="currentColor"
                className={colorClass}
              />
            );
          })}
        </svg>
      )}

      <div className="flex items-center justify-between text-[10px] font-mono text-muted">
        <span>{points[0].label}</span>
        <span>{points.length} genuine log{points.length === 1 ? '' : 's'}</span>
        <span>{latest.label}</span>
      </div>
    </div>
  );
};

export const SBDDashboardView: React.FC = () => {
  const {
    sbdState,
    sessions,
    allExercises,
    profile,
    setActiveTab,
    startNewSbdCycle,
    pauseSbdCycle,
    resumeSbdCycle,
    resetSbdCycle,
    setSbdCycleWeek,
    skipSbdCycle,
    startExtraProtocolWorkoutSession,
  } = useFitness();

  const [selectedLift, setSelectedLift] = useState<SBDLiftKey>('squat');
  const [assessmentModalOpen, setAssessmentModalOpen] = useState<boolean>(false);
  const [assessmentLift, setAssessmentLift] = useState<SBDLiftKey>('squat');
  const [compareCycleId, setCompareCycleId] = useState<string>('');
  const [showCycleControls, setShowCycleControls] = useState<boolean>(false);
  const [showDetailedMetrics, setShowDetailedMetrics] = useState<boolean>(false);
  const [showChartsAndHistory, setShowChartsAndHistory] = useState<boolean>(false);
  const [showCycleHistory, setShowCycleHistory] = useState<boolean>(false);
  const [showProtocolTools, setShowProtocolTools] = useState<boolean>(false);

  const { activeCycle, cycleHistory, programme } = sbdState;
  const currentWeek = activeCycle.currentWeek;
  const currentPhase = SBD_PHASE_BY_WEEK[currentWeek];

  // Collect all committed SBD blocks across real sessions
  const allLoggedBlocks = useMemo(() => {
    const out: Array<SBDSessionBlockRecord & { sessionDate: string }> = [];
    for (const s of sessions) {
      if (s.sbdBlocks) {
        for (const blk of s.sbdBlocks) {
          out.push({
            ...blk,
            sessionDate: s.completedAt || s.timestamp,
          });
        }
      }
    }
    return out;
  }, [sessions]);

  const selectedLiftBlocks = useMemo(
    () => allLoggedBlocks.filter((b) => b.lift === selectedLift),
    [allLoggedBlocks, selectedLift]
  );

  const liftCfg = programme.lifts[selectedLift];
  const effRef = getEffectiveReference(liftCfg);
  const increment = getEquipmentIncrement(programme, liftCfg, profile.unit);
  const currentWeekSpec =
    activeCycle.weekSnapshots[selectedLift]?.[currentWeek] ||
    liftCfg.weeklyPrescriptions[currentWeek];
  const currentPlan = buildExtendedPrescriptionPlan({
    prescription: currentWeekSpec,
    referenceMax: effRef.referenceMax,
    unit: profile.unit,
    increment,
  });
  const currentLoad = calculateSBDLoad(effRef.referenceMax, currentPlan.targetPercent, increment);
  const poorCheck = checkRepeatedPoorPerformance(selectedLift, sessions, sbdState);

  const extendedProtocolProgressionCards = useMemo(() => {
    const allRuns = [...(sbdState.protocolRuns || [])];
    const extendedBlocks = allLoggedBlocks.filter((b) => isExtendedClusterProtocol(b.protocolUsed));
    const protocolIds = new Set<ClusterProtocolId>();
    allRuns.forEach((r) => protocolIds.add(r.protocolId));
    extendedBlocks.forEach((b) => protocolIds.add(b.protocolUsed));

    return Array.from(protocolIds).map((pid) => {
      const runsForPid: Array<ProtocolRunRecord | SBDSessionBlockRecord> = [
        ...allRuns.filter((r) => r.protocolId === pid),
        ...extendedBlocks.filter((b) => b.protocolUsed === pid),
      ];
      return {
        protocolId: pid,
        protocolName: getProtocolDisplayName(pid),
        count: runsForPid.length,
        evaluation: evaluateProtocolProgression({
          protocolId: pid,
          runs: runsForPid,
          unit: profile.unit,
          increment,
        }),
      };
    });
  }, [allLoggedBlocks, increment, profile.unit, sbdState.protocolRuns]);

  // Genuine HCS vs CAT metrics separated (Part 12.2)
  const hcsTotalSinglesCompleted = selectedLiftBlocks.reduce(
    (sum, b) => sum + (b.protocolUsed === 'hcs' || b.protocolUsed === 'strength_accumulation' ? b.completedRepsTotal : 0),
    0
  );
  const hcsPrescribedTotal = selectedLiftBlocks.reduce(
    (sum, b) => sum + (b.protocolUsed === 'hcs' || b.protocolUsed === 'strength_accumulation' ? b.prescribedRepsTotal : 0),
    0
  );
  const hcsMissedTotal = selectedLiftBlocks.reduce((sum, b) => sum + b.missedRepsTotal, 0);
  const terminationCount = selectedLiftBlocks.filter((b) => b.terminatedEarly).length;

  const catSetsCompleted = selectedLiftBlocks.reduce(
    (sum, b) => sum + b.catRecords.filter((c) => c.status === 'completed').length,
    0
  );
  const catSetsOmitted = selectedLiftBlocks.reduce((sum, b) => sum + (b.catOmittedSets || 0), 0);

  const rpeValues = selectedLiftBlocks
    .map((b) => b.blockRpe)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const typicalRpe =
    rpeValues.length > 0
      ? Math.round((rpeValues.reduce((a, b) => a + b, 0) / rpeValues.length) * 10) / 10
      : null;

  const liftAssessments = sbdState.assessments.filter((a) => a.lift === selectedLift);
  const liftRefHistory = sbdState.referenceHistory.filter((r) => r.lift === selectedLift);

  // Real Chart Series (no fabricated data points)
  const e1rmPoints: ChartPoint[] = useMemo(() => {
    const assessPts = [...liftAssessments]
      .reverse()
      .map((a) => ({
        label: `C${a.cycleNumber}`,
        value: a.assessed1RM,
      }));
    if (assessPts.length > 0) return assessPts;
    return [...liftRefHistory].reverse().map((r) => ({
      label: formatLocalDateDisplay(r.timestamp),
      value: r.value,
    }));
  }, [liftAssessments, liftRefHistory]);

  const workingLoadPoints: ChartPoint[] = useMemo(
    () =>
      [...selectedLiftBlocks]
        .reverse()
        .filter((b) => b.completedRepsTotal > 0)
        .map((b) => ({
          label: `C${b.cycleNumber}·W${b.weekNumber}`,
          value: b.roundedWorkingLoad,
        })),
    [selectedLiftBlocks]
  );

  const completionRatePoints: ChartPoint[] = useMemo(
    () =>
      [...selectedLiftBlocks]
        .reverse()
        .filter((b) => b.prescribedRepsTotal > 0 && (b.completedRepsTotal > 0 || b.missedRepsTotal > 0 || b.terminatedEarly))
        .map((b) => ({
          label: `C${b.cycleNumber}·W${b.weekNumber}`,
          value: Math.round((b.completedRepsTotal / b.prescribedRepsTotal) * 100),
        })),
    [selectedLiftBlocks]
  );

  const rpePoints: ChartPoint[] = useMemo(
    () =>
      [...selectedLiftBlocks]
        .reverse()
        .filter((b) => typeof b.blockRpe === 'number')
        .map((b) => ({
          label: `C${b.cycleNumber}·W${b.weekNumber}`,
          value: b.blockRpe as number,
        })),
    [selectedLiftBlocks]
  );

  const comparedCycle =
    cycleHistory.find((c) => c.id === compareCycleId) || cycleHistory[0] || null;

  return (
    <div className="flex flex-col min-h-screen px-4 pt-5 pb-36 max-w-4xl mx-auto w-full space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 pb-4 border-b border-line">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink flex items-center justify-center shadow-sm"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-gold-text font-bold block">
              4-Week Progression Waves
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight text-ink">
              SBD Strength Engine
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('splits')}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-surface hover:bg-linen border border-ctrl text-xs font-mono font-bold text-ink flex items-center gap-1.5 shadow-sm"
        >
          <SlidersHorizontal className="w-4 h-4 text-gold-text" />
          <span className="hidden sm:inline">Configure Splits</span>
          <span className="sm:hidden">Config</span>
        </button>
      </header>

      {/* Post-Reload Assessment Highlight Banner */}
      {(programme.cycleStatus === 'awaiting_assessment' || currentWeek === 4) && (
        <section className="p-4 sm:p-5 rounded-3xl bg-gold/15 border border-gold/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold block">
              {programme.cycleStatus === 'awaiting_assessment'
                ? 'Week 4 Reload Complete · Assessment Ready'
                : 'Week 4 Reload & Post-Wave Assessment Window'}
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-black uppercase text-ink">
              Verify Cycle {activeCycle.cycleNumber} Strength & Set Cycle {activeCycle.cycleNumber + 1}
            </h2>
            <p className="text-xs text-ink-2 mt-0.5">
              Perform submaximal RPE 8–9 singles (default) or opt-in True 1RM verification independently for Squat, Bench, and Deadlift.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setAssessmentLift(selectedLift);
              setAssessmentModalOpen(true);
            }}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono text-xs font-bold uppercase tracking-wider shrink-0 flex items-center justify-center gap-2 shadow-sm"
          >
            <Award className="w-4 h-4 text-cta-accent" />
            <span>Open Strength Assessment</span>
          </button>
        </section>
      )}

      {/* ================================================================
          12.1 OVERVIEW & CYCLE LIFECYCLE CONTROLS
         ================================================================ */}
      <section className="bg-surface border border-line rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-2xl sm:text-3xl font-black uppercase text-ink">
                Cycle {activeCycle.cycleNumber} · Week {currentWeek} of 4
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg text-[10px] font-mono font-bold uppercase border ${
                  programme.cycleStatus === 'paused'
                    ? 'bg-linen border-ctrl text-muted'
                    : programme.cycleStatus === 'awaiting_assessment'
                    ? 'bg-gold/15 border-gold/40 text-gold-text'
                    : 'bg-ok-soft border-ok-border text-ok'
                }`}
              >
                {programme.cycleStatus.replace('_', ' ')}
              </span>
            </div>
            <p className="text-xs font-mono text-ink-2 mt-0.5">
              Phase: <strong className="text-gold-text">{currentPhase}</strong> · Upcoming:{' '}
              {currentWeek < 4 ? 'Reload in Week 4' : 'Post-Reload Assessment → Cycle ' + (activeCycle.cycleNumber + 1)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
            <button
              type="button"
              onClick={() => {
                setAssessmentLift(selectedLift);
                setAssessmentModalOpen(true);
              }}
              className="px-3 py-2 rounded-xl bg-cta text-cta-ink font-bold flex items-center gap-1.5"
            >
              <Award className="w-3.5 h-3.5 text-cta-accent" /> Assess Strength
            </button>
            <button
              type="button"
              onClick={() => setShowCycleControls((v) => !v)}
              className="px-3 py-2 rounded-xl bg-canvas border border-ctrl text-ink-2 hover:text-ink font-bold flex items-center gap-1"
            >
              <span>Cycle Controls</span>
              {showCycleControls ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {showCycleControls && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono pt-1 pb-2 border-b border-line">
            <button
              type="button"
              onClick={programme.cycleStatus === 'paused' ? resumeSbdCycle : pauseSbdCycle}
              className="px-3 py-2 rounded-xl bg-canvas border border-ctrl text-ink hover:border-gold font-bold flex items-center gap-1"
            >
              {programme.cycleStatus === 'paused' ? (
                <>
                  <Play className="w-3.5 h-3.5 text-ok" /> Resume
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-gold-text" /> Pause
                </>
              )}
            </button>
            <button
              type="button"
              onClick={resetSbdCycle}
              className="px-3 py-2 rounded-xl bg-canvas border border-ctrl text-ink-2 hover:text-ink font-bold flex items-center gap-1"
              title="Reset Current Cycle back to Week 1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              type="button"
              onClick={skipSbdCycle}
              className="px-3 py-2 rounded-xl bg-canvas border border-ctrl text-ink-2 hover:text-ink font-bold flex items-center gap-1"
            >
              <SkipForward className="w-3.5 h-3.5" /> Skip Cycle
            </button>
            <button
              type="button"
              onClick={startNewSbdCycle}
              className="px-3 py-2 rounded-xl bg-canvas border border-gold/50 text-gold-text font-bold flex items-center gap-1"
            >
              <Flame className="w-3.5 h-3.5" /> New Cycle
            </button>
          </div>
        )}

        {/* Week Jump Stepper */}
        <div className="grid grid-cols-4 gap-2 text-xs font-mono">
          {([1, 2, 3, 4] as SBDWeekNumber[]).map((w) => {
            const isActive = currentWeek === w;
            return (
              <button
                key={w}
                type="button"
                onClick={() => setSbdCycleWeek(w)}
                className={`p-2.5 rounded-2xl border text-left transition-all ${
                  isActive
                    ? 'bg-cta text-cta-ink border-cta shadow-sm'
                    : 'bg-canvas border-ctrl text-ink-2 hover:border-gold'
                }`}
              >
                <span className="font-bold block">Week {w}</span>
                <span className="text-[10px] opacity-80 block truncate">
                  {SBD_PHASE_BY_WEEK[w]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Three Independent Status Cards: Squat, Bench, Deadlift */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(['squat', 'bench', 'deadlift'] as SBDLiftKey[]).map((lk) => {
            const cfg = programme.lifts[lk];
            const eff = getEffectiveReference(cfg);
            const inc = getEquipmentIncrement(programme, cfg, profile.unit);
            const wkSpec =
              activeCycle.weekSnapshots[lk]?.[currentWeek] || cfg.weeklyPrescriptions[currentWeek];
            const wkPlan = buildExtendedPrescriptionPlan({
              prescription: wkSpec,
              referenceMax: eff.referenceMax,
              unit: profile.unit,
              increment: inc,
            });
            const nextLoad = calculateSBDLoad(eff.referenceMax, wkPlan.targetPercent, inc);
            const wkCompleted = activeCycle.completedWeeksByLift[lk]?.includes(currentWeek);
            const poor = checkRepeatedPoorPerformance(lk, sessions, sbdState);

            return (
              <button
                key={lk}
                type="button"
                onClick={() => setSelectedLift(lk)}
                className={`p-4 rounded-2xl border text-left transition-all space-y-2 ${
                  selectedLift === lk
                    ? 'bg-canvas border-gold ring-1 ring-gold/40 shadow-sm'
                    : 'bg-canvas border-ctrl hover:border-gold/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xl font-black uppercase text-ink">
                    {SBD_LIFT_LABELS[lk]}
                  </span>
                  {!cfg.enabled ? (
                    <span className="text-[10px] font-mono text-muted">Disabled</span>
                  ) : wkCompleted ? (
                    <span className="text-[10px] font-mono font-bold text-ok flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> W{currentWeek} Done
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono font-bold text-gold-text">
                      Next: W{currentWeek}
                    </span>
                  )}
                </div>

                <div className="text-xs font-mono space-y-0.5">
                  <div className="flex justify-between">
                    <span className="text-muted">Ref ({eff.referenceSource.replace('_', ' ')}):</span>
                    <strong className="text-ink tabular-nums">
                      {eff.referenceMax > 0 ? `${eff.referenceMax} ${profile.unit}` : 'Not configured'}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Primary Next:</span>
                    <strong className="text-gold-text tabular-nums">
                      {eff.referenceMax > 0
                        ? `${nextLoad.roundedWorkingLoad} ${profile.unit} @ ${nextLoad.targetPercent}%`
                        : 'Set 1RM'}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">HCS / Mode:</span>
                    <span className="text-ink-2 truncate max-w-[140px]">{wkPlan.modeLabel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">CAT Follow-Up:</span>
                    <span className="text-info">
                      {wkSpec.cat.enabled && wkSpec.protocol !== 'reload'
                        ? `${wkSpec.cat.sets}×${wkSpec.cat.repsPerSet} @ ${wkSpec.cat.targetPercent}%`
                        : 'Omitted'}
                    </span>
                  </div>
                </div>

                {poor.flagged && (
                  <div className="text-[10px] font-mono text-danger flex items-center gap-1 pt-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>High fatigue / miss pattern flagged</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* ================================================================
          12.2 INDIVIDUAL LIFT PERFORMANCE DASHBOARD (SELECTED LIFT)
         ================================================================ */}
      <section className="bg-surface border border-line rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-line pb-3 flex-wrap">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-muted font-bold block">
              Individual Lift Analytics
            </span>
            <h2 className="font-display text-2xl font-black uppercase text-ink">
              {getLiftDisplayName(selectedLift, liftCfg.variationExerciseId, allExercises)}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setAssessmentLift(selectedLift);
              setAssessmentModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-gold hover:bg-gold-hover text-gold-ink font-mono text-xs font-bold"
          >
            Assess {SBD_LIFT_LABELS[selectedLift]} →
          </button>
        </div>

        {poorCheck.flagged && (
          <div className="p-3 rounded-2xl bg-danger-soft border border-danger-border text-xs text-danger flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{poorCheck.summary}</span>
          </div>
        )}

        {/* Collapsible Detailed Lift Metrics (Active Ref / 1RM / HCS / CAT) */}
        <button
          type="button"
          onClick={() => setShowDetailedMetrics((v) => !v)}
          className="w-full py-2.5 px-3 rounded-xl bg-canvas border border-ctrl text-xs font-mono font-semibold text-ink-2 hover:text-ink flex items-center justify-between"
        >
          <span>Detailed Lift Metrics</span>
          {showDetailedMetrics ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showDetailedMetrics && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono animate-in fade-in">
            <div className="p-3 rounded-2xl bg-canvas border border-line">
              <span className="text-[10px] text-muted uppercase block">Active Reference</span>
              <strong className="text-gold-text text-lg tabular-nums">
                {effRef.referenceMax > 0 ? `${effRef.referenceMax} ${profile.unit}` : 'Not configured'}
              </strong>
              <span className="text-[10px] text-muted block">{effRef.referenceSource}</span>
            </div>

            <div className="p-3 rounded-2xl bg-canvas border border-line">
              <span className="text-[10px] text-muted uppercase block">Tested / Est. 1RM</span>
              <strong className="text-ink text-sm tabular-nums block">
                Tested: {liftCfg.tested1RM ?? '—'} {liftCfg.tested1RM ? profile.unit : ''}
              </strong>
              <span className="text-[11px] text-ink-2 tabular-nums">
                e1RM: {liftCfg.estimated1RM ?? '—'} {liftCfg.estimated1RM ? profile.unit : ''}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-canvas border border-line">
              <span className="text-[10px] text-muted uppercase block">
                HCS Completed (Separate)
              </span>
              <strong className="text-ink text-lg tabular-nums">
                {hcsTotalSinglesCompleted} / {hcsPrescribedTotal || '—'}
              </strong>
              <span className="text-[10px] text-muted block">
                {hcsMissedTotal} missed · {terminationCount} stopped early
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-canvas border border-line">
              <span className="text-[10px] text-muted uppercase block">
                CAT Volume (Separate)
              </span>
              <strong className="text-info text-lg tabular-nums">{catSetsCompleted} Sets</strong>
              <span className="text-[10px] text-muted block">
                {catSetsOmitted} omitted · Typical RPE: {typicalRpe ?? '—'}
              </span>
            </div>
          </div>
        )}

        {/* Collapsible Charts & Assessment History */}
        <button
          type="button"
          onClick={() => setShowChartsAndHistory((v) => !v)}
          className="w-full py-2.5 px-3 rounded-xl bg-canvas border border-ctrl text-xs font-mono font-semibold text-ink-2 hover:text-ink flex items-center justify-between"
        >
          <span>Charts &amp; Assessment History</span>
          {showChartsAndHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showChartsAndHistory && (
          <div className="space-y-4 pt-2 animate-in fade-in">
            {/* 12.4 Progress Visualisation Charts (strictly genuine logged data) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <RealDataSparkChart
                title={`${SBD_LIFT_LABELS[selectedLift]} Strength / e1RM Trend`}
                unit={` ${profile.unit}`}
                points={e1rmPoints}
                emptyMessage="No reference updates or assessments logged yet."
                colorClass="text-gold-text"
              />
              <RealDataSparkChart
                title={`${SBD_LIFT_LABELS[selectedLift]} Working Load Progression`}
                unit={` ${profile.unit}`}
                points={workingLoadPoints}
                emptyMessage="Complete an SBD session to plot genuine working weights."
                colorClass="text-ink"
              />
              <RealDataSparkChart
                title="Prescribed Singles Completion Rate"
                unit="%"
                points={completionRatePoints}
                emptyMessage="No completed cluster blocks logged yet."
                colorClass="text-ok"
              />
              <RealDataSparkChart
                title="Block Exertion (Average RPE)"
                unit=" RPE"
                points={rpePoints}
                emptyMessage="Log block-end RPE during sessions to track exertion."
                colorClass="text-info"
              />
            </div>

            {/* Assessment History for Selected Lift */}
            <div className="space-y-2 pt-1">
              <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-ink block">
                {SBD_LIFT_LABELS[selectedLift]} Assessment &amp; Reference History
              </span>
              {liftAssessments.length === 0 ? (
                <p className="text-xs font-mono text-muted p-3 rounded-2xl bg-canvas border border-line">
                  No post-reload assessments recorded for {SBD_LIFT_LABELS[selectedLift]} yet. Complete Week 4 Reload or tap Assess above.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {liftAssessments.slice(0, 5).map((a) => (
                    <div
                      key={a.id}
                      className="p-3 rounded-2xl bg-canvas border border-line flex items-center justify-between gap-2 text-xs font-mono"
                    >
                      <div>
                        <strong className="text-ink block">
                          Cycle {a.cycleNumber} ({a.mode === 'true_1rm' ? 'True 1RM' : 'Submax RPE'}):{' '}
                          {a.assessed1RM} {profile.unit}
                        </strong>
                        <span className="text-[10px] text-muted">
                          Prev {a.previousReferenceMax} → Next{' '}
                          {a.approvedNextReference || a.recommendedNextReference} {profile.unit} (
                          {a.changePercent > 0 ? '+' : ''}
                          {a.changePercent}%)
                        </span>
                      </div>
                      <span className="text-[10px] font-bold uppercase text-gold-text">
                        {a.userDecision}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* ================================================================
          12.3 CYCLE HISTORY & CYCLE COMPARISON (COLLAPSIBLE)
         ================================================================ */}
      <section className="bg-surface border border-line rounded-3xl p-4 sm:p-5 shadow-sm">
        <button
          type="button"
          onClick={() => setShowCycleHistory((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-gold-text shrink-0" />
            <div>
              <h2 className="font-display text-lg font-black uppercase text-ink">
                Cycle History &amp; Comparison
              </h2>
              <span className="text-[10px] font-mono text-muted block">
                {cycleHistory.length === 0
                  ? `Cycle ${activeCycle.cycleNumber} active`
                  : `${cycleHistory.length} past cycle${cycleHistory.length === 1 ? '' : 's'} available`}
              </span>
            </div>
          </div>
          {showCycleHistory ? (
            <ChevronUp className="w-4 h-4 text-muted shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted shrink-0" />
          )}
        </button>

        {showCycleHistory && (
          <div className="pt-3 mt-3 border-t border-line space-y-3">
            {cycleHistory.length > 0 && (
              <select
                value={comparedCycle?.id || ''}
                onChange={(e) => setCompareCycleId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-canvas border border-ctrl text-xs font-mono text-ink"
              >
                {cycleHistory.map((c) => (
                  <option key={c.id} value={c.id}>
                    Compare: Cycle {c.cycleNumber} ({c.status})
                  </option>
                ))}
              </select>
            )}

            {cycleHistory.length === 0 ? (
              <p className="text-xs font-mono text-muted py-1">
                Cycle {activeCycle.cycleNumber} is your active four-week wave. Previous cycles will appear here once completed.
              </p>
            ) : (
              comparedCycle && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs font-mono">
                  {(['squat', 'bench', 'deadlift'] as SBDLiftKey[]).map((lk) => {
                    const startPrev = comparedCycle.startingReferences[lk]?.value || 0;
                    const endPrev =
                      comparedCycle.endingReferences?.[lk]?.value ||
                      activeCycle.startingReferences[lk]?.value ||
                      0;
                    const delta = Math.round((endPrev - startPrev) * 10) / 10;

                    const prevCycleBlocks = allLoggedBlocks.filter(
                      (b) => b.cycleId === comparedCycle.id && b.lift === lk
                    );
                    const prevTopLoad =
                      prevCycleBlocks.length > 0
                        ? Math.max(...prevCycleBlocks.map((b) => b.roundedWorkingLoad))
                        : null;
                    const prevTotalReps = prevCycleBlocks.reduce(
                      (sum, b) => sum + b.completedRepsTotal,
                      0
                    );

                    return (
                      <div key={lk} className="p-3 rounded-2xl bg-canvas border border-line space-y-1">
                        <strong className="font-display text-base uppercase text-ink block">
                          {SBD_LIFT_LABELS[lk]} · Cycle {comparedCycle.cycleNumber} → {activeCycle.cycleNumber}
                        </strong>
                        <div className="flex justify-between">
                          <span className="text-muted">Ref Change:</span>
                          <span className={delta > 0 ? 'text-ok font-bold' : delta < 0 ? 'text-danger font-bold' : 'text-ink'}>
                            {startPrev} → {endPrev} ({delta > 0 ? '+' : ''}
                            {delta} {profile.unit})
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted">C{comparedCycle.cycleNumber} Top Load:</span>
                          <span className="text-ink">
                            {prevTopLoad !== null ? `${prevTopLoad} ${profile.unit}` : 'No sessions logged'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted">C{comparedCycle.cycleNumber} Completed Reps:</span>
                          <span className="text-ink">{prevTotalReps}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted">Reload W4 Done:</span>
                          <span className="text-ink">
                            {comparedCycle.completedWeeksByLift[lk]?.includes(4) ? 'Yes' : 'No'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </div>
        )}
      </section>

      {/* ================================================================
          12.5 PROTOCOL ANALYTICS & EXTRA TEMPLATES (COLLAPSIBLE)
         ================================================================ */}
      <section className="bg-surface border border-line rounded-3xl p-4 sm:p-5 shadow-sm">
        <button
          type="button"
          onClick={() => setShowProtocolTools((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold block">
              Extra Sessions &amp; Methodology Stats
            </span>
            <h2 className="font-display text-lg font-black uppercase text-ink">
              Protocol Progression &amp; Unscheduled Templates
            </h2>
          </div>
          {showProtocolTools ? <ChevronUp className="w-4 h-4 text-muted shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted shrink-0" />}
        </button>

        {showProtocolTools && (
          <div className="space-y-4 pt-3 mt-3 border-t border-line">
            {/* Quick Unscheduled Session Launchers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => startExtraProtocolWorkoutSession({ mode: 'timed_commercial_gym' })}
                className="min-h-[46px] p-3 rounded-2xl bg-canvas hover:bg-linen border border-ctrl text-left transition-all"
              >
                <strong className="font-mono text-xs text-ink block">
                  Launch Commercial-Gym 30m Cluster
                </strong>
                <span className="text-[10px] text-muted">
                  4 editable 5–6m exercise blocks · preserves split rotation
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  startExtraProtocolWorkoutSession({
                    mode: 'four_quarter_powerbuilding',
                    sbdLift: selectedLift,
                  })
                }
                className="min-h-[46px] p-3 rounded-2xl bg-gold-soft hover:bg-gold/20 border border-gold/40 text-left transition-all"
              >
                <strong className="font-mono text-xs text-gold-text block">
                  Launch 4-Quarter Powerbuilding ({SBD_LIFT_LABELS[selectedLift]})
                </strong>
                <span className="text-[10px] text-ink-2">
                  Q1 Heavy · Q2 CAT · Q3 HSCS · Q4 JSCS (extra session)
                </span>
              </button>
            </div>

            {/* Distinct Per-Methodology Progression Insights */}
            {extendedProtocolProgressionCards.length === 0 ? (
              <p className="text-xs font-mono text-muted p-3 rounded-2xl bg-canvas border border-line">
                No extended cluster protocol runs logged yet. Select a methodology in Splits or launch an extra template above.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {extendedProtocolProgressionCards.map((item) => (
                  <div
                    key={item.protocolId}
                    className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                      item.evaluation.status === 'progress'
                        ? 'bg-ok-soft border-ok-border'
                        : item.evaluation.status === 'caution'
                        ? 'bg-danger-soft border-danger-border'
                        : 'bg-canvas border-line'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="font-mono uppercase text-[11px] text-ink">
                        {item.protocolName}
                      </strong>
                      <span className="text-[10px] font-mono text-muted">
                        {item.count} log{item.count === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="font-mono font-bold text-gold-text">
                      {item.evaluation.headline}
                    </p>
                    <p className="text-[11px] text-ink-2 leading-relaxed">
                      {item.evaluation.explanation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <SBDAssessmentModal
        isOpen={assessmentModalOpen}
        onClose={() => setAssessmentModalOpen(false)}
        initialLift={assessmentLift}
      />
    </div>
  );
};
