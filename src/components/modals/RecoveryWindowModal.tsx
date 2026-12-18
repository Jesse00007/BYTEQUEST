import React, { useEffect, useState } from 'react';
import { X, Minus, Plus, Clock, Check, RotateCcw } from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { formatHoursUntilAvailable } from '../../utils/recoveryEngine';
import { useBackHandler } from '../../utils/backNavigation';

interface RecoveryWindowModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRESET_DAYS = [1, 2, 3, 4, 5, 7];
const MIN_RECOVERY_DAYS = 0;
const MAX_RECOVERY_DAYS = 14;
const STEP_DAYS = 0.5;

function getGuidanceLabel(days: number): string {
  if (days === 0) {
    return 'No minimum scheduled interval.';
  }
  if (days <= 2) {
    return 'Shorter interval between scheduled sessions.';
  }
  if (days <= 4) {
    return 'Moderate interval between scheduled sessions.';
  }
  return 'Longer interval between scheduled sessions.';
}

export const RecoveryWindowModal: React.FC<RecoveryWindowModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { profile, updateProfile, currentSplitDay, dayMuscleReadiness } = useFitness();
  const baseDefault = profile.defaultRecoveryDays ?? 4;
  const stallBuffer = profile.extraRestDaysDueToStalls || 0;

  const [selectedDays, setSelectedDays] = useState<number>(baseDefault);
  const [clearBuffer, setClearBuffer] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedDays(profile.defaultRecoveryDays ?? 4);
      setClearBuffer(false);
    }
  }, [isOpen, profile.defaultRecoveryDays]);

  useBackHandler(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const effectiveBuffer = clearBuffer ? 0 : stallBuffer;
  const effectiveTotal = +(selectedDays + effectiveBuffer).toFixed(1);
  const totalHours = Math.round(effectiveTotal * 24);

  const handleAdjust = (delta: number) => {
    setSelectedDays((prev) => {
      const next = Math.round((prev + delta) * 2) / 2;
      return Math.max(MIN_RECOVERY_DAYS, Math.min(MAX_RECOVERY_DAYS, next));
    });
  };

  const handleSave = () => {
    updateProfile({
      defaultRecoveryDays: selectedDays,
      ...(clearBuffer ? { extraRestDaysDueToStalls: 0 } : {}),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recovery-window-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-line w-full max-w-md rounded-3xl p-5 sm:p-6 shadow-2xl text-ink space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gold/15 border border-gold/40 flex items-center justify-center text-gold-text shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-muted block">
                Training Schedule
              </span>
              <h2
                id="recovery-window-title"
                className="font-display text-2xl uppercase font-bold tracking-tight text-ink leading-none mt-0.5"
              >
                Recovery Window
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Recovery Window Editor"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-canvas border border-ctrl text-ink-2 hover:text-ink transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs font-sans text-ink-2 leading-relaxed">
          Choose how many rest days you want between scheduled workouts. You can adjust this anytime from Home, Pre-Workout, or Settings.
        </p>

        {/* Fine-Tune Stepper Display */}
        <div className="bg-canvas border border-ctrl rounded-2xl p-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleAdjust(-STEP_DAYS)}
            disabled={selectedDays <= MIN_RECOVERY_DAYS}
            aria-label="Decrease recovery window by 12 hours"
            className="min-w-[48px] min-h-[48px] rounded-xl bg-surface border border-ctrl flex items-center justify-center text-ink hover:border-gold disabled:opacity-35 disabled:pointer-events-none active:scale-95 transition-all"
          >
            <Minus className="w-5 h-5" />
          </button>

          <div className="text-center">
            <div className="flex items-baseline justify-center gap-1.5">
              <span className="font-display text-4xl font-black text-ink tabular-nums">
                {selectedDays === 0 ? '0' : selectedDays}
              </span>
              <span className="font-mono text-sm font-bold text-ink-2 uppercase">
                {selectedDays === 1 ? 'day' : 'days'}
              </span>
            </div>
            <span className="text-xs font-mono text-gold-text font-semibold block mt-0.5">
              {selectedDays === 0
                ? 'Flexible · No minimum wait'
                : `${Math.round(selectedDays * 24)} hours`}
              {effectiveBuffer > 0 ? ` (+${effectiveBuffer}d buffer = ${totalHours}h)` : ''}
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleAdjust(STEP_DAYS)}
            disabled={selectedDays >= MAX_RECOVERY_DAYS}
            aria-label="Increase recovery window by 12 hours"
            className="min-w-[48px] min-h-[48px] rounded-xl bg-surface border border-ctrl flex items-center justify-center text-ink hover:border-gold disabled:opacity-35 disabled:pointer-events-none active:scale-95 transition-all"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Presets */}
        <div className="space-y-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-muted block">
            Quick Presets
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 font-mono text-xs">
            {PRESET_DAYS.map((days) => {
              const isSelected = selectedDays === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => setSelectedDays(days)}
                  className={`min-h-[48px] py-2 rounded-xl border text-center transition-all ${
                    isSelected
                      ? 'bg-cta text-cta-ink font-bold border-cta shadow-sm'
                      : 'bg-canvas text-ink-2 border-ctrl hover:border-gold'
                  }`}
                >
                  <strong className="block text-sm">{days}d</strong>
                  <span className="text-[10px] opacity-75">{days * 24}h</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Stall Buffer Notice */}
        {stallBuffer > 0 && !clearBuffer && (
          <div className="p-3 rounded-xl bg-gold/15 border border-gold/40 flex items-center justify-between gap-3">
            <div className="text-xs font-sans text-ink-2">
              <strong className="text-ink block">+{stallBuffer}d Auto Stall Buffer Active</strong>
              <span>Added after repeated stalls.</span>
            </div>
            <button
              type="button"
              onClick={() => setClearBuffer(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface border border-ctrl text-[11px] font-mono font-bold uppercase text-ink hover:border-gold flex items-center gap-1 shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          </div>
        )}

        {/* Contextual Guidance */}
        <p className="text-xs font-sans text-ink-2 bg-canvas border border-line rounded-xl p-3 leading-relaxed">
          {getGuidanceLabel(selectedDays)}
        </p>

        {/* Target Muscle Recovery Status */}
        {dayMuscleReadiness.targetMuscles.length > 0 && (
          <div className="bg-canvas border border-line rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted font-bold">
                Target Muscle Schedule · {currentSplitDay.name}
              </span>
              <span className="text-[10px] font-mono text-muted">Per-muscle timer</span>
            </div>
            <p className="text-xs font-sans text-ink-2 leading-relaxed">
              {dayMuscleReadiness.summaryText}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {dayMuscleReadiness.targetMuscles.map((m) => (
                <span
                  key={m.muscleId}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold ${
                    m.isResting
                      ? 'bg-gold/15 text-gold-text border-gold/40'
                      : 'bg-ok-soft text-ok border-ok-border'
                  }`}
                >
                  {m.meta.shortName}:{' '}
                  {m.isResting
                    ? `Resting (${formatHoursUntilAvailable(m.hoursUntilAvailable)} left)`
                    : 'Available'}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[48px] py-3 px-4 rounded-xl bg-canvas border border-ctrl text-ink-2 hover:text-ink font-mono text-xs font-bold uppercase tracking-wider transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-[1.5] min-h-[48px] py-3 px-4 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-display text-lg uppercase tracking-wider font-extrabold shadow-md flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
          >
            <Check className="w-4 h-4 text-cta-accent" />
            <span>Save Window</span>
          </button>
        </div>
      </div>
    </div>
  );
};
