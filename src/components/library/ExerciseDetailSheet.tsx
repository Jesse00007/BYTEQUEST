import React, { useEffect } from 'react';
import { X, Flame, ShieldAlert, Star, CheckCircle2 } from 'lucide-react';
import { Exercise } from '../../types';
import { useBackHandler } from '../../utils/backNavigation';

interface ExerciseDetailSheetProps {
  exercise: Exercise | null;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onClose: () => void;
}

export const ExerciseDetailSheet: React.FC<ExerciseDetailSheetProps> = ({
  exercise,
  isFavorite = false,
  onToggleFavorite,
  onClose,
}) => {
  useBackHandler(Boolean(exercise), onClose);

  useEffect(() => {
    if (!exercise) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exercise, onClose]);

  if (!exercise) return null;

  const instructionsList = Array.isArray(exercise.instructions)
    ? exercise.instructions
    : [exercise.instructions];

  const equipmentLabel = exercise.equipment
    ? exercise.equipment.charAt(0).toUpperCase() + exercise.equipment.slice(1)
    : 'General';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${exercise.name} details`}
      className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex flex-col justify-end animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl mx-auto bg-surface border-t border-line rounded-t-3xl p-5 sm:p-6 shadow-2xl overflow-y-auto max-h-[86vh] no-scrollbar animate-in slide-in-from-bottom duration-200 text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 bg-ctrl rounded-full mx-auto mb-4" />

        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-line mb-5 gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="text-[11px] font-mono uppercase tracking-wider text-gold-text font-bold px-2.5 py-0.5 rounded bg-gold/15 border border-gold/40">
                {exercise.muscle}
              </span>
              <span className="text-[11px] font-mono uppercase px-2.5 py-0.5 rounded bg-canvas border border-ctrl text-ink-2">
                {equipmentLabel}
              </span>
              {exercise.isCore30 && (
                <span className="text-[11px] font-mono uppercase text-ink font-bold px-2 py-0.5 rounded bg-canvas border border-gold/40 inline-flex items-center gap-1">
                  <Flame className="w-3 h-3 text-gold" /> Core 30
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl uppercase font-black tracking-tight text-ink leading-tight">
              {exercise.name}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={onToggleFavorite}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border transition-colors ${
                  isFavorite
                    ? 'bg-gold/15 border-gold text-gold-text'
                    : 'bg-canvas border-ctrl text-muted hover:text-ink'
                }`}
                aria-label={isFavorite ? 'Remove from favourites' : 'Add to favourites'}
              >
                <Star className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-2 hover:text-ink bg-canvas border border-ctrl"
              aria-label="Close details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cadence & Baseline Parameters */}
        <div className="grid grid-cols-2 gap-3 mb-5 font-mono text-xs">
          <div className="p-3.5 rounded-2xl bg-canvas border border-ctrl">
            <span className="text-muted text-[10px] uppercase block mb-1">Recommended Tempo</span>
            <strong className="text-gold-text text-base">{exercise.cadence}</strong>
            <span className="text-ink-2 text-[11px] font-sans block mt-0.5">
              4s Lower · 2s Lift
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-canvas border border-ctrl">
            <span className="text-muted text-[10px] uppercase block mb-1">Target Set</span>
            <strong className="text-ink text-base">1–2 Working Sets</strong>
            <span className="text-ink-2 text-[11px] font-sans block mt-0.5">
              6–10 Reps Controlled
            </span>
          </div>
        </div>

        {/* Primary Muscles / Range of Motion if available */}
        {(exercise.primaryMuscles?.length || exercise.rangeOfMotion) && (
          <div className="mb-5 p-3.5 rounded-2xl bg-canvas border border-ctrl space-y-1.5 text-xs font-sans">
            {exercise.primaryMuscles && exercise.primaryMuscles.length > 0 && (
              <div>
                <span className="font-mono text-[10px] uppercase text-muted block">
                  Target Muscles
                </span>
                <span className="text-ink font-medium">{exercise.primaryMuscles.join(', ')}</span>
              </div>
            )}
            {exercise.rangeOfMotion && (
              <div className="pt-1">
                <span className="font-mono text-[10px] uppercase text-muted block">
                  Range of Motion
                </span>
                <span className="text-ink-2">{exercise.rangeOfMotion}</span>
              </div>
            )}
          </div>
        )}

        {/* Execution Directive */}
        <div className="mb-5 p-4 rounded-2xl bg-gold/15 border border-gold/40 text-xs font-sans text-ink-2 leading-relaxed">
          <span className="font-mono text-[11px] uppercase tracking-wider text-gold-text font-bold mb-1 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-gold-text" /> Key Coaching Cue
          </span>
          <p>&ldquo;{exercise.mentzerPrinciple}&rdquo;</p>
        </div>

        {/* Execution Instructions */}
        <div className="mb-5 space-y-2">
          <span className="text-xs font-mono uppercase tracking-wider text-ink-2 font-semibold block">
            How to Perform
          </span>
          <ul className="space-y-2 bg-canvas p-4 rounded-2xl border border-ctrl text-xs text-ink font-sans leading-relaxed">
            {instructionsList.map((step, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-gold-text shrink-0 mt-0.5" />
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Common Mistakes */}
        {exercise.commonMistakes && exercise.commonMistakes.length > 0 && (
          <div className="mb-6 space-y-1.5">
            <span className="text-xs font-mono uppercase tracking-wider text-ink-2 font-semibold block">
              Common Mistakes to Avoid
            </span>
            <ul className="space-y-1 bg-canvas p-3.5 rounded-2xl border border-ctrl text-xs text-ink-2 font-sans list-disc list-inside">
              {exercise.commonMistakes.map((mistake, idx) => (
                <li key={idx}>{mistake}</li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] py-3.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-display text-lg uppercase font-bold transition-all shadow-sm"
        >
          Done
        </button>
      </div>
    </div>
  );
};
