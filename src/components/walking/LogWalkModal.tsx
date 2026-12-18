import React, { useState, useEffect } from 'react';
import { Footprints, Plus, X } from 'lucide-react';
import { WeightUnit } from '../../types';
import { displayWeightToKg } from '../../utils/units';
import { getLocalDateKey } from '../../utils/dateUtils';
import { useBackHandler } from '../../utils/backNavigation';

interface LogWalkModalProps {
  isOpen: boolean;
  onClose: () => void;
  unit?: WeightUnit;
  onLog: (walk: {
    steps: number;
    durationMinutes: number;
    distanceKm: number;
    calories: number;
    paceType: 'Casual' | 'Brisk' | 'Incline';
    weightedVestKg: number;
    date: string;
  }) => void;
}

export const LogWalkModal: React.FC<LogWalkModalProps> = ({
  isOpen,
  onClose,
  unit = 'kg',
  onLog,
}) => {
  const vestPresets = unit === 'lbs' ? [15, 20, 30, 45] : [6, 10, 15, 20];
  const [duration, setDuration] = useState(45);
  const [paceType, setPaceType] = useState<'Casual' | 'Brisk' | 'Incline'>('Brisk');
  const [vestActive, setVestActive] = useState(false);
  const [vestWeight, setVestWeight] = useState(vestPresets[1]);

  useEffect(() => {
    setVestWeight(unit === 'lbs' ? 20 : 10);
  }, [unit]);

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

  // Derive estimated steps, distance, calories
  const stepRate = paceType === 'Casual' ? 100 : paceType === 'Brisk' ? 130 : 120;
  const estimatedSteps = duration * stepRate;
  const estimatedDistance = parseFloat(((estimatedSteps * 0.75) / 1000).toFixed(2));
  const calorieMultiplier = paceType === 'Casual' ? 4 : paceType === 'Brisk' ? 5.5 : 7.5;
  const vestMultiplier = vestActive ? 1.25 : 1.0;
  const estimatedCalories = Math.round(duration * calorieMultiplier * vestMultiplier);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLog({
      steps: estimatedSteps,
      durationMinutes: duration,
      distanceKm: estimatedDistance,
      calories: estimatedCalories,
      paceType,
      weightedVestKg: vestActive ? displayWeightToKg(vestWeight, unit) : 0,
      date: getLocalDateKey(),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface border border-line rounded-3xl p-6 max-w-sm w-full shadow-2xl relative text-ink"
      >
        <div className="flex items-center justify-between pb-3 border-b border-line mb-4">
          <div className="flex items-center gap-2">
            <Footprints className="w-5 h-5 text-info" />
            <h3 className="font-display text-xl uppercase font-bold tracking-wider text-ink">
              Log Walk
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close log walk modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-canvas"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Duration slider */}
          <div>
            <div className="flex justify-between text-xs font-mono mb-1">
              <span className="text-ink-2">Duration</span>
              <strong className="text-ink font-bold">{duration} mins</strong>
            </div>
            <input
              type="range"
              min="15"
              max="120"
              step="5"
              value={duration}
              onChange={(e) => setDuration(parseInt(e.target.value, 10))}
              className="w-full accent-info bg-track h-2 rounded-lg cursor-pointer"
            />
          </div>

          {/* Pace Type Selector */}
          <div>
            <label className="text-xs font-mono text-ink-2 block mb-2">Pace</label>
            <div className="grid grid-cols-3 gap-2">
              {(['Casual', 'Brisk', 'Incline'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setPaceType(type)}
                  className={`py-2 px-2 rounded-xl text-xs font-mono font-medium transition-all ${
                    paceType === type
                      ? 'bg-cta text-cta-ink font-bold'
                      : 'bg-canvas text-ink-2 border border-ctrl hover:text-ink'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {/* Weighted Vest Toggle */}
          <div className="p-3.5 rounded-2xl bg-canvas border border-ctrl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-ink font-medium">Weighted Vest</span>
              <input
                type="checkbox"
                checked={vestActive}
                onChange={(e) => setVestActive(e.target.checked)}
                className="w-4 h-4 accent-gold rounded cursor-pointer"
              />
            </div>

            {vestActive && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-mono text-muted">Vest Weight:</span>
                <div className="flex items-center gap-1.5 font-mono text-xs">
                  {vestPresets.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setVestWeight(val)}
                      className={`px-2 py-0.5 rounded-lg border ${
                        vestWeight === val
                          ? 'border-gold bg-gold/20 text-gold-text font-bold'
                          : 'border-ctrl bg-surface text-muted'
                      }`}
                    >
                      {val}{unit}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Calculated Output summary */}
          <div className="p-3 rounded-2xl bg-canvas border border-ctrl flex justify-between text-center font-mono text-xs">
            <div>
              <span className="text-muted text-[10px] block">EST. STEPS</span>
              <strong className="text-ink">{estimatedSteps.toLocaleString()}</strong>
            </div>
            <div>
              <span className="text-muted text-[10px] block">DISTANCE</span>
              <strong className="text-ink">{estimatedDistance} km</strong>
            </div>
            <div>
              <span className="text-muted text-[10px] block">BURN</span>
              <strong className="text-gold-text">{estimatedCalories} kcal</strong>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-info-solid hover:bg-info-hover text-white font-display text-lg uppercase font-bold flex items-center justify-center gap-2 transition-all shadow-sm"
          >
            <Plus className="w-5 h-5" />
            Save Walk
          </button>
        </form>
      </div>
    </div>
  );
};
