import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  Percent,
  Calculator,
  Target,
  Edit3,
  Check,
  X,
  Disc,
  RefreshCw,
  Search,
  Scale,
  Award,
  ChevronDown,
  ChevronUp,
  Info,
  Sliders,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { ALL_EXERCISES } from '../../data/defaultExercises';
import { calculateTargetWeight } from '../../utils/storage';
import {
  calculateAll1RMFormulas,
  evaluateStrengthTier,
  STRENGTH_TIERS,
  StrengthTier,
} from '../../utils/strengthStandards';
import { PlateCalculatorModal } from '../modals/PlateCalculatorModal';
import { ExerciseDefinition, MuscleCategory } from '../../types';
import { kgToDisplayWeight, displayWeightToKg, getBodyweightBounds } from '../../utils/units';
import { useBackHandler } from '../../utils/backNavigation';

export const StrengthMatrix: React.FC = () => {
  const {
    oneRepMaxes,
    updateOneRepMax,
    customExerciseRatios,
    updateCustomRatio,
    resetCustomRatio,
    resetCustomRatios,
    updateExerciseIntensityOverride,
    profile,
    updateProfile,
    latestBodyweightKg,
    logBodyweight,
    setActiveTab,
  } = useFitness();

  // Active Category & Search
  const [selectedCategory, setSelectedCategory] = useState<MuscleCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Primary Lift Inline Editing
  const [editingLift, setEditingLift] = useState<'squat' | 'bench' | 'deadlift' | null>(null);
  const [tempLiftValue, setTempLiftValue] = useState<string>('');

  // Plate Calculator Modal
  const [plateCalcWeight, setPlateCalcWeight] = useState<number | null>(null);

  // Exercise Ratio Inline Editing
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [tempRatioValue, setTempRatioValue] = useState<string>('');

  // Exercise Intensity Override Editing
  const [editingIntensityExId, setEditingIntensityExId] = useState<string | null>(null);
  const [tempIntensityValue, setTempIntensityValue] = useState<string>('');

  // Expanded Exercise Details Accordion
  const [expandedExerciseId, setExpandedExerciseId] = useState<string | null>(null);

  // Advanced 1RM Tools & Sandbox State (collapsed by default for default view simplicity)
  const [isAdvancedToolsOpen, setIsAdvancedToolsOpen] = useState(false);
  const [sandboxWeight, setSandboxWeight] = useState<number>(() => {
    return profile.unit === 'kg' ? 100 : 225;
  });
  const [sandboxReps, setSandboxReps] = useState<number>(5);
  const [sandboxFeedback, setSandboxFeedback] = useState<string | null>(null);

  // Strength Standards View Toggle
  const [showStandardsModal, setShowStandardsModal] = useState(false);

  useBackHandler(showStandardsModal, () => setShowStandardsModal(false));
  useBackHandler(Boolean(editingLift), () => setEditingLift(null));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (editingLift) setEditingLift(null);
      else if (showStandardsModal) setShowStandardsModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingLift, showStandardsModal]);

  // Trainee Bodyweight (canonical kg stored, null until user logs or sets bodyweight)
  const currentBodyweightKg = latestBodyweightKg;

  const currentBodyweight = useMemo(
    () => (currentBodyweightKg !== null ? kgToDisplayWeight(currentBodyweightKg, profile.unit) : null),
    [currentBodyweightKg, profile.unit]
  );

  const bwBounds = getBodyweightBounds(profile.unit);

  const [editingBodyweight, setEditingBodyweight] = useState(false);
  const [tempBwValue, setTempBwValue] = useState(
    currentBodyweight !== null ? String(currentBodyweight) : ''
  );

  useEffect(() => {
    if (!editingBodyweight) {
      setTempBwValue(currentBodyweight !== null ? String(currentBodyweight) : '');
    }
  }, [currentBodyweight, editingBodyweight]);

  // Multi-formula 1RM Calculation
  const formulas = useMemo(() => {
    const validWeight = Math.max(1, sandboxWeight || 1);
    const validReps = Math.max(1, Math.min(36, Math.round(sandboxReps || 1)));
    return calculateAll1RMFormulas(validWeight, validReps);
  }, [sandboxWeight, sandboxReps]);

  // Primary Lifts Tiers Evaluation
  const squatTier = useMemo(() => {
    return evaluateStrengthTier(oneRepMaxes.squat || 0, currentBodyweight ?? 0, 'squat');
  }, [oneRepMaxes.squat, currentBodyweight]);

  const benchTier = useMemo(() => {
    return evaluateStrengthTier(oneRepMaxes.bench || 0, currentBodyweight ?? 0, 'bench');
  }, [oneRepMaxes.bench, currentBodyweight]);

  const deadliftTier = useMemo(() => {
    return evaluateStrengthTier(oneRepMaxes.deadlift || 0, currentBodyweight ?? 0, 'deadlift');
  }, [oneRepMaxes.deadlift, currentBodyweight]);

  // Filtered exercises from ALL_EXERCISES (including expanded catalogue)
  const categories: Array<{ id: MuscleCategory | 'all'; label: string }> = [
    { id: 'all', label: `All (${ALL_EXERCISES.length})` },
    { id: 'legs', label: 'Legs' },
    { id: 'chest', label: 'Chest' },
    { id: 'back', label: 'Back' },
    { id: 'shoulders', label: 'Shoulders' },
    { id: 'arms', label: 'Arms' },
  ];

  const filteredExercises = useMemo(() => {
    return ALL_EXERCISES.filter((ex) => {
      const matchesCategory =
        selectedCategory === 'all' || ex.category?.toLowerCase() === selectedCategory;
      const matchesSearch =
        searchQuery.trim() === '' ||
        ex.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (ex.category || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (ex.notes || '').toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  // Save lift calibration
  const openLiftCalibration = (lift: 'squat' | 'bench' | 'deadlift') => {
    setEditingLift(lift);
    setTempLiftValue(String(oneRepMaxes[lift] || ''));
  };

  const handleSaveLiftCalibration = () => {
    if (editingLift) {
      const val = parseFloat(tempLiftValue);
      if (!isNaN(val) && val >= 0) {
        updateOneRepMax(editingLift, val);
      }
    }
    setEditingLift(null);
  };

  // Explicitly apply sandbox estimate to a benchmark lift
  const handleApplySandboxToBenchmark = (lift: 'squat' | 'bench' | 'deadlift') => {
    const val = formulas.average;
    if (val > 0) {
      updateOneRepMax(lift, val);
      setSandboxFeedback(`Consensus ${val} ${profile.unit} accepted as ${lift.toUpperCase()} 1RM benchmark.`);
      setTimeout(() => setSandboxFeedback(null), 3500);
    }
  };

  // Custom Ratio Editing
  const startEditRatio = (exerciseId: string, currentRatio: number) => {
    setEditingExerciseId(exerciseId);
    setTempRatioValue(String(Math.round(currentRatio * 100)));
  };

  const handleSaveRatio = (exerciseId: string) => {
    const parsed = parseFloat(tempRatioValue);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 300) {
      updateCustomRatio(exerciseId, parsed / 100);
    }
    setEditingExerciseId(null);
  };

  // Exercise Intensity Override Editing
  const handleSaveIntensityOverride = (exerciseId: string) => {
    const parsed = parseInt(tempIntensityValue, 10);
    if (!isNaN(parsed) && parsed >= 50 && parsed <= 100) {
      updateExerciseIntensityOverride(exerciseId, parsed);
    }
    setEditingIntensityExId(null);
  };

  // Save bodyweight calibration in canonical kilograms
  const handleSaveBodyweight = () => {
    const val = parseFloat(tempBwValue);
    if (!isNaN(val) && val >= bwBounds.min && val <= bwBounds.max) {
      const canonicalKg = displayWeightToKg(val, profile.unit);
      updateProfile({ bodyweightKg: canonicalKg });
      logBodyweight(canonicalKg);
    }
    setEditingBodyweight(false);
  };

  const hasAnyCustomRatios = Object.keys(customExerciseRatios).length > 0;

  const getTierColorClass = (tierName: StrengthTier) => {
    switch (tierName) {
      case 'Elite':
        return 'text-danger bg-danger-soft border-danger-border';
      case 'Advanced':
        return 'text-gold-text bg-gold/15 border-gold/40';
      case 'Intermediate':
        return 'text-ok bg-ok-soft border-ok-border';
      case 'Novice':
        return 'text-info bg-info-soft border-info-border';
      default:
        return 'text-muted bg-linen border-ctrl';
    }
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-6 pb-32 max-w-2xl mx-auto w-full">
      {/* Top Header */}
      <header className="flex items-center justify-between pb-4 border-b border-ctrl mb-6 gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-line text-ink-2 hover:text-ink shadow-sm active:scale-95 transition-all shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-gold-text font-bold uppercase tracking-wider">
              <Target className="w-3.5 h-3.5 shrink-0" />
              <span>1RM &amp; Target Weights</span>
            </div>
            <h1 className="font-display text-2xl uppercase tracking-wider font-bold text-ink truncate">
              Strength &amp; 1RM
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Quick Plate Calculator Button */}
          <button
            type="button"
            onClick={() =>
              setPlateCalcWeight(
                oneRepMaxes.bench > 0
                  ? oneRepMaxes.bench
                  : oneRepMaxes.squat > 0
                  ? oneRepMaxes.squat
                  : profile.unit === 'lbs'
                  ? 45
                  : 20
              )
            }
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-line text-ink-2 hover:text-gold-text shadow-sm active:scale-95 transition-all"
            title="Open Plate Calculator"
            aria-label="Open Plate Calculator"
          >
            <Disc className="w-4 h-4" />
          </button>

          {/* 1RM Percentage Toggle */}
          <button
            type="button"
            onClick={() => updateProfile({ showPercentages: !profile.showPercentages })}
            className={`min-h-[44px] py-1.5 px-3 rounded-xl border text-xs font-mono font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
              profile.showPercentages
                ? 'bg-cta text-cta-ink border-cta shadow-sm'
                : 'bg-surface text-muted border-line hover:text-ink'
            }`}
            title="Toggle 1RM Percentage Breakdown"
          >
            <Percent className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {profile.showPercentages ? 'Percentages ON' : 'Percentages OFF'}
            </span>
            <span className="sm:hidden">{profile.showPercentages ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </header>

      {/* SECTION A: THE THREE FOUNDATIONAL BENCHMARK LIFTS */}
      <section className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <span className="text-xs font-mono uppercase tracking-wider text-ink-2 font-semibold block">
              Big Three 1RM Benchmarks
            </span>
            <span className="text-[11px] font-mono text-muted">
              Used to estimate target weights across {ALL_EXERCISES.length} exercises
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* SQUAT BENCHMARK CARD */}
          <div className="bg-surface border border-line rounded-2xl p-4 relative overflow-hidden group hover:border-gold transition-all shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold">
                  Squat Axis
                </span>
                <span
                  className={`text-[9px] font-mono px-2 py-0.5 rounded-md border font-bold ${getTierColorClass(
                    squatTier.tier
                  )}`}
                >
                  {oneRepMaxes.squat > 0
                    ? squatTier.isConfigured
                      ? `${squatTier.tier} (${squatTier.ratio}x BW)`
                      : 'Bodyweight Needed'
                    : 'Not configured'}
                </span>
              </div>

              <div className="flex items-baseline justify-between mt-1">
                <div>
                  <span className="font-display text-3xl font-black text-ink tabular-nums">
                    {oneRepMaxes.squat > 0 ? oneRepMaxes.squat : '—'}
                  </span>
                  <span className="text-xs font-mono text-muted ml-1.5 font-bold uppercase">
                    {profile.unit} 1RM
                  </span>
                </div>
                <button
                  onClick={() => openLiftCalibration('squat')}
                  className="p-1.5 rounded-lg bg-canvas border border-ctrl hover:border-gold text-ink-2 hover:text-ink transition-colors"
                  title="Calibrate Squat 1RM"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="text-[10px] font-mono text-muted mt-2">
                {oneRepMaxes.squat > 0 ? (
                  squatTier.isConfigured ? (
                    <span>Next milestone: {squatTier.nextTarget} {profile.unit}</span>
                  ) : (
                    <span>Log bodyweight for tier targets</span>
                  )
                ) : (
                  <span className="text-gold-text">Not configured · Tap to set</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-line text-[10px] font-mono">
              <span className="text-muted">
                {profile.oneRepMaxLastUpdated?.squat
                  ? `Cal: ${new Date(profile.oneRepMaxLastUpdated.squat).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}`
                  : oneRepMaxes.squat > 0
                  ? 'Calibrated'
                  : 'Pending'}
              </span>
              {oneRepMaxes.squat > 0 && (
                <button
                  onClick={() => setPlateCalcWeight(oneRepMaxes.squat)}
                  className="text-gold-text hover:text-gold-deep font-bold flex items-center gap-1 active:scale-95 transition-transform"
                >
                  <Disc className="w-3 h-3" /> Plates
                </button>
              )}
            </div>
          </div>

          {/* BENCH PRESS BENCHMARK CARD */}
          <div className="bg-surface border border-line rounded-2xl p-4 relative overflow-hidden group hover:border-gold transition-all shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold">
                  Bench Axis
                </span>
                <span
                  className={`text-[9px] font-mono px-2 py-0.5 rounded-md border font-bold ${getTierColorClass(
                    benchTier.tier
                  )}`}
                >
                  {oneRepMaxes.bench > 0
                    ? benchTier.isConfigured
                      ? `${benchTier.tier} (${benchTier.ratio}x BW)`
                      : 'Bodyweight Needed'
                    : 'Not configured'}
                </span>
              </div>

              <div className="flex items-baseline justify-between mt-1">
                <div>
                  <span className="font-display text-3xl font-black text-ink tabular-nums">
                    {oneRepMaxes.bench > 0 ? oneRepMaxes.bench : '—'}
                  </span>
                  <span className="text-xs font-mono text-muted ml-1.5 font-bold uppercase">
                    {profile.unit} 1RM
                  </span>
                </div>
                <button
                  onClick={() => openLiftCalibration('bench')}
                  className="p-1.5 rounded-lg bg-canvas border border-ctrl hover:border-gold text-ink-2 hover:text-ink transition-colors"
                  title="Calibrate Bench Press 1RM"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="text-[10px] font-mono text-muted mt-2">
                {oneRepMaxes.bench > 0 ? (
                  benchTier.isConfigured ? (
                    <span>Next milestone: {benchTier.nextTarget} {profile.unit}</span>
                  ) : (
                    <span>Log bodyweight for tier targets</span>
                  )
                ) : (
                  <span className="text-gold-text">Not configured · Tap to set</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-line text-[10px] font-mono">
              <span className="text-muted">
                {profile.oneRepMaxLastUpdated?.bench
                  ? `Cal: ${new Date(profile.oneRepMaxLastUpdated.bench).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}`
                  : oneRepMaxes.bench > 0
                  ? 'Calibrated'
                  : 'Pending'}
              </span>
              {oneRepMaxes.bench > 0 && (
                <button
                  onClick={() => setPlateCalcWeight(oneRepMaxes.bench)}
                  className="text-gold-text hover:text-gold-deep font-bold flex items-center gap-1 active:scale-95 transition-transform"
                >
                  <Disc className="w-3 h-3" /> Plates
                </button>
              )}
            </div>
          </div>

          {/* DEADLIFT BENCHMARK CARD */}
          <div className="bg-surface border border-line rounded-2xl p-4 relative overflow-hidden group hover:border-gold transition-all shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold">
                  Deadlift Axis
                </span>
                <span
                  className={`text-[9px] font-mono px-2 py-0.5 rounded-md border font-bold ${getTierColorClass(
                    deadliftTier.tier
                  )}`}
                >
                  {oneRepMaxes.deadlift > 0
                    ? deadliftTier.isConfigured
                      ? `${deadliftTier.tier} (${deadliftTier.ratio}x BW)`
                      : 'Bodyweight Needed'
                    : 'Not configured'}
                </span>
              </div>

              <div className="flex items-baseline justify-between mt-1">
                <div>
                  <span className="font-display text-3xl font-black text-ink tabular-nums">
                    {oneRepMaxes.deadlift > 0 ? oneRepMaxes.deadlift : '—'}
                  </span>
                  <span className="text-xs font-mono text-muted ml-1.5 font-bold uppercase">
                    {profile.unit} 1RM
                  </span>
                </div>
                <button
                  onClick={() => openLiftCalibration('deadlift')}
                  className="p-1.5 rounded-lg bg-canvas border border-ctrl hover:border-gold text-ink-2 hover:text-ink transition-colors"
                  title="Calibrate Deadlift 1RM"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="text-[10px] font-mono text-muted mt-2">
                {oneRepMaxes.deadlift > 0 ? (
                  deadliftTier.isConfigured ? (
                    <span>Next milestone: {deadliftTier.nextTarget} {profile.unit}</span>
                  ) : (
                    <span>Log bodyweight for tier targets</span>
                  )
                ) : (
                  <span className="text-gold-text">Not configured · Tap to set</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-line text-[10px] font-mono">
              <span className="text-muted">
                {profile.oneRepMaxLastUpdated?.deadlift
                  ? `Cal: ${new Date(profile.oneRepMaxLastUpdated.deadlift).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}`
                  : oneRepMaxes.deadlift > 0
                  ? 'Calibrated'
                  : 'Pending'}
              </span>
              {oneRepMaxes.deadlift > 0 && (
                <button
                  onClick={() => setPlateCalcWeight(oneRepMaxes.deadlift)}
                  className="text-gold-text hover:text-gold-deep font-bold flex items-center gap-1 active:scale-95 transition-transform"
                >
                  <Disc className="w-3 h-3" /> Plates
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* EXPANDABLE SECTION: ADVANCED 1RM TOOLS (Formulas, Consensus Calibration, Bodyweight & Intensity, Standards) */}
      <section className="bg-surface border border-line rounded-2xl p-4 sm:p-5 shadow-sm mb-6">
        <button
          type="button"
          onClick={() => setIsAdvancedToolsOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-info-soft border border-info-border flex items-center justify-center text-info shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-ink">
                Advanced 1RM Tools
              </h2>
              <span className="text-[11px] font-mono text-muted block truncate">
                Formula comparison, calibration, intensity ({profile.targetIntensityPercentage || 80}%), &amp; standards
              </span>
            </div>
          </div>
          {isAdvancedToolsOpen ? (
            <ChevronUp className="w-4 h-4 text-muted shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted shrink-0" />
          )}
        </button>

        {isAdvancedToolsOpen && (
          <div className="space-y-5 pt-4 mt-4 border-t border-line animate-in fade-in">
            {/* Multi-Formula 1RM Comparison Engine */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-info block">
                    Multi-Formula 1RM Comparison
                  </span>
                  <span className="text-[11px] font-sans text-muted block">
                    Estimate and calibrate 1RM from reps performed
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStandardsModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-[11px] font-mono text-gold-text flex items-center gap-1.5 font-bold"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Reference Standards</span>
                </button>
              </div>

              {/* Input Controls */}
              <div className="grid grid-cols-2 gap-3 bg-canvas p-3 rounded-xl border border-ctrl font-mono text-xs">
                <div>
                  <label className="text-[10px] text-muted uppercase tracking-wider block mb-1">
                    Working Weight ({profile.unit})
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="1"
                      max={profile.unit === 'lbs' ? 1500 : 600}
                      step="0.5"
                      value={sandboxWeight}
                      onChange={(e) => setSandboxWeight(Math.max(1, parseFloat(e.target.value) || 0))}
                      className="w-full bg-surface border border-ctrl focus:border-gold rounded-lg px-2.5 py-1.5 text-ink font-bold text-base focus:outline-none tabular-nums"
                    />
                    <span className="text-muted font-bold uppercase">{profile.unit}</span>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-muted uppercase tracking-wider block mb-1">
                    Reps to Failure (1–30)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="1"
                      max="30"
                      step="1"
                      value={sandboxReps}
                      onChange={(e) =>
                        setSandboxReps(Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 1)))
                      }
                      className="w-full bg-surface border border-ctrl focus:border-gold rounded-lg px-2.5 py-1.5 text-ink font-bold text-base focus:outline-none tabular-nums"
                    />
                    <span className="text-muted font-bold">REPS</span>
                  </div>
                </div>
              </div>

              {/* Formula Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono">
                <div className="bg-canvas border border-ctrl p-2.5 rounded-xl">
                  <span className="text-[9px] text-muted uppercase tracking-wider block">EPLEY</span>
                  <span className="text-base font-bold text-gold-text tabular-nums">{formulas.epley}</span>
                  <span className="text-[9px] text-muted block">{profile.unit}</span>
                </div>

                <div className="bg-canvas border border-ctrl p-2.5 rounded-xl">
                  <span className="text-[9px] text-muted uppercase tracking-wider block">BRZYCKI</span>
                  <span className="text-base font-bold text-ink tabular-nums">{formulas.brzycki}</span>
                  <span className="text-[9px] text-muted block">{profile.unit}</span>
                </div>

                <div className="bg-canvas border border-ctrl p-2.5 rounded-xl">
                  <span className="text-[9px] text-muted uppercase tracking-wider block">LANDER</span>
                  <span className="text-base font-bold text-ink tabular-nums">{formulas.lander}</span>
                  <span className="text-[9px] text-muted block">{profile.unit}</span>
                </div>

                <div className="bg-canvas border border-ctrl p-2.5 rounded-xl">
                  <span className="text-[9px] text-muted uppercase tracking-wider block">LOMBARDI</span>
                  <span className="text-base font-bold text-ink tabular-nums">{formulas.lombardi}</span>
                  <span className="text-[9px] text-muted block">{profile.unit}</span>
                </div>

                <div className="bg-canvas border border-ctrl p-2.5 rounded-xl">
                  <span className="text-[9px] text-muted uppercase tracking-wider block">MAYHEW</span>
                  <span className="text-base font-bold text-ink tabular-nums">{formulas.mayhew}</span>
                  <span className="text-[9px] text-muted block">{profile.unit}</span>
                </div>

                <div className="bg-canvas border border-ctrl p-2.5 rounded-xl">
                  <span className="text-[9px] text-muted uppercase tracking-wider block">O&apos;CONNER</span>
                  <span className="text-base font-bold text-ink tabular-nums">{formulas.oconner}</span>
                  <span className="text-[9px] text-muted block">{profile.unit}</span>
                </div>

                <div className="bg-canvas border border-ctrl p-2.5 rounded-xl">
                  <span className="text-[9px] text-muted uppercase tracking-wider block">WATHAN</span>
                  <span className="text-base font-bold text-ink tabular-nums">{formulas.wathan}</span>
                  <span className="text-[9px] text-muted block">{profile.unit}</span>
                </div>

                {/* Consensus Estimate Highlight */}
                <div className="bg-gold/20 border border-gold/60 p-2.5 rounded-xl shadow-sm">
                  <span className="text-[9px] text-gold-deep font-bold uppercase tracking-wider block">
                    CONSENSUS AVG
                  </span>
                  <span className="text-base font-black text-ink tabular-nums">{formulas.average}</span>
                  <span className="text-[9px] text-gold-text block font-semibold">{profile.unit}</span>
                </div>
              </div>

              {/* Explicit Benchmark Calibration Action Bar */}
              <div className="p-3 bg-canvas border border-ctrl rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-ink-2 text-[11px]">
                    Accept consensus <strong className="text-gold-text">{formulas.average} {profile.unit}</strong> as foundation:
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => handleApplySandboxToBenchmark('squat')}
                    className="py-1.5 px-2 rounded-lg bg-surface hover:bg-linen border border-ctrl text-ink text-xs font-mono font-bold active:scale-95 transition-all"
                  >
                    Set Squat
                  </button>
                  <button
                    onClick={() => handleApplySandboxToBenchmark('bench')}
                    className="py-1.5 px-2 rounded-lg bg-surface hover:bg-linen border border-ctrl text-ink text-xs font-mono font-bold active:scale-95 transition-all"
                  >
                    Set Bench
                  </button>
                  <button
                    onClick={() => handleApplySandboxToBenchmark('deadlift')}
                    className="py-1.5 px-2 rounded-lg bg-surface hover:bg-linen border border-ctrl text-ink text-xs font-mono font-bold active:scale-95 transition-all"
                  >
                    Set Deadlift
                  </button>
                </div>
                {sandboxFeedback && (
                  <div className="text-[11px] font-mono text-ok flex items-center gap-1.5 pt-1 animate-in fade-in">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{sandboxFeedback}</span>
                  </div>
                )}
              </div>

              {/* Caution & Mathematical Notice */}
              <p className="text-[10px] text-muted font-mono leading-relaxed italic">
                Caution: 1RM equations model concentric recruitment and represent mathematical estimates, not guaranteed tested maximums. Predictions are most accurate below 10 repetitions; error margins widen as repetitions increase.
              </p>
            </div>

            {/* Bodyweight & Target Intensity Controls */}
            <div className="space-y-4 pt-4 border-t border-line">
              {/* Trainee Bodyweight Calibration for Relative Strength Standards */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-line gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-ink font-bold">
                    <Scale className="w-3.5 h-3.5 text-gold-text" />
                    <span>Bodyweight Calibration</span>
                  </div>
                  <span className="text-[11px] font-sans text-muted mt-0.5 block">
                    Used for bodyweight-relative strength tiers
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {editingBodyweight ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="0.5"
                        min={bwBounds.min}
                        max={bwBounds.max}
                        value={tempBwValue}
                        onChange={(e) => setTempBwValue(e.target.value)}
                        className="w-20 bg-canvas border border-gold rounded-lg px-2 py-1 text-sm font-mono font-bold text-ink focus:outline-none"
                        autoFocus
                      />
                      <span className="text-xs font-mono text-muted font-bold uppercase">{profile.unit}</span>
                      <button
                        onClick={handleSaveBodyweight}
                        className="p-1.5 rounded-lg bg-cta text-cta-ink font-bold hover:bg-cta-hover"
                        title="Save Bodyweight"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setTempBwValue(currentBodyweight !== null ? String(currentBodyweight) : '');
                        setEditingBodyweight(true);
                      }}
                      className="py-1.5 px-3 rounded-xl bg-canvas border border-ctrl hover:border-gold text-xs font-mono text-ink flex items-center gap-2 active:scale-95 transition-all"
                    >
                      <span className="font-bold text-gold-text text-sm">
                        {currentBodyweight !== null ? `${currentBodyweight} ${profile.unit}` : 'Not configured'}
                      </span>
                      <Edit3 className="w-3.5 h-3.5 text-muted" />
                    </button>
                  )}
                </div>
              </div>

              {/* Global Target Intensity Slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-mono font-bold uppercase tracking-wider text-ink flex items-center gap-2">
                    <Sliders className="w-3.5 h-3.5 text-gold-text" />
                    <span>Target Intensity:</span>
                    <strong className="text-gold-text text-sm font-extrabold font-mono">
                      {profile.targetIntensityPercentage || 80}% of 1RM
                    </strong>
                  </div>

                  {hasAnyCustomRatios && (
                    <button
                      onClick={resetCustomRatios}
                      className="text-[11px] font-mono text-muted hover:text-gold-text flex items-center gap-1 transition-colors"
                      title="Reset all customized exercise ratios to defaults"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Reset Ratios</span>
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-ink-2 font-sans leading-relaxed">
                  Working weights default to 75%–85% of estimated 1RM for 6–10 rep target sets.
                </p>

                <div className="flex items-center gap-4 pt-1">
                  <input
                    type="range"
                    min="70"
                    max="90"
                    step="1"
                    value={profile.targetIntensityPercentage || 80}
                    onChange={(e) =>
                      updateProfile({ targetIntensityPercentage: parseInt(e.target.value, 10) })
                    }
                    className="w-full accent-gold cursor-pointer h-2 bg-linen rounded-lg"
                  />
                  <span className="text-xs font-mono font-bold text-gold-text shrink-0 w-10 text-right">
                    {profile.targetIntensityPercentage || 80}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECTION E: DERIVED WORKING WEIGHTS MATRIX */}
      <section className="flex-1 space-y-4">
        {/* Search Bar & Category Filter */}
        <div className="space-y-2.5">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search exercise catalogue by name, pattern, or notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface border border-ctrl text-ink placeholder:text-faint font-mono text-xs focus:outline-none focus:border-gold transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold uppercase tracking-wider transition-all whitespace-nowrap shrink-0 active:scale-95 ${
                  selectedCategory === cat.id
                    ? 'bg-cta text-cta-ink shadow-sm'
                    : 'bg-surface text-ink-2 border border-line hover:text-ink hover:bg-linen'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Matrix Header Title & Count */}
        <div className="flex items-center justify-between pb-2 border-b border-ctrl">
          <div>
            <h2 className="text-xs font-mono uppercase tracking-wider text-ink font-bold block">
              Exercise Target Weights
            </h2>
            <span className="text-[10px] font-mono text-muted">
              Target = Benchmark 1RM × Exercise Ratio × Intensity
            </span>
          </div>
          <span className="text-[11px] font-mono text-ink-2 font-semibold">
            {filteredExercises.length} Exercises
          </span>
        </div>

        {/* Exercise Rows / Cards */}
        <div className="space-y-2">
          {filteredExercises.map((ex) => {
            const hasCustomRatio = customExerciseRatios[ex.id] !== undefined;
            const targetCalc = calculateTargetWeight(ex, profile, customExerciseRatios);
            const isEditingRatio = editingExerciseId === ex.id;
            const isEditingIntensity = editingIntensityExId === ex.id;
            const isExpanded = expandedExerciseId === ex.id;
            const isBarbell = !ex.isDumbbell && ex.equipment !== 'bodyweight';

            return (
              <div
                key={ex.id}
                className="bg-surface border border-line rounded-2xl p-3.5 transition-all hover:border-gold shadow-sm"
              >
                {/* Primary Row */}
                <div className="flex items-start justify-between gap-3">
                  <div
                    className="flex-1 min-w-0 cursor-pointer"
                    onClick={() => setExpandedExerciseId(isExpanded ? null : ex.id)}
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {ex.isHandwritten && (
                        <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-gold/15 text-gold-text border border-gold/40">
                          ★ CORE
                        </span>
                      )}
                      <h3 className="font-display text-base font-bold text-ink uppercase tracking-tight truncate">
                        {ex.name}
                      </h3>
                      {hasCustomRatio && (
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-info-soft text-info border border-info-border font-semibold">
                          CUSTOM RATIO
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-1 text-[11px] font-mono text-muted">
                      <span className="uppercase text-muted font-semibold">{ex.category}</span>
                      <span>·</span>
                      <span className="uppercase">
                        Bench: {ex.primaryBenchmark} ({targetCalc.benchmarkWeight} {profile.unit})
                      </span>
                      <span>·</span>
                      <span className="text-ink-2 font-bold">{Math.round(targetCalc.ratio * 100)}% ratio</span>
                    </div>
                  </div>

                  {/* Target Weight & Actions */}
                  <div className="text-right shrink-0">
                    {targetCalc.isCalibrated ? (
                      <div>
                        <span className="font-mono text-lg font-black text-gold-text block tabular-nums leading-none">
                          {targetCalc.targetWeight} {profile.unit}
                        </span>
                        {ex.isDumbbell && (
                          <span className="text-[9px] font-mono text-muted block">per dumbbell/side</span>
                        )}
                        <span className="text-[10px] font-mono text-ink-2 block mt-0.5">
                          {ex.defaultReps} Reps
                        </span>
                      </div>
                    ) : (
                      <div>
                        <span className="font-mono text-sm font-bold text-muted block">
                          Not configured
                        </span>
                        <span className="text-[9px] font-mono text-faint block">
                          Set {ex.primaryBenchmark} 1RM
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Percentage Loading Breakdown Banner (when showPercentages is ON) */}
                {profile.showPercentages && targetCalc.isCalibrated && (
                  <div className="mt-2.5 pt-2 border-t border-line flex items-center justify-between text-[10px] font-mono text-ink-2 bg-canvas px-2.5 py-1.5 rounded-xl">
                    <span>
                      1RM Max: <strong className="text-ink">{targetCalc.estimatedExerciseMax} {profile.unit}</strong>
                    </span>
                    <span>
                      Intensity: <strong className="text-gold-text">{targetCalc.intensityPercent}%</strong>
                    </span>
                    <span>
                      Multiplier: <strong className="text-info">{targetCalc.ratio}×</strong>
                    </span>
                  </div>
                )}

                {/* Expanded Accordion Details & Custom Multiplier Editor */}
                {isExpanded && (
                  <div className="mt-3 pt-3 border-t border-line space-y-3 animate-in fade-in text-xs font-mono">
                    {/* Math breakdown */}
                    <div className="p-3 bg-canvas rounded-xl border border-ctrl space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-gold-text font-bold">
                        Target Weight Math
                      </div>
                      <div className="text-ink-2 text-[11px] font-mono">
                        {targetCalc.isCalibrated ? (
                          <>
                            {targetCalc.benchmarkWeight} {profile.unit} ({ex.primaryBenchmark}) ×{' '}
                            {Math.round(targetCalc.ratio * 100)}% ({targetCalc.ratio}×) ×{' '}
                            {targetCalc.intensityPercent}% intensity ={' '}
                            <strong className="text-gold-text font-bold">
                              {targetCalc.targetWeight} {profile.unit}
                            </strong>
                          </>
                        ) : (
                          <span className="text-muted">
                            Calculation unavailable until {ex.primaryBenchmark.toUpperCase()} 1RM is calibrated.
                          </span>
                        )}
                      </div>
                      {ex.notes && (
                        <p className="text-[11px] font-sans text-ink-2 italic mt-1 leading-normal">
                          &ldquo;{ex.notes}&rdquo;
                        </p>
                      )}
                    </div>

                    {/* Custom Relative Load Ratio Controls */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-canvas rounded-xl border border-ctrl">
                      <div>
                        <span className="text-ink font-semibold block text-[11px]">
                          Relative Load Ratio Calibration
                        </span>
                        <span className="text-[10px] text-muted block">
                          Default: {Math.round(ex.relativeLoadRatio * 100)}% of {ex.primaryBenchmark}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {isEditingRatio ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min="5"
                              max="300"
                              value={tempRatioValue}
                              onChange={(e) => setTempRatioValue(e.target.value)}
                              className="w-16 bg-surface border border-gold rounded px-2 py-1 text-xs text-ink font-mono focus:outline-none"
                              autoFocus
                            />
                            <span className="text-muted text-xs">%</span>
                            <button
                              onClick={() => handleSaveRatio(ex.id)}
                              className="p-1.5 rounded bg-cta text-cta-ink hover:bg-cta-hover font-bold"
                              title="Save Ratio"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                            <button
                              onClick={() => setEditingExerciseId(null)}
                              className="p-1.5 rounded bg-surface border border-ctrl text-muted hover:text-ink"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => startEditRatio(ex.id, targetCalc.ratio)}
                              className="py-1 px-2.5 rounded-lg bg-surface border border-ctrl hover:border-gold text-ink flex items-center gap-1.5 text-xs transition-colors"
                            >
                              <Edit3 className="w-3 h-3 text-gold-text" />
                              <span>Adjust ({Math.round(targetCalc.ratio * 100)}%)</span>
                            </button>

                            {hasCustomRatio && (
                              <button
                                onClick={() => resetCustomRatio(ex.id)}
                                className="py-1 px-2 rounded-lg bg-surface border border-ctrl hover:bg-linen text-muted hover:text-ink text-xs transition-colors"
                                title="Reset to catalogue default ratio"
                              >
                                <RefreshCw className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}

                        {/* Plate calculator trigger for barbell movements */}
                        {isBarbell && targetCalc.isCalibrated && (
                          <button
                            onClick={() => setPlateCalcWeight(targetCalc.targetWeight)}
                            className="py-1 px-2.5 rounded-lg bg-gold/15 border border-gold/40 hover:bg-gold/25 text-gold-text flex items-center gap-1.5 text-xs transition-colors font-bold"
                            title="Calculate Barbell Plates"
                          >
                            <Disc className="w-3.5 h-3.5" />
                            <span>Plates</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* MODAL: STRENGTH STANDARDS & CLASSIFICATIONS VIEWER */}
      {showStandardsModal && (
        <div className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-surface border border-line rounded-3xl p-6 max-w-md w-full shadow-2xl text-ink max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-line mb-4">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-gold-text uppercase tracking-widest">
                <Award className="w-4 h-4" />
                <span>Strength Standards Reference</span>
              </div>
              <button
                onClick={() => setShowStandardsModal(false)}
                className="p-1 rounded-lg text-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-ink-2 font-sans mb-4 leading-relaxed">
              Standard bodyweight ratios across the five validated powerlifting thresholds.{' '}
              {currentBodyweight !== null ? (
                <>
                  Current bodyweight benchmark:{' '}
                  <strong className="text-gold-text font-mono">
                    {currentBodyweight} {profile.unit}
                  </strong>
                  .
                </>
              ) : (
                'Log your bodyweight to compute personalized thresholds.'
              )}
            </p>

            <div className="space-y-3 font-mono text-xs">
              {STRENGTH_TIERS.map((st) => (
                <div
                  key={st.tier}
                  className="p-3.5 rounded-2xl bg-canvas border border-ctrl space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold uppercase px-2 py-0.5 rounded border ${getTierColorClass(
                        st.tier
                      )}`}
                    >
                      {st.tier}
                    </span>
                    <div className="flex items-center gap-3 text-[11px] text-ink-2 font-semibold">
                      <span>S: {st.squatRatio}×</span>
                      <span>B: {st.benchRatio}×</span>
                      <span>D: {st.deadliftRatio}×</span>
                    </div>
                  </div>
                  <p className="text-[11px] font-sans text-ink-2 pt-1 leading-normal">
                    {st.description}
                  </p>
                  {currentBodyweight !== null && (
                    <div className="text-[10px] text-muted flex items-center justify-between pt-1 border-t border-line">
                      <span>Threshold for {currentBodyweight}{profile.unit}:</span>
                      <span className="text-ink font-semibold">
                        S: {Math.round(st.squatRatio * currentBodyweight)}{profile.unit} · B:{' '}
                        {Math.round(st.benchRatio * currentBodyweight)}{profile.unit} · D:{' '}
                        {Math.round(st.deadliftRatio * currentBodyweight)}{profile.unit}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={() => setShowStandardsModal(false)}
              className="w-full mt-5 py-3 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono text-xs font-bold transition-all active:scale-95"
            >
              Close Standards
            </button>
          </div>
        </div>
      )}

      {/* MODAL: INLINE 1RM CALIBRATION NUMPAD MODAL */}
      {editingLift && (
        <div className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-surface border border-line rounded-3xl p-6 max-w-sm w-full shadow-2xl text-ink">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-mono uppercase tracking-widest text-gold-text font-bold flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" />
                <span>Calibrate {editingLift.toUpperCase()} 1RM</span>
              </span>
              <button
                onClick={() => setEditingLift(null)}
                className="p-1 rounded-lg text-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-ink-2 font-sans mb-4">
              Enter your tested maximum concentric single, or an accurately verified benchmark.
            </p>

            <div className="mb-5">
              <input
                type="number"
                step="0.5"
                min="0"
                max={profile.unit === 'lbs' ? 1500 : 600}
                value={tempLiftValue}
                onChange={(e) => setTempLiftValue(e.target.value)}
                autoFocus
                className="font-display text-5xl font-black text-center text-ink bg-canvas border border-ctrl rounded-2xl w-full py-4 focus:outline-none focus:border-gold tabular-nums"
              />
              <span className="text-center text-xs font-mono text-muted block mt-2 uppercase">
                Calibrated Weight ({profile.unit})
              </span>
            </div>

            <button
              onClick={handleSaveLiftCalibration}
              className="w-full py-3.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-display text-base uppercase font-bold flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95"
            >
              <Check className="w-5 h-5 stroke-[2.5] text-cta-accent" />
              Confirm Calibration
            </button>
          </div>
        </div>
      )}

      {/* MODAL: PLATE CALCULATOR INTEGRATION */}
      <PlateCalculatorModal
        isOpen={plateCalcWeight !== null}
        onClose={() => setPlateCalcWeight(null)}
        initialWeight={plateCalcWeight || 100}
        unit={profile.unit}
      />
    </div>
  );
};
