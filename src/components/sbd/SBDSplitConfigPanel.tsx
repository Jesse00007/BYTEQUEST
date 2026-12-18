import React, { useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Dumbbell,
  Flame,
  Info,
  Layers,
  Save,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import {
  ClusterProtocolConfig,
  ReferenceMaxSource,
  SBDLiftKey,
  SBDPresetId,
  SBDProtocolType,
  SBDWeekLiftPrescription,
  SBDWeekNumber,
} from '../../types';
import {
  SBD_DEFAULT_EXERCISE_ID,
  SBD_LIFT_LABELS,
  SBD_PHASE_BY_WEEK,
  SBD_PRESET_META,
  SBD_VARIATION_OPTIONS,
  calculateSBDLoad,
  cloneWeeklyPrescriptions,
  getCATFatigueWarning,
  getEffectiveReference,
  getEquipmentIncrement,
  sanitizePercent,
  sanitizeRestSec,
} from '../../utils/sbdEngine';
import { CLUSTER_PROTOCOLS_CATALOG, getProtocolDisplayName } from '../../data/clusterProtocols';
import { isExtendedClusterProtocol, weekPrescriptionToProtocolConfig } from '../../utils/protocolEngine';
import { ProtocolLibraryModal } from './ProtocolLibraryModal';
import { ProtocolConfigPanel } from './ProtocolConfigPanel';
import { BufferedNumberInput } from '../common/BufferedNumberInput';

export const SBDSplitConfigPanel: React.FC = () => {
  const {
    sbdState,
    activeSplitProgram,
    allExercises,
    profile,
    updateSbdProgramme,
    updateSbdLiftConfig,
    applySbdPreset,
    saveCustomSbdPreset,
    applySavedSbdPreset,
    deleteSavedSbdPreset,
    setSbdReferenceMax,
    saveCustomProtocol,
    deleteCustomProtocol,
    startExtraProtocolWorkoutSession,
  } = useFitness();

  const [selectedLift, setSelectedLift] = useState<SBDLiftKey>('squat');
  const [selectedWeek, setSelectedWeek] = useState<SBDWeekNumber>(
    sbdState.activeCycle.currentWeek || 1
  );
  const [customPatternText, setCustomPatternText] = useState<string>('1+1');
  const [presetName, setPresetName] = useState<string>('');
  const [presetDesc, setPresetDesc] = useState<string>('');
  const [showPresetForm, setShowPresetForm] = useState<boolean>(false);
  const [libraryOpen, setLibraryOpen] = useState<boolean>(false);

  const liftCfg = sbdState.programme.lifts[selectedLift];
  const weekSpec = liftCfg.weeklyPrescriptions[selectedWeek];
  const effRef = getEffectiveReference(liftCfg);
  const increment = getEquipmentIncrement(sbdState.programme, liftCfg, profile.unit);
  const fatigueWarning = getCATFatigueWarning(weekSpec);

  const [refInputVal, setRefInputVal] = useState<string>(String(effRef.referenceMax || ''));
  const [refInputSource, setRefInputSource] = useState<ReferenceMaxSource>(effRef.referenceSource);
  const [syncMatrix1RM, setSyncMatrix1RM] = useState<boolean>(true);
  const [refSavedFeedback, setRefSavedFeedback] = useState<boolean>(false);

  const handleSelectLift = (l: SBDLiftKey) => {
    setSelectedLift(l);
    const nextCfg = sbdState.programme.lifts[l];
    const eff = getEffectiveReference(nextCfg);
    setRefInputVal(eff.referenceMax > 0 ? String(eff.referenceMax) : '');
    setRefInputSource(eff.referenceSource);
    setRefSavedFeedback(false);
    const curWeekSpec = nextCfg.weeklyPrescriptions[selectedWeek];
    setCustomPatternText(curWeekSpec.hcs.clusterPattern.join('+'));
  };

  const handleSelectWeek = (w: SBDWeekNumber) => {
    setSelectedWeek(w);
    const spec = liftCfg.weeklyPrescriptions[w];
    setCustomPatternText(
      (spec.protocol === 'strength_accumulation'
        ? spec.strengthAccumulation.clusterPattern
        : spec.hcs.clusterPattern
      ).join('+')
    );
  };

  const updateWeekPrescription = (
    updater: (prev: SBDWeekLiftPrescription) => SBDWeekLiftPrescription
  ) => {
    updateSbdLiftConfig(selectedLift, (prevCfg) => {
      const nextWeeks = cloneWeeklyPrescriptions(prevCfg.weeklyPrescriptions);
      nextWeeks[selectedWeek] = updater(nextWeeks[selectedWeek]);
      return {
        ...prevCfg,
        presetId: prevCfg.presetId === 'custom' ? 'custom' : prevCfg.presetId,
        weeklyPrescriptions: nextWeeks,
      };
    });
  };

  const handleVariationChange = (exerciseId: string) => {
    updateSbdLiftConfig(selectedLift, (prev) => ({
      ...prev,
      variationExerciseId: exerciseId,
    }));
    const simulated = {
      ...liftCfg,
      variationExerciseId: exerciseId,
    };
    const nextEff = getEffectiveReference(simulated);
    setRefInputVal(nextEff.referenceMax > 0 ? String(nextEff.referenceMax) : '');
    setRefInputSource(nextEff.referenceSource);
  };

  const handleSaveReference = () => {
    const num = parseFloat(refInputVal);
    if (!Number.isFinite(num) || num <= 0) return;
    setSbdReferenceMax(
      selectedLift,
      num,
      refInputSource,
      `Configured in Split Editor (${SBD_LIFT_LABELS[selectedLift]})`,
      syncMatrix1RM
    );
    setRefSavedFeedback(true);
    window.setTimeout(() => setRefSavedFeedback(false), 2000);
  };

  const handleToggleDayMapping = (dayId: string, liftKey: SBDLiftKey) => {
    updateSbdProgramme((prev) => {
      const currentList = prev.splitDayLiftMap[dayId] || [];
      const nextList = currentList.includes(liftKey)
        ? currentList.filter((l) => l !== liftKey)
        : [...currentList, liftKey];
      return {
        ...prev,
        splitDayLiftMap: {
          ...prev.splitDayLiftMap,
          [dayId]: nextList,
        },
      };
    });
  };

  const parsePatternString = (raw: string): number[] => {
    const parts = raw
      .split(/[+,\-\s]+/)
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 10);
    return parts.length > 0 ? parts : [1, 1];
  };

  const isFixedLoadOverride =
    isExtendedClusterProtocol(weekSpec.protocol) &&
    weekSpec.activeProtocolConfig?.loadingBasis === 'fixed_load' &&
    typeof weekSpec.activeProtocolConfig.fixedLoad === 'number' &&
    weekSpec.activeProtocolConfig.fixedLoad > 0;

  const activeProtocolPct = isExtendedClusterProtocol(weekSpec.protocol)
    ? weekSpec.protocol === 'josh_bryant_powerlifting'
      ? weekSpec.activeProtocolConfig?.topSetPercent ??
        weekSpec.activeProtocolConfig?.targetPercent ??
        90
      : weekSpec.activeProtocolConfig?.targetPercent ??
        weekPrescriptionToProtocolConfig(weekSpec).targetPercent
    : weekSpec.protocol === 'reload'
    ? weekSpec.reload.targetPercent
    : weekSpec.protocol === 'strength_accumulation'
    ? weekSpec.strengthAccumulation.targetPercent
    : weekSpec.protocol === 'cat_only'
    ? weekSpec.cat.targetPercent
    : weekSpec.hcs.targetPercent;

  const primaryLoadPreview = isFixedLoadOverride
    ? {
        roundedWorkingLoad: weekSpec.activeProtocolConfig!.fixedLoad!,
        exactTargetLoad: weekSpec.activeProtocolConfig!.fixedLoad!,
      }
    : calculateSBDLoad(effRef.referenceMax, activeProtocolPct, increment);

  const catLoadPreview = calculateSBDLoad(
    effRef.referenceMax,
    weekSpec.cat.targetPercent,
    increment
  );

  const variationOptions = SBD_VARIATION_OPTIONS[selectedLift]
    .map((id) => allExercises.find((e) => e.id === id))
    .filter(Boolean);

  return (
    <section className="mb-6 bg-surface border border-gold/50 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      {/* Panel Header */}
      <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            System A · SBD Strength Engine Configuration
          </span>
          <h2 className="font-display text-2xl font-black uppercase text-ink mt-0.5">
            Independent SBD Cluster & Wave Editor
          </h2>
          <p className="text-xs text-ink-2 mt-0.5">
            Configure Squat, Bench, and Deadlift independently without modifying Mentzer System B accessories.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            updateSbdProgramme((prev) => ({
              ...prev,
              enabled: !prev.enabled,
            }))
          }
          className={`px-3 py-2 rounded-xl font-mono text-xs font-bold border shrink-0 transition-all min-h-[42px] ${
            sbdState.programme.enabled
              ? 'bg-ok-soft text-ok border-ok-border'
              : 'bg-linen text-muted border-ctrl'
          }`}
        >
          {sbdState.programme.enabled ? 'SBD Active' : 'SBD Off'}
        </button>
      </div>

      {/* Global Equipment Rounding & Training Max Policy */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl bg-canvas border border-line text-xs font-mono">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted font-semibold">Barbell Plate Increment ({profile.unit}):</span>
          <select
            value={
              profile.unit === 'lbs'
                ? sbdState.programme.equipmentIncrementLbs
                : sbdState.programme.equipmentIncrementKg
            }
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              updateSbdProgramme((prev) =>
                profile.unit === 'lbs'
                  ? { ...prev, equipmentIncrementLbs: val }
                  : { ...prev, equipmentIncrementKg: val }
              );
            }}
            className="px-2.5 py-1.5 rounded-xl bg-surface border border-ctrl text-ink font-bold"
          >
            {profile.unit === 'lbs' ? (
              <>
                <option value={5}>5 lbs</option>
                <option value={2.5}>2.5 lbs</option>
                <option value={1}>1 lb</option>
              </>
            ) : (
              <>
                <option value={2.5}>2.5 kg</option>
                <option value={1.25}>1.25 kg</option>
                <option value={0.5}>0.5 kg</option>
              </>
            )}
          </select>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-muted font-semibold">Split Preserved:</span>
          <span className="text-ink font-bold text-right truncate">
            {activeSplitProgram.shortName} (Day 3 Untouched)
          </span>
        </div>
      </div>

      {/* Independent Lift Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {(['squat', 'bench', 'deadlift'] as SBDLiftKey[]).map((l) => {
          const cfg = sbdState.programme.lifts[l];
          const active = selectedLift === l;
          return (
            <button
              key={l}
              type="button"
              onClick={() => handleSelectLift(l)}
              className={`min-h-[46px] px-3 py-2 rounded-2xl border font-mono text-xs font-bold flex flex-col items-center justify-center transition-all ${
                active
                  ? 'bg-cta text-cta-ink border-cta shadow-sm'
                  : 'bg-canvas text-ink-2 border-ctrl hover:border-gold'
              }`}
            >
              <span>{SBD_LIFT_LABELS[l]}</span>
              <span className="text-[9px] opacity-75 font-normal">
                {cfg.enabled ? cfg.presetId.replace(/_/g, ' ') : 'Disabled'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Lift Enable Toggle + Exercise Variation Selection */}
      <div className="p-3.5 rounded-2xl bg-canvas border border-ctrl space-y-3 text-xs font-mono">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-bold text-ink uppercase">
            {SBD_LIFT_LABELS[selectedLift]} SBD Protocol
          </span>
          <button
            type="button"
            onClick={() =>
              updateSbdLiftConfig(selectedLift, (prev) => ({
                ...prev,
                enabled: !prev.enabled,
              }))
            }
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold ${
              liftCfg.enabled
                ? 'bg-ok-soft text-ok border-ok-border'
                : 'bg-surface text-muted border-ctrl'
            }`}
          >
            {liftCfg.enabled ? 'Enabled on Split Day' : 'Disabled (Mentzer Accessories Only)'}
          </button>
        </div>

        {/* Exercise Variation Picker (strictly separates variation 1RM from primary) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="text-[10px] text-muted uppercase font-bold block mb-1">
              Primary Movement Variation
            </label>
            <select
              value={liftCfg.variationExerciseId}
              onChange={(e) => handleVariationChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-surface border border-ctrl text-ink text-xs font-mono"
            >
              {variationOptions.map((ex) => (
                <option key={ex!.id} value={ex!.id}>
                  {ex!.name}
                  {ex!.id === SBD_DEFAULT_EXERCISE_ID[selectedLift] ? ' (Primary)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] text-muted uppercase font-bold block mb-1">
              Default Post-Reload Assessment
            </label>
            <select
              value={liftCfg.preferredAssessmentMode}
              onChange={(e) =>
                updateSbdLiftConfig(selectedLift, (prev) => ({
                  ...prev,
                  preferredAssessmentMode: e.target.value as 'submaximal' | 'true_1rm',
                }))
              }
              className="w-full px-3 py-2 rounded-xl bg-surface border border-ctrl text-ink text-xs font-mono"
            >
              <option value="submaximal">Mode A · Submaximal Single (RPE 8–9 Default)</option>
              <option value="true_1rm">Mode B · True 1RM Test (Opt-in)</option>
            </select>
          </div>
        </div>

        {/* Reference Max Input (with variation isolation check) */}
        <div className="p-3 rounded-xl bg-surface border border-line space-y-2">
          {effRef.isVariation && (
            <div className="flex items-start gap-2 text-[11px] text-gold-deep bg-gold/15 border border-gold/40 p-2 rounded-lg">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-gold-text" />
              <span>
                Variation selected: variation max is tracked independently from primary{' '}
                {SBD_LIFT_LABELS[selectedLift]} 1RM.
                {effRef.isVariationUnset ? ' Enter a reference value below before training.' : ''}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[120px]">
              <label className="text-[10px] text-muted uppercase font-bold block mb-1">
                Reference Source
              </label>
              <select
                value={refInputSource}
                onChange={(e) => setRefInputSource(e.target.value as ReferenceMaxSource)}
                className="w-full px-2.5 py-2 rounded-xl bg-canvas border border-ctrl text-ink text-xs"
              >
                <option value="tested_1rm">Tested 1RM</option>
                <option value="estimated_1rm">Estimated 1RM</option>
                <option value="training_max">Training Max</option>
                <option value="assessment_e1rm">Assessment e1RM</option>
              </select>
            </div>
            <div className="w-28">
              <label className="text-[10px] text-muted uppercase font-bold block mb-1">
                Ref ({profile.unit})
              </label>
              <input
                type="number"
                step="0.5"
                value={refInputVal}
                onChange={(e) => setRefInputVal(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-canvas border border-ctrl text-ink font-bold text-xs"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveReference}
              className="px-3.5 py-2 rounded-xl bg-cta text-cta-ink font-bold text-xs min-h-[38px] flex items-center gap-1"
            >
              {refSavedFeedback ? <Check className="w-3.5 h-3.5 text-cta-accent" /> : <Save className="w-3.5 h-3.5" />}
              <span>{refSavedFeedback ? 'Saved' : 'Update'}</span>
            </button>
          </div>

          {!effRef.isVariation && (
            <label className="flex items-center gap-2 text-[11px] text-ink-2 cursor-pointer">
              <input
                type="checkbox"
                checked={syncMatrix1RM}
                onChange={(e) => setSyncMatrix1RM(e.target.checked)}
                className="accent-gold w-3.5 h-3.5"
              />
              <span>Keep Strength Matrix primary 1RM synchronised when updating primary reference</span>
            </label>
          )}
        </div>
      </div>

      {/* 6 Presets Bar (Populates Fields Without Locking) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-ink">
            Apply Preset Template (Populates Editable Fields)
          </span>
          <button
            type="button"
            onClick={() => setShowPresetForm((v) => !v)}
            className="text-[11px] font-mono text-gold-text font-bold flex items-center gap-1"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Save Custom Preset</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs font-mono">
          {SBD_PRESET_META.map((preset) => {
            const active = liftCfg.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applySbdPreset(selectedLift, preset.id as SBDPresetId)}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  active
                    ? 'bg-gold/15 border-gold text-ink font-bold'
                    : 'bg-canvas border-ctrl text-ink-2 hover:border-gold'
                }`}
              >
                <span className="block text-[11px] font-bold">{preset.name}</span>
                <span className="text-[9px] text-muted line-clamp-1 mt-0.5">{preset.summary}</span>
              </button>
            );
          })}
        </div>

        {/* Save Custom Preset Drawer */}
        {showPresetForm && (
          <div className="p-3 rounded-2xl bg-canvas border border-gold/50 space-y-2 text-xs font-mono">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Custom preset name (e.g. Peak 3-Week Wave)"
              className="w-full px-3 py-2 rounded-xl bg-surface border border-ctrl text-ink"
            />
            <input
              type="text"
              value={presetDesc}
              onChange={(e) => setPresetDesc(e.target.value)}
              placeholder="Short description..."
              className="w-full px-3 py-2 rounded-xl bg-surface border border-ctrl text-ink"
            />
            <button
              type="button"
              onClick={() => {
                saveCustomSbdPreset(presetName, presetDesc);
                setPresetName('');
                setPresetDesc('');
                setShowPresetForm(false);
              }}
              className="w-full py-2 rounded-xl bg-cta text-cta-ink font-bold"
            >
              Save Current S/B/D Configuration as Reusable Preset
            </button>
          </div>
        )}

        {/* User Saved Custom Presets */}
        {sbdState.savedPresets.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <span className="text-[10px] font-mono uppercase text-muted block">
              Saved Custom Presets
            </span>
            {sbdState.savedPresets.map((sp) => (
              <div
                key={sp.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-canvas border border-ctrl text-xs font-mono"
              >
                <div>
                  <strong className="text-ink block">{sp.name}</strong>
                  <span className="text-[10px] text-muted">{sp.description}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => applySavedSbdPreset(sp.id)}
                    className="px-2.5 py-1 rounded-lg bg-cta text-cta-ink text-[11px] font-bold"
                  >
                    Apply All
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSavedSbdPreset(sp.id)}
                    className="p-1.5 rounded-lg text-danger hover:bg-danger-soft"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Week 1–4 Prescription Editor */}
      <div className="p-4 rounded-2xl bg-canvas border border-ctrl space-y-3 text-xs font-mono">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="font-bold text-ink uppercase">Four-Week Wave Prescription</span>
          <span className="text-[11px] text-gold-text font-bold">
            Projected Load: {primaryLoadPreview.roundedWorkingLoad} {profile.unit} (Exact{' '}
            {primaryLoadPreview.exactTargetLoad})
          </span>
        </div>

        {/* Week Selector Pills */}
        <div className="grid grid-cols-4 gap-1.5">
          {([1, 2, 3, 4] as SBDWeekNumber[]).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => handleSelectWeek(w)}
              className={`py-2 px-2 rounded-xl border text-center transition-all ${
                selectedWeek === w
                  ? 'bg-cta text-cta-ink border-cta font-bold'
                  : 'bg-surface border-ctrl text-ink-2 hover:border-gold'
              }`}
            >
              <span className="block text-xs">Week {w}</span>
              <span className="text-[9px] opacity-75">
                {liftCfg.weeklyPrescriptions[w].protocol === 'reload'
                  ? 'Reload'
                  : isExtendedClusterProtocol(liftCfg.weeklyPrescriptions[w].protocol)
                  ? liftCfg.weeklyPrescriptions[w].activeProtocolConfig?.loadingBasis === 'fixed_load' &&
                    (liftCfg.weeklyPrescriptions[w].activeProtocolConfig?.fixedLoad || 0) > 0
                    ? `${liftCfg.weeklyPrescriptions[w].activeProtocolConfig!.fixedLoad}${profile.unit}`
                    : `${
                        liftCfg.weeklyPrescriptions[w].protocol === 'josh_bryant_powerlifting'
                          ? liftCfg.weeklyPrescriptions[w].activeProtocolConfig?.topSetPercent ??
                            liftCfg.weeklyPrescriptions[w].activeProtocolConfig?.targetPercent ??
                            90
                          : liftCfg.weeklyPrescriptions[w].activeProtocolConfig?.targetPercent ??
                            weekPrescriptionToProtocolConfig(liftCfg.weeklyPrescriptions[w])
                              .targetPercent
                      }%`
                  : `${
                      liftCfg.weeklyPrescriptions[w].protocol === 'strength_accumulation'
                        ? liftCfg.weeklyPrescriptions[w].strengthAccumulation.targetPercent
                        : liftCfg.weeklyPrescriptions[w].protocol === 'cat_only'
                        ? liftCfg.weeklyPrescriptions[w].cat.targetPercent
                        : liftCfg.weeklyPrescriptions[w].hcs.targetPercent
                    }%`}
              </span>
            </button>
          ))}
        </div>

        <div className="text-[11px] text-muted">
          Phase: <strong className="text-ink">{SBD_PHASE_BY_WEEK[selectedWeek]}</strong>
        </div>

        {/* Week Protocol Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {(
            [
              { id: 'hcs', label: 'Heavy Cluster (85–90%)' },
              { id: 'strength_accumulation', label: 'Strength Accum (75–82.5%)' },
              { id: 'cat_only', label: 'CAT Speed Only' },
              { id: 'reload', label: 'Reload Straight Sets' },
            ] as Array<{ id: SBDProtocolType; label: string }>
          ).map((proto) => {
            const active =
              !isExtendedClusterProtocol(weekSpec.protocol) && weekSpec.protocol === proto.id;
            return (
              <button
                key={proto.id}
                type="button"
                onClick={() =>
                  updateWeekPrescription((w) => ({
                    ...w,
                    protocol: proto.id,
                    activeProtocolConfig: undefined,
                    hcs: { ...w.hcs, enabled: proto.id === 'hcs' },
                    strengthAccumulation: {
                      ...w.strengthAccumulation,
                      enabled: proto.id === 'strength_accumulation',
                    },
                    reload: { ...w.reload, enabled: proto.id === 'reload' },
                    cat: {
                      ...w.cat,
                      enabled: proto.id === 'reload' ? false : proto.id === 'cat_only' ? true : w.cat.enabled,
                    },
                  }))
                }
                className={`p-2 rounded-xl border text-[11px] text-left transition-all ${
                  active
                    ? 'bg-gold text-gold-ink border-gold-hover font-bold'
                    : 'bg-surface border-ctrl text-ink-2'
                }`}
              >
                {proto.label}
              </button>
            );
          })}
        </div>

        {/* Extended Protocol Library Launcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="text-[11px] font-bold text-ink">
            Active Method:{' '}
            <span className="text-gold-text">
              {getProtocolDisplayName(weekSpec.protocol)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="min-h-[40px] px-3.5 rounded-xl bg-cta text-cta-ink text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5" /> Browse All {CLUSTER_PROTOCOLS_CATALOG.length} Protocols
          </button>
        </div>

        {/* Extended Cluster Methodology Inline Configuration */}
        {isExtendedClusterProtocol(weekSpec.protocol) && (
          <div className="pt-2 border-t border-line">
            <ProtocolConfigPanel
              config={weekPrescriptionToProtocolConfig(weekSpec)}
              onChange={(nextCfg: ClusterProtocolConfig) =>
                updateWeekPrescription((w) => ({
                  ...w,
                  protocol: nextCfg.protocolId,
                  activeProtocolConfig: nextCfg,
                  hcs: { ...w.hcs, enabled: false },
                  strengthAccumulation: { ...w.strengthAccumulation, enabled: false },
                  reload: { ...w.reload, enabled: false },
                  cat: {
                    ...w.cat,
                    enabled:
                      nextCfg.protocolId === 'josh_bryant_powerlifting'
                        ? nextCfg.includeCatBlock !== false
                        : false,
                  },
                }))
              }
              referenceMax={effRef.referenceMax}
              unit={profile.unit}
              increment={increment}
              exercise={allExercises.find((e) => e.id === liftCfg.variationExerciseId)}
              allExercises={allExercises}
              isPrimarySbd
              savedCustomProtocols={sbdState.savedCustomProtocols}
              onSaveCustomProtocol={saveCustomProtocol}
              onDeleteCustomProtocol={deleteCustomProtocol}
              compact
            />
          </div>
        )}

        {/* Protocol-specific fields */}
        {weekSpec.protocol === 'hcs' && (
          <div className="space-y-3 pt-1 border-t border-line">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-2 font-bold">Cluster Structure:</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateWeekPrescription((w) => ({
                      ...w,
                      hcs: { ...w.hcs, mode: 'extended_singles' },
                    }))
                  }
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                    weekSpec.hcs.mode === 'extended_singles'
                      ? 'bg-cta text-cta-ink border-cta'
                      : 'bg-surface border-ctrl text-ink-2'
                  }`}
                >
                  Extended Singles (Default)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateWeekPrescription((w) => ({
                      ...w,
                      hcs: { ...w.hcs, mode: 'structured_cluster' },
                    }))
                  }
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                    weekSpec.hcs.mode === 'structured_cluster'
                      ? 'bg-cta text-cta-ink border-cta'
                      : 'bg-surface border-ctrl text-ink-2'
                  }`}
                >
                  Mini-Clusters (1+1 / 2+1)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="text-[10px] text-muted block mb-1">Target % 1RM</label>
                <BufferedNumberInput
                  min={30}
                  max={105}
                  fallback={85}
                  value={weekSpec.hcs.targetPercent}
                  onCommit={(val) =>
                    updateWeekPrescription((w) => ({
                      ...w,
                      hcs: { ...w.hcs, targetPercent: sanitizePercent(val, 85) },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
                />
              </div>

              {weekSpec.hcs.mode === 'extended_singles' ? (
                <div>
                  <label className="text-[10px] text-muted block mb-1">Singles Count</label>
                  <BufferedNumberInput
                    integer
                    min={1}
                    max={20}
                    fallback={8}
                    value={weekSpec.hcs.prescribedSingles}
                    onCommit={(val) =>
                      updateWeekPrescription((w) => ({
                        ...w,
                        hcs: {
                          ...w.hcs,
                          prescribedSingles: val,
                        },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
                  />
                </div>
              ) : (
                <div>
                  <label className="text-[10px] text-muted block mb-1">Pattern (e.g. 2+1)</label>
                  <input
                    type="text"
                    value={customPatternText}
                    onChange={(e) => {
                      setCustomPatternText(e.target.value);
                      updateWeekPrescription((w) => ({
                        ...w,
                        hcs: { ...w.hcs, clusterPattern: parsePatternString(e.target.value) },
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
                  />
                </div>
              )}

              <div>
                <label className="text-[10px] text-muted block mb-1">Intra-Rest (sec)</label>
                <BufferedNumberInput
                  integer
                  min={5}
                  max={600}
                  fallback={30}
                  value={weekSpec.hcs.intraRestSec}
                  onCommit={(val) =>
                    updateWeekPrescription((w) => ({
                      ...w,
                      hcs: { ...w.hcs, intraRestSec: sanitizeRestSec(val, 30) },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
                />
              </div>

              <div>
                <label className="text-[10px] text-muted block mb-1">Inter-Block (sec)</label>
                <BufferedNumberInput
                  integer
                  min={5}
                  max={600}
                  fallback={210}
                  value={weekSpec.hcs.interBlockRestSec}
                  onCommit={(val) =>
                    updateWeekPrescription((w) => ({
                      ...w,
                      hcs: {
                        ...w.hcs,
                        interBlockRestSec: sanitizeRestSec(val, 210),
                      },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
                />
              </div>
            </div>
          </div>
        )}

        {weekSpec.protocol === 'strength_accumulation' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-line">
            <div>
              <label className="text-[10px] text-muted block mb-1">Load % (75–82.5%)</label>
              <BufferedNumberInput
                min={30}
                max={105}
                fallback={80}
                value={weekSpec.strengthAccumulation.targetPercent}
                onCommit={(val) =>
                  updateWeekPrescription((w) => ({
                    ...w,
                    strengthAccumulation: {
                      ...w.strengthAccumulation,
                      targetPercent: sanitizePercent(val, 80),
                    },
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] text-muted block mb-1">Pattern (2+1, 2+2, 3+1)</label>
              <input
                type="text"
                value={customPatternText}
                onChange={(e) => {
                  setCustomPatternText(e.target.value);
                  updateWeekPrescription((w) => ({
                    ...w,
                    strengthAccumulation: {
                      ...w.strengthAccumulation,
                      clusterPattern: parsePatternString(e.target.value),
                    },
                  }));
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] text-muted block mb-1">Clusters Count</label>
              <BufferedNumberInput
                integer
                min={1}
                max={8}
                fallback={4}
                value={weekSpec.strengthAccumulation.clusterCount}
                onCommit={(val) =>
                  updateWeekPrescription((w) => ({
                    ...w,
                    strengthAccumulation: {
                      ...w.strengthAccumulation,
                      clusterCount: val,
                    },
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] text-muted block mb-1">Intra / Cluster Rest</label>
              <BufferedNumberInput
                integer
                min={5}
                max={600}
                fallback={20}
                value={weekSpec.strengthAccumulation.intraRestSec}
                onCommit={(val) =>
                  updateWeekPrescription((w) => ({
                    ...w,
                    strengthAccumulation: {
                      ...w.strengthAccumulation,
                      intraRestSec: sanitizeRestSec(val, 20),
                    },
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
              />
            </div>
          </div>
        )}

        {weekSpec.protocol === 'reload' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-line">
            <div>
              <label className="text-[10px] text-muted block mb-1">Reload % 1RM</label>
              <BufferedNumberInput
                min={30}
                max={105}
                fallback={70}
                value={weekSpec.reload.targetPercent}
                onCommit={(val) =>
                  updateWeekPrescription((w) => ({
                    ...w,
                    reload: { ...w.reload, targetPercent: sanitizePercent(val, 70) },
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] text-muted block mb-1">Straight Sets</label>
              <BufferedNumberInput
                integer
                min={1}
                max={6}
                fallback={3}
                value={weekSpec.reload.sets}
                onCommit={(val) =>
                  updateWeekPrescription((w) => ({
                    ...w,
                    reload: { ...w.reload, sets: val },
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] text-muted block mb-1">Reps Per Set</label>
              <BufferedNumberInput
                integer
                min={1}
                max={8}
                fallback={3}
                value={weekSpec.reload.repsPerSet}
                onCommit={(val) =>
                  updateWeekPrescription((w) => ({
                    ...w,
                    reload: { ...w.reload, repsPerSet: val },
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] text-muted block mb-1">Rest (sec)</label>
              <BufferedNumberInput
                integer
                min={5}
                max={600}
                fallback={150}
                value={weekSpec.reload.restSec}
                onCommit={(val) =>
                  updateWeekPrescription((w) => ({
                    ...w,
                    reload: { ...w.reload, restSec: sanitizeRestSec(val, 150) },
                  }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink font-bold"
              />
            </div>
          </div>
        )}

        {/* Secondary CAT Block Config */}
        <div className="pt-2 border-t border-line space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <label className="flex items-center gap-2 text-ink font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={weekSpec.cat.enabled}
                onChange={(e) =>
                  updateWeekPrescription((w) => ({
                    ...w,
                    cat: { ...w.cat, enabled: e.target.checked },
                  }))
                }
                className="accent-gold w-4 h-4"
              />
              <span>
                CAT Speed Follow-Up ({catLoadPreview.roundedWorkingLoad} {profile.unit} @{' '}
                {weekSpec.cat.targetPercent}%)
              </span>
            </label>

            {weekSpec.cat.enabled && (
              <button
                type="button"
                onClick={() =>
                  updateWeekPrescription((w) => ({
                    ...w,
                    cat: {
                      ...w.cat,
                      isHighVolumeBookPreset: !w.cat.isHighVolumeBookPreset,
                      sets: !w.cat.isHighVolumeBookPreset ? 5 : 3,
                      repsPerSet: 3,
                      targetPercent: !w.cat.isHighVolumeBookPreset ? 67.5 : 62.5,
                      restSec: 75,
                    },
                  }))
                }
                className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold ${
                  weekSpec.cat.isHighVolumeBookPreset
                    ? 'bg-gold/20 border-gold text-gold-deep'
                    : 'bg-surface border-ctrl text-ink-2'
                }`}
              >
                {weekSpec.cat.isHighVolumeBookPreset
                  ? 'Book-Style 5×3 Active'
                  : 'Use Book-Style 5×3 CAT'}
              </button>
            )}
          </div>

          {weekSpec.cat.enabled && (
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="text-[10px] text-muted block mb-0.5">CAT %</label>
                <BufferedNumberInput
                  min={30}
                  max={105}
                  fallback={62.5}
                  value={weekSpec.cat.targetPercent}
                  onCommit={(val) =>
                    updateWeekPrescription((w) => ({
                      ...w,
                      cat: { ...w.cat, targetPercent: sanitizePercent(val, 62.5) },
                    }))
                  }
                  className="w-full px-2 py-1 rounded-lg bg-surface border border-ctrl text-ink font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] text-muted block mb-0.5">Sets</label>
                <BufferedNumberInput
                  integer
                  min={1}
                  max={8}
                  fallback={2}
                  value={weekSpec.cat.sets}
                  onCommit={(val) =>
                    updateWeekPrescription((w) => ({
                      ...w,
                      cat: { ...w.cat, sets: val },
                    }))
                  }
                  className="w-full px-2 py-1 rounded-lg bg-surface border border-ctrl text-ink font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] text-muted block mb-0.5">Reps</label>
                <BufferedNumberInput
                  integer
                  min={1}
                  max={6}
                  fallback={3}
                  value={weekSpec.cat.repsPerSet}
                  onCommit={(val) =>
                    updateWeekPrescription((w) => ({
                      ...w,
                      cat: {
                        ...w.cat,
                        repsPerSet: val,
                      },
                    }))
                  }
                  className="w-full px-2 py-1 rounded-lg bg-surface border border-ctrl text-ink font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] text-muted block mb-0.5">Rest (s)</label>
                <BufferedNumberInput
                  integer
                  min={5}
                  max={600}
                  fallback={75}
                  value={weekSpec.cat.restSec}
                  onCommit={(val) =>
                    updateWeekPrescription((w) => ({
                      ...w,
                      cat: { ...w.cat, restSec: sanitizeRestSec(val, 75) },
                    }))
                  }
                  className="w-full px-2 py-1 rounded-lg bg-surface border border-ctrl text-ink font-bold"
                />
              </div>
            </div>
          )}

          {fatigueWarning && (
            <div className="p-2.5 rounded-xl bg-gold/15 border border-gold/40 text-[11px] text-gold-deep flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-gold-text" />
              <span>{fatigueWarning}</span>
            </div>
          )}
        </div>
      </div>

      {/* Split Day Assignment Map (Preserves Day 1=Squat, Day 2=Bench, Day 3=None, Day 4=Deadlift) */}
      <div className="p-3.5 rounded-2xl bg-canvas border border-line space-y-2 text-xs font-mono">
        <div className="flex items-center justify-between">
          <span className="font-bold text-ink uppercase">
            Split Day Primary SBD Mapping ({activeSplitProgram.shortName})
          </span>
          <span className="text-[10px] text-muted">Day 3 untouched by default</span>
        </div>

        <div className="space-y-1.5">
          {activeSplitProgram.days.map((day, idx) => {
            const mapped = sbdState.programme.splitDayLiftMap[day.id] || [];
            return (
              <div
                key={day.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface border border-ctrl flex-wrap"
              >
                <div className="min-w-0">
                  <span className="font-bold text-ink block">
                    Day {idx + 1}: {day.name}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {(['squat', 'bench', 'deadlift'] as SBDLiftKey[]).map((lk) => {
                    const active = mapped.includes(lk);
                    return (
                      <button
                        key={lk}
                        type="button"
                        onClick={() => handleToggleDayMapping(day.id, lk)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                          active
                            ? 'bg-cta text-cta-ink border-cta'
                            : 'bg-canvas text-muted border-ctrl hover:text-ink'
                        }`}
                      >
                        {lk === 'bench' ? 'Bench' : SBD_LIFT_LABELS[lk]}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ProtocolLibraryModal
        isOpen={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        initialProtocolId={weekSpec.protocol}
        initialConfig={weekSpec.activeProtocolConfig}
        referenceMax={effRef.referenceMax}
        unit={profile.unit}
        increment={increment}
        exercise={allExercises.find((e) => e.id === liftCfg.variationExerciseId)}
        allExercises={allExercises}
        isPrimarySbd
        savedCustomProtocols={sbdState.savedCustomProtocols}
        onSaveCustomProtocol={saveCustomProtocol}
        onDeleteCustomProtocol={deleteCustomProtocol}
        onLaunchCommercialGym={() =>
          startExtraProtocolWorkoutSession({ mode: 'timed_commercial_gym' })
        }
        onLaunchFourQuarter={() =>
          startExtraProtocolWorkoutSession({
            mode: 'four_quarter_powerbuilding',
            sbdLift: selectedLift,
          })
        }
        onSelectProtocol={(chosenCfg) =>
          updateWeekPrescription((w) => ({
            ...w,
            protocol: chosenCfg.protocolId,
            activeProtocolConfig: chosenCfg,
            hcs: { ...w.hcs, enabled: false },
            strengthAccumulation: { ...w.strengthAccumulation, enabled: false },
            reload: { ...w.reload, enabled: false },
            cat: {
              ...w.cat,
              enabled:
                chosenCfg.protocolId === 'josh_bryant_powerlifting'
                  ? chosenCfg.includeCatBlock !== false
                  : chosenCfg.protocolId === 'cat_only',
            },
          }))
        }
      />
    </section>
  );
};
