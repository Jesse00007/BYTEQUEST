import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  ClusterProtocolConfig,
  ClusterProtocolId,
  CommercialGymExerciseBlock,
  ExerciseDefinition,
  ProtocolLoadingBasis,
  SavedCustomProtocol,
  WeightUnit,
} from '../../types';
import {
  GENERAL_CLUSTER_PATTERNS,
  GIANT_CLUSTER_PRESETS,
  getProtocolCatalogEntry,
  getProtocolDisplayName,
} from '../../data/clusterProtocols';
import {
  calculateEccentricOverloadLoads,
  getProtocolSafetyWarnings,
} from '../../utils/protocolEngine';
import { calculateSBDLoad } from '../../utils/sbdEngine';
import { BufferedNumberInput } from '../common/BufferedNumberInput';

interface ProtocolConfigPanelProps {
  config: ClusterProtocolConfig;
  onChange: (next: ClusterProtocolConfig) => void;
  referenceMax: number;
  unit: WeightUnit;
  increment: number;
  exercise?: ExerciseDefinition;
  allExercises?: ExerciseDefinition[];
  isPrimarySbd?: boolean;
  savedCustomProtocols?: SavedCustomProtocol[];
  onSaveCustomProtocol?: (input: Omit<SavedCustomProtocol, 'id' | 'createdAt'>) => void;
  onDeleteCustomProtocol?: (id: string) => void;
  compact?: boolean;
}

const LOADING_BASIS_OPTIONS: Array<{ value: ProtocolLoadingBasis; label: string }> = [
  { value: 'tested_1rm', label: '% of Tested 1RM' },
  { value: 'estimated_1rm', label: '% of Estimated 1RM' },
  { value: 'training_max', label: '% of Training Max' },
  { value: 'rm_load', label: 'Repetition Max (RM Load)' },
  { value: 'fixed_load', label: 'Fixed External Weight' },
  { value: 'rpe_target', label: 'RPE / Target %' },
  { value: 'eccentric_dual', label: 'Dual Eccentric / Concentric' },
];

