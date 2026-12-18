import React, { useState, useEffect } from 'react';
import { WorkoutSession, WeightUnit } from '../../types';
import {
  Trophy,
  Flame,
  Bot,
  ArrowRight,
  X,
} from 'lucide-react';
import { auth } from '../../firebase/config';
import { postAuthenticatedAi } from '../../utils/aiAuthFetch';
import { useBackHandler } from '../../utils/backNavigation';

interface WorkoutDebriefModalProps {
  isOpen: boolean;
  onClose: () => void;
  onViewHistory?: () => void;
  session: WorkoutSession | null;
  unit: WeightUnit;
  recoveryDaysTarget?: number;
}

function buildGroundedFallbackDebrief(
  session: WorkoutSession,
  unit: WeightUnit,
  failureSetsCount: number,
  progressedCount: number,
  stalledCount: number,
  totalVolume: number
): string {
  const loggedExercises = session.exercises.filter((ex) => ex.sets && ex.sets.length > 0);
  const lines: string[] = [
    `Logged ${loggedExercises.length} exercise${loggedExercises.length === 1 ? '' : 's'} in ${session.splitName} for ${Math.round(totalVolume).toLocaleString()} ${unit} total recorded volume.`,
  ];

  if (failureSetsCount > 0) {
    lines.push(
      `${failureSetsCount} working set${failureSetsCount === 1 ? ' was' : 's were'} tagged as reaching failure.`
    );
  } else {
    lines.push('All logged working sets were tagged as submaximal or protocol-based.');
  }

  if (progressedCount > 0 || stalledCount > 0) {
    lines.push(
      `Compared against prior entries: ${progressedCount} progressed and ${stalledCount} matched or trailed your previous benchmark.`
    );
  } else {
    lines.push('First recorded baseline entries have been stored for future comparisons.');
  }

  lines.push(
    'Recommendation: review your logged sets in Training History and follow your scheduled recovery interval before repeating this split.'
  );

  return lines.join('\n\n');
}

