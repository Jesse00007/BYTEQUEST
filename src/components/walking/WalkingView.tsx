import React, { useState, useEffect } from 'react';
import { Footprints, Plus, ShieldCheck, Dumbbell, RotateCcw, ArrowLeft } from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { LogWalkModal } from './LogWalkModal';
import { kgToDisplayWeight } from '../../utils/units';
import { getLocalDateKey } from '../../utils/dateUtils';
import { useBackHandler } from '../../utils/backNavigation';

export const WalkingView: React.FC = () => {
  const { walks, logWalk, resetWalkingData, setActiveTab, profile } = useFitness();
  const [showLogModal, setShowLogModal] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useBackHandler(showResetConfirm, () => setShowResetConfirm(false));

  useEffect(() => {
    if (!showResetConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowResetConfirm(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showResetConfirm]);

  const stepGoal = 10000;
  const todayStr = getLocalDateKey();
  const todayWalks = walks.filter((w) => w.date === todayStr || Boolean(w.date?.startsWith('Today')));
  const currentSteps = todayWalks.reduce((sum, w) => sum + (w.steps || 0), 0);
  const currentDistance = +todayWalks.reduce((sum, w) => sum + (w.distanceKm || 0), 0).toFixed(2);
  const currentCalories = todayWalks.reduce((sum, w) => sum + (w.calories || 0), 0);
  const totalDuration = todayWalks.reduce((sum, w) => sum + (w.durationMinutes || 0), 0);

  // Real calculated pace from logged duration & distance across today's walks
  let currentPace = '--';
  if (currentDistance > 0 && totalDuration > 0) {
    const minsPerKm = totalDuration / currentDistance;
    const mins = Math.floor(minsPerKm);
    const secs = Math.round((minsPerKm - mins) * 60);
    currentPace = `${mins}'${String(secs).padStart(2, '0')}"/km`;
  }

  // Step Ring SVG Math
  const radius = 94;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = stepGoal > 0 ? Math.min(currentSteps / stepGoal, 1) : 0;
  const strokeDashoffset = circumference - progressRatio * circumference;

  return (
    <div className="flex flex-col min-h-screen px-4 pt-5 pb-32 max-w-xl mx-auto w-full relative">
      {/* Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-line mb-6 gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink shadow-sm shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl uppercase tracking-wider font-bold text-ink truncate">
              Walking
            </h1>
            <span className="text-xs font-sans text-muted block truncate">
              Daily steps, distance &amp; walking logs
            </span>
          </div>
        </div>

        {walks.length > 0 && (
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-info shadow-sm active:scale-95 transition-all text-xs font-mono flex items-center gap-1.5 shrink-0"
            title="Reset Walking Data"
            aria-label="Reset Walking Data"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        )}
      </header>

      {/* Circular Step Ring */}
      <div className="flex flex-col items-center justify-center my-3">
        <div className="relative flex items-center justify-center">
          <svg className="w-64 h-64 -rotate-90" viewBox="0 0 240 240">
            <circle
              cx="120"
              cy="120"
              r={radius}
              stroke="currentColor"
              strokeWidth="12"
              fill="transparent"
              className="text-track"
            />
            <circle
              cx="120"
              cy="120"
              r={radius}
              stroke="currentColor"
              strokeWidth="12"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              className="text-info transition-all duration-700 ease-out"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <Footprints className="w-6 h-6 text-info mb-1" />
            <span className="font-display text-5xl font-black text-ink tabular-nums leading-none">
              {currentSteps.toLocaleString()}
            </span>
            <span className="text-xs font-mono text-muted mt-1">
              / {stepGoal.toLocaleString()} STEPS
            </span>
            <span className="text-[10px] font-mono uppercase tracking-wider text-info font-semibold mt-2 px-2.5 py-0.5 rounded-full bg-info-soft border border-info-border flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> Daily Steps
            </span>
          </div>
        </div>

        {/* Live Metrics: 3 Clean Blocks */}
        <div className="grid grid-cols-3 gap-2.5 w-full mt-6">
          <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-sm text-center">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted block mb-1">
              Distance
            </span>
            <span className="font-mono text-lg font-bold text-ink tabular-nums">
              {currentDistance} km
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-sm text-center">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted block mb-1">
              Calorie Burn
            </span>
            <span className="font-mono text-lg font-bold text-gold-text tabular-nums">
              {currentCalories} kcal
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-sm text-center">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted block mb-1">
              Mean Pace
            </span>
            <span className="font-mono text-lg font-bold text-ink tabular-nums">
              {currentPace}
            </span>
          </div>
        </div>
        {/* Single Primary CTA */}
        <button
          type="button"
          onClick={() => setShowLogModal(true)}
          className="w-full min-h-[48px] mt-4 py-3 px-5 rounded-2xl bg-info-solid hover:bg-info-hover text-white font-display text-lg uppercase tracking-wider font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all"
        >
          <Plus className="w-5 h-5" />
          <span>Log Walk</span>
        </button>
      </div>

      {/* Trail Feed: Vertical List of Recent Walks */}
      <section className="flex-1 mt-6">
        <div className="flex items-center justify-between pb-2 mb-3 border-b border-line">
          <span className="text-xs font-mono uppercase tracking-wider text-ink-2 font-semibold">
            Recent Walks
          </span>
          <span className="text-[11px] font-mono text-muted">
            {walks.length} {walks.length === 1 ? 'Walk' : 'Walks'}
          </span>
        </div>

        <div className="space-y-2.5">
          {walks.length === 0 ? (
            <div className="p-8 rounded-2xl bg-surface border border-line shadow-sm text-center my-2">
              <Footprints className="w-8 h-8 text-faint mx-auto mb-2" />
              <span className="font-display text-base uppercase font-bold text-ink block">
                No Walks Logged Yet
              </span>
              <p className="text-xs font-mono text-muted mt-1 max-w-xs mx-auto">
                Log daily walks, step counts, distance, and weighted vest sessions.
              </p>
            </div>
          ) : (
            walks.map((w) => (
              <div
                key={w.id}
                className="p-4 rounded-2xl bg-surface border border-line shadow-sm hover:border-gold transition-all flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-info-soft border border-info-border text-info flex items-center justify-center shrink-0">
                    <Footprints className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-display text-lg uppercase font-bold text-ink block tracking-tight">
                      {w.paceType} Walk · {w.durationMinutes}m
                    </span>
                    <div className="flex items-center gap-2 text-[11px] font-mono text-muted mt-0.5">
                      <span>{w.date}</span>
                      <span aria-hidden="true">·</span>
                      <span>{w.distanceKm} km</span>
                      {(w.weightedVestKg ?? 0) > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-gold-text flex items-center gap-1 font-semibold">
                            <Dumbbell className="w-3 h-3" /> {kgToDisplayWeight(w.weightedVestKg ?? 0, profile.unit)} {profile.unit} Vest
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-mono text-base font-bold text-ink block tabular-nums">
                    {w.steps.toLocaleString()}
                  </span>
                  <span className="text-[10px] font-mono text-muted">
                    {w.calories} kcal
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Reset Walking Data Confirmation Modal */}
      {showResetConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowResetConfirm(false)}
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-line rounded-3xl p-6 max-w-sm w-full shadow-2xl text-ink"
          >
            <div className="w-12 h-12 rounded-2xl bg-info-soft border border-info-border text-info flex items-center justify-center mb-4">
              <RotateCcw className="w-6 h-6" />
            </div>
            <h3 className="font-display text-xl uppercase font-bold text-ink">
              Reset Walking Data?
            </h3>
            <p className="text-xs text-ink-2 font-sans mt-2 leading-relaxed">
              This will clear all logged recovery walks and reset today's active recovery steps back to zero.
            </p>
            <div className="flex gap-2.5 mt-6">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="flex-1 py-3 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-ink font-mono text-xs font-bold transition-all active:scale-95"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  resetWalkingData();
                  setShowResetConfirm(false);
                }}
                className="flex-1 py-3 rounded-xl bg-info-solid hover:bg-info-hover text-white font-mono text-xs font-bold transition-all active:scale-95 shadow-sm"
              >
                Reset Walking
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Walk Modal */}
      <LogWalkModal
        isOpen={showLogModal}
        onClose={() => setShowLogModal(false)}
        unit={profile.unit}
        onLog={(walkData) => logWalk(walkData)}
      />
    </div>
  );
};
