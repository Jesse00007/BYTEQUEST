import React, { useMemo, useState, useEffect } from 'react';
import {
  X,
  Search,
  ArrowLeftRight,
  Sparkles,
  CheckCircle2,
  Dumbbell,
  AlertCircle,
} from 'lucide-react';
import { ExerciseDefinition } from '../../types';
import { getExerciseMuscleExposure, CanonicalMuscleId } from '../../utils/recoveryEngine';
import { useBackHandler } from '../../utils/backNavigation';

interface ExerciseSubstitutionModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentExerciseId: string;
  currentExerciseName: string;
  currentHasCompletedWork: boolean;
  allExercises: ExerciseDefinition[];
  alreadyInSessionIds: string[];
  onSelectSubstitute: (newExerciseId: string) => void;
}

export const ExerciseSubstitutionModal: React.FC<ExerciseSubstitutionModalProps> = ({
  isOpen,
  onClose,
  currentExerciseId,
  currentExerciseName,
  currentHasCompletedWork,
  allExercises,
  alreadyInSessionIds,
  onSelectSubstitute,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [equipmentFilter, setEquipmentFilter] = useState<string>('all');

  useBackHandler(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    setSearchQuery('');
    setEquipmentFilter('all');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const currentDef = useMemo(
    () => allExercises.find((e) => e.id === currentExerciseId),
    [allExercises, currentExerciseId]
  );

  const currentPrimaryMuscles = useMemo<Set<CanonicalMuscleId>>(() => {
    if (!currentDef) return new Set();
    return getExerciseMuscleExposure(currentDef).primary;
  }, [currentDef]);

  const equipmentOptions = useMemo(() => {
    const eqSet = new Set<string>();
    for (const ex of allExercises) {
      if (ex.equipment) eqSet.add(ex.equipment);
    }
    return ['all', ...Array.from(eqSet)];
  }, [allExercises]);

  const { suggested, others } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const candidates = allExercises.filter((ex) => {
      if (ex.id === currentExerciseId) return false;
      if (equipmentFilter !== 'all' && ex.equipment !== equipmentFilter) return false;
      if (!q) return true;
      const haystack = `${ex.name} ${ex.category} ${ex.equipment} ${(ex.primaryMuscles || []).join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });

    const suggestedList: ExerciseDefinition[] = [];
    const otherList: ExerciseDefinition[] = [];

    for (const ex of candidates) {
      const exp = getExerciseMuscleExposure(ex);
      const sharesPrimary = Array.from(exp.primary).some((m) => currentPrimaryMuscles.has(m));
      const sameCategory = currentDef && ex.category === currentDef.category;
      if (sharesPrimary || sameCategory) {
        suggestedList.push(ex);
      } else {
        otherList.push(ex);
      }
    }

    // Prioritize exact primary-muscle overlap before category-only overlap
    suggestedList.sort((a, b) => {
      const aExp = getExerciseMuscleExposure(a).primary;
      const bExp = getExerciseMuscleExposure(b).primary;
      const aOverlap = Array.from(aExp).filter((m) => currentPrimaryMuscles.has(m)).length;
      const bOverlap = Array.from(bExp).filter((m) => currentPrimaryMuscles.has(m)).length;
      if (bOverlap !== aOverlap) return bOverlap - aOverlap;
      return a.name.localeCompare(b.name);
    });

    return { suggested: suggestedList, others: otherList };
  }, [allExercises, currentExerciseId, currentDef, currentPrimaryMuscles, equipmentFilter, searchQuery]);

  if (!isOpen) return null;

  const renderExerciseButton = (ex: ExerciseDefinition) => {
    const alreadyScheduled = alreadyInSessionIds.includes(ex.id);
    const muscleTags =
      ex.primaryMuscles && ex.primaryMuscles.length > 0
        ? ex.primaryMuscles.slice(0, 2).join(', ')
        : ex.category;

    return (
      <button
        key={ex.id}
        type="button"
        onClick={() => {
          onSelectSubstitute(ex.id);
          onClose();
        }}
        className="w-full text-left p-3.5 rounded-2xl bg-canvas hover:bg-linen border border-ctrl hover:border-gold transition-all flex items-center justify-between gap-3 active:scale-[0.99]"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-display text-base font-bold uppercase text-ink truncate">
              {ex.name}
            </span>
            {alreadyScheduled && (
              <span className="px-1.5 py-0.5 rounded bg-surface border border-line text-[9px] font-mono text-muted uppercase shrink-0">
                In Session
              </span>
            )}
          </div>
          <span className="text-[11px] font-mono text-muted block truncate mt-0.5 uppercase">
            {muscleTags} · {ex.equipment} · {ex.defaultReps || '6-10'} reps
          </span>
        </div>
        <span className="px-2.5 py-1.5 rounded-xl bg-surface border border-ctrl text-[11px] font-mono font-bold text-gold-text shrink-0 flex items-center gap-1">
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>Select</span>
        </span>
      </button>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Substitute Exercise"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-scrim backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-line w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 pb-4 border-b border-line flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold block">
              Session Substitution
            </span>
            <h2 className="font-display text-2xl uppercase font-black text-ink tracking-tight truncate">
              Replace {currentExerciseName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close exercise substitution"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-canvas border border-ctrl text-ink-2 hover:text-ink shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Context Banner */}
        <div className="px-5 pt-3.5 shrink-0">
          <div
            className={`p-3 rounded-2xl border text-xs font-sans flex items-start gap-2.5 ${
              currentHasCompletedWork
                ? 'bg-gold/15 border-gold/40 text-ink'
                : 'bg-canvas border-line text-ink-2'
            }`}
          >
            {currentHasCompletedWork ? (
              <CheckCircle2 className="w-4 h-4 text-gold-text shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-gold-text shrink-0 mt-0.5" />
            )}
            <p className="leading-relaxed">
              {currentHasCompletedWork ? (
                <>
                  <strong>Logged sets preserved:</strong> Your completed sets on{' '}
                  <strong>{currentExerciseName}</strong> will be kept, and the replacement exercise
                  will be added next in this session with its own weight history.
                </>
              ) : (
                <>
                  Replaces <strong>{currentExerciseName}</strong> for this workout only without
                  modifying your saved split programme.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Search & Equipment Filter */}
        <div className="p-5 pb-3 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search exercise or muscle group..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-canvas border border-ctrl focus:border-gold focus:outline-none text-sm font-sans text-ink placeholder-muted"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {equipmentOptions.map((eq) => (
              <button
                key={eq}
                type="button"
                onClick={() => setEquipmentFilter(eq)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-mono uppercase font-bold whitespace-nowrap transition-all border ${
                  equipmentFilter === eq
                    ? 'bg-cta text-cta-ink border-cta'
                    : 'bg-canvas text-ink-2 border-ctrl hover:border-gold'
                }`}
              >
                {eq === 'all' ? 'All Equipment' : eq}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Exercise Results */}
        <div className="px-5 pb-6 overflow-y-auto space-y-4 flex-1">
          {suggested.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-gold-text font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Suggested (Same Muscle) · {suggested.length}</span>
              </div>
              <div className="space-y-2">{suggested.map(renderExerciseButton)}</div>
            </div>
          )}

          {others.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-muted font-bold">
                <Dumbbell className="w-3.5 h-3.5" />
                <span>All Other Exercises · {others.length}</span>
              </div>
              <div className="space-y-2">{others.map(renderExerciseButton)}</div>
            </div>
          )}

          {suggested.length === 0 && others.length === 0 && (
            <div className="p-6 rounded-2xl bg-canvas border border-ctrl text-center text-xs font-sans text-muted">
              No matching exercises found. Try clearing your search or equipment filter.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
