import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  Dumbbell,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ClusterProtocolConfig,
  ClusterProtocolId,
  ExerciseDefinition,
  ProtocolCategory,
  SavedCustomProtocol,
  WeightUnit,
} from '../../types';
import {
  CLUSTER_PROTOCOLS_CATALOG,
  createBaseConfig,
  FOUR_QUARTER_TEMPLATE_QUARTERS,
  PROTOCOL_CATEGORY_META,
} from '../../data/clusterProtocols';
import { evaluateExerciseProtocolCompatibility } from '../../utils/protocolEngine';
import { ProtocolConfigPanel } from './ProtocolConfigPanel';
import { useBackHandler } from '../../utils/backNavigation';

interface ProtocolLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProtocol: (config: ClusterProtocolConfig) => void;
  initialProtocolId?: ClusterProtocolId;
  initialConfig?: ClusterProtocolConfig;
  referenceMax: number;
  unit: WeightUnit;
  increment: number;
  exercise?: ExerciseDefinition;
  allExercises?: ExerciseDefinition[];
  isPrimarySbd?: boolean;
  savedCustomProtocols?: SavedCustomProtocol[];
  onSaveCustomProtocol?: (input: Omit<SavedCustomProtocol, 'id' | 'createdAt'>) => void;
  onDeleteCustomProtocol?: (id: string) => void;
  onLaunchFourQuarter?: () => void;
  onLaunchCommercialGym?: () => void;
}