export const ProtocolConfigPanel: React.FC<ProtocolConfigPanelProps> = ({
  config,
  onChange,
  referenceMax,
  unit,
  increment,
  exercise,
  allExercises = [],
  isPrimarySbd = false,
  savedCustomProtocols = [],
  onSaveCustomProtocol,
  onDeleteCustomProtocol,
  compact = false,
}) => {
  const [customName, setCustomName] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [showSaveBox, setShowSaveBox] = useState(false);
  const [customPatternInput, setCustomPatternInput] = useState(
    (config.clusterPattern || [3, 3, 3]).join('+')
  );
  const [subBlockIdx, setSubBlockIdx] = useState<number | null>(null);
  const [subSearch, setSubSearch] = useState('');

  const catalogEntry = useMemo(
    () => getProtocolCatalogEntry(config.protocolId),
    [config.protocolId]
  );

  const warnings = useMemo(
    () =>
      getProtocolSafetyWarnings({
        config,
        exercise,
        isPrimarySbd,
      }),
    [config, exercise, isPrimarySbd]
  );

  const estimatedLoad = useMemo(() => {
    if (config.loadingBasis === 'fixed_load' && config.fixedLoad && config.fixedLoad > 0) {
      return config.fixedLoad;
    }
    const effectivePct =
      config.protocolId === 'josh_bryant_powerlifting'
        ? config.topSetPercent || config.targetPercent
        : config.targetPercent;
    return calculateSBDLoad(referenceMax, effectivePct, increment).roundedWorkingLoad;
  }, [
    config.fixedLoad,
    config.loadingBasis,
    config.protocolId,
    config.targetPercent,
    config.topSetPercent,
    increment,
    referenceMax,
  ]);

  const eccBreakdown = useMemo(() => {
    if (config.protocolId !== 'eccentric_overload') return null;
    return calculateEccentricOverloadLoads({
      referenceMax,
      concentricPercent: config.eccentricConcentricPercent || 85,
      totalEccentricPercent: config.eccentricTotalPercent || 107.5,
      increment,
      manualBarLoad: config.eccentricManualBarLoad,
      manualReleaserLoad: config.eccentricManualReleaserLoad,
    });
  }, [config, increment, referenceMax]);

  const update = (patch: Partial<ClusterProtocolConfig>) => {
    onChange({
      ...config,
      ...patch,
    });
  };

  const applyPatternString = (raw: string) => {
    setCustomPatternInput(raw);
    const nums = raw
      .split(/[+,\-\s]+/)
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n > 0 && n <= 20);
    if (nums.length > 0) {
      update({
        clusterPattern: nums,
        repsPerCluster: nums.reduce((a, b) => a + b, 0),
      });
    }
  };

  const handleSaveCustom = () => {
    if (!onSaveCustomProtocol || !customName.trim()) return;
    onSaveCustomProtocol({
      name: customName.trim(),
      notes: customNotes.trim() || undefined,
      exerciseId: exercise?.id,
      protocolId: config.protocolId,
      config,
    });
    setCustomName('');
    setCustomNotes('');
    setShowSaveBox(false);
  };

  const updateCommercialBlock = (idx: number, patch: Partial<CommercialGymExerciseBlock>) => {
    const blocks = [...(config.commercialBlocks || [])];
    if (!blocks[idx]) return;
    blocks[idx] = { ...blocks[idx], ...patch };
    update({ commercialBlocks: blocks });
  };

  const filteredSubs = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    const list = q
      ? allExercises.filter(
          (e) => e.name.toLowerCase().includes(q) || e.category.toLowerCase().includes(q)
        )
      : allExercises;
    return list.slice(0, 24);
  }, [allExercises, subSearch]);

  return (
    <div className={`space-y-4 ${compact ? 'text-xs' : 'text-sm'}`}>
      {/* Protocol Summary Header */}
      <div className="bg-linen border border-line rounded-xl p-3.5 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gold-text">
              {catalogEntry?.category.replace('_', ' / ') || 'Protocol Configuration'}
            </p>
            <h4 className="text-sm font-black uppercase tracking-tight text-ink">
              {getProtocolDisplayName(config.protocolId)}
            </h4>
          </div>
          {estimatedLoad > 0 && config.protocolId !== 'eccentric_overload' && (
            <div className="text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">
                Target Load
              </span>
              <span className="text-sm font-black text-ink">
                {estimatedLoad} {unit}
              </span>
            </div>
          )}
        </div>
        {catalogEntry && (
          <p className="text-xs text-ink-2 leading-relaxed">{catalogEntry.briefExplanation}</p>
        )}
      </div>

      {/* Contextual Safety & High-Fatigue Warnings */}
      {warnings.map((w, idx) => (
        <div
          key={idx}
          className={`rounded-xl p-3 border flex items-start gap-2.5 ${
            w.severity === 'danger'
              ? 'bg-danger-soft border-danger/30 text-danger'
              : w.severity === 'warn'
              ? 'bg-gold-soft border-gold/30 text-gold-text'
              : 'bg-info-soft border-info/30 text-info'
          }`}
        >
          {w.severity === 'danger' ? (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5">
            <p className="text-[11px] font-black uppercase tracking-wider">{w.title}</p>
            <p className="text-xs leading-relaxed opacity-95">{w.message}</p>
          </div>
        </div>
      ))}

      {/* Loading Basis & Intensity Controls */}
      {config.protocolId !== 'timed_commercial_gym' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-surface border border-line rounded-xl p-3.5">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-widest text-muted mb-1">
              Loading Basis
            </label>
            <select
              value={config.loadingBasis}
              onChange={(e) =>
                update({ loadingBasis: e.target.value as ProtocolLoadingBasis })
              }
              className="w-full min-h-[44px] px-3 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
            >
              {LOADING_BASIS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {config.loadingBasis === 'fixed_load' ? (
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-muted mb-1">
                Fixed Load ({unit})
              </label>
              <BufferedNumberInput
                min={0}
                value={config.fixedLoad ?? estimatedLoad}
                fallback={estimatedLoad || 0}
                onCommit={(val) => update({ fixedLoad: val })}
                aria-label={`Fixed Load (${unit})`}
                className="w-full min-h-[44px] px-3 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
          ) : (
            config.protocolId !== 'mentzer_cluster' &&
            config.protocolId !== 'eccentric_overload' && (
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-muted mb-1">
                  Target Intensity (% 1RM / e1RM)
                </label>
                <div className="flex items-center gap-2">
                  <BufferedNumberInput
                    min={30}
                    max={105}
                    fallback={80}
                    value={
                      config.protocolId === 'josh_bryant_powerlifting'
                        ? config.topSetPercent || config.targetPercent
                        : config.targetPercent
                    }
                    onCommit={(val) =>
                      update(
                        config.protocolId === 'josh_bryant_powerlifting'
                          ? { targetPercent: val, topSetPercent: val }
                          : { targetPercent: val }
                      )
                    }
                    aria-label="Target Intensity (% 1RM / e1RM)"
                    className="w-full min-h-[44px] px-3 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
                  />
                  {config.loadingBasis === 'rm_load' && (
                    <input
                      type="text"
                      value={config.rmReferenceLabel || ''}
                      onChange={(e) => update({ rmReferenceLabel: e.target.value })}
                      placeholder="e.g. 5-8RM"
                      className="w-24 min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
                    />
                  )}
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* 1. GENERAL CLUSTER SETS */}
      {(config.protocolId === 'general_cluster' || config.protocolId === 'custom') && (
        <div className="bg-surface border border-line rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted">
              Intra-Set Cluster Pattern
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {GENERAL_CLUSTER_PATTERNS.map((p) => {
              const isSelected = config.clusterPattern.join('+') === p.pattern.join('+');
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setCustomPatternInput(p.pattern.join('+'));
                    update({
                      clusterPattern: [...p.pattern],
                      repsPerCluster: p.pattern.reduce((a, b) => a + b, 0),
                    });
                  }}
                  className={`min-h-[44px] px-2.5 py-2 rounded-lg border text-left text-xs font-bold transition ${
                    isSelected
                      ? 'bg-cta text-cta-ink border-cta'
                      : 'bg-linen text-ink border-line hover:border-ctrl'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Custom Pattern
              </label>
              <input
                type="text"
                value={customPatternInput}
                onChange={(e) => applyPatternString(e.target.value)}
                placeholder="3+3+3"
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Working Sets
              </label>
              <BufferedNumberInput
                integer
                min={1}
                max={8}
                fallback={3}
                value={config.clustersCount}
                onCommit={(val) => update({ clustersCount: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Intra Rest (sec)
              </label>
              <BufferedNumberInput
                integer
                min={5}
                max={120}
                fallback={15}
                value={config.intraRestSec}
                onCommit={(val) => update({ intraRestSec: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Inter-Set Rest (sec)
              </label>
              <BufferedNumberInput
                integer
                min={30}
                max={480}
                fallback={210}
                value={config.interClusterRestSec}
                onCommit={(val) => update({ interClusterRestSec: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* 2. POLIQUIN / CARL MILLER VOLUME / CARL MILLER INTENSITY */}
      {(config.protocolId === 'poliquin' ||
        config.protocolId === 'carl_miller_volume' ||
        config.protocolId === 'carl_miller_intensity') && (
        <div className="bg-surface border border-line rounded-xl p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase text-muted mb-1">
              Clusters (Sets)
            </label>
            <BufferedNumberInput
              integer
              min={1}
              max={10}
              fallback={4}
              value={config.clustersCount}
              onCommit={(val) => update({ clustersCount: val })}
              className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-muted mb-1">
              Singles / Cluster
            </label>
            <BufferedNumberInput
              integer
              min={1}
              max={10}
              fallback={5}
              value={config.repsPerCluster}
              onCommit={(val) => update({ repsPerCluster: val })}
              className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-muted mb-1">
              Intra-Rep Rest (s)
            </label>
            <BufferedNumberInput
              integer
              min={5}
              max={180}
              fallback={15}
              value={config.intraRestSec}
              onCommit={(val) => update({ intraRestSec: val })}
              className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-muted mb-1">
              Inter-Cluster (s)
            </label>
            <BufferedNumberInput
              integer
              min={30}
              max={480}
              fallback={180}
              value={config.interClusterRestSec}
              onCommit={(val) => update({ interClusterRestSec: val })}
              className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
            />
          </div>
        </div>
      )}

      {/* 3. MENTZER DESCENDING CLUSTER SETS */}
      {config.protocolId === 'mentzer_cluster' && (
        <div className="bg-surface border border-danger/30 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-danger">
                Descending Sequence (% Per Individual Rep)
              </p>
              <p className="text-xs text-muted">
                Every drop rep maintains its own editable percentage & calculated target load.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                update({
                  descendingPercents: [
                    ...(config.descendingPercents || []),
                    Math.max(60, (config.descendingPercents?.slice(-1)[0] || 87) - 3),
                  ],
                })
              }
              className="min-h-[44px] px-3 rounded-lg border border-ctrl bg-linen text-ink text-xs font-bold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Rep
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {(config.descendingPercents || [100, 98, 95, 90, 87]).map((pct, idx) => {
              const stepLoad = calculateSBDLoad(referenceMax, pct, increment).roundedWorkingLoad;
              return (
                <div key={idx} className="bg-linen border border-line rounded-lg p-2 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-muted">
                      Rep {idx + 1}
                    </span>
                    {(config.descendingPercents?.length || 0) > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          update({
                            descendingPercents: config.descendingPercents.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-danger text-[10px] font-bold"
                        aria-label={`Remove rep ${idx + 1}`}
                      >
                        ×
                      </button>
                    )}
                  </div>
                  <BufferedNumberInput
                    min={50}
                    max={105}
                    fallback={85}
                    value={pct}
                    onCommit={(val) => {
                      const next = [...config.descendingPercents];
                      next[idx] = val;
                      update({ descendingPercents: next });
                    }}
                    className="w-full min-h-[38px] px-2 rounded border border-ctrl bg-surface text-ink font-black text-xs"
                  />
                  <p className="text-[10px] font-bold text-gold-text">
                    {stepLoad > 0 ? `${stepLoad} ${unit}` : `${pct}%`}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Intra-Rep Strip Rest (15–30s)
              </label>
              <BufferedNumberInput
                integer
                min={5}
                max={90}
                fallback={20}
                value={config.intraRestSec}
                onCommit={(val) => update({ intraRestSec: val })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div className="space-y-2 pt-1">
              <label className="flex items-start gap-2 cursor-pointer text-xs text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(config.extremeRiskAcknowledged)}
                  onChange={(e) => update({ extremeRiskAcknowledged: e.target.checked })}
                  className="mt-1 w-4 h-4 accent-amber-600"
                />
                <span>
                  I understand this opens near 100% 1RM and will stop immediately on any miss, pain, or form break.
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer text-xs text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(config.supervisionConfirmed)}
                  onChange={(e) => update({ supervisionConfirmed: e.target.checked })}
                  className="mt-1 w-4 h-4 accent-amber-600"
                />
                <span>Spotters / power-rack safety pins & rapid stripping setup confirmed.</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* 4. MAXIMAL SINGLES */}
      {config.protocolId === 'maximal_singles' && (
        <div className="bg-surface border border-line rounded-xl p-3.5 grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase text-muted mb-1">
              Rest Between Singles (s)
            </label>
            <BufferedNumberInput
              integer
              min={15}
              max={180}
              fallback={60}
              value={config.intraRestSec}
              onCommit={(val) => update({ intraRestSec: val })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-muted mb-1">
              Open-Ended Display Limit
            </label>
            <BufferedNumberInput
              integer
              min={3}
              max={25}
              fallback={15}
              value={config.openEndedMaxSingles || 15}
              onCommit={(val) => update({ openEndedMaxSingles: val })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
            />
          </div>
        </div>
      )}

      {/* 5. DOUBLE CLUSTER */}
      {config.protocolId === 'double_cluster' && (
        <div className="bg-surface border border-line rounded-xl p-3.5 grid grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase text-muted mb-1">
              Doubles (6–10)
            </label>
            <BufferedNumberInput
              integer
              min={2}
              max={16}
              fallback={8}
              value={config.clustersCount}
              onCommit={(val) => update({ clustersCount: val })}
              className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-muted mb-1">
              Reps / Bout
            </label>
            <BufferedNumberInput
              integer
              min={1}
              max={4}
              fallback={2}
              value={config.repsPerCluster}
              onCommit={(val) => update({ repsPerCluster: val })}
              className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-muted mb-1">
              Rest (15–30s)
            </label>
            <BufferedNumberInput
              integer
              min={10}
              max={120}
              fallback={20}
              value={config.intraRestSec}
              onCommit={(val) => update({ intraRestSec: val })}
              className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
            />
          </div>
        </div>
      )}

      {/* 6. THE 5 TO 8 METHOD */}
      {config.protocolId === 'five_to_eight' && (
        <div className="bg-surface border border-line rounded-xl p-3.5 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Initial Reps
              </label>
              <BufferedNumberInput
                integer
                min={2}
                max={10}
                fallback={5}
                value={config.initialReps || 5}
                onCommit={(val) => update({ initialReps: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Follow-Up Singles
              </label>
              <BufferedNumberInput
                integer
                min={1}
                max={6}
                fallback={3}
                value={config.followupSingles || 3}
                onCommit={(val) => update({ followupSingles: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Sequences (3–5)
              </label>
              <BufferedNumberInput
                integer
                min={1}
                max={8}
                fallback={4}
                value={config.clustersCount}
                onCommit={(val) => update({ clustersCount: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Intra / Inter (s)
              </label>
              <div className="flex gap-1.5">
                <BufferedNumberInput
                  integer
                  min={5}
                  max={60}
                  fallback={15}
                  value={config.intraRestSec}
                  onCommit={(val) => update({ intraRestSec: val })}
                  className="w-1/2 min-h-[44px] px-2 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
                  title="Intra-sequence rest (15s)"
                />
                <BufferedNumberInput
                  integer
                  min={60}
                  max={360}
                  fallback={180}
                  value={config.interClusterRestSec}
                  onCommit={(val) => update({ interClusterRestSec: val })}
                  className="w-1/2 min-h-[44px] px-2 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
                  title="Between-sequence rest"
                />
              </div>
            </div>
          </div>
          <p className="text-[11px] font-bold text-gold-text">
            Sequence: {config.initialReps || 5} reps → {config.intraRestSec}s →{' '}
            {Array.from({ length: config.followupSingles || 3 }, () => '1').join(
              ` → ${config.intraRestSec}s → `
            )}
          </p>
        </div>
      )}

      {/* 7. JOSH BRYANT POWERLIFTING CLUSTER SETS */}
      {config.protocolId === 'josh_bryant_powerlifting' && (
        <div className="bg-surface border border-line rounded-xl p-3.5 space-y-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted">
            Block A: Heavy Top Set + Block B: CAT Acceleration
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Top Set Reps (1–3)
              </label>
              <BufferedNumberInput
                integer
                min={1}
                max={8}
                fallback={1}
                value={config.topSetReps || 1}
                onCommit={(val) => update({ topSetReps: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Top Set % 1RM
              </label>
              <BufferedNumberInput
                min={70}
                max={100}
                fallback={90}
                value={config.topSetPercent || config.targetPercent}
                onCommit={(val) => update({ topSetPercent: val, targetPercent: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                RPE Ceiling
              </label>
              <BufferedNumberInput
                min={6}
                max={10}
                fallback={9}
                value={config.rpeCeiling || 9}
                onCommit={(val) => update({ rpeCeiling: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Block A→B Rest (s)
              </label>
              <BufferedNumberInput
                integer
                min={60}
                max={420}
                fallback={210}
                value={config.interBlockRestSec || 210}
                onCommit={(val) => update({ interBlockRestSec: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
          </div>
          {config.catOverride && (
            <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-line">
              <div>
                <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                  Block B CAT %
                </label>
                <BufferedNumberInput
                  min={45}
                  max={80}
                  fallback={65}
                  value={config.catOverride.targetPercent}
                  onCommit={(val) =>
                    update({
                      catOverride: {
                        ...config.catOverride!,
                        targetPercent: val,
                      },
                    })
                  }
                  className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                  CAT Sets × Reps
                </label>
                <div className="flex gap-1">
                  <BufferedNumberInput
                    integer
                    min={1}
                    max={8}
                    fallback={4}
                    value={config.catOverride.sets}
                    onCommit={(val) =>
                      update({
                        catOverride: {
                          ...config.catOverride!,
                          sets: val,
                        },
                      })
                    }
                    className="w-1/2 min-h-[44px] px-2 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
                  />
                  <BufferedNumberInput
                    integer
                    min={1}
                    max={6}
                    fallback={3}
                    value={config.catOverride.repsPerSet}
                    onCommit={(val) =>
                      update({
                        catOverride: {
                          ...config.catOverride!,
                          repsPerSet: val,
                        },
                      })
                    }
                    className="w-1/2 min-h-[44px] px-2 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                  CAT Rest (60–90s)
                </label>
                <BufferedNumberInput
                  integer
                  min={30}
                  max={180}
                  fallback={75}
                  value={config.catOverride.restSec}
                  onCommit={(val) =>
                    update({
                      catOverride: {
                        ...config.catOverride!,
                        restSec: val,
                      },
                    })
                  }
                  className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* 8. GIANT CLUSTER */}
      {config.protocolId === 'giant_cluster' && (
        <div className="bg-surface border border-line rounded-xl p-3.5 space-y-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted">
            Giant Cluster Intensity / Duration Presets
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {GIANT_CLUSTER_PRESETS.map((gp) => {
              const selected = config.giantPresetKey === gp.key;
              return (
                <button
                  key={gp.key}
                  type="button"
                  onClick={() =>
                    update({
                      giantPresetKey: gp.key,
                      targetPercent: gp.targetPercent,
                      timeWindowMin: gp.timeWindowMin,
                      repsPerSet: gp.repsPerSet,
                      targetSetsMin: gp.targetSetsMin,
                      targetSetsMax: gp.targetSetsMax,
                    })
                  }
                  className={`min-h-[44px] p-2.5 rounded-lg border text-left transition ${
                    selected
                      ? 'bg-cta text-cta-ink border-cta'
                      : 'bg-linen text-ink border-line hover:border-ctrl'
                  }`}
                >
                  <p className="text-xs font-black">{gp.label}</p>
                  <p className={`text-[10px] mt-0.5 ${selected ? 'opacity-85' : 'text-muted'}`}>
                    {gp.targetSetsMin}–{gp.targetSetsMax} sets target
                  </p>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Window (min)
              </label>
              <BufferedNumberInput
                integer
                min={5}
                max={45}
                fallback={20}
                value={config.timeWindowMin || 20}
                onCommit={(val) =>
                  update({
                    giantPresetKey: 'custom',
                    timeWindowMin: val,
                  })
                }
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Reps / Set
              </label>
              <BufferedNumberInput
                integer
                min={1}
                max={6}
                fallback={3}
                value={config.repsPerSet || 3}
                onCommit={(val) =>
                  update({
                    giantPresetKey: 'custom',
                    repsPerSet: val,
                  })
                }
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Min Sets Goal
              </label>
              <BufferedNumberInput
                integer
                min={1}
                max={30}
                fallback={12}
                value={config.targetSetsMin || 12}
                onCommit={(val) =>
                  update({
                    giantPresetKey: 'custom',
                    targetSetsMin: val,
                  })
                }
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Upper Target Sets
              </label>
              <BufferedNumberInput
                integer
                min={1}
                max={30}
                fallback={15}
                value={config.targetSetsMax || 15}
                onCommit={(val) =>
                  update({
                    giantPresetKey: 'custom',
                    targetSetsMax: val,
                  })
                }
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* 9. ECCENTRIC OVERLOAD CLUSTERS */}
      {config.protocolId === 'eccentric_overload' && (
        <div className="bg-surface border border-danger/30 rounded-xl p-3.5 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Singles (8–12)
              </label>
              <BufferedNumberInput
                integer
                min={1}
                max={20}
                fallback={10}
                value={config.repsPerCluster || 10}
                onCommit={(val) => update({ repsPerCluster: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Concentric Bar %
              </label>
              <BufferedNumberInput
                min={60}
                max={100}
                fallback={85}
                value={config.eccentricConcentricPercent || 85}
                onCommit={(val) => update({ eccentricConcentricPercent: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Total Eccentric %
              </label>
              <BufferedNumberInput
                min={90}
                max={125}
                fallback={107.5}
                value={config.eccentricTotalPercent || 107.5}
                onCommit={(val) => update({ eccentricTotalPercent: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Rest (90–120s)
              </label>
              <BufferedNumberInput
                integer
                min={45}
                max={300}
                fallback={105}
                value={config.intraRestSec || 105}
                onCommit={(val) => update({ intraRestSec: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
          </div>

          {eccBreakdown && (
            <div className="grid grid-cols-3 gap-2 bg-linen border border-line rounded-lg p-2.5 text-center">
              <div>
                <p className="text-[10px] uppercase font-bold text-muted">Bar (Concentric ↑)</p>
                <p className="text-sm font-black text-ink">
                  {eccBreakdown.concentricBarLoad} {unit}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-muted">+ Releaser Pair</p>
                <p className="text-sm font-black text-gold-text">
                  {eccBreakdown.releaserLoad} {unit}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-muted">Total Eccentric ↓</p>
                <p className="text-sm font-black text-danger">
                  {eccBreakdown.totalEccentricLoad} {unit}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-xs text-ink">
              <input
                type="checkbox"
                checked={Boolean(config.eccentricEquipmentConfirmed)}
                onChange={(e) => update({ eccentricEquipmentConfirmed: e.target.checked })}
                className="w-4 h-4 accent-amber-600"
              />
              <span>Certified weight releasers available and calibrated</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-xs text-ink">
              <input
                type="checkbox"
                checked={Boolean(config.eccentricRackConfirmed)}
                onChange={(e) => update({ eccentricRackConfirmed: e.target.checked })}
                className="w-4 h-4 accent-amber-600"
              />
              <span>Power-rack safety pins & catch depth set</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-xs text-ink">
              <input
                type="checkbox"
                checked={Boolean(config.eccentricSpotterConfirmed)}
                onChange={(e) => update({ eccentricSpotterConfirmed: e.target.checked })}
                className="w-4 h-4 accent-amber-600"
              />
              <span>Trained spotters present before unloading bar</span>
            </label>
          </div>
        </div>
      )}

      {/* 10. HSCS / JSCS */}
      {(config.protocolId === 'hscs' || config.protocolId === 'jscs') && (
        <div className="bg-surface border border-line rounded-xl p-3.5 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                {config.protocolId === 'hscs' ? 'Window (min)' : 'Max Cap (min)'}
              </label>
              <BufferedNumberInput
                integer
                min={2}
                max={15}
                fallback={config.protocolId === 'hscs' ? 5 : 6}
                value={config.hypertrophyDurationMin || (config.protocolId === 'hscs' ? 5 : 6)}
                onCommit={(val) => update({ hypertrophyDurationMin: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                Intra Rest (s)
              </label>
              <BufferedNumberInput
                integer
                min={10}
                max={60}
                fallback={15}
                value={config.intraRestSec}
                onCommit={(val) => update({ intraRestSec: val })}
                className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
              />
            </div>
            {config.protocolId === 'jscs' ? (
              <div>
                <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                  Termination Rule
                </label>
                <select
                  value={config.jscsTerminationRule || 'technical_failure'}
                  onChange={(e) => update({ jscsTerminationRule: e.target.value as any })}
                  className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
                >
                  <option value="technical_failure">Technical Failure</option>
                  <option value="max_duration">Time Cap</option>
                  <option value="voluntary_stop">Voluntary Stop</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                  Escalated Rest (s)
                </label>
                <BufferedNumberInput
                  integer
                  min={15}
                  max={45}
                  fallback={20}
                  value={config.escalatedRestSec || 20}
                  onCommit={(val) => update({ escalatedRestSec: val })}
                  className="w-full min-h-[44px] px-2.5 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs"
                />
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-xs text-ink">
            <input
              type="checkbox"
              checked={Boolean(config.allowOptionalAmrap)}
              onChange={(e) => update({ allowOptionalAmrap: e.target.checked })}
              className="w-4 h-4 accent-amber-600"
            />
            <span>Include optional final-set AMRAP logger</span>
          </label>
        </div>
      )}

      {/* 11. TIMED COMMERCIAL-GYM MULTI-EXERCISE TEMPLATE */}
      {config.protocolId === 'timed_commercial_gym' && (
        <div className="bg-surface border border-line rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted">
              Editable Multi-Exercise Density Blocks (~30m)
            </span>
            <BufferedNumberInput
              integer
              min={15}
              max={60}
              fallback={30}
              value={config.commercialSessionDurationMin || 30}
              onCommit={(val) => update({ commercialSessionDurationMin: val })}
              className="w-20 min-h-[38px] px-2 rounded-lg border border-ctrl bg-linen text-ink font-bold text-xs text-center"
              title="Total workout target minutes"
            />
          </div>
          <div className="space-y-2.5">
            {(config.commercialBlocks || []).map((blk, idx) => (
              <div key={blk.id} className="bg-linen border border-line rounded-lg p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-ink">
                    Block {idx + 1}: {blk.exerciseName}
                  </span>
                  {allExercises.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSubBlockIdx(subBlockIdx === idx ? null : idx)}
                      className="min-h-[34px] px-2.5 rounded-lg border border-ctrl bg-surface text-[11px] font-bold text-gold-text"
                    >
                      {subBlockIdx === idx ? 'Close' : 'Substitute'}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-muted uppercase font-bold">
                      Block (min)
                    </label>
                    <BufferedNumberInput
                      integer
                      min={2}
                      max={15}
                      fallback={5}
                      value={Math.round(blk.durationSec / 60)}
                      onCommit={(val) =>
                        updateCommercialBlock(idx, {
                          durationSec: val * 60,
                        })
                      }
                      className="w-full min-h-[38px] px-2 rounded border border-ctrl bg-surface text-ink font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-muted uppercase font-bold">
                      Reps / Bout
                    </label>
                    <BufferedNumberInput
                      integer
                      min={2}
                      max={10}
                      fallback={4}
                      value={blk.repsPerBout}
                      onCommit={(val) =>
                        updateCommercialBlock(idx, {
                          repsPerBout: val,
                        })
                      }
                      className="w-full min-h-[38px] px-2 rounded border border-ctrl bg-surface text-ink font-bold text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-muted uppercase font-bold">
                      Rest (s)
                    </label>
                    <BufferedNumberInput
                      integer
                      min={10}
                      max={60}
                      fallback={20}
                      value={blk.restBetweenBoutsSec}
                      onCommit={(val) =>
                        updateCommercialBlock(idx, {
                          restBetweenBoutsSec: val,
                        })
                      }
                      className="w-full min-h-[38px] px-2 rounded border border-ctrl bg-surface text-ink font-bold text-xs"
                    />
                  </div>
                </div>
                {subBlockIdx === idx && (
                  <div className="pt-2 border-t border-line space-y-2">
                    <input
                      type="text"
                      value={subSearch}
                      onChange={(e) => setSubSearch(e.target.value)}
                      placeholder="Search any machine, cable, or free-weight exercise..."
                      className="w-full min-h-[38px] px-2.5 rounded border border-ctrl bg-surface text-ink text-xs"
                    />
                    <div className="max-h-36 overflow-y-auto grid grid-cols-1 gap-1">
                      {filteredSubs.map((ex) => (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => {
                            updateCommercialBlock(idx, {
                              exerciseId: ex.id,
                              exerciseName: ex.name,
                            });
                            setSubBlockIdx(null);
                            setSubSearch('');
                          }}
                          className="text-left px-2.5 py-1.5 rounded bg-surface hover:bg-track text-xs font-bold text-ink flex justify-between"
                        >
                          <span>{ex.name}</span>
                          <span className="text-[10px] uppercase text-muted">{ex.equipment}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Save / Load Custom Protocols */}
      {onSaveCustomProtocol && (
        <div className="bg-linen border border-line rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted flex items-center gap-1.5">
              <Bookmark className="w-3.5 h-3.5 text-gold-text" /> Custom Protocol Templates
            </span>
            <button
              type="button"
              onClick={() => setShowSaveBox(!showSaveBox)}
              className="min-h-[36px] px-3 rounded-lg border border-ctrl bg-surface text-xs font-bold text-ink"
            >
              {showSaveBox ? 'Cancel' : 'Save Current as Custom'}
            </button>
          </div>

          {showSaveBox && (
            <div className="space-y-2 pt-1">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Template name (e.g. Comp Bench Poliquin 90%)"
                className="w-full min-h-[42px] px-3 rounded-lg border border-ctrl bg-surface text-ink text-xs font-bold"
              />
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Optional coaching cue / setup note..."
                className="w-full min-h-[40px] px-3 rounded-lg border border-ctrl bg-surface text-ink text-xs"
              />
              <button
                type="button"
                onClick={handleSaveCustom}
                disabled={!customName.trim()}
                className="w-full min-h-[44px] rounded-lg bg-cta text-cta-ink text-xs font-black uppercase tracking-wider disabled:opacity-50"
              >
                Save Custom Protocol
              </button>
            </div>
          )}

          {savedCustomProtocols.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {savedCustomProtocols.map((sp) => (
                <div
                  key={sp.id}
                  className="flex items-center justify-between gap-2 bg-surface border border-line rounded-lg px-2.5 py-2"
                >
                  <button
                    type="button"
                    onClick={() => onChange(JSON.parse(JSON.stringify(sp.config)))}
                    className="flex-1 text-left"
                  >
                    <p className="text-xs font-black text-ink flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-gold-text" />
                      {sp.name}
                    </p>
                    <p className="text-[10px] text-muted">
                      {getProtocolDisplayName(sp.protocolId)} · {sp.config.targetPercent}%
                    </p>
                  </button>
                  {onDeleteCustomProtocol && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomProtocol(sp.id)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-muted hover:text-danger"
                      aria-label={`Delete ${sp.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