export const WorkoutDebriefModal: React.FC<WorkoutDebriefModalProps> = ({
  isOpen,
  onClose,
  onViewHistory,
  session,
  unit,
  recoveryDaysTarget,
}) => {
  const [aiDebrief, setAiDebrief] = useState<string>('');
  const [isLoadingAi, setIsLoadingAi] = useState<boolean>(true);

  useBackHandler(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !session) return;

    let isMounted = true;
    setIsLoadingAi(true);
    setAiDebrief('');

    const exercisesVolume = session.exercises.reduce(
      (sum, ex) =>
        sum +
        (ex.sets && ex.sets.length > 0 ? ex.totalVolume || ex.workingWeight * ex.workingReps : 0),
      0
    );
    const sbdVolume = (session.sbdBlocks || []).reduce(
      (sum, blk) =>
        sum +
        blk.repRecords
          .filter((r) => r.status === 'completed')
          .reduce((a, r) => a + r.actualLoad * r.repsPerformed, 0) +
        blk.catRecords
          .filter((c) => c.status === 'completed')
          .reduce((a, c) => a + c.actualLoad * c.completedReps, 0),
      0
    );
    const protocolVolume = (session.protocolRuns || []).reduce(
      (sum, pr) => sum + (pr.totalVolume || 0),
      0
    );
    const fallbackVolume = exercisesVolume + sbdVolume + protocolVolume;
    const fallbackFailureCount = session.exercises.reduce(
      (sum, ex) => sum + ex.sets.filter((s) => !s.isWarmup && s.reachedFailure).length,
      0
    );
    const fallbackProgressed = session.exercises.filter((ex) => ex.verdict === 'PROGRESS').length;
    const fallbackStalled = session.exercises.filter((ex) => ex.verdict === 'NO_PROGRESS').length;

    const fallbackText = buildGroundedFallbackDebrief(
      session,
      unit,
      fallbackFailureCount,
      fallbackProgressed,
      fallbackStalled,
      fallbackVolume
    );

    const fetchDebrief = async () => {
      if (!auth.currentUser) {
        if (isMounted) {
          setAiDebrief(fallbackText);
          setIsLoadingAi(false);
        }
        return;
      }

      try {
        const result = await postAuthenticatedAi<{ debrief?: string }>(
          '/api/ai/workout-debrief',
          { session }
        );

        if (isMounted) {
          setAiDebrief(
            result.ok && result.data?.debrief ? result.data.debrief : fallbackText
          );
          setIsLoadingAi(false);
        }
      } catch {
        if (isMounted) {
          setAiDebrief(fallbackText);
          setIsLoadingAi(false);
        }
      }
    };

    fetchDebrief();

    return () => {
      isMounted = false;
    };
  }, [isOpen, session, unit]);

  if (!isOpen || !session) return null;

  const exercisesVolume = session.exercises.reduce(
    (sum, ex) =>
      sum +
      (ex.sets && ex.sets.length > 0 ? ex.totalVolume || ex.workingWeight * ex.workingReps : 0),
    0
  );
  const sbdVolume = (session.sbdBlocks || []).reduce(
    (sum, blk) =>
      sum +
      blk.repRecords
        .filter((r) => r.status === 'completed')
        .reduce((a, r) => a + r.actualLoad * r.repsPerformed, 0) +
      blk.catRecords
        .filter((c) => c.status === 'completed')
        .reduce((a, c) => a + c.actualLoad * c.completedReps, 0),
    0
  );
  const protocolVolume = (session.protocolRuns || []).reduce(
    (sum, pr) => sum + (pr.totalVolume || 0),
    0
  );
  const totalVolume = exercisesVolume + sbdVolume + protocolVolume;

  const failureSetsCount = session.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => !s.isWarmup && s.reachedFailure).length,
    0
  );

  const progressedCount = session.exercises.filter((ex) => ex.verdict === 'PROGRESS').length;
  const stalledCount = session.exercises.filter((ex) => ex.verdict === 'NO_PROGRESS').length;

  const recoveryFooterCopy =
    typeof recoveryDaysTarget === 'number' && recoveryDaysTarget > 0
      ? `Workout saved. Your configured scheduled recovery interval (${recoveryDaysTarget} day${recoveryDaysTarget === 1 ? '' : 's'}) has started.`
      : recoveryDaysTarget === 0
      ? 'Workout saved. No minimum scheduled rest interval is configured.'
      : 'Workout saved to Training History.';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Workout Debrief"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-scrim backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-gold/45 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl my-4 sm:my-8 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hero Header */}
        <div className="bg-gradient-to-r from-gold/15 via-canvas to-surface p-5 sm:p-6 border-b border-line flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-gold-text uppercase tracking-widest mb-1">
              <Trophy className="w-4 h-4 shrink-0" />
              <span>WORKOUT SUMMARY &amp; DEBRIEF</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-display uppercase tracking-tight text-ink">
              {session.splitName} Complete
            </h2>
            <p className="text-xs sm:text-sm text-ink-2 font-sans mt-0.5">
              Workout completed. Your performance has been saved to Training History.
            </p>
            {session.isExtraUnscheduled && (
              <span className="inline-block mt-2 px-2.5 py-0.5 rounded-lg bg-info-soft border border-info/30 text-[10px] font-mono font-bold text-info">
                Extra Unscheduled Session · Split Rotation Preserved
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex w-11 h-11 rounded-2xl bg-gold/15 border border-gold/40 items-center justify-center text-gold-text">
              <Flame className="w-5 h-5" />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-canvas border border-ctrl text-muted hover:text-ink transition-colors"
              aria-label="Dismiss debrief and go home"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-canvas border border-line p-3.5 rounded-xl text-center">
              <span className="text-[10px] font-mono uppercase text-muted block">
                FAILURE SETS
              </span>
              <span className="text-2xl font-extrabold font-mono text-gold-text">
                {failureSetsCount}
              </span>
              <span className="text-[10px] font-mono text-muted block mt-0.5">
                Max-Effort Sets
              </span>
            </div>

            <div className="bg-canvas border border-line p-3.5 rounded-xl text-center">
              <span className="text-[10px] font-mono uppercase text-muted block">
                VOLUME TONNAGE
              </span>
              <span className="text-2xl font-extrabold font-mono text-ink">
                {Math.round(totalVolume)}
              </span>
              <span className="text-[10px] font-mono text-muted block mt-0.5">
                {unit} Recorded
              </span>
            </div>

            <div className="bg-canvas border border-line p-3.5 rounded-xl text-center">
              <span className="text-[10px] font-mono uppercase text-muted block">
                PROGRESSIONS
              </span>
              <span className="text-2xl font-extrabold font-mono text-ok">
                +{progressedCount}
              </span>
              <span className="text-[10px] font-mono text-muted block mt-0.5">
                Exercises Ahead
              </span>
            </div>

            <div className="bg-canvas border border-line p-3.5 rounded-xl text-center">
              <span className="text-[10px] font-mono uppercase text-muted block">
                PLATEAUS
              </span>
              <span
                className={`text-2xl font-extrabold font-mono ${
                  stalledCount > 0 ? 'text-gold-text' : 'text-muted'
                }`}
              >
                {stalledCount}
              </span>
              <span className="text-[10px] font-mono text-muted block mt-0.5">
                Matched / Lower
              </span>
            </div>
          </div>

          {/* AI Coach Analysis Card */}
          <div className="bg-canvas border border-line rounded-xl p-4 sm:p-5 relative overflow-hidden">
            <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-gold/20 text-gold-text flex items-center justify-center shrink-0">
                  <Bot className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-gold-text">
                  Session Debrief Notes
                </span>
              </div>
              <span className="text-[10px] font-mono text-muted">
                Based on Recorded Logs
              </span>
            </div>

            {isLoadingAi ? (
              <div className="py-6 flex flex-col items-center justify-center gap-3 text-muted text-xs font-mono">
                <div className="w-6 h-6 border-2 border-gold border-t-transparent rounded-full animate-spin" />
                <span>Generating session summary...</span>
              </div>
            ) : (
              <div className="text-xs sm:text-sm text-ink-2 font-sans leading-relaxed whitespace-pre-wrap">
                {aiDebrief}
              </div>
            )}
          </div>

          {/* SBD Block Summary (if present in session) */}
          {session.sbdBlocks && session.sbdBlocks.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-mono font-bold text-gold-text uppercase tracking-wider">
                System A · SBD Cluster &amp; CAT Summary:
              </div>
              <div className="space-y-1.5">
                {session.sbdBlocks.map((blk) => (
                  <div
                    key={blk.id}
                    className="p-2.5 bg-canvas border border-gold/40 rounded-lg text-xs font-mono flex items-center justify-between gap-2 flex-wrap"
                  >
                    <div>
                      <span className="text-ink font-bold">{blk.exerciseName}</span>
                      <span className="text-[10px] text-muted block">
                        Cycle {blk.cycleNumber} · Week {blk.weekNumber}/4 ({blk.protocolNameUsed || blk.phase})
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-gold-text font-bold block">
                        {blk.completedRepsTotal}/{blk.prescribedRepsTotal} reps @ {blk.roundedWorkingLoad}
                        {unit}
                        {blk.blockRpe ? ` · RPE ${blk.blockRpe}` : ''}
                        {blk.amrapReps !== undefined ? ` · +${blk.amrapReps} AMRAP` : ''}
                      </span>
                      {blk.catRecords.length > 0 && (
                        <span className="text-[10px] text-info block">
                          CAT: {blk.catRecords.filter((c) => c.status === 'completed').length} sets @{' '}
                          {blk.catWorkingLoadRounded}
                          {unit}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Extended Protocol Runs Summary */}
          {session.protocolRuns && session.protocolRuns.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-mono font-bold text-info uppercase tracking-wider">
                Cluster Protocol Runs Summary:
              </div>
              <div className="space-y-1.5">
                {session.protocolRuns.map((pr) => (
                  <div
                    key={pr.id}
                    className="p-2.5 bg-canvas border border-info/40 rounded-lg text-xs font-mono flex items-center justify-between gap-2 flex-wrap"
                  >
                    <div>
                      <span className="text-ink font-bold block">{pr.protocolName}</span>
                      <span className="text-[10px] text-muted block">
                        {pr.exerciseName} · {pr.terminationCategory.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-info font-bold block">
                        {pr.clustersOrSetsCompleted} bouts · {pr.completedRepsTotal} reps
                        {pr.amrapReps !== undefined ? ` · +${pr.amrapReps} AMRAP` : ''}
                      </span>
                      <span className="text-[10px] text-muted block">
                        {Math.round(pr.totalVolume)} {unit} volume
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Per-Exercise Overload Ledger Snapshot */}
          <div className="space-y-2">
            <div className="text-xs font-mono font-bold text-muted uppercase tracking-wider">
              Exercise Summary:
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {session.exercises.map((ex, exIdx) => (
                <div
                  key={ex.exerciseEntryId || `${ex.exerciseId}-${exIdx}`}
                  className="flex items-center justify-between gap-2 p-2.5 bg-canvas border border-line rounded-lg text-xs font-mono"
                >
                  <div className="min-w-0">
                    <span className="text-ink font-bold truncate block">
                      {ex.exerciseName}
                    </span>
                    {ex.prescribed && (
                      <span className="text-[10px] text-muted block truncate">
                        Target: {ex.prescribed.prescribedSets || 1}×
                        {ex.prescribed.prescribedReps || '6-10'}
                        {ex.prescribed.prescribedWeight ? ` @ ${ex.prescribed.prescribedWeight}${unit}` : ''}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <span className="text-ink-2">
                      {ex.workingWeight}
                      {unit} × {ex.workingReps} reps
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                        ex.verdict === 'PROGRESS'
                          ? 'bg-ok-soft text-ok border-ok-border'
                          : ex.verdict === 'NO_PROGRESS'
                          ? 'bg-gold/15 text-gold-text border-gold/40'
                          : 'bg-linen text-ink-2 border-ctrl'
                      }`}
                    >
                      {ex.verdict}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-linen border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] font-mono text-muted">
            {recoveryFooterCopy}
          </span>
          <div className="flex items-center gap-2 sm:shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-surface hover:bg-canvas border border-ctrl text-ink-2 hover:text-ink font-mono font-semibold text-xs transition-colors"
            >
              Done
            </button>
            <button
              type="button"
              onClick={onViewHistory ? onViewHistory : onClose}
              className="flex-1 sm:flex-none min-h-[44px] py-2.5 px-5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors shadow-md active:scale-95"
            >
              <span>View Training History</span>
              <ArrowRight className="w-4 h-4 text-cta-accent" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
