import React from 'react';
import { ArrowDown, ArrowUp, Check, X } from 'lucide-react';
import { Exercise } from '../../types';
import { useBackHandler } from '../../utils/backNavigation';

export interface QueueEntryItem {
  entryId: string;
  exerciseId: string;
  exerciseName?: string;
}

interface QueueReorderModalProps {
  isOpen: boolean;
  onClose: () => void;
  exercises: Exercise[];
  entries: QueueEntryItem[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  onReorder: (newOrderEntryIds: string[]) => void;
  completedEntryIds: Set<string>;
}

export const QueueReorderModal: React.FC<QueueReorderModalProps> = ({
  isOpen,
  onClose,
  exercises,
  entries,
  activeIndex,
  onSelectIndex,
  onReorder,
  completedEntryIds,
}) => {
  useBackHandler(isOpen, onClose);

  if (!isOpen) return null;

  const moveExercise = (index: number, direction: 'up' | 'down') => {
    const newIdx = direction === 'up' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= entries.length) return;
    const copy = entries.map((e) => e.entryId);
    const temp = copy[index];
    copy[index] = copy[newIdx];
    copy[newIdx] = temp;
    onReorder(copy);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-line rounded-3xl p-5 max-w-md w-full shadow-2xl relative text-ink max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div>
            <h3 className="font-display text-xl uppercase font-bold tracking-wider text-ink">
              Workout Queue
            </h3>
            <span className="text-[11px] font-mono text-muted">
              Tap to focus movement or reorder sequence
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-ink-2 hover:text-ink bg-canvas border border-ctrl"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto py-3 space-y-2 flex-1 no-scrollbar my-2">
          {entries.map((item, index) => {
            const ex = exercises.find((e) => e.id === item.exerciseId);
            const displayName = ex?.name || item.exerciseName || item.exerciseId;
            const isCurrent = index === activeIndex;
            const isDone = completedEntryIds.has(item.entryId);

            return (
              <div
                key={item.entryId}
                className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
                  isCurrent
                    ? 'bg-gold/15 border-gold text-ink'
                    : isDone
                    ? 'bg-linen/60 border-line text-muted'
                    : 'bg-canvas border-ctrl text-ink'
                }`}
              >
                <button
                  onClick={() => {
                    onSelectIndex(index);
                    onClose();
                  }}
                  className="flex items-center gap-3 text-left flex-1 min-w-0 pr-2"
                >
                  <span className="w-6 text-center font-mono text-xs text-muted font-bold shrink-0">
                    {isDone ? <Check className="w-4 h-4 text-ok inline" /> : index + 1}
                  </span>
                  <div className="truncate">
                    <span className="font-display text-base uppercase font-bold block truncate text-ink">
                      {displayName}
                    </span>
                    <span className="text-[10px] font-mono text-muted">
                      {ex ? `${ex.muscle} · ${ex.cadence}` : 'Custom movement'}
                    </span>
                  </div>
                </button>

                {/* Move buttons */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => moveExercise(index, 'up')}
                    disabled={index === 0}
                    className="p-1.5 rounded-lg bg-surface hover:bg-linen border border-ctrl text-ink-2 disabled:opacity-30 disabled:pointer-events-none"
                    aria-label="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => moveExercise(index, 'down')}
                    disabled={index === entries.length - 1}
                    className="p-1.5 rounded-lg bg-surface hover:bg-linen border border-ctrl text-ink-2 disabled:opacity-30 disabled:pointer-events-none"
                    aria-label="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={onClose}
          className="w-full py-3 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono text-xs font-semibold uppercase tracking-wider transition-colors mt-2"
        >
          Confirm Queue
        </button>
      </div>
    </div>
  );
};