export const ProtocolLibraryModal: React.FC<ProtocolLibraryModalProps> = ({
  isOpen,
  onClose,
  onSelectProtocol,
  initialProtocolId,
  initialConfig,
  referenceMax,
  unit,
  increment,
  exercise,
  allExercises = [],
  isPrimarySbd = false,
  savedCustomProtocols = [],
  onSaveCustomProtocol,
  onDeleteCustomProtocol,
  onLaunchFourQuarter,
  onLaunchCommercialGym,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | ProtocolCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [draftConfig, setDraftConfig] = useState<ClusterProtocolConfig>(() => {
    if (initialConfig) return JSON.parse(JSON.stringify(initialConfig));
    return createBaseConfig(initialProtocolId || 'general_cluster');
  });
  const [mode, setMode] = useState<'browse' | 'configure'>('browse');

  useEffect(() => {
    if (!isOpen) return;
    setMode('browse');
    setDraftConfig(
      initialConfig
        ? JSON.parse(JSON.stringify(initialConfig))
        : createBaseConfig(initialProtocolId || 'general_cluster')
    );
  }, [isOpen, initialConfig, initialProtocolId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (mode === 'configure') {
        setMode('browse');
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, mode, onClose]);

  useBackHandler(isOpen, onClose);
  useBackHandler(isOpen && mode === 'configure', () => setMode('browse'));

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CLUSTER_PROTOCOLS_CATALOG.filter((entry) => {
      if (selectedCategory !== 'all' && entry.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.objective.toLowerCase().includes(q) ||
        entry.schematicFormula.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  if (!isOpen) return null;

  const pickProtocolForConfig = (protocolId: ClusterProtocolId, customCfg?: ClusterProtocolConfig) => {
    setDraftConfig(
      customCfg
        ? JSON.parse(JSON.stringify(customCfg))
        : createBaseConfig(protocolId)
    );
    setMode('configure');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cluster Protocol Library"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-canvas border border-line rounded-t-3xl sm:rounded-3xl w-full max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-surface border-b border-line flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gold-text">
              Powerbuilding Cluster Methodology Library
            </p>
            <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-ink">
              {mode === 'browse'
                ? `Select Cluster Protocol (${CLUSTER_PROTOCOLS_CATALOG.length} Methods)`
                : `Configure · ${CLUSTER_PROTOCOLS_CATALOG.find((p) => p.id === draftConfig.protocolId)?.shortName || draftConfig.protocolId}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-line bg-linen flex items-center justify-center text-ink"
            aria-label="Close protocol library"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {mode === 'browse' ? (
            <>
              {/* Search Bar */}
              <div className="relative">
                <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Poliquin, Carl Miller, Mentzer, Giant, 5 to 8, HSCS, JSCS, Eccentric..."
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-ctrl bg-surface text-ink text-xs font-medium"
                />
              </div>

              {/* Category Tabs */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-black whitespace-nowrap transition ${
                    selectedCategory === 'all'
                      ? 'bg-cta text-cta-ink border-cta'
                      : 'bg-surface text-ink border-line'
                  }`}
                >
                  All ({CLUSTER_PROTOCOLS_CATALOG.length})
                </button>
                {PROTOCOL_CATEGORY_META.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-black whitespace-nowrap transition ${
                      selectedCategory === cat.id
                        ? 'bg-cta text-cta-ink border-cta'
                        : 'bg-surface text-ink border-line'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Saved Custom Protocols quick pick */}
              {savedCustomProtocols.length > 0 && (
                <div className="bg-surface border border-line rounded-2xl p-3.5 space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-widest text-gold-text">
                    Saved Custom Protocols
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {savedCustomProtocols.map((cp) => (
                      <button
                        key={cp.id}
                        type="button"
                        onClick={() => pickProtocolForConfig(cp.protocolId, cp.config)}
                        className="min-h-[44px] p-2.5 rounded-xl bg-linen border border-line hover:border-gold text-left flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-xs font-black text-ink">{cp.name}</p>
                          <p className="text-[10px] text-muted">{cp.config.targetPercent}%</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-muted" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Optional Session Templates (Commercial Gym 30m & 4-Quarter Opt-in) */}
              {(onLaunchCommercialGym || onLaunchFourQuarter) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {onLaunchCommercialGym && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLaunchCommercialGym();
                      }}
                      className="p-3.5 rounded-2xl bg-surface border border-line hover:border-gold text-left space-y-1 transition"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-info">
                          Extra Unscheduled Template
                        </span>
                        <Clock className="w-4 h-4 text-info" />
                      </div>
                      <p className="text-sm font-black text-ink">
                        Timed Commercial-Gym 30m Workout
                      </p>
                      <p className="text-xs text-muted">
                        4 editable exercise blocks (5–6m each) · Preserves your 4-day split rotation.
                      </p>
                    </button>
                  )}
                  {onLaunchFourQuarter && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLaunchFourQuarter();
                      }}
                      className="p-3.5 rounded-2xl bg-surface border border-line hover:border-gold text-left space-y-1 transition"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-gold-text">
                          Opt-In Flagship Template
                        </span>
                        <Sparkles className="w-4 h-4 text-gold-text" />
                      </div>
                      <p className="text-sm font-black text-ink">
                        4-Quarter Powerbuilding Session
                      </p>
                      <p className="text-xs text-muted">
                        {FOUR_QUARTER_TEMPLATE_QUARTERS.map((q) => `Q${q.quarter}`).join(' → ')} · Manual opt-in only.
                      </p>
                    </button>
                  )}
                </div>
              )}

              {/* Protocol Cards */}
              <div className="space-y-3">
                {filteredCatalog.map((entry) => {
                  const compat = evaluateExerciseProtocolCompatibility(entry.id, exercise);
                  return (
                    <div
                      key={entry.id}
                      className="bg-surface border border-line rounded-2xl p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-gold-text">
                              {entry.category.replace('_', ' / ')}
                            </span>
                            <span className="text-[10px] font-bold text-muted">
                              · {entry.suitability.difficulty}
                            </span>
                            {!entry.suitability.autoRecommendAllowed && (
                              <span className="text-[10px] font-black uppercase text-danger">
                                · Manual Only
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-black uppercase tracking-tight text-ink">
                            {entry.name}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => pickProtocolForConfig(entry.id)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-cta text-cta-ink text-xs font-black uppercase tracking-wider shrink-0"
                        >
                          Configure
                        </button>
                      </div>

                      <p className="text-xs text-ink-2 leading-relaxed">{entry.objective}</p>

                      {/* Schematic Structure Strip */}
                      <div className="bg-linen border border-line rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-ink">
                          {entry.schematicFormula}
                        </span>
                        <span className="text-[11px] font-bold text-muted flex items-center gap-1">
                          <Dumbbell className="w-3.5 h-3.5" /> {entry.expectedDurationSummary}
                        </span>
                      </div>

                      {/* Metadata row without pill clutter */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted pt-0.5">
                        <span>{entry.restStructureSummary}</span>
                        {exercise && (
                          <span
                            className={`font-bold flex items-center gap-1 ${
                              compat.level === 'ideal'
                                ? 'text-ok'
                                : compat.level === 'caution'
                                ? 'text-gold-text'
                                : 'text-ink-2'
                            }`}
                          >
                            {compat.level === 'caution' && <AlertTriangle className="w-3 h-3" />}
                            {compat.level.toUpperCase()}: {compat.reason}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setMode('browse')}
                className="min-h-[40px] px-3 rounded-xl border border-ctrl bg-surface text-xs font-black uppercase text-ink"
              >
                ← Back to All {CLUSTER_PROTOCOLS_CATALOG.length} Protocols
              </button>

              <ProtocolConfigPanel
                config={draftConfig}
                onChange={setDraftConfig}
                referenceMax={referenceMax}
                unit={unit}
                increment={increment}
                exercise={exercise}
                allExercises={allExercises}
                isPrimarySbd={isPrimarySbd}
                savedCustomProtocols={savedCustomProtocols}
                onSaveCustomProtocol={onSaveCustomProtocol}
                onDeleteCustomProtocol={onDeleteCustomProtocol}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        {mode === 'configure' && (
          <div className="px-5 py-3.5 bg-surface border-t border-line flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setMode('browse')}
              className="min-h-[44px] px-4 rounded-xl border border-ctrl bg-linen text-xs font-black uppercase text-ink"
            >
              Browse Others
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectProtocol(draftConfig);
                onClose();
              }}
              className="min-h-[44px] px-5 rounded-xl bg-cta text-cta-ink text-xs font-black uppercase tracking-wider"
            >
              Apply Protocol
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
