import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  TrendingUp,
  Download,
  Calendar,
  Flame,
  Search,
  ChevronDown,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Activity,
  Layers,
  Award,
  X,
  SlidersHorizontal,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import {
  getExerciseHistory,
  checkConsecutiveStalls,
  generateProgressionRecommendation,
  exportWorkoutHistoryAsCSV,
  calculateEstimated1RM,
} from '../../utils/storage';
import { formatLocalDateDisplay } from '../../utils/dateUtils';
import { ExerciseDefinition } from '../../types';

type MetricMode = 'weight' | 'reps' | '1rm' | 'volume' | 'tonnage';

export const ProgressLedger: React.FC = () => {
  const { sessions, allExercises, profile, setActiveTab } = useFitness();

  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(() => {
    return allExercises[0]?.id || 'hack-squat';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [metricMode, setMetricMode] = useState<MetricMode>('weight');
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);
  const [showExerciseFilters, setShowExerciseFilters] = useState<boolean>(false);

  // Filtered exercises for dropdown/selector
  const filteredExerciseOptions = useMemo(() => {
    return allExercises.filter((ex) => {
      const matchesSearch = ex.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCat =
        selectedCategory === 'all' ||
        ex.category?.toLowerCase() === selectedCategory.toLowerCase();
      return matchesSearch && matchesCat;
    });
  }, [allExercises, searchQuery, selectedCategory]);

  useEffect(() => {
    if (filteredExerciseOptions.length === 0) {
      if (selectedExerciseId !== '') setSelectedExerciseId('');
      return;
    }
    if (!filteredExerciseOptions.some((ex) => ex.id === selectedExerciseId)) {
      setSelectedExerciseId(filteredExerciseOptions[0].id);
    }
  }, [filteredExerciseOptions, selectedExerciseId]);

  const selectedExercise = useMemo(() => {
    return allExercises.find((e) => e.id === selectedExerciseId) || allExercises[0];
  }, [allExercises, selectedExerciseId]);

  // Historical log for selected exercise (newest first for latest comparison & feed)
  const history = useMemo(() => {
    return [...getExerciseHistory(sessions, selectedExerciseId)].reverse();
  }, [sessions, selectedExerciseId]);

  const isStalled = useMemo(() => {
    return checkConsecutiveStalls(sessions, selectedExerciseId);
  }, [sessions, selectedExerciseId]);

  const recommendation = useMemo(() => {
    if (!selectedExercise) return null;
    return generateProgressionRecommendation(selectedExercise, sessions, profile.unit);
  }, [selectedExercise, sessions, profile.unit]);

  // Overall PR stats
  const allTimePR = useMemo(() => {
    if (history.length === 0) return null;
    const bestWeight = Math.max(...history.map((h) => h.weight));
    const best1RM = Math.max(...history.map((h) => h.estimated1RM));
    const bestVolume = Math.max(...history.map((h) => h.totalVolume));
    return { bestWeight, best1RM: Math.round(best1RM * 10) / 10, bestVolume };
  }, [history]);

  // Progression classification for the latest exposure
  const latestExposure = history[0] || null;
  const previousExposure = history[1] || null;

  const progressionStatus = useMemo(() => {
    if (!latestExposure) return 'NO_DATA';
    if (!previousExposure) return 'BASELINE';

    const isPR =
      allTimePR &&
      (latestExposure.weight >= allTimePR.bestWeight ||
        latestExposure.estimated1RM >= allTimePR.best1RM);
    if (isPR) return 'PR';

    if (
      latestExposure.weight > previousExposure.weight ||
      (latestExposure.weight === previousExposure.weight &&
        latestExposure.reps > previousExposure.reps)
    ) {
      return 'IMPROVEMENT';
    }

    if (
      latestExposure.weight === previousExposure.weight &&
      latestExposure.reps === previousExposure.reps
    ) {
      return 'MAINTAINED';
    }

    return 'REGRESSION';
  }, [latestExposure, previousExposure, allTimePR]);

  // Chart data extraction (chronological left-to-right)
  const chartData = useMemo(() => {
    const chrono = [...history].reverse();
    if (chrono.length === 0) return [];

    return chrono.map((item, idx) => {
      let val = item.weight;
      if (metricMode === 'reps') val = item.reps;
      if (metricMode === '1rm') val = item.estimated1RM;
      if (metricMode === 'volume') val = item.totalVolume;
      if (metricMode === 'tonnage') val = Math.round((item.totalVolume / 1000) * 10) / 10;

      return {
        idx,
        val,
        date: formatLocalDateDisplay(item.date),
        weight: item.weight,
        reps: item.reps,
        est1RM: item.estimated1RM,
        volume: item.totalVolume,
        verdict: item.verdict,
      };
    });
  }, [history, metricMode]);

  // SVG Chart Geometry
  const svgWidth = 500;
  const svgHeight = 200;
  const padX = 40;
  const padY = 30;

  const chartPoints = useMemo(() => {
    if (chartData.length === 0) return [];
    const values = chartData.map((d) => d.val);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal || 1;

    return chartData.map((d, index) => {
      const x =
        chartData.length === 1
          ? svgWidth / 2
          : padX + (index / (chartData.length - 1)) * (svgWidth - padX * 2);
      const y =
        svgHeight - padY - ((d.val - minVal) / range) * (svgHeight - padY * 2);
      return { ...d, x, y };
    });
  }, [chartData]);

  const svgPathD = useMemo(() => {
    if (chartPoints.length < 2) return '';
    return chartPoints.reduce(
      (acc, pt, idx) => (idx === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`),
      ''
    );
  }, [chartPoints]);

  return (
    <div className="flex flex-col min-h-screen px-4 pt-5 pb-32 max-w-xl mx-auto w-full min-w-0">
      {/* Top Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-ctrl mb-5 gap-2 w-full min-w-0">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-line text-ink-2 hover:text-ink shadow-sm active:scale-95 transition-all shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl uppercase tracking-wider font-bold text-ink truncate">
              Training History
            </h1>
            <span className="text-xs font-sans text-muted block truncate">
              Logged workouts, progression charts &amp; PRs
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => exportWorkoutHistoryAsCSV(sessions, profile.unit)}
          className="min-h-[44px] px-3 rounded-xl bg-surface hover:bg-linen border border-line text-ok font-mono text-xs font-semibold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all shrink-0"
          title="Export CSV"
          aria-label="Export workout CSV"
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">Export CSV</span>
        </button>
      </header>

      {/* Movement Selector & Collapsible Filter Bar */}
      <section className="mb-4 space-y-2 w-full min-w-0">
        <div className="flex items-center gap-2 w-full min-w-0">
          <select
            value={selectedExerciseId}
            onChange={(e) => setSelectedExerciseId(e.target.value)}
            aria-label="Select exercise"
            className="flex-1 min-w-0 w-full max-w-full min-h-[44px] bg-surface border border-ctrl rounded-xl px-3 py-2 text-xs font-mono text-ink focus:outline-none focus:border-gold font-semibold truncate"
          >
            {filteredExerciseOptions.length === 0 ? (
              <option value="">No matching exercises</option>
            ) : (
              filteredExerciseOptions.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} ({ex.category?.toUpperCase() || 'LEGS'})
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            onClick={() => setShowExerciseFilters((v) => !v)}
            aria-expanded={showExerciseFilters}
            className={`min-h-[44px] px-3 rounded-xl border text-xs font-mono flex items-center gap-1.5 shrink-0 transition-all ${
              showExerciseFilters || searchQuery || selectedCategory !== 'all'
                ? 'bg-gold/15 border-gold text-gold-text font-bold'
                : 'bg-surface border-ctrl text-ink-2 hover:text-ink'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filter</span>
          </button>
        </div>

        {(showExerciseFilters || searchQuery || selectedCategory !== 'all') && (
          <div className="space-y-2 pt-1 animate-in fade-in">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
              <input
                type="text"
                placeholder="Search exercises (e.g. Hack Squat, Pullover)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search training history exercises"
                className="w-full min-h-[40px] bg-surface border border-ctrl rounded-xl pl-9 pr-9 py-2 text-xs font-mono text-ink placeholder-faint focus:outline-none focus:border-gold"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear exercise search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted hover:text-ink"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {['all', 'legs', 'chest', 'back', 'shoulders', 'arms', 'core'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-mono uppercase whitespace-nowrap transition-all ${
                    selectedCategory === cat
                      ? 'bg-cta text-cta-ink font-bold'
                      : 'bg-surface text-ink-2 hover:text-ink border border-line'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Primary Movement Intelligence Card */}
      <section className="bg-surface border border-line rounded-3xl p-4 sm:p-5 mb-4 shadow-sm w-full min-w-0">
        <div className="flex items-center justify-between gap-2 mb-2 min-w-0">
          <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold min-w-0 truncate">
            {selectedExercise?.category?.toUpperCase() || 'LEGS'} · {selectedExercise?.equipment?.toUpperCase() || 'MACHINE'}
          </span>

          {/* Classification Badge */}
          {progressionStatus === 'PR' && (
            <span className="px-2.5 py-0.5 rounded-full bg-ok-soft text-ok border border-ok-border text-[10px] font-mono font-bold flex items-center gap-1 shrink-0">
              <Award className="w-3 h-3" /> New PR
            </span>
          )}
          {progressionStatus === 'IMPROVEMENT' && (
            <span className="px-2.5 py-0.5 rounded-full bg-ok-soft text-ok border border-ok-border text-[10px] font-mono font-bold flex items-center gap-1 shrink-0">
              <TrendingUp className="w-3 h-3" /> Progressed
            </span>
          )}
          {progressionStatus === 'MAINTAINED' && (
            <span className="px-2.5 py-0.5 rounded-full bg-linen text-ink-2 border border-ctrl text-[10px] font-mono font-bold shrink-0">
              Matched
            </span>
          )}
          {progressionStatus === 'REGRESSION' && (
            <span className="px-2.5 py-0.5 rounded-full bg-danger-soft text-danger border border-danger-border text-[10px] font-mono font-bold flex items-center gap-1 shrink-0">
              <AlertTriangle className="w-3 h-3" /> Lower Output
            </span>
          )}
          {progressionStatus === 'BASELINE' && (
            <span className="px-2.5 py-0.5 rounded-full bg-gold/15 text-gold-text border border-gold/40 text-[10px] font-mono font-bold shrink-0">
              First Log
            </span>
          )}
        </div>

        <h2 className="font-display text-2xl uppercase font-black text-ink tracking-tight leading-tight break-words">
          {selectedExercise?.name}
        </h2>
        <span className="text-xs font-mono text-muted block mt-1">
          Cadence: {(selectedExercise as any)?.cadence || '4-0-2-0'} · Sessions Logged: {history.length}
        </span>

        {/* PR Strip */}
        {allTimePR && (
          <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-line font-mono text-center">
            <div className="bg-canvas border border-ctrl rounded-xl p-2 sm:p-2.5 min-w-0">
              <span className="text-[9px] uppercase text-muted block truncate">Peak Load</span>
              <strong className="text-xs sm:text-sm font-bold text-ink block truncate">
                {allTimePR.bestWeight} {profile.unit}
              </strong>
            </div>
            <div className="bg-canvas border border-ctrl rounded-xl p-2 sm:p-2.5 min-w-0">
              <span className="text-[9px] uppercase text-muted block truncate">Best 1RM</span>
              <strong className="text-xs sm:text-sm font-bold text-gold-text block truncate">
                {allTimePR.best1RM} {profile.unit}
              </strong>
            </div>
            <div className="bg-canvas border border-ctrl rounded-xl p-2 sm:p-2.5 min-w-0">
              <span className="text-[9px] uppercase text-muted block truncate">Max Volume</span>
              <strong className="text-xs sm:text-sm font-bold text-info block truncate">
                {allTimePR.bestVolume}
              </strong>
            </div>
          </div>
        )}

        {/* Consecutive Stalls Advisory */}
        {isStalled && (
          <div className="mt-3 p-3 rounded-xl bg-gold/15 border border-gold/40 text-xs font-mono text-gold-deep flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-gold-text shrink-0 mt-0.5" />
            <div className="min-w-0">
              <strong className="block uppercase text-[11px] font-bold">
                Plateau Notice
              </strong>
              <p className="text-xs text-ink-2 font-sans mt-0.5">
                {recommendation?.reasoning ||
                  'Load and reps have not increased across recent sessions. Consider extra recovery time or checking form and sleep.'}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Visual Progression Chart */}
      <section className="bg-surface border border-line rounded-3xl p-4 sm:p-5 mb-4 shadow-sm w-full min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-widest text-muted block">
              Progress Over Time
            </span>
            <h3 className="font-display text-lg uppercase font-bold text-ink">
              Progress Chart
            </h3>
          </div>

          {/* Metric Selector Toggles */}
          <div className="grid grid-cols-4 sm:flex items-center gap-1 bg-linen p-1 rounded-xl border border-ctrl text-[10px] font-mono w-full sm:w-auto">
            {(
              [
                { id: 'weight', label: 'Weight' },
                { id: 'reps', label: 'Reps' },
                { id: '1rm', label: '1RM' },
                { id: 'volume', label: 'Volume' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                onClick={() => setMetricMode(m.id)}
                className={`px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-lg font-bold text-center transition-all ${
                  metricMode === m.id
                    ? 'bg-cta text-cta-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {chartPoints.length < 2 ? (
          <div className="py-12 text-center text-xs font-mono text-muted">
            {chartPoints.length === 1
              ? `1 session logged (${chartPoints[0].weight} ${profile.unit} × ${chartPoints[0].reps} reps). Log a second session to view the progress chart.`
              : 'No sessions recorded for this exercise yet.'}
          </div>
        ) : (
          <div className="w-full overflow-hidden">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-44 select-none">
              <defs>
                <linearGradient id="chartLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="var(--pf-gold-text)" />
                  <stop offset="100%" stopColor="var(--pf-gold)" />
                </linearGradient>
              </defs>

              {/* Background Grid Lines */}
              <line x1={padX} y1={padY} x2={svgWidth - padX} y2={padY} stroke="var(--pf-border)" strokeDasharray="3 3" />
              <line
                x1={padX}
                y1={svgHeight / 2}
                x2={svgWidth - padX}
                y2={svgHeight / 2}
                stroke="var(--pf-border)"
                strokeDasharray="3 3"
              />
              <line
                x1={padX}
                y1={svgHeight - padY}
                x2={svgWidth - padX}
                y2={svgHeight - padY}
                stroke="var(--pf-border)"
                strokeDasharray="3 3"
              />

              {/* Connecting Path */}
              <path
                d={svgPathD}
                fill="none"
                stroke="url(#chartLineGrad)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Interactive Data Point Dots */}
              {chartPoints.map((pt, idx) => (
                <g key={idx} className="cursor-pointer" onClick={() => setHoveredPointIndex(idx)}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredPointIndex === idx ? '6.5' : '4.5'}
                    className={`transition-all ${
                      hoveredPointIndex === idx
                        ? 'fill-ink stroke-surface stroke-2'
                        : 'fill-gold stroke-surface stroke-2 hover:fill-ink'
                    }`}
                  />
                  {hoveredPointIndex === idx && (
                    <text
                      x={pt.x}
                      y={pt.y - 10}
                      textAnchor="middle"
                      className="fill-ink text-[11px] font-mono font-bold"
                    >
                      {pt.val} {metricMode === 'reps' ? 'reps' : profile.unit}
                    </text>
                  )}
                </g>
              ))}
            </svg>

            {/* Date Span Footer */}
            <div className="flex justify-between gap-2 text-[10px] font-mono text-muted pt-2 border-t border-line">
              <span className="truncate">First: {chartPoints[0]?.date}</span>
              <span className="truncate text-right">Latest: {chartPoints[chartPoints.length - 1]?.date}</span>
            </div>
          </div>
        )}
      </section>

      {/* Historical Sets Detailed Breakdown Feed */}
      <section className="space-y-2.5 w-full min-w-0">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-wider text-muted pb-1">
          <span>Logged Sessions ({history.length})</span>
          <span>Load Progression</span>
        </div>

        {history.length === 0 ? (
          <div className="py-14 text-center rounded-2xl bg-surface border border-line p-6 shadow-sm">
            <Activity className="w-8 h-8 text-faint mx-auto mb-2" />
            <h4 className="font-display text-lg uppercase font-bold text-ink">
              No Logged Sets Yet
            </h4>
            <p className="text-xs font-sans text-muted max-w-sm mx-auto mt-1 mb-4">
              Your training history will appear here after your first completed session.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('workout')}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono text-xs font-bold uppercase transition-all shadow-sm active:scale-95"
            >
              Start Workout Session
            </button>
          </div>
        ) : (
          history.map((entry, index) => {
            const dateStr = formatLocalDateDisplay(entry.date);
            const isOverload =
              entry.verdict === 'PROGRESS' ||
              (entry.deltaWeight && entry.deltaWeight > 0) ||
              (entry.deltaWeight === 0 && entry.deltaReps && entry.deltaReps > 0);

            return (
              <div
                key={entry.exerciseEntryId || `${entry.sessionId}-${index}`}
                className="p-4 rounded-2xl bg-surface border border-line hover:border-gold transition-all space-y-2 shadow-sm w-full min-w-0"
              >
                <div className="flex items-start sm:items-center justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-3 h-3 rounded-full shrink-0 ${
                        isOverload
                          ? 'bg-ok'
                          : entry.verdict === 'BASELINE'
                          ? 'bg-gold'
                          : 'bg-danger'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="font-display text-base font-bold uppercase text-ink block tracking-tight truncate">
                        {entry.splitName || 'Heavy Duty Session'}
                      </span>
                      <span className="text-[10px] font-mono text-muted block truncate">
                        {dateStr}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono text-sm sm:text-base font-bold text-ink tabular-nums block">
                      {entry.weight} {profile.unit} × {entry.reps} reps
                    </span>
                    <span className="text-[10px] font-mono text-gold-text font-semibold block">
                      Est. 1RM: {entry.estimated1RM} {profile.unit}
                    </span>
                  </div>
                </div>

                {entry.prescribed && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-canvas border border-line text-[10px] font-mono text-ink-2 flex items-center justify-between gap-2 flex-wrap">
                    <span>
                      Prescribed: {entry.prescribed.prescribedSets || 1}×
                      {entry.prescribed.prescribedReps || '6-10'}
                      {entry.prescribed.prescribedWeight
                        ? ` @ ${entry.prescribed.prescribedWeight} ${profile.unit}`
                        : ''}
                    </span>
                    <span className="text-muted">
                      {entry.prescribed.tempo || '4-0-2-0'} ·{' '}
                      {entry.prescribed.restIntervalSec ?? 180}s rest
                    </span>
                  </div>
                )}

                {/* Per-Set Breakdown (Sets count, Set 1 vs Set 2 if additional working set exists) */}
                {entry.sets && entry.sets.length > 0 && (
                  <div className="pt-2 border-t border-line space-y-1 font-mono text-xs">
                    {entry.sets.map((st, sIdx) => (
                      <div
                        key={st.id || sIdx}
                        className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-1.5 px-2.5 rounded-lg bg-canvas text-[11px] min-w-0"
                      >
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                          <span className="text-muted font-bold">
                            {st.isAdditionalWorkingSet || st.setNumber === 2
                              ? 'SET 2 (ADDITIONAL)'
                              : 'SET 1 (FAILURE)'}
                          </span>
                          <span className="text-ink font-semibold">
                            {st.weight} {profile.unit} × {st.reps}
                          </span>
                          {st.tempo && (
                            <span className="text-muted text-[10px]">
                              [{st.tempo}]
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-semibold ${
                              st.reachedFailure ? 'text-ok' : 'text-gold-text'
                            }`}
                          >
                            {st.reachedFailure ? '100% Failure' : `${st.rir || 1} RIR`}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
};
