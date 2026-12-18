import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle, Flame, X } from 'lucide-react';
import { WeightUnit } from '../../types';
import { useBackHandler } from '../../utils/backNavigation';

interface HonestyGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  exerciseName: string;
  weight: number;
  reps: number;
  unit?: WeightUnit;
  onConfirmTrueFailure: () => void;
  onConfirmSubmaximal: () => void;
}

export const HonestyGateModal: React.FC<HonestyGateModalProps> = ({
  isOpen,
  onClose,
  exerciseName,
  weight,
  reps,
  unit = 'kg',
  onConfirmTrueFailure,
  onConfirmSubmaximal,
}) => {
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confirm Set Effort"
      className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-line rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl relative text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-muted hover:text-ink bg-canvas border border-ctrl"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-11 h-11 rounded-2xl bg-gold/15 border border-gold/40 text-gold-text flex items-center justify-center mb-3.5">
          <Flame className="w-5 h-5" />
        </div>

        <span className="text-[11px] font-mono uppercase tracking-widest text-gold-text font-semibold block mb-1">
          Set Effort Check
        </span>

        <h3 className="font-display text-2xl uppercase tracking-tight font-black text-ink">
          Confirm Working Set
        </h3>

        <div className="my-3 p-3.5 rounded-2xl bg-canvas border border-ctrl text-xs font-mono text-ink-2">
          <span className="text-muted block text-[10px] uppercase mb-0.5">Set Summary</span>
          <span className="font-bold text-gold-text text-sm">{exerciseName}</span> · {weight}{' '}
          {unit} × {reps} reps
        </div>

        <p className="text-xs text-ink-2 leading-relaxed mb-5 font-sans">
          How close did this set get to momentary muscular failure? Honest effort tagging keeps
          your future progression recommendations accurate.
        </p>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onConfirmTrueFailure}
            className="w-full min-h-[52px] p-4 rounded-2xl bg-ok-solid hover:bg-ok-hover active:scale-[0.98] text-white font-display text-lg uppercase font-black flex items-center justify-between transition-all shadow-sm"
          >
            <span className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 shrink-0" />
              <span>Reached Failure (0 RIR)</span>
            </span>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-white/15 shrink-0">
              All-Out
            </span>
          </button>

          <button
            type="button"
            onClick={onConfirmSubmaximal}
            className="w-full min-h-[48px] p-3.5 rounded-2xl bg-canvas hover:bg-linen border border-ctrl text-ink active:scale-[0.98] font-mono text-xs flex items-center justify-between transition-all"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-gold-text shrink-0" />
              <span>Stopped with 1–2+ Reps Left</span>
            </span>
            <span className="text-[11px] text-muted shrink-0">Submaximal</span>
          </button>
        </div>
      </div>
    </div>
  );
};
