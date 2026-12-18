import React, { useState, useEffect } from 'react';
import {
  Droplets,
  Plus,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Flame,
  X,
  ChevronRight,
  ChevronDown,
  TrendingUp,
} from 'lucide-react';
import { useBackHandler } from '../../utils/backNavigation';

export interface HydrationLog {
  id: string;
  amountMl: number;
  timestamp: string;
  source: 'glass' | 'bottle' | 'flask' | 'jug' | 'custom';
}

export interface DailyHydrationRecord {
  date: string;
  currentMl: number;
  goalMl: number;
  logs: HydrationLog[];
  completed: boolean;
}

const STORAGE_KEY_PREFIX = 'praxis_hydration_';

function getTodayKey(): string {
  const d = new Date();
  return `${STORAGE_KEY_PREFIX}${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface HydrationTrackerProps {
  compact?: boolean;
  onOpenFull?: () => void;
  onClose?: () => void;
}

export const HydrationTracker: React.FC<HydrationTrackerProps> = ({
  compact = false,
  onOpenFull,
  onClose,
}) => {
  const [goalMl, setGoalMl] = useState<number>(3500);
  const [currentMl, setCurrentMl] = useState<number>(0);
  const [logs, setLogs] = useState<HydrationLog[]>([]);
  const [customInput, setCustomInput] = useState<string>('');
  const [showCustomModal, setShowCustomModal] = useState<boolean>(false);
  const [editingGoal, setEditingGoal] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [showLogs, setShowLogs] = useState<boolean>(false);

  useBackHandler(showCustomModal, () => {
    setShowCustomModal(false);
    setCustomInput('');
  });

  useEffect(() => {
    if (!showCustomModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCustomModal(false);
        setCustomInput('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCustomModal]);

  // Load today's hydration record
  useEffect(() => {
    try {
      const todayKey = getTodayKey();
      const raw = localStorage.getItem(todayKey);
      if (raw) {
        const parsed: DailyHydrationRecord = JSON.parse(raw);
        setCurrentMl(Number.isFinite(parsed.currentMl) && parsed.currentMl >= 0 ? parsed.currentMl : 0);
        setGoalMl(Number.isFinite(parsed.goalMl) && parsed.goalMl > 0 ? parsed.goalMl : 3500);
        setLogs(Array.isArray(parsed.logs) ? parsed.logs : []);
      } else {
        // Load default goal preference if exists
        const savedGoal = localStorage.getItem('praxis_hydration_default_goal');
        if (savedGoal) {
          const parsedGoal = parseInt(savedGoal, 10);
          if (Number.isFinite(parsedGoal) && parsedGoal > 0) {
            setGoalMl(parsedGoal);
          }
        }
      }
    } catch {
      // Fallback
    }
  }, []);

  // Save changes to localStorage
  const saveRecord = (newCurrent: number, newGoal: number, newLogs: HydrationLog[]) => {
    try {
      const todayKey = getTodayKey();
      const record: DailyHydrationRecord = {
        date: new Date().toISOString(),
        currentMl: newCurrent,
        goalMl: newGoal,
        logs: newLogs,
        completed: newCurrent >= newGoal,
      };
      localStorage.setItem(todayKey, JSON.stringify(record));
    } catch {
      // Ignore
    }
  };

  const handleAddWater = (amount: number, source: HydrationLog['source'] = 'custom') => {
    if (amount <= 0) return;
    const newCurrent = currentMl + amount;
    const newLog: HydrationLog = {
      id: `hydro_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      amountMl: amount,
      timestamp: new Date().toISOString(),
      source,
    };
    const newLogs = [newLog, ...logs];

    setCurrentMl(newCurrent);
    setLogs(newLogs);
    saveRecord(newCurrent, goalMl, newLogs);
  };

  const handleUndo = () => {
    if (logs.length === 0) return;
    const lastLog = logs[0];
    const newLogs = logs.slice(1);
    const newCurrent = Math.max(0, currentMl - lastLog.amountMl);

    setCurrentMl(newCurrent);
    setLogs(newLogs);
    saveRecord(newCurrent, goalMl, newLogs);
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    setConfirmReset(false);
    setCurrentMl(0);
    setLogs([]);
    saveRecord(0, goalMl, []);
  };

  const handleSetGoal = (newGoal: number) => {
    if (!Number.isFinite(newGoal) || newGoal <= 0) return;
    setGoalMl(newGoal);
    setEditingGoal(false);
    saveRecord(currentMl, newGoal, logs);
    try {
      localStorage.setItem('praxis_hydration_default_goal', newGoal.toString());
    } catch {}
  };

  // Math for SVG Circular Ring
  const percentage = goalMl > 0 ? Math.min(100, Math.round((currentMl / goalMl) * 100)) : 0;
  const remainingMl = Math.max(0, goalMl - currentMl);
  const isGoalReached = currentMl >= goalMl;

  // Ring dimensions
  const strokeWidth = compact ? 8 : 12;
  const radius = compact ? 42 : 88;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  // Hydration Progress Status
  const getHydrationStatus = () => {
    if (percentage >= 100) {
      return {
        label: 'Daily target reached',
        desc: 'You have reached your configured hydration target.',
        color: 'text-info',
        badge: 'bg-info-soft border-info-border text-info',
      };
    }
    if (percentage >= 70) {
      return {
        label: 'Good progress',
        desc: 'You are making progress towards your daily target.',
        color: 'text-info',
        badge: 'bg-info-soft border-info-border text-info',
      };
    }
    if (percentage >= 40) {
      return {
        label: 'In progress',
        desc: 'Continue recording your water intake throughout the day.',
        color: 'text-gold-text',
        badge: 'bg-gold/15 border-gold/40 text-gold-text',
      };
    }
    return {
      label: 'Getting started',
      desc: 'Your daily target still has a significant amount remaining.',
      color: 'text-danger',
      badge: 'bg-danger-soft border-danger-border text-danger',
    };
  };

  const status = getHydrationStatus();

  // If COMPACT widget (for Dashboard)
  if (compact) {
    return (
      <div
        onClick={onOpenFull}
        className="cursor-pointer p-4 rounded-3xl bg-surface hover:bg-linen/60 border border-line hover:border-info/50 transition-all group shadow-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            {/* Mini Circular Ring */}
            <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  stroke="currentColor"
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  className="text-track"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  stroke="currentColor"
                  strokeWidth={strokeWidth}
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                  className={`transition-all duration-700 ease-out ${
                    isGoalReached ? 'text-ok' : 'text-info'
                  }`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span className="font-display font-black text-sm text-ink">
                  {percentage}%
                </span>
                <Droplets className="w-3 h-3 text-info mt-0.5" />
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-info font-bold">
                  Daily Hydration
                </span>
                {isGoalReached && (
                  <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-ok-soft border border-ok-border text-ok font-bold">
                    GOAL HIT
                  </span>
                )}
              </div>
              <h4 className="font-display text-base font-bold uppercase text-ink mt-0.5">
                {currentMl.toLocaleString()} <span className="text-muted text-xs font-mono font-normal">/ {goalMl.toLocaleString()} ml</span>
              </h4>
              <p className="text-[11px] text-muted font-sans mt-0.5">
                {remainingMl === 0
                  ? 'Daily target reached'
                  : `${remainingMl.toLocaleString()} ml remaining today`}
              </p>
            </div>
          </div>

          {/* Quick Add Buttons on Compact View */}
          <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => handleAddWater(250, 'glass')}
              className="min-h-[44px] px-2.5 py-2 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-info font-mono text-xs font-bold active:scale-95 transition-all"
              title="Add 250ml glass"
            >
              +250ml
            </button>
            <button
              type="button"
              onClick={() => handleAddWater(500, 'bottle')}
              className="min-h-[44px] px-2.5 py-2 rounded-xl bg-info-soft hover:bg-info-border/40 border border-info-border text-info font-mono text-xs font-bold active:scale-95 transition-all"
              title="Add 500ml shaker"
            >
              +500ml
            </button>
            <button
              type="button"
              onClick={onOpenFull}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-linen hover:bg-track text-ink-2 hover:text-ink"
              title="Open full hydration tracker"
              aria-label="Open full hydration tracker"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // FULL VIEW (Modal or Dedicated View)
  return (
    <div className="w-full max-w-xl mx-auto flex flex-col p-4 sm:p-6 bg-canvas text-ink rounded-3xl border border-ctrl shadow-2xl relative">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-line mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-info-soft border border-info-border text-info">
            <Droplets className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink">
              Hydration Tracker
            </h2>
            <span className="text-[10px] font-mono uppercase tracking-widest text-info">
              Daily water intake &amp; hydration targets
            </span>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hydration tracker"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Primary Visualizer: Athletic Circular SVG Ring */}
      <div className="flex flex-col items-center justify-center py-4 relative">
        <div className="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
            <defs>
              <linearGradient id="hydrationRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="50%" stopColor="var(--pf-info)" />
                <stop offset="100%" stopColor="#0369a1" />
              </linearGradient>
              <linearGradient id="hydrationCompleteGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--pf-ok)" />
                <stop offset="50%" stopColor="var(--pf-info)" />
                <stop offset="100%" stopColor="var(--pf-gold)" />
              </linearGradient>
            </defs>

            {/* Background Track */}
            <circle
              cx="100"
              cy="100"
              r={radius}
              stroke="currentColor"
              strokeWidth={strokeWidth}
              fill="transparent"
              className="text-track"
            />

            {/* Progress Arc */}
            <circle
              cx="100"
              cy="100"
              r={radius}
              stroke={isGoalReached ? 'url(#hydrationCompleteGrad)' : 'url(#hydrationRingGrad)'}
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-700 ease-out"
            />
          </svg>

          {/* Central Statistics */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 leading-none select-none">
            <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-info font-semibold mb-1">
              CURRENT INTAKE
            </span>
            <div className="flex items-baseline gap-1 my-1">
              <span className="font-display text-4xl sm:text-5xl font-black text-ink tabular-nums tracking-tight">
                {currentMl.toLocaleString()}
              </span>
              <span className="font-mono text-xs text-muted">ml</span>
            </div>

            <div className="flex items-center gap-1.5 mt-1">
              <span className="font-mono text-xs text-muted">Target:</span>
              <button
                onClick={() => setEditingGoal(true)}
                className="font-mono text-xs text-gold-text font-bold hover:underline"
              >
                {goalMl.toLocaleString()} ml
              </button>
            </div>

            <div className="mt-2.5 px-3 py-1 rounded-full bg-surface border border-ctrl text-xs font-mono font-bold text-info shadow-sm">
              {percentage}% Complete
            </div>
          </div>
        </div>

        {/* Compact Status Pill */}
        <div className="mt-3 flex items-center justify-center gap-2">
          <span className={`text-[11px] font-mono px-3 py-1 rounded-full border font-semibold ${status.badge}`}>
            {status.label} · {remainingMl === 0 ? 'Target reached' : `${remainingMl.toLocaleString()} ml left`}
          </span>
        </div>
      </div>

      {/* Goal Selector (If Editing) */}
      {editingGoal && (
        <div className="mb-4 p-4 rounded-2xl bg-surface border border-gold space-y-2 shadow-sm">
          <span className="text-xs font-mono uppercase text-gold-text block font-bold">
            Select Daily Fluid Target (ml)
          </span>
          <div className="grid grid-cols-4 gap-2">
            {[2500, 3000, 3500, 4500].map((g) => (
              <button
                key={g}
                onClick={() => handleSetGoal(g)}
                className={`py-2 px-1 rounded-xl text-xs font-mono font-bold border transition-all ${
                  goalMl === g
                    ? 'bg-cta text-cta-ink border-cta'
                    : 'bg-canvas text-ink-2 border-ctrl hover:border-gold'
                }`}
              >
                {g} ml
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick Logging Presets */}
      <div className="space-y-2 mt-2">
        <span className="text-[10px] font-mono uppercase tracking-widest text-muted block font-semibold">
          Quick Log
        </span>
        <div className="grid grid-cols-4 gap-2">
          <button
            onClick={() => handleAddWater(250, 'glass')}
            className="p-3 rounded-2xl bg-surface hover:bg-linen border border-line hover:border-info/50 text-left flex flex-col justify-between active:scale-95 transition-all shadow-sm"
          >
            <span className="text-[10px] font-mono text-muted block">Glass</span>
            <strong className="font-mono text-sm text-info">+250 ml</strong>
          </button>

          <button
            onClick={() => handleAddWater(500, 'bottle')}
            className="p-3 rounded-2xl bg-surface hover:bg-linen border border-line hover:border-info/50 text-left flex flex-col justify-between active:scale-95 transition-all shadow-sm"
          >
            <span className="text-[10px] font-mono text-muted block">Shaker</span>
            <strong className="font-mono text-sm text-info">+500 ml</strong>
          </button>

          <button
            onClick={() => handleAddWater(750, 'flask')}
            className="p-3 rounded-2xl bg-surface hover:bg-linen border border-line hover:border-info/50 text-left flex flex-col justify-between active:scale-95 transition-all shadow-sm"
          >
            <span className="text-[10px] font-mono text-muted block">Flask</span>
            <strong className="font-mono text-sm text-info">+750 ml</strong>
          </button>

          <button
            onClick={() => handleAddWater(1000, 'jug')}
            className="p-3 rounded-2xl bg-surface hover:bg-linen border border-line hover:border-info/50 text-left flex flex-col justify-between active:scale-95 transition-all shadow-sm"
          >
            <span className="text-[10px] font-mono text-muted block">Jug</span>
            <strong className="font-mono text-sm text-info">+1.0 L</strong>
          </button>
        </div>

        {/* Custom Input Trigger */}
        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={() => setShowCustomModal(true)}
            className="flex-1 py-2.5 px-3 rounded-xl bg-surface hover:bg-linen border border-ctrl text-xs font-mono text-ink flex items-center justify-center gap-1.5 active:scale-98 transition-all"
          >
            <Plus className="w-3.5 h-3.5 text-info" />
            <span>Custom Amount</span>
          </button>

          <button
            onClick={handleUndo}
            disabled={logs.length === 0}
            className="py-2.5 px-3 rounded-xl bg-surface hover:bg-linen disabled:opacity-40 border border-ctrl text-xs font-mono text-ink-2 hover:text-ink flex items-center justify-center gap-1.5 active:scale-98 transition-all"
            title="Undo last log"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>

          <button
            onClick={handleReset}
            className={`py-2.5 px-3 rounded-xl border text-xs font-mono transition-all ${
              confirmReset
                ? 'bg-danger-solid text-white border-danger-solid font-bold'
                : 'bg-surface hover:bg-danger-soft border-ctrl hover:border-danger-border text-muted hover:text-danger'
            }`}
            title="Reset Day"
          >
            {confirmReset ? 'Confirm Reset' : 'Reset'}
          </button>
        </div>
      </div>

      {/* Custom Amount Modal */}
      {showCustomModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => {
            setShowCustomModal(false);
            setCustomInput('');
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-surface border border-line rounded-2xl p-5 shadow-2xl space-y-3"
          >
            <h4 className="font-display text-base uppercase text-ink font-bold">
              Log Custom Hydration
            </h4>
            <div className="relative">
              <input
                type="number"
                autoFocus
                placeholder="e.g. 350"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-ctrl text-ink font-mono text-sm focus:outline-none focus:border-info"
              />
              <span className="absolute right-3 top-3 text-xs font-mono text-muted">ml</span>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => {
                  setShowCustomModal(false);
                  setCustomInput('');
                }}
                className="px-3 py-1.5 rounded-lg bg-linen text-ink-2 text-xs font-mono"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const val = parseInt(customInput, 10);
                  if (val > 0) {
                    handleAddWater(val, 'custom');
                    setShowCustomModal(false);
                    setCustomInput('');
                  }
                }}
                className="px-4 py-1.5 rounded-lg bg-info-solid hover:bg-info-hover text-white text-xs font-mono font-bold"
              >
                Log Fluid
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Today's Log History (Collapsible) */}
      {logs.length > 0 && (
        <div className="mt-5 pt-4 border-t border-line space-y-2">
          <button
            type="button"
            onClick={() => setShowLogs((v) => !v)}
            aria-expanded={showLogs}
            className="w-full flex items-center justify-between text-[11px] font-mono uppercase tracking-widest text-ink-2 hover:text-ink py-1"
          >
            <span>Today’s Intake Log ({logs.length})</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${showLogs ? 'rotate-180' : ''}`} />
          </button>
          {showLogs && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto no-scrollbar">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl bg-surface border border-line flex items-center justify-between text-xs font-mono"
                >
                  <div className="flex items-center gap-2">
                    <Droplets className="w-3.5 h-3.5 text-info" />
                    <span className="text-ink uppercase font-semibold">{log.source}</span>
                    <span className="text-muted text-[10px]">
                      {new Date(log.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <strong className="text-info">+{log.amountMl} ml</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
