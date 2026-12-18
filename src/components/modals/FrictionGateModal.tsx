import React, { useState } from 'react';
import { ArrowLeft, AlertCircle, SlidersHorizontal, ArrowLeftRight } from 'lucide-react';
import { SplitDayDefinition } from '../../types';
import {
  MuscleExposureSummary,
  formatHoursUntilAvailable,
} from '../../utils/recoveryEngine';
import { useBackHandler } from '../../utils/backNavigation';

interface FrictionGateModalProps {
  isOpen: boolean;
  elapsedDays: number;
  requiredDays: number;
  splitName: string;
  restingMuscles?: MuscleExposureSummary[];
  maxHoursUntilAvailable?: number;
  availableDays?: SplitDayDefinition[];
  onSelectAvailableDay?: (dayId: string) => void;
  onCancel: () => void;
  onConfirmOverride: (reason: string) => void;
  onChangeRecoveryWindow?: () => void;
}

export const FrictionGateModal: React.FC<FrictionGateModalProps> = ({
  isOpen,
  elapsedDays,
  requiredDays,
  splitName,
  restingMuscles = [],
  maxHoursUntilAvailable = 0,
  availableDays = [],
  onSelectAvailableDay,
  onCancel,
  onConfirmOverride,
  onChangeRecoveryWindow,
}) => {
  const [reason, setReason] = useState('');
  const [hasError, setHasError] = useState(false);

  useBackHandler(isOpen, onCancel);

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (reason.trim().length < 8) {
      setHasError(true);
      return;
    }
    onConfirmOverride(reason.trim());
    setReason('');
    setHasError(false);
  };

  const hasPerMuscleTargets = restingMuscles.length > 0;
  const requiredHours = Math.round(requiredDays * 24);
  const longestResting = hasPerMuscleTargets
    ? restingMuscles.reduce((best, cur) =>
        cur.hoursUntilAvailable > best.hoursUntilAvailable ? cur : best
      )
    : null;
  const displayElapsedHours = longestResting?.hoursSinceTrained ?? Math.round(elapsedDays * 24);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto"
      onClick={onCancel}
    >
      <div
        className="bg-surface border border-gold w-full max-w-lg rounded-3xl p-5 sm:p-7 shadow-2xl relative text-ink my-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-12 mx-auto rounded-2xl bg-gold/15 border border-gold/40 flex items-center justify-center text-gold-text mb-3.5">
          <AlertCircle className="w-6 h-6" />
        </div>

        <div className="text-center">
          <div className="text-xs font-mono font-bold tracking-widest text-gold-text uppercase">
            Per-Muscle Recovery Advisory
          </div>
          <h2 className="text-2xl font-extrabold font-display uppercase tracking-tight text-ink mt-1">
            Target Muscles Still Resting
          </h2>
          <p className="text-xs font-sans text-ink-2 mt-1">
            Session: <strong className="text-ink">{splitName}</strong>
          </p>
        </div>

        {/* Recovery comparison box */}
        <div className="bg-canvas border border-ctrl rounded-2xl p-4 my-4 space-y-3">
          <div className="flex items-center justify-between font-mono text-sm">
            <div>
              <span className="text-muted text-[11px] block">Time Since Last Trained</span>
              <span className="text-xl font-bold text-gold-text tabular-nums">
                {displayElapsedHours}h
              </span>
            </div>
            <div className="text-center text-muted text-xs font-bold">vs</div>
            <div className="text-right">
              <span className="text-muted text-[11px] block">Scheduled Interval</span>
              <span className="text-xl font-bold text-ok tabular-nums">
                {requiredDays}d ({requiredHours}h)
              </span>
            </div>
          </div>

          {hasPerMuscleTargets && (
            <div className="pt-2.5 border-t border-line space-y-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted block">
                Target Muscles Currently Resting (Time until available:{' '}
                <strong className="text-gold-text">
                  {formatHoursUntilAvailable(maxHoursUntilAvailable)}
                </strong>
                )
              </span>
              <div className="flex flex-wrap gap-1.5">
                {restingMuscles.map((m) => (
                  <span
                    key={m.muscleId}
                    className="px-2.5 py-1 rounded-lg bg-gold/15 border border-gold/40 text-[11px] font-mono font-bold text-gold-text"
                  >
                    {m.meta.shortName} · {formatHoursUntilAvailable(m.hoursUntilAvailable)} left
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Switch to an Available workout focus right from the modal */}
        {availableDays.length > 0 && onSelectAvailableDay && (
          <div className="mb-4 p-3 rounded-2xl bg-ok-soft border border-ok-border space-y-2">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-ok flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Switch to Available Focus</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {availableDays.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onSelectAvailableDay(d.id)}
                  className="px-3 py-1.5 rounded-xl bg-surface hover:bg-canvas border border-ok-border text-xs font-mono font-bold text-ink transition-colors"
                >
                  {d.name} →
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-xs text-ink-2 font-sans mb-3 leading-relaxed">
          Your configured interval for these muscles is <strong className="text-ink">{requiredDays} days</strong>.
          Other unrelated muscle groups that are already Available can still be trained normally, or enter a short note below to start this session anyway.
        </p>

        {/* Override Note Input */}
        <div className="mb-4">
          <label className="block text-xs font-sans text-ink font-semibold mb-1.5">
            Reason for training early (min. 8 characters)
          </label>
          <textarea
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (hasError) setHasError(false);
            }}
            placeholder="E.g., Schedule adjustment for travel, feeling rested and low soreness..."
            rows={2}
            className={`w-full rounded-xl bg-canvas border px-3.5 py-2.5 text-sm text-ink placeholder-muted focus:outline-none font-sans ${
              hasError ? 'border-danger focus:border-danger' : 'border-ctrl focus:border-gold'
            }`}
          />
          {hasError && (
            <p className="text-xs font-mono text-danger mt-1.5">
              Please enter at least 8 characters to record your reason.
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[48px] py-3 px-4 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-display uppercase tracking-wider font-extrabold text-sm flex items-center justify-center gap-2 active:scale-98 transition-all shadow-sm"
          >
            <ArrowLeft className="w-4 h-4 text-cta-accent" />
            <span>Keep Resting</span>
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            className="flex-1 min-h-[48px] py-3 px-4 rounded-xl bg-gold/20 hover:bg-gold/30 text-ink border border-gold font-mono text-xs font-bold uppercase tracking-tight flex items-center justify-center gap-1.5 active:scale-98 transition-all"
          >
            <span>Start Anyway</span>
          </button>
        </div>

        {onChangeRecoveryWindow && (
          <button
            type="button"
            onClick={onChangeRecoveryWindow}
            className="w-full min-h-[44px] mt-2.5 py-2 px-3 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-xs font-mono font-semibold text-ink-2 hover:text-ink flex items-center justify-center gap-2 transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-gold-text" />
            <span>Change Recovery Window ({requiredDays}d)</span>
          </button>
        )}
      </div>
    </div>
  );
};
