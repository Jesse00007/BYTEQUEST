import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Flame,
  Info,
  Layers,
  Sparkles,
  ChevronRight,
  TrendingUp,
  X,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import {
  CANONICAL_MUSCLE_METAS,
  CanonicalMuscleId,
  computeAllMuscleExposure,
  MuscleExposureSummary,
} from '../../utils/recoveryEngine';

export type AnatomicalMuscleId = CanonicalMuscleId;
type TimeWindowFilter = '7d' | '30d' | '90d' | 'all';
const MUSCLE_METAS = CANONICAL_MUSCLE_METAS;

export const AnatomyHeatmap: React.FC = () => {
  const { sessions, allExercises, profile, setActiveTab } = useFitness();

  const [selectedMuscleId, setSelectedMuscleId] = useState<AnatomicalMuscleId>('quads');
  const [viewAngle, setViewAngle] = useState<'anterior' | 'posterior'>('anterior');
  const [timeWindow, setTimeWindow] = useState<TimeWindowFilter>('30d');
  const [showDetailSheet, setShowDetailSheet] = useState(false);
  const [showMatchedExercises, setShowMatchedExercises] = useState(false);
  const [showUndertrained, setShowUndertrained] = useState(false);

  // Filter window cut-off in days
  const windowDays = useMemo(() => {
    switch (timeWindow) {
      case '7d':
        return 7;
      case '30d':
        return 30;
      case '90d':
        return 90;
      case 'all':
        return 9999;
    }
  }, [timeWindow]);

  const exposureByMuscle = useMemo(
    () =>
      computeAllMuscleExposure({
        sessions,
        allExercises,
        profile,
        windowDays,
      }),
    [sessions, allExercises, profile, windowDays]
  );

  const getStatusBadgeColor = (status: MuscleExposureSummary['status']) => {
    switch (status) {
      case 'FATIGUED':
        return 'text-danger border-danger-border bg-danger-soft';
      case 'RECOVERING':
        return 'text-gold-text border-gold/40 bg-gold/15';
      case 'UNDERTRAINED':
        return 'text-info border-info-border bg-info-soft';
      default:
        return 'text-ok border-ok-border bg-ok-soft';
    }
  };

  const selectedMuscle =
    MUSCLE_METAS.find((m) => m.id === selectedMuscleId) || MUSCLE_METAS[0];
  const selectedExposure = exposureByMuscle[selectedMuscle.id];
  const selectedStats = {
    matchedExercises: selectedExposure.matchedExercises,
    totalWorkingSetsInWindow: selectedExposure.weightedSetsInWindow,
    primarySets: selectedExposure.primarySetsInWindow,
    secondarySets: selectedExposure.secondarySetsInWindow,
    daysSinceTrained: selectedExposure.daysSinceTrained,
    mostRecentEst1RM: selectedExposure.mostRecentEst1RM,
    estimatedRecoveryPercent: selectedExposure.estimatedRecoveryPercent,
    basisDescription: selectedExposure.basisDescription,
    recoveryStatus: selectedExposure.status,
    recoveryLabel: selectedExposure.statusLabel,
    recoveryColor: getStatusBadgeColor(selectedExposure.status),
  };

  // Undertrained muscles identification
  const undertrainedMuscles = useMemo(() => {
    return MUSCLE_METAS.filter((m) => exposureByMuscle[m.id].status === 'UNDERTRAINED');
  }, [exposureByMuscle]);

  const handleSelectMuscle = (id: AnatomicalMuscleId) => {
    setSelectedMuscleId(id);
    const meta = MUSCLE_METAS.find((m) => m.id === id);
    if (meta && meta.view !== 'both' && meta.view !== viewAngle) {
      setViewAngle(meta.view);
    }
    setShowDetailSheet(true);
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-5 pb-32 max-w-xl mx-auto w-full">
      {/* Top Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-ctrl mb-4 gap-2">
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
            <h1 className="font-display text-2xl uppercase tracking-wider font-bold text-ink truncate">
              Muscle Recovery
            </h1>
            <span className="text-xs font-sans text-muted block truncate">
              Muscle group volume &amp; rest timing
            </span>
          </div>
        </div>

        {/* View Angle Switcher */}
        <div className="flex items-center gap-1 bg-linen p-1 rounded-xl border border-ctrl text-xs font-mono shrink-0">
          <button
            type="button"
            onClick={() => setViewAngle('anterior')}
            className={`min-h-[36px] px-3 py-1 rounded-lg font-bold transition-all ${
              viewAngle === 'anterior' ? 'bg-cta text-cta-ink shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            Front
          </button>
          <button
            type="button"
            onClick={() => setViewAngle('posterior')}
            className={`min-h-[36px] px-3 py-1 rounded-lg font-bold transition-all ${
              viewAngle === 'posterior'
                ? 'bg-cta text-cta-ink shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            Back
          </button>
        </div>
      </header>

      {/* Time Window Filter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-2 mb-4 bg-surface border border-line shadow-sm rounded-2xl p-2 font-mono text-xs w-full min-w-0">
        <span className="text-[10px] uppercase text-muted font-semibold pl-2">
          Timeframe:
        </span>
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: '90d', label: '90 Days' },
              { id: 'all', label: 'All Time' },
            ] as const
          ).map((w) => (
            <button
              key={w.id}
              onClick={() => setTimeWindow(w.id)}
              className={`px-2 sm:px-2.5 py-1 rounded-xl font-bold transition-all ${
                timeWindow === w.id
                  ? 'bg-gold text-gold-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
      </section>

      {/* SVG Human Figure Model Canvas */}
      <section className="bg-surface border border-line rounded-3xl p-5 mb-4 shadow-sm flex flex-col items-center justify-center relative">
        <div className="w-full flex items-center justify-between text-xs font-mono text-muted border-b border-line pb-3 mb-2">
          <span className="uppercase font-bold text-ink">
            {viewAngle === 'anterior' ? 'Front View' : 'Back View'}
          </span>
          <span className="text-[10px] text-gold-text font-semibold">Tap muscle to inspect</span>
        </div>

        <div className="relative w-full max-w-[260px] h-[440px] my-2 flex items-center justify-center">
          <svg
            viewBox="0 0 300 520"
            className="w-full h-full select-none drop-shadow-[0_6px_14px_rgba(0,0,0,0.16)]"
          >
            {/* Base Head & Neck */}
            <circle cx="150" cy="45" r="24" fill="var(--pf-track)" stroke="var(--pf-border-ctrl)" strokeWidth="1.5" />
            <path d="M 142 68 L 142 85 L 158 85 L 158 68 Z" fill="var(--pf-track)" stroke="var(--pf-border-ctrl)" strokeWidth="1" />

            {/* VIEW: ANTERIOR (FRONT) */}
            {viewAngle === 'anterior' && (
              <g>
                {/* Upper Chest */}
                <path
                  d="M 125 100 Q 150 108 175 100 L 178 118 Q 150 128 122 118 Z"
                  onClick={() => handleSelectMuscle('chest_upper')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'chest_upper'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Sternal / Mid-Lower Chest */}
                <path
                  d="M 122 118 Q 150 128 178 118 L 175 142 Q 150 156 125 142 Z"
                  onClick={() => handleSelectMuscle('chest_sternal')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'chest_sternal'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Anterior Deltoids */}
                <path
                  d="M 108 98 Q 124 96 122 120 Q 106 122 108 98 Z"
                  onClick={() => handleSelectMuscle('delts_anterior')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'delts_anterior'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                <path
                  d="M 192 98 Q 176 96 178 120 Q 194 122 192 98 Z"
                  onClick={() => handleSelectMuscle('delts_anterior')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'delts_anterior'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Lateral Deltoids */}
                <path
                  d="M 98 102 Q 108 98 106 126 Q 94 120 98 102 Z"
                  onClick={() => handleSelectMuscle('delts_lateral')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'delts_lateral'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                <path
                  d="M 202 102 Q 192 98 194 126 Q 206 120 202 102 Z"
                  onClick={() => handleSelectMuscle('delts_lateral')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'delts_lateral'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Biceps */}
                <path
                  d="M 102 130 Q 112 130 110 162 Q 98 162 102 130 Z"
                  onClick={() => handleSelectMuscle('biceps')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'biceps'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                <path
                  d="M 198 130 Q 188 130 190 162 Q 202 162 198 130 Z"
                  onClick={() => handleSelectMuscle('biceps')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'biceps'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Forearms */}
                <path
                  d="M 94 168 Q 106 168 102 215 Q 90 215 94 168 Z"
                  onClick={() => handleSelectMuscle('forearms')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'forearms'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                <path
                  d="M 206 168 Q 194 168 198 215 Q 210 215 206 168 Z"
                  onClick={() => handleSelectMuscle('forearms')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'forearms'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Core / Abs */}
                <path
                  d="M 132 152 L 168 152 L 164 218 L 136 218 Z"
                  onClick={() => handleSelectMuscle('core')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'core'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Quadriceps */}
                <path
                  d="M 126 235 Q 146 235 144 330 Q 120 330 126 235 Z"
                  onClick={() => handleSelectMuscle('quads')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'quads'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                <path
                  d="M 174 235 Q 154 235 156 330 Q 180 330 174 235 Z"
                  onClick={() => handleSelectMuscle('quads')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'quads'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Calves (Anterior/Shins) */}
                <path
                  d="M 124 350 Q 142 350 138 450 Q 120 450 124 350 Z"
                  onClick={() => handleSelectMuscle('calves')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'calves'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                <path
                  d="M 176 350 Q 158 350 162 450 Q 180 450 176 350 Z"
                  onClick={() => handleSelectMuscle('calves')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'calves'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
              </g>
            )}

            {/* VIEW: POSTERIOR (BACK) */}
            {viewAngle === 'posterior' && (
              <g>
                {/* Trapezius */}
                <path
                  d="M 134 85 L 166 85 L 180 120 L 150 148 L 120 120 Z"
                  onClick={() => handleSelectMuscle('traps')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'traps'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Rear Deltoids */}
                <path
                  d="M 106 100 Q 120 98 116 125 Q 102 122 106 100 Z"
                  onClick={() => handleSelectMuscle('delts_rear')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'delts_rear'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                <path
                  d="M 194 100 Q 180 98 184 125 Q 198 122 194 100 Z"
                  onClick={() => handleSelectMuscle('delts_rear')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'delts_rear'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Latissimus Dorsi */}
                <path
                  d="M 118 126 L 150 152 L 182 126 L 174 200 L 126 200 Z"
                  onClick={() => handleSelectMuscle('lats')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'lats'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Triceps */}
                <path
                  d="M 102 128 Q 112 128 110 165 Q 96 165 102 128 Z"
                  onClick={() => handleSelectMuscle('triceps')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'triceps'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                <path
                  d="M 198 128 Q 188 128 190 165 Q 204 165 198 128 Z"
                  onClick={() => handleSelectMuscle('triceps')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'triceps'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Gluteus Maximus */}
                <path
                  d="M 124 212 Q 150 205 176 212 L 178 250 Q 150 262 122 250 Z"
                  onClick={() => handleSelectMuscle('glutes')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'glutes'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Hamstrings */}
                <path
                  d="M 125 258 Q 146 258 143 340 Q 120 340 125 258 Z"
                  onClick={() => handleSelectMuscle('hamstrings')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'hamstrings'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                <path
                  d="M 175 258 Q 154 258 157 340 Q 180 340 175 258 Z"
                  onClick={() => handleSelectMuscle('hamstrings')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'hamstrings'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                {/* Calves */}
                <path
                  d="M 122 352 Q 144 352 140 450 Q 118 450 122 352 Z"
                  onClick={() => handleSelectMuscle('calves')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'calves'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
                <path
                  d="M 178 352 Q 156 352 160 450 Q 182 450 178 352 Z"
                  onClick={() => handleSelectMuscle('calves')}
                  className={`cursor-pointer transition-all ${
                    selectedMuscleId === 'calves'
                      ? 'fill-gold stroke-gold-text stroke-2'
                      : 'fill-track hover:fill-ctrl stroke-ctrl stroke-1'
                  }`}
                />
              </g>
            )}
          </svg>
        </div>

        {/* Muscle Selector Chips */}
        <div className="w-full flex flex-wrap gap-1.5 justify-center pt-3 border-t border-line">
          {MUSCLE_METAS.filter((m) => m.view === viewAngle || m.view === 'both').map((m) => (
            <button
              key={m.id}
              onClick={() => handleSelectMuscle(m.id)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-mono transition-all whitespace-nowrap ${
                selectedMuscleId === m.id
                  ? 'bg-cta text-cta-ink font-bold shadow-sm'
                  : 'bg-canvas text-ink-2 hover:text-ink border border-ctrl'
              }`}
            >
              {m.name.split(' (')[0]}
            </button>
          ))}
        </div>
      </section>

      {/* Selected Muscle Summary Card */}
      <section className="bg-surface border border-line rounded-3xl p-5 shadow-sm space-y-3.5 mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line pb-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-gold-text font-bold block">
              Selected Muscle
            </span>
            <h3 className="font-display text-xl uppercase font-black text-ink tracking-tight">
              {selectedMuscle.name}
            </h3>
          </div>

          <div
            className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold self-start shrink-0 ${selectedStats.recoveryColor}`}
          >
            {selectedStats.recoveryLabel}
          </div>
        </div>

        {/* Vital Metrics Grid */}
        <div className="grid grid-cols-3 gap-2 font-mono text-center">
          <div className="bg-canvas border border-ctrl rounded-xl p-3">
            <span className="text-[9px] uppercase text-muted block">Exposure Sets</span>
            <strong className="text-base font-bold text-ink">
              {sessions.length === 0 ? '0' : selectedStats.totalWorkingSetsInWindow}
            </strong>
            <span className="text-[9px] text-muted block">
              {sessions.length === 0
                ? 'no logs yet'
                : `${selectedStats.primarySets}p · ${selectedStats.secondarySets}s`}
            </span>
          </div>

          <div className="bg-canvas border border-ctrl rounded-xl p-3">
            <span className="text-[9px] uppercase text-muted block">Last Trained</span>
            <strong className="text-base font-bold text-gold-text">
              {sessions.length === 0
                ? '—'
                : selectedStats.daysSinceTrained !== null
                ? `${selectedStats.daysSinceTrained}d`
                : 'No log'}
            </strong>
            <span className="text-[9px] text-muted block">
              {sessions.length === 0 ? 'awaiting workout' : 'since exposure'}
            </span>
          </div>

          <div className="bg-canvas border border-ctrl rounded-xl p-3">
            <span className="text-[9px] uppercase text-muted block">Est. 1RM</span>
            <strong className="text-base font-bold text-info">
              {selectedStats.mostRecentEst1RM > 0
                ? `${selectedStats.mostRecentEst1RM} ${profile.unit}`
                : '—'}
            </strong>
            <span className="text-[9px] text-muted block">
              {sessions.length === 0 ? 'from logs' : 'recent set'}
            </span>
          </div>
        </div>

        {/* Estimated Muscle Recovery Basis (distinguished from recorded facts) */}
        <p className="text-[11px] font-sans text-ink-2 bg-canvas border border-line rounded-xl px-3 py-2 leading-relaxed">
          <strong className="font-mono uppercase text-[10px] text-muted mr-1.5">
            Estimated Guidance:
          </strong>
          {selectedStats.basisDescription}
        </p>

        {/* Exercises Targeting this Muscle (Collapsible) */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowMatchedExercises((v) => !v)}
            className="w-full py-2.5 px-3 rounded-xl bg-canvas border border-ctrl text-xs font-mono uppercase tracking-wider text-ink-2 hover:text-ink font-semibold flex items-center justify-between"
          >
            <span>Exercises for This Muscle ({selectedStats.matchedExercises.length})</span>
            {showMatchedExercises ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showMatchedExercises && (
            <div className="space-y-2 mt-2">
              <p className="text-xs text-ink-2 font-sans leading-relaxed px-1">
                {selectedMuscle.description}
              </p>
              {selectedStats.matchedExercises.slice(0, 5).map((ex) => (
                <div
                  key={ex.id}
                  className="py-2 px-3 rounded-xl bg-canvas border border-line flex items-center justify-between text-xs font-mono"
                >
                  <div className="flex items-center gap-2">
                    <Dumbbell className="w-3.5 h-3.5 text-gold-text" />
                    <span className="text-ink font-bold">{ex.name}</span>
                  </div>
                  <span className="text-[10px] text-muted uppercase">
                    {(ex as any).cadence || '4-0-2-0'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Secondary Undertrained Muscles Disclosure */}
      {undertrainedMuscles.length > 0 && sessions.length > 0 && (
        <section className="bg-surface border border-line rounded-2xl overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => setShowUndertrained((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left text-xs font-mono"
          >
            <span className="flex items-center gap-2 text-info font-bold uppercase tracking-wider text-[11px]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Untrained in {timeWindow.toUpperCase()} ({undertrainedMuscles.length})
            </span>
            {showUndertrained ? <ChevronUp className="w-4 h-4 text-muted" /> : <ChevronDown className="w-4 h-4 text-muted" />}
          </button>
          {showUndertrained && (
            <div className="px-4 pb-3 pt-1 border-t border-line flex flex-wrap gap-1.5">
              {undertrainedMuscles.map((m) => (
                <button
                  key={m.id}
                  onClick={() => handleSelectMuscle(m.id)}
                  className="px-2.5 py-1 rounded-lg bg-canvas border border-ctrl text-ink text-[11px] font-mono hover:border-gold active:scale-95 transition-all"
                >
                  {m.name.split(' (')[0]}
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
