import React, { useState, useMemo, useEffect } from 'react';
import {
  Layers,
  CheckCircle2,
  Calendar,
  Flame,
  Plus,
  Trash2,
  Copy,
  ChevronDown,
  ChevronUp,
  Search,
  Sparkles,
  Info,
  Dumbbell,
  ArrowLeft,
  X,
  Clock,
  ShieldCheck,
  Edit3,
  ArrowUp,
  ArrowDown,
  Settings2,
  Eye,
  Check,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import {
  MuscleCategory,
  WorkoutSplitProgram,
  SplitDayDefinition,
  DayExerciseConfig,
  ExerciseDefinition,
  SetType,
  ProgressionRuleType,
} from '../../types';
import { DEFAULT_HEAVY_DUTY_SPLIT, PRESET_WORKOUT_SPLITS } from '../../data/workoutSplits';
import { getProtocolDisplayName } from '../../data/clusterProtocols';
import { createExerciseEntryId } from '../../utils/storage';
import { resolveExerciseWorkingWeight } from '../../utils/prescriptionWeight';
import { SBDSplitConfigPanel } from '../sbd/SBDSplitConfigPanel';
import { ProtocolLibraryModal } from '../sbd/ProtocolLibraryModal';
import { useBackHandler } from '../../utils/backNavigation';

type CategoryFilter = 'all' | 'hit' | 'hypertrophy' | 'bodybuilding' | 'powerbuilding' | 'fullbody' | 'custom';

function cloneExerciseConfig(
  cfg: Partial<DayExerciseConfig> | undefined,
  exerciseId: string,
  regenerateEntryId: boolean
): DayExerciseConfig {
  const entryId =
    regenerateEntryId || !cfg?.exerciseEntryId
      ? createExerciseEntryId('cfg')
      : cfg.exerciseEntryId;
  return {
    exerciseEntryId: entryId,
    exerciseId,
    prescribedSets:
      typeof cfg?.prescribedSets === 'number' && cfg.prescribedSets >= 1
        ? cfg.prescribedSets
        : 1,
    prescribedReps: cfg?.prescribedReps || '6-10',
    prescribedWeight:
      typeof cfg?.prescribedWeight === 'number' && cfg.prescribedWeight > 0
        ? cfg.prescribedWeight
        : undefined,
    tempo: cfg?.tempo || '4-0-2-0',
    restIntervalSec:
      typeof cfg?.restIntervalSec === 'number' && cfg.restIntervalSec >= 0
        ? cfg.restIntervalSec
        : 180,
    intensityPercentage:
      typeof cfg?.intensityPercentage === 'number' ? cfg.intensityPercentage : 80,
    rpeTarget: typeof cfg?.rpeTarget === 'number' ? cfg.rpeTarget : undefined,
    rirTarget: typeof cfg?.rirTarget === 'number' ? cfg.rirTarget : undefined,
    setType: cfg?.setType || 'failure',
    progressionRule: cfg?.progressionRule || 'double_progression',
    notes: cfg?.notes,
    protocolConfig: cfg?.protocolConfig
      ? JSON.parse(JSON.stringify(cfg.protocolConfig))
      : undefined,
  };
}

function cloneSplitDay(
  day: SplitDayDefinition,
  regenerateIds: boolean,
  orderIndex: number
): SplitDayDefinition {
  const seenEntryIds = new Set<string>();
  const recommendedExerciseIds = [...(day.recommendedExerciseIds || [])];
  const exerciseConfigs = recommendedExerciseIds.map((exId, idx) => {
    const rawCfg = day.exerciseConfigs?.[idx];
    let cloned = cloneExerciseConfig(rawCfg, exId, regenerateIds);
    if (!cloned.exerciseEntryId || seenEntryIds.has(cloned.exerciseEntryId)) {
      cloned = {
        ...cloned,
        exerciseEntryId: createExerciseEntryId(`cfg-${idx}`),
      };
    }
    if (cloned.exerciseEntryId) {
      seenEntryIds.add(cloned.exerciseEntryId);
    }
    return cloned;
  });

  return {
    ...day,
    id: regenerateIds ? `custom-day-${Date.now()}-${orderIndex + 1}` : day.id,
    order: orderIndex + 1,
    focusMuscles: day.focusMuscles ? [...day.focusMuscles] : undefined,
    recommendedExerciseIds,
    exerciseConfigs,
  };
}

export const SplitsManagerView: React.FC = () => {
  const {
    activeSplitProgram,
    setActiveSplitProgramId,
    allSplits,
    allExercises,
    sessions,
    profile,
    customExerciseRatios,
    sbdState,
    saveCustomProtocol,
    deleteCustomProtocol,
    addCustomSplitProgram,
    updateCustomSplitProgram,
    deleteCustomSplitProgram,
    setActiveTab,
  } = useFitness();

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSplitId, setExpandedSplitId] = useState<string | null>(activeSplitProgram.id);
  const [expandedDayId, setExpandedDayId] = useState<string | null>(null);

  // Custom Split Builder state
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingSplit, setEditingSplit] = useState<WorkoutSplitProgram | null>(null);

  // Form states for builder
  const [builderName, setBuilderName] = useState('');
  const [builderShortName, setBuilderShortName] = useState('');
  const [builderCategory, setBuilderCategory] = useState<'hit' | 'hypertrophy' | 'bodybuilding' | 'powerbuilding' | 'fullbody' | 'custom'>('custom');
  const [builderAuthor, setBuilderAuthor] = useState('');
  const [builderDesc, setBuilderDesc] = useState('');
  const [builderRationale, setBuilderRationale] = useState('');
  const [builderFrequency, setBuilderFrequency] = useState('Every 4 to 6 days');
  const [builderDays, setBuilderDays] = useState<SplitDayDefinition[]>([]);

  // Active step & day in 4-step builder wizard
  const [activeBuilderDayIndex, setActiveBuilderDayIndex] = useState<number>(0);
  const [builderStep, setBuilderStep] = useState<1 | 2 | 3 | 4>(1);
  const [showAdvancedBuilderFields, setShowAdvancedBuilderFields] = useState(false);

  // Exercise picker modal state
  const [isExercisePickerOpen, setIsExercisePickerOpen] = useState(false);
  const [pickerTargetDayIndex, setPickerTargetDayIndex] = useState<number>(0);
  const [pickerReplaceExerciseIndex, setPickerReplaceExerciseIndex] = useState<number | null>(null);
  const [pickerSearchQuery, setPickerSearchQuery] = useState('');
  const [pickerCategoryFilter, setPickerCategoryFilter] = useState<string>('all');

  // Exercise Configuration Bottom Sheet
  const [configExercise, setConfigExercise] = useState<{
    dayIndex: number;
    exerciseIndex: number;
    exerciseId: string;
    config: DayExerciseConfig;
  } | null>(null);
  const [configProtocolModalOpen, setConfigProtocolModalOpen] = useState(false);
  const [showSbdConfig, setShowSbdConfig] = useState(false);
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [confirmDeleteSplit, setConfirmDeleteSplit] = useState<WorkoutSplitProgram | null>(null);

  useBackHandler(isBuilderOpen, () => {
    setBuilderError(null);
    setIsBuilderOpen(false);
  });
  useBackHandler(Boolean(configExercise), () => {
    setConfigError(null);
    setConfigExercise(null);
  });
  useBackHandler(isExercisePickerOpen, () => setIsExercisePickerOpen(false));
  useBackHandler(Boolean(confirmDeleteSplit), () => setConfirmDeleteSplit(null));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (configProtocolModalOpen) return;
      if (confirmDeleteSplit) {
        setConfirmDeleteSplit(null);
      } else if (isExercisePickerOpen) {
        setIsExercisePickerOpen(false);
      } else if (configExercise) {
        setConfigError(null);
        setConfigExercise(null);
      } else if (isBuilderOpen) {
        setBuilderError(null);
        setIsBuilderOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExercisePickerOpen, configExercise, isBuilderOpen, configProtocolModalOpen, confirmDeleteSplit]);

  // Start creating new custom split from scratch
  const handleStartCreateCustom = () => {
    setBuilderError(null);
    setBuilderName('My Custom Heavy Duty Split');
    setBuilderShortName('Custom Split');
    setBuilderCategory('custom');
    setBuilderAuthor('Self-Coached');
    setBuilderDesc('Customized high-intensity rotation targeting personal weak points.');
    setBuilderRationale('Individual recovery curve and selective movement biomechanics.');
    setBuilderFrequency('Every 4 to 7 days');
    setBuilderDays([
      {
        id: `day-${Date.now()}-1`,
        name: 'Day 1 - Chest & Back',
        shortName: 'Torso',
        order: 1,
        description: 'Pectoral and latissimus dorsi pre-exhaustion & failure sets',
        recommendedExerciseIds: ['incline-smith-bench', 'machine-pullover', 'pec-deck'],
        focusMuscles: ['chest', 'back'],
        exerciseConfigs: [
          cloneExerciseConfig({ prescribedSets: 1, prescribedReps: '6-8', tempo: '4-0-2-0', restIntervalSec: 180, intensityPercentage: 80 }, 'incline-smith-bench', true),
          cloneExerciseConfig({ prescribedSets: 1, prescribedReps: '8-10', tempo: '4-2-4', restIntervalSec: 180, intensityPercentage: 75 }, 'machine-pullover', true),
          cloneExerciseConfig({ prescribedSets: 1, prescribedReps: '8-10', tempo: '4-0-2-0', restIntervalSec: 180, intensityPercentage: 75 }, 'pec-deck', true),
        ],
      },
      {
        id: `day-${Date.now()}-2`,
        name: 'Day 2 - Legs & Calves',
        shortName: 'Legs',
        order: 2,
        description: 'Quadriceps, hamstrings, and soleus to momentary failure',
        recommendedExerciseIds: ['leg-extension', 'leg-press', 'standing-calf-raise'],
        focusMuscles: ['legs'],
        exerciseConfigs: [
          cloneExerciseConfig({ prescribedSets: 1, prescribedReps: '10-12', tempo: '4-0-2-0', restIntervalSec: 180, intensityPercentage: 75 }, 'leg-extension', true),
          cloneExerciseConfig({ prescribedSets: 1, prescribedReps: '8-10', tempo: '4-0-2-0', restIntervalSec: 240, intensityPercentage: 80 }, 'leg-press', true),
          cloneExerciseConfig({ prescribedSets: 1, prescribedReps: '12-15', tempo: '4-2-4', restIntervalSec: 120, intensityPercentage: 70 }, 'standing-calf-raise', true),
        ],
      },
    ]);
    setActiveBuilderDayIndex(0);
    setEditingSplit(null);
    setBuilderStep(1);
    setShowAdvancedBuilderFields(false);
    setIsBuilderOpen(true);
  };

  // Preset Protection: deep clone preset as custom copy with fresh unique entry IDs
  const handleDuplicateSplit = (split: WorkoutSplitProgram) => {
    setBuilderError(null);
    setBuilderName(`${split.name} (Custom Copy)`);
    setBuilderShortName(`${split.shortName} (Copy)`);
    setBuilderCategory('custom');
    setBuilderAuthor(`Customized from ${split.authorOrOrigin || split.name}`);
    setBuilderDesc(split.description);
    setBuilderRationale(split.scientificRationale);
    setBuilderFrequency(split.recommendedFrequency);
    setBuilderDays(split.days.map((d, idx) => cloneSplitDay(d, true, idx)));
    setActiveBuilderDayIndex(0);
    setEditingSplit(null);
    setBuilderStep(1);
    setShowAdvancedBuilderFields(false);
    setIsBuilderOpen(true);
  };

  // Edit existing custom split with isolated deep clone
  const handleEditCustomSplit = (split: WorkoutSplitProgram) => {
    setBuilderError(null);
    setBuilderName(split.name);
    setBuilderShortName(split.shortName);
    setBuilderCategory(split.category);
    setBuilderAuthor(split.authorOrOrigin);
    setBuilderDesc(split.description);
    setBuilderRationale(split.scientificRationale);
    setBuilderFrequency(split.recommendedFrequency);
    setBuilderDays(split.days.map((d, idx) => cloneSplitDay(d, false, idx)));
    setActiveBuilderDayIndex(0);
    setEditingSplit(split);
    setBuilderStep(1);
    setShowAdvancedBuilderFields(false);
    setIsBuilderOpen(true);
  };

  const validateBuilderStep = (step: 1 | 2 | 3 | 4): boolean => {
    setBuilderError(null);
    if (step === 4) return true;
    if (step === 1) {
      if (!builderName.trim()) {
        setBuilderError('Enter a programme name before continuing.');
        return false;
      }
      return true;
    }
    if (step === 2) {
      if (builderDays.length === 0) {
        setBuilderError('Add at least one training day.');
        return false;
      }
      for (let i = 0; i < builderDays.length; i++) {
        if (!builderDays[i].name.trim()) {
          setBuilderError(`Day ${i + 1} needs a day name.`);
          setActiveBuilderDayIndex(i);
          return false;
        }
      }
      return true;
    }
    for (let i = 0; i < builderDays.length; i++) {
      const day = builderDays[i];
      if (!day.recommendedExerciseIds || day.recommendedExerciseIds.length === 0) {
        setBuilderError(`Day ${i + 1} ("${day.name}") must include at least one exercise.`);
        setActiveBuilderDayIndex(i);
        return false;
      }
      for (let j = 0; j < day.recommendedExerciseIds.length; j++) {
        const cfg = day.exerciseConfigs?.[j];
        if (cfg) {
          if (!Number.isInteger(cfg.prescribedSets) || (cfg.prescribedSets ?? 0) < 1 || (cfg.prescribedSets ?? 0) > 20) {
            setBuilderError(`Day ${i + 1}, exercise #${j + 1}: sets must be between 1 and 20.`);
            setActiveBuilderDayIndex(i);
            return false;
          }
          if (!cfg.prescribedReps?.trim()) {
            setBuilderError(`Day ${i + 1}, exercise #${j + 1}: enter prescribed reps (e.g. 6-8).`);
            setActiveBuilderDayIndex(i);
            return false;
          }
        }
      }
    }
    return true;
  };

  const handleBuilderNext = () => {
    if (builderStep >= 4) return;
    if (!validateBuilderStep(builderStep)) return;
    setBuilderStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : 4));
  };

  // Save custom split with explicit validation
  const handleSaveCustomSplit = () => {
    setBuilderError(null);
    if (!builderName.trim()) {
      setBuilderStep(1);
      setBuilderError('Enter a programme name before saving.');
      return;
    }
    if (builderDays.length === 0) {
      setBuilderStep(2);
      setBuilderError('Add at least one training day.');
      return;
    }

    for (let i = 0; i < builderDays.length; i++) {
      const day = builderDays[i];
      if (!day.name.trim()) {
        setBuilderError(`Day ${i + 1} needs a day name.`);
        setActiveBuilderDayIndex(i);
        setBuilderStep(2);
        return;
      }
      if (!day.recommendedExerciseIds || day.recommendedExerciseIds.length === 0) {
        setBuilderError(`Day ${i + 1} ("${day.name}") must include at least one exercise.`);
        setActiveBuilderDayIndex(i);
        setBuilderStep(3);
        return;
      }
      for (let j = 0; j < day.recommendedExerciseIds.length; j++) {
        const cfg = day.exerciseConfigs?.[j];
        if (cfg) {
          if (!Number.isInteger(cfg.prescribedSets) || (cfg.prescribedSets ?? 0) < 1 || (cfg.prescribedSets ?? 0) > 20) {
            setBuilderError(`Day ${i + 1}, exercise #${j + 1}: sets must be between 1 and 20.`);
            setActiveBuilderDayIndex(i);
            setBuilderStep(3);
            return;
          }
          if (!cfg.prescribedReps?.trim()) {
            setBuilderError(`Day ${i + 1}, exercise #${j + 1}: enter prescribed reps (e.g. 6-8).`);
            setActiveBuilderDayIndex(i);
            setBuilderStep(3);
            return;
          }
        }
      }
    }

    const normalizedDays = builderDays.map((d, idx) => cloneSplitDay(d, false, idx));
    const programId = editingSplit ? editingSplit.id : `custom-split-${Date.now()}`;
    const newProgram: WorkoutSplitProgram = {
      id: programId,
      name: builderName.trim(),
      shortName: builderShortName.trim() || builderName.trim().slice(0, 16),
      category: builderCategory,
      authorOrOrigin: builderAuthor.trim() || 'Custom',
      description: builderDesc.trim(),
      scientificRationale: builderRationale.trim(),
      recommendedFrequency: builderFrequency.trim(),
      days: normalizedDays,
      isCustom: true,
    };

    if (editingSplit) {
      updateCustomSplitProgram(newProgram);
    } else {
      addCustomSplitProgram(newProgram);
    }

    setBuilderError(null);
    setIsBuilderOpen(false);
    setExpandedSplitId(newProgram.id);
  };

  // Day Reordering
  const handleMoveDay = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= builderDays.length) return;
    const copy = [...builderDays];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    setBuilderDays(copy.map((d, i) => ({ ...d, order: i + 1 })));
    setActiveBuilderDayIndex(targetIndex);
  };

  const handleAddDayToBuilder = () => {
    const nextOrder = builderDays.length + 1;
    const newDay: SplitDayDefinition = {
      id: `day-${Date.now()}-${nextOrder}`,
      name: `Day ${nextOrder} - Targeted Rotation`,
      shortName: `Day ${nextOrder}`,
      order: nextOrder,
      description: 'Progressive overload failure protocol',
      recommendedExerciseIds: ['incline-smith-bench'],
      focusMuscles: ['chest'],
      exerciseConfigs: [
        cloneExerciseConfig(
          { prescribedSets: 1, prescribedReps: '6-8', tempo: '4-0-2-0', restIntervalSec: 180, intensityPercentage: 80 },
          'incline-smith-bench',
          true
        ),
      ],
    };
    setBuilderDays([...builderDays, newDay]);
    setActiveBuilderDayIndex(builderDays.length);
  };

  const handleRemoveDayFromBuilder = (dayId: string) => {
    if (builderDays.length <= 1) return;
    const deletedIdx = builderDays.findIndex((d) => d.id === dayId);
    if (deletedIdx < 0) return;
    const remaining = builderDays
      .filter((d) => d.id !== dayId)
      .map((d, i) => ({ ...d, order: i + 1 }));
    setBuilderDays(remaining);
    setActiveBuilderDayIndex((prev) => {
      if (deletedIdx < prev) return Math.max(0, prev - 1);
      if (deletedIdx === prev) return Math.min(prev, Math.max(0, remaining.length - 1));
      return prev;
    });
  };

  // Exercise Management within active day
  const activeDay = builderDays[activeBuilderDayIndex] || builderDays[0];

  const handleMoveExercise = (dayIdx: number, exIdx: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? exIdx - 1 : exIdx + 1;
    const day = builderDays[dayIdx];
    if (!day || targetIdx < 0 || targetIdx >= day.recommendedExerciseIds.length) return;

    const ids = [...day.recommendedExerciseIds];
    const [movedId] = ids.splice(exIdx, 1);
    ids.splice(targetIdx, 0, movedId);

    const configs = day.exerciseConfigs ? [...day.exerciseConfigs] : [];
    if (configs.length > 0) {
      const [movedConfig] = configs.splice(exIdx, 1);
      configs.splice(targetIdx, 0, movedConfig);
    }

    const updatedDays = [...builderDays];
    updatedDays[dayIdx] = { ...day, recommendedExerciseIds: ids, exerciseConfigs: configs };
    setBuilderDays(updatedDays);
  };

  const handleRemoveExercise = (dayIdx: number, exIdx: number) => {
    const day = builderDays[dayIdx];
    if (!day || day.recommendedExerciseIds.length <= 1) return;

    const ids = day.recommendedExerciseIds.filter((_, i) => i !== exIdx);
    const configs = day.exerciseConfigs ? day.exerciseConfigs.filter((_, i) => i !== exIdx) : [];

    const updatedDays = [...builderDays];
    updatedDays[dayIdx] = { ...day, recommendedExerciseIds: ids, exerciseConfigs: configs };
    setBuilderDays(updatedDays);
  };

  const handleDuplicateExercise = (dayIdx: number, exIdx: number) => {
    const day = builderDays[dayIdx];
    if (!day) return;
    const exId = day.recommendedExerciseIds[exIdx];
    const baseConfig = day.exerciseConfigs?.[exIdx];

    const ids = [...day.recommendedExerciseIds];
    ids.splice(exIdx + 1, 0, exId);

    const configs = day.recommendedExerciseIds.map((id, idx) =>
      cloneExerciseConfig(day.exerciseConfigs?.[idx], id, false)
    );
    configs.splice(exIdx + 1, 0, cloneExerciseConfig(baseConfig, exId, true));

    const updatedDays = [...builderDays];
    updatedDays[dayIdx] = { ...day, recommendedExerciseIds: ids, exerciseConfigs: configs };
    setBuilderDays(updatedDays);
  };

  const handleOpenExercisePicker = (dayIdx: number, replaceIdx: number | null = null) => {
    setPickerTargetDayIndex(dayIdx);
    setPickerReplaceExerciseIndex(replaceIdx);
    setPickerSearchQuery('');
    setPickerCategoryFilter('all');
    setIsExercisePickerOpen(true);
  };

  const handleSelectExerciseFromPicker = (exerciseId: string) => {
    const day = builderDays[pickerTargetDayIndex];
    if (!day) return;

    const exDef = allExercises.find((e) => e.id === exerciseId);
    const ids = [...day.recommendedExerciseIds];
    const configs = day.recommendedExerciseIds.map((id, idx) =>
      cloneExerciseConfig(day.exerciseConfigs?.[idx], id, false)
    );

    const newConfig = cloneExerciseConfig(
      {
        prescribedSets: 1,
        prescribedReps: exDef?.defaultReps || '6-10',
        tempo: '4-0-2-0',
        restIntervalSec: 180,
        intensityPercentage: 80,
        setType: 'failure',
        progressionRule: 'double_progression',
      },
      exerciseId,
      true
    );

    if (pickerReplaceExerciseIndex !== null) {
      ids[pickerReplaceExerciseIndex] = exerciseId;
      configs[pickerReplaceExerciseIndex] = newConfig;
    } else {
      ids.push(exerciseId);
      configs.push(newConfig);
    }

    const updatedDays = [...builderDays];
    updatedDays[pickerTargetDayIndex] = { ...day, recommendedExerciseIds: ids, exerciseConfigs: configs };
    setBuilderDays(updatedDays);
    setIsExercisePickerOpen(false);
  };

  // Validate and save exercise-specific configuration
  const handleSaveExerciseConfig = (updatedConfig: DayExerciseConfig) => {
    if (!configExercise) return;
    setConfigError(null);

    const sets = Number(updatedConfig.prescribedSets);
    if (!Number.isInteger(sets) || sets < 1 || sets > 20) {
      setConfigError('Prescribed working sets must be a whole number between 1 and 20.');
      return;
    }
    const repsStr = (updatedConfig.prescribedReps || '').trim();
    if (!repsStr) {
      setConfigError('Enter a target rep range or target (e.g. 6-8 or 10).');
      return;
    }
    const restSec = Number(updatedConfig.restIntervalSec ?? 180);
    if (!Number.isFinite(restSec) || restSec < 0 || restSec > 900) {
      setConfigError('Rest interval must be between 0 and 900 seconds.');
      return;
    }
    const tempoStr = (updatedConfig.tempo || '').trim();
    if (!/^\d{1,2}-\d{1,2}-\d{1,2}(-\d{1,2})?$/.test(tempoStr)) {
      setConfigError('Tempo must follow 3- or 4-part cadence notation (e.g. 4-0-2-0 or 4-2-4).');
      return;
    }
    if (
      updatedConfig.prescribedWeight !== undefined &&
      (!Number.isFinite(updatedConfig.prescribedWeight) || updatedConfig.prescribedWeight < 0)
    ) {
      setConfigError('Prescribed weight cannot be negative.');
      return;
    }

    const { dayIndex, exerciseIndex } = configExercise;
    const day = builderDays[dayIndex];
    if (!day) return;

    const configs = day.recommendedExerciseIds.map((id, idx) =>
      cloneExerciseConfig(day.exerciseConfigs?.[idx], id, false)
    );
    configs[exerciseIndex] = cloneExerciseConfig(
      {
        ...updatedConfig,
        prescribedSets: sets,
        prescribedReps: repsStr,
        restIntervalSec: Math.round(restSec),
        tempo: tempoStr,
        prescribedWeight:
          updatedConfig.prescribedWeight && updatedConfig.prescribedWeight > 0
            ? updatedConfig.prescribedWeight
            : undefined,
      },
      configExercise.exerciseId,
      false
    );

    const updatedDays = [...builderDays];
    updatedDays[dayIndex] = { ...day, exerciseConfigs: configs };
    setBuilderDays(updatedDays);
    setConfigError(null);
    setConfigExercise(null);
  };

  // Group splits for display: show user's actually active programme first
  const customSplits = allSplits.filter((s) => s.isCustom && s.id !== activeSplitProgram.id);
  const otherPresetSplits = PRESET_WORKOUT_SPLITS.filter((s) => s.id !== activeSplitProgram.id);

  // Filter logic
  const filterSplit = (s: WorkoutSplitProgram) => {
    if (categoryFilter !== 'all') {
      if (categoryFilter === 'custom' && !s.isCustom) return false;
      if (categoryFilter !== 'custom' && s.category !== categoryFilter) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = s.name.toLowerCase().includes(q) || s.shortName.toLowerCase().includes(q);
      const matchAuthor = s.authorOrOrigin.toLowerCase().includes(q);
      const matchEx = s.days.some((d) =>
        d.recommendedExerciseIds.some((id) => id.toLowerCase().includes(q))
      );
      return matchName || matchAuthor || matchEx;
    }
    return true;
  };

  // Render a split card
  const renderSplitCard = (split: WorkoutSplitProgram, isPrimary = false) => {
    const isActive = activeSplitProgram.id === split.id;
    const isExpanded = expandedSplitId === split.id;

    return (
      <div
        key={split.id}
        className={`rounded-2xl border transition-all mb-3 overflow-hidden shadow-sm ${
          isActive
            ? 'bg-surface border-gold ring-1 ring-gold/30'
            : isPrimary
            ? 'bg-surface border-gold/60'
            : 'bg-surface border-line hover:border-gold/60'
        }`}
      >
        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3 mb-2">
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                {isActive ? (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-ok-soft text-ok border border-ok-border font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Active
                  </span>
                ) : split.isCustom ? (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-info-soft text-info font-bold border border-info-border">
                    Custom
                  </span>
                ) : null}
              </div>

              <h3 className="font-display text-xl uppercase font-bold text-ink">
                {split.name}
              </h3>
              <p className="text-xs font-mono text-muted mt-0.5">
                {split.category.toUpperCase()} · {split.authorOrOrigin} · {split.days.length} Days
              </p>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              {split.isCustom ? (
                <>
                  <button
                    onClick={() => handleEditCustomSplit(split)}
                    className="p-2 rounded-xl bg-canvas hover:bg-linen text-gold-text border border-ctrl active:scale-95 transition-all"
                    title="Edit Custom Programme"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setConfirmDeleteSplit(split)}
                    className="p-2 rounded-xl bg-canvas hover:bg-danger-soft text-danger border border-ctrl active:scale-95 transition-all"
                    title="Delete Custom Programme"
                    aria-label={`Delete ${split.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <button
                  onClick={() => handleDuplicateSplit(split)}
                  className="p-2 rounded-xl bg-canvas hover:bg-info-soft text-info border border-ctrl active:scale-95 transition-all"
                  title="Customize Preset (Create Custom Copy)"
                >
                  <Copy className="w-4 h-4" />
                </button>
              )}

              {!isActive && (
                <button
                  onClick={() => setActiveSplitProgramId(split.id)}
                  className="px-3 py-1.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono text-xs font-bold shadow-sm active:scale-95 transition-all"
                >
                  Select
                </button>
              )}
            </div>
          </div>

          <p className="text-xs text-ink-2 font-sans leading-relaxed mb-3">
            {split.description}
          </p>

          <div className="flex items-center justify-between text-[11px] font-mono text-muted pt-2 border-t border-line">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-gold-text" />
              {split.recommendedFrequency}
            </span>

            <button
              onClick={() => setExpandedSplitId(isExpanded ? null : split.id)}
              className="text-gold-text hover:text-gold-deep flex items-center gap-1 active:scale-95 font-semibold"
            >
              <span>{isExpanded ? 'Hide Days' : 'View Days'}</span>
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Expanded Days Preview */}
        {isExpanded && (
          <div className="border-t border-line bg-canvas p-4 space-y-3">
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted font-semibold mb-2">
              Workout Days:
            </div>

            <div className="space-y-2">
              {split.days.map((day, dIdx) => (
                <div
                  key={day.id}
                  className="p-3.5 rounded-xl bg-surface border border-line space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-display uppercase font-bold text-sm text-ink">
                        Day {dIdx + 1}: {day.name}
                      </span>
                      <p className="text-[11px] text-muted font-mono mt-0.5">
                        {day.description}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-linen text-ink-2 font-medium">
                      {day.recommendedExerciseIds.length} Exercises
                    </span>
                  </div>

                  {/* Exercise Chips */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {day.recommendedExerciseIds.map((exId, exIdx) => {
                      const def = allExercises.find((e) => e.id === exId);
                      const config = day.exerciseConfigs?.[exIdx];
                      return (
                        <span
                          key={config?.exerciseEntryId || `${exId}-${exIdx}`}
                          className="px-2.5 py-1 rounded-lg bg-canvas border border-ctrl text-ink text-[10px] font-mono flex items-center gap-1.5"
                        >
                          <Dumbbell className="w-3 h-3 text-gold-text" />
                          <span>{def ? def.name : exId}</span>
                          {config && (
                            <span className="text-gold-text font-bold">
                              ({config.prescribedSets || 1} set • {config.prescribedReps || '6-8'}
                              {config.prescribedWeight ? ` @ ${config.prescribedWeight}${profile.unit}` : ''})
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-5 pb-32 max-w-xl mx-auto w-full">
      {/* Top Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-line mb-4 gap-2">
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
              Training Splits
            </h1>
            <span className="text-xs font-sans text-muted block truncate">
              Programmes, schedules &amp; custom routines
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleStartCreateCustom}
          className="min-h-[44px] px-3.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-sm active:scale-95 transition-all shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[3] text-cta-accent" />
          <span>New Split</span>
        </button>
      </header>

      {/* Search & Category Filter */}
      <div className="space-y-3 mb-6">
        <div className="relative">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search programs, authors, or exercises..."
            className="w-full pl-9 pr-4 py-2.5 rounded-2xl bg-surface border border-ctrl text-xs font-mono text-ink placeholder:text-faint focus:outline-none focus:border-gold"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {(['all', 'hit', 'custom', 'hypertrophy', 'bodybuilding', 'powerbuilding', 'fullbody'] as CategoryFilter[]).map(
            (cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-mono whitespace-nowrap border transition-all ${
                  categoryFilter === cat
                    ? 'bg-cta text-cta-ink border-cta font-bold'
                    : 'bg-surface text-ink-2 border-ctrl hover:border-gold'
                }`}
              >
                {cat.toUpperCase()}
              </button>
            )
          )}
        </div>
      </div>

      {/* SECTION 1: CURRENTLY ACTIVE PROGRAMME */}
      <section className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-gold-text font-bold flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-gold" />
            Active Programme
          </span>
          <span className="text-[10px] font-mono text-muted truncate max-w-[180px]">
            {activeSplitProgram.shortName}
          </span>
        </div>
        {renderSplitCard(activeSplitProgram, true)}
      </section>

      {/* SECTION 2: CUSTOM SPLITS */}
      {customSplits.length > 0 && (
        <section className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-info font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Custom Programmes ({customSplits.length})
            </span>
          </div>
          {customSplits.filter(filterSplit).map((s) => renderSplitCard(s))}
        </section>
      )}

      {/* SECTION 3: PRESET CATALOG PROGRAMMES */}
      <section className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-ink-2 font-bold flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-gold-text" />
            Preset Programmes ({otherPresetSplits.length})
          </span>
        </div>
        {otherPresetSplits.filter(filterSplit).map((s) => renderSplitCard(s))}
      </section>

      {/* SECTION 4: ADVANCED SBD WAVE CONFIGURATION (COLLAPSED BY DEFAULT) */}
      <section className="mb-6 bg-surface border border-line rounded-2xl overflow-hidden shadow-sm">
        <button
          type="button"
          onClick={() => setShowSbdConfig((v) => !v)}
          className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 text-left hover:bg-canvas/60 transition-colors"
        >
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-gold-text block">
              Advanced: SBD Wave Configuration
            </span>
            <span className="text-[11px] font-sans text-muted block">
              {sbdState.programme.enabled ? 'SBD Wave enabled' : 'Optional powerbuilding wave settings'}
            </span>
          </div>
          {showSbdConfig ? (
            <ChevronUp className="w-4 h-4 text-muted shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted shrink-0" />
          )}
        </button>

        {showSbdConfig && (
          <div className="p-3 pt-0 border-t border-line">
            <SBDSplitConfigPanel />
          </div>
        )}
      </section>

      {/* CUSTOM SPLIT BUILDER FULL-FEATURED BOTTOM SHEET */}
      {isBuilderOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex flex-col justify-end transition-opacity duration-200 animate-in fade-in"
          onClick={() => setIsBuilderOpen(false)}
        >
          <div
            className="w-full max-w-xl mx-auto bg-canvas border-t border-line rounded-t-3xl p-5 shadow-2xl overflow-y-auto max-h-[92vh] no-scrollbar animate-in slide-in-from-bottom duration-250 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Grab Handle */}
            <div className="w-12 h-1 bg-ctrl rounded-full mx-auto" />

            {/* Builder Header */}
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="font-display text-xl uppercase font-bold text-ink">
                  {editingSplit ? 'Edit Custom Split' : 'New Training Split'}
                </h3>
                <p className="text-xs font-mono text-muted">
                  Configure training days, exercises, reps, sets &amp; tempo
                </p>
              </div>
              <button
                onClick={() => setIsBuilderOpen(false)}
                className="p-2 rounded-xl text-ink-2 hover:text-ink bg-surface border border-ctrl active:scale-95 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Builder Step Indicator (Step 1..4) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-gold-text font-bold uppercase tracking-wider">
                  Step {builderStep} of 4
                </span>
                <span className="text-muted">
                  {builderStep === 1
                    ? 'Programme Basics'
                    : builderStep === 2
                    ? 'Training Days'
                    : builderStep === 3
                    ? 'Exercises & Prescriptions'
                    : 'Review & Save'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {([
                  { step: 1 as const, label: '1. Basics' },
                  { step: 2 as const, label: '2. Days' },
                  { step: 3 as const, label: '3. Exercises' },
                  { step: 4 as const, label: '4. Review' },
                ]).map((item) => (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => {
                      setBuilderError(null);
                      if (item.step < builderStep) {
                        setBuilderStep(item.step);
                      } else if (item.step === builderStep + 1 && validateBuilderStep(builderStep)) {
                        setBuilderStep(item.step);
                      }
                    }}
                    className={`py-2 px-1.5 rounded-xl text-[10px] font-mono font-semibold border transition-all truncate ${
                      builderStep === item.step
                        ? 'bg-cta text-cta-ink border-cta font-bold'
                        : item.step < builderStep
                        ? 'bg-surface text-gold-text border-gold/40'
                        : 'bg-surface text-muted border-line'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* STEP 1: PROGRAMME BASICS */}
            {builderStep === 1 && (
              <div className="space-y-4 text-xs font-mono">
                <div className="space-y-1">
                  <label className="text-ink-2 font-semibold block">PROGRAMME NAME</label>
                  <input
                    type="text"
                    value={builderName}
                    onChange={(e) => setBuilderName(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-surface border border-ctrl text-ink placeholder:text-faint font-sans focus:border-gold focus:outline-none"
                    placeholder="e.g. 3-Way Heavy Duty Torso/Limbs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-ink-2 font-semibold block">CATEGORY</label>
                  <select
                    value={builderCategory}
                    onChange={(e) => setBuilderCategory(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl bg-surface border border-ctrl text-ink focus:border-gold focus:outline-none"
                  >
                    <option value="custom">Custom</option>
                    <option value="hit">HIT (Heavy Duty)</option>
                    <option value="hypertrophy">Hypertrophy</option>
                    <option value="bodybuilding">Bodybuilding</option>
                    <option value="powerbuilding">Powerbuilding</option>
                    <option value="fullbody">Full Body</option>
                  </select>
                </div>

                {/* Advanced Settings Disclosure */}
                <div className="rounded-2xl bg-surface border border-line overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedBuilderFields((v) => !v)}
                    className="w-full flex items-center justify-between px-3.5 py-3 text-left"
                  >
                    <div>
                      <span className="text-[11px] font-mono font-bold text-ink uppercase block">
                        Advanced Settings
                      </span>
                      <span className="text-[10px] font-sans text-muted block">
                        Short label, author, description, rationale &amp; cadence notes
                      </span>
                    </div>
                    {showAdvancedBuilderFields ? (
                      <ChevronUp className="w-4 h-4 text-muted shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-muted shrink-0" />
                    )}
                  </button>

                  {showAdvancedBuilderFields && (
                    <div className="p-3.5 pt-3 border-t border-line space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-ink-2 font-semibold block">SHORT LABEL</label>
                          <input
                            type="text"
                            value={builderShortName}
                            onChange={(e) => setBuilderShortName(e.target.value)}
                            className="w-full p-2 rounded-xl bg-canvas border border-ctrl text-ink placeholder:text-faint focus:border-gold focus:outline-none"
                            placeholder="e.g. HD Custom"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-ink-2 font-semibold block">AUTHOR / ORIGIN</label>
                          <input
                            type="text"
                            value={builderAuthor}
                            onChange={(e) => setBuilderAuthor(e.target.value)}
                            className="w-full p-2 rounded-xl bg-canvas border border-ctrl text-ink placeholder:text-faint focus:border-gold focus:outline-none"
                            placeholder="e.g. Self-Coached"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-ink-2 font-semibold block">DESCRIPTION &amp; PHILOSOPHY</label>
                        <textarea
                          value={builderDesc}
                          onChange={(e) => setBuilderDesc(e.target.value)}
                          rows={2}
                          className="w-full p-2 rounded-xl bg-canvas border border-ctrl text-ink placeholder:text-faint font-sans focus:border-gold focus:outline-none"
                          placeholder="Programme goal and biomechanical principles..."
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-ink-2 font-semibold block">SCIENTIFIC RATIONALE</label>
                        <input
                          type="text"
                          value={builderRationale}
                          onChange={(e) => setBuilderRationale(e.target.value)}
                          className="w-full p-2 rounded-xl bg-canvas border border-ctrl text-ink placeholder:text-faint font-sans focus:border-gold focus:outline-none"
                          placeholder="Optional rationale note"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-ink-2 font-semibold block">RECOMMENDED FREQUENCY</label>
                        <input
                          type="text"
                          value={builderFrequency}
                          onChange={(e) => setBuilderFrequency(e.target.value)}
                          className="w-full p-2 rounded-xl bg-canvas border border-ctrl text-ink placeholder:text-faint focus:border-gold focus:outline-none"
                          placeholder="e.g. Every 4 to 7 days"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 2: TRAINING DAYS */}
            {builderStep === 2 && (
              <div className="space-y-3 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-ink uppercase tracking-wider text-xs">
                    Training Days Rotation ({builderDays.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddDayToBuilder}
                    className="px-3 py-1.5 rounded-xl bg-surface hover:bg-linen border border-ctrl text-gold-text font-bold text-[11px] flex items-center gap-1 active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Training Day
                  </button>
                </div>

                {/* Day Selector Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {builderDays.map((d, idx) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setActiveBuilderDayIndex(idx)}
                      className={`px-3 py-2 rounded-xl text-xs font-mono font-semibold whitespace-nowrap border transition-all ${
                        activeBuilderDayIndex === idx
                          ? 'bg-cta text-cta-ink border-cta font-bold'
                          : 'bg-surface text-ink-2 border-ctrl hover:border-gold'
                      }`}
                    >
                      Day {idx + 1}: {d.shortName || d.name || `Day ${idx + 1}`}
                    </button>
                  ))}
                </div>

                {activeDay && (
                  <div className="p-4 rounded-2xl bg-surface border border-line shadow-sm space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-line">
                      <span className="text-xs font-bold text-gold-text">
                        Day {activeBuilderDayIndex + 1} Setup
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveDay(activeBuilderDayIndex, 'up')}
                          disabled={activeBuilderDayIndex === 0}
                          className="p-1.5 rounded-lg bg-canvas hover:bg-linen border border-ctrl disabled:opacity-30 text-ink-2"
                          title="Move Day Earlier"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveDay(activeBuilderDayIndex, 'down')}
                          disabled={activeBuilderDayIndex === builderDays.length - 1}
                          className="p-1.5 rounded-lg bg-canvas hover:bg-linen border border-ctrl disabled:opacity-30 text-ink-2"
                          title="Move Day Later"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        {builderDays.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveDayFromBuilder(activeDay.id)}
                            className="p-1.5 rounded-lg bg-canvas hover:bg-danger-soft border border-ctrl text-danger"
                            title="Delete Day"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="text-[10px] text-muted block mb-1 font-semibold">DAY NAME</label>
                        <input
                          type="text"
                          value={activeDay.name}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            setBuilderDays((prev) =>
                              prev.map((d, i) => (i === activeBuilderDayIndex ? { ...d, name: nextName } : d))
                            );
                          }}
                          className="w-full p-2.5 rounded-xl bg-canvas border border-ctrl text-ink text-xs"
                          placeholder="e.g. Day 1 - Chest & Back"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-muted block mb-1 font-semibold">FOCUS MUSCLES</label>
                        <input
                          type="text"
                          value={activeDay.description}
                          onChange={(e) => {
                            const nextDesc = e.target.value;
                            setBuilderDays((prev) =>
                              prev.map((d, i) =>
                                i === activeBuilderDayIndex ? { ...d, description: nextDesc } : d
                              )
                            );
                          }}
                          className="w-full p-2.5 rounded-xl bg-canvas border border-ctrl text-ink text-xs"
                          placeholder="e.g. Clavicular chest and latissimus dorsi"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: EXERCISES & PRESCRIPTIONS */}
            {builderStep === 3 && (
              <div className="space-y-3 text-xs font-mono">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {builderDays.map((d, idx) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setActiveBuilderDayIndex(idx)}
                      className={`px-3 py-2 rounded-xl text-xs font-mono font-semibold whitespace-nowrap border transition-all ${
                        activeBuilderDayIndex === idx
                          ? 'bg-cta text-cta-ink border-cta font-bold'
                          : 'bg-surface text-ink-2 border-ctrl hover:border-gold'
                      }`}
                    >
                      Day {idx + 1}: {d.shortName || d.name || `Day ${idx + 1}`} ({d.recommendedExerciseIds.length})
                    </button>
                  ))}
                </div>

                {activeDay && (
                  <div className="p-4 rounded-2xl bg-surface border border-line shadow-sm space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-line">
                      <div>
                        <span className="text-xs font-bold text-ink block">{activeDay.name}</span>
                        <span className="text-[10px] text-muted">
                          {activeDay.recommendedExerciseIds.length} prescribed exercises
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenExercisePicker(activeBuilderDayIndex, null)}
                        className="px-3 py-1.5 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-[11px] font-bold text-gold-text flex items-center gap-1 active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add from Library
                      </button>
                    </div>

                    <div className="space-y-2">
                      {activeDay.recommendedExerciseIds.map((exId, exIdx) => {
                        const def = allExercises.find((e) => e.id === exId);
                        const config = activeDay.exerciseConfigs?.[exIdx] || {
                          exerciseId: exId,
                          prescribedSets: 1,
                          prescribedReps: '6-8',
                          tempo: '4-0-2-0',
                          restIntervalSec: 180,
                          intensityPercentage: 80,
                        };

                        return (
                          <div
                            key={config.exerciseEntryId || `${exId}-${exIdx}`}
                            className="p-3 rounded-xl bg-canvas border border-ctrl space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-5 h-5 rounded-md bg-surface border border-ctrl text-[10px] font-bold text-ink-2 flex items-center justify-center shrink-0">
                                  {exIdx + 1}
                                </span>
                                <span className="font-semibold text-ink text-xs truncate">
                                  {def ? def.name : exId}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleMoveExercise(activeBuilderDayIndex, exIdx, 'up')}
                                  disabled={exIdx === 0}
                                  className="p-1 text-ink-2 hover:text-ink disabled:opacity-20"
                                  title="Move Up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveExercise(activeBuilderDayIndex, exIdx, 'down')}
                                  disabled={exIdx === activeDay.recommendedExerciseIds.length - 1}
                                  className="p-1 text-ink-2 hover:text-ink disabled:opacity-20"
                                  title="Move Down"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateExercise(activeBuilderDayIndex, exIdx)}
                                  className="p-1 text-info hover:opacity-80"
                                  title="Duplicate Exercise"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfigError(null);
                                    setConfigExercise({
                                      dayIndex: activeBuilderDayIndex,
                                      exerciseIndex: exIdx,
                                      exerciseId: exId,
                                      config: cloneExerciseConfig(config, exId, false),
                                    });
                                  }}
                                  className="p-1 text-gold-text hover:text-gold-deep"
                                  title="Configure Sets, Reps & Tempo"
                                >
                                  <Settings2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveExercise(activeBuilderDayIndex, exIdx)}
                                  className="p-1 text-danger hover:opacity-80"
                                  title="Remove Exercise"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-muted pt-1 border-t border-line">
                              <span>
                                {config.prescribedSets || 1} set • {config.prescribedReps || '6-8'} reps
                              </span>
                              <span>Cadence: {config.tempo || '4-0-2-0'}</span>
                              <span className="text-gold-text font-bold">
                                {config.protocolConfig
                                  ? getProtocolDisplayName(config.protocolConfig.protocolId)
                                  : `${config.intensityPercentage || 80}% Intensity`}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* STEP 4: REVIEW & SAVE */}
            {builderStep === 4 && (
              <div className="space-y-3 font-mono text-xs">
                <div className="p-4 rounded-2xl bg-surface border border-line shadow-sm space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg uppercase font-bold text-gold-text">
                      {builderName || 'Unnamed Split'}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-linen border border-ctrl text-ink-2 shrink-0">
                      {builderFrequency}
                    </span>
                  </div>
                  <p className="text-xs text-ink-2 font-sans">{builderDesc}</p>
                </div>

                <div className="space-y-3">
                  {builderDays.map((d, dIdx) => (
                    <div key={d.id} className="p-4 rounded-2xl bg-surface border border-line shadow-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-display text-base font-bold text-ink uppercase">
                          Day {dIdx + 1}: {d.name}
                        </span>
                        <span className="text-[10px] text-muted">
                          {d.recommendedExerciseIds.length} Exercises
                        </span>
                      </div>
                      <p className="text-[11px] text-muted">{d.description}</p>

                      <div className="space-y-1.5 pt-1">
                        {d.recommendedExerciseIds.map((exId, exIdx) => {
                          const def = allExercises.find((e) => e.id === exId);
                          const cfg = d.exerciseConfigs?.[exIdx];
                          return (
                            <div
                              key={cfg?.exerciseEntryId || `${exId}-${exIdx}`}
                              className="p-2.5 rounded-xl bg-canvas border border-ctrl flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <Dumbbell className="w-3.5 h-3.5 text-gold-text" />
                                <span className="text-ink font-semibold">{def ? def.name : exId}</span>
                              </div>
                              <span className="text-[10px] font-mono text-gold-text font-semibold">
                                {cfg?.prescribedSets || 1} Set × {cfg?.prescribedReps || '6-8'} ({cfg?.tempo || '4-0-2-0'})
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {builderError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-danger-soft border border-danger-border text-danger text-xs font-mono font-semibold"
              >
                {builderError}
              </div>
            )}

            {/* Wizard Footer Actions */}
            <div className="flex items-center justify-between gap-3 pt-4 border-t border-line">
              {builderStep > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setBuilderError(null);
                    setBuilderStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : 1));
                  }}
                  className="px-4 py-2.5 rounded-xl bg-linen hover:bg-track text-ink border border-ctrl font-mono text-xs font-bold active:scale-95 transition-all"
                >
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setBuilderError(null);
                    setIsBuilderOpen(false);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-linen hover:bg-track text-ink-2 border border-ctrl font-mono text-xs font-bold active:scale-95 transition-all"
                >
                  Cancel
                </button>
              )}

              {builderStep < 4 ? (
                <button
                  type="button"
                  onClick={handleBuilderNext}
                  className="px-5 py-2.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-bold font-mono text-xs uppercase tracking-wider shadow-md active:scale-95 transition-all"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSaveCustomSplit}
                  className="px-5 py-2.5 rounded-xl bg-gold hover:bg-gold-hover text-gold-ink font-bold font-mono text-xs uppercase tracking-wider shadow-md active:scale-95 transition-all"
                >
                  Save Split
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EXERCISE PICKER MODAL */}
      {isExercisePickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex flex-col justify-end transition-opacity duration-200 animate-in fade-in"
          onClick={() => setIsExercisePickerOpen(false)}
        >
          <div
            className="w-full max-w-xl mx-auto bg-canvas border-t border-line rounded-t-3xl p-5 shadow-2xl overflow-y-auto max-h-[85vh] no-scrollbar animate-in slide-in-from-bottom duration-250 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h4 className="font-display text-lg uppercase font-bold text-ink">
                  {pickerReplaceExerciseIndex !== null ? 'Replace Exercise' : 'Add Exercise to Routine'}
                </h4>
                <p className="text-xs font-mono text-muted">
                  Select movement from 130+ Heavy Duty catalogue
                </p>
              </div>
              <button
                onClick={() => setIsExercisePickerOpen(false)}
                className="p-2 rounded-xl text-ink-2 hover:text-ink bg-linen border border-ctrl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pickerSearchQuery}
                onChange={(e) => setPickerSearchQuery(e.target.value)}
                placeholder="Search exercise by name or muscle..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface border border-ctrl text-xs font-mono text-ink placeholder-faint focus:outline-none focus:border-gold"
              />
            </div>

            {/* Category filter */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {['all', 'chest', 'back', 'legs', 'shoulders', 'arms', 'core'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setPickerCategoryFilter(cat)}
                  className={`px-3 py-1 rounded-lg text-[10px] font-mono border uppercase transition-colors ${
                    pickerCategoryFilter === cat
                      ? 'bg-cta text-cta-ink border-cta font-bold'
                      : 'bg-surface text-muted border-line hover:text-ink'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Exercise List */}
            <div className="space-y-1.5 max-h-[50vh] overflow-y-auto no-scrollbar pt-1">
              {allExercises.filter((ex) => {
                if (pickerCategoryFilter !== 'all' && ex.category !== pickerCategoryFilter) return false;
                if (pickerSearchQuery.trim()) {
                  const q = pickerSearchQuery.toLowerCase();
                  return (
                    ex.name.toLowerCase().includes(q) ||
                    ex.category.toLowerCase().includes(q) ||
                    ex.equipment?.toLowerCase().includes(q)
                  );
                }
                return true;
              }).map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => handleSelectExerciseFromPicker(ex.id)}
                  className="w-full p-3 rounded-xl bg-surface border border-line hover:border-gold shadow-sm active:scale-[0.99] transition-all text-left flex items-center justify-between group"
                >
                  <div>
                    <span className="font-semibold text-xs text-ink group-hover:text-gold-text transition-colors block">
                      {ex.name}
                    </span>
                    <span className="text-[10px] font-mono text-muted">
                      {ex.category.toUpperCase()} • {ex.equipment || 'Machine'} • Multiplier: {Math.round(ex.relativeLoadRatio * 100)}%
                    </span>
                  </div>
                  <Plus className="w-4 h-4 text-gold-text opacity-70 group-hover:opacity-100" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* EXERCISE CONFIGURATION SHEET */}
      {configExercise && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex flex-col justify-end transition-opacity duration-200 animate-in fade-in"
          onClick={() => setConfigExercise(null)}
        >
          <div
            className="w-full max-w-xl mx-auto bg-canvas border-t border-line rounded-t-3xl p-5 shadow-2xl overflow-y-auto max-h-[90vh] no-scrollbar animate-in slide-in-from-bottom duration-250 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h4 className="font-display text-lg uppercase font-bold text-ink">
                  Exercise Settings
                </h4>
                <p className="text-xs font-mono text-muted">
                  {allExercises.find((e) => e.id === configExercise.exerciseId)?.name || configExercise.exerciseId}
                </p>
              </div>
              <button
                onClick={() => setConfigExercise(null)}
                className="p-2 rounded-xl text-ink-2 hover:text-ink bg-linen border border-ctrl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="grid grid-cols-2 gap-3">
                {/* Prescribed Sets */}
                <div>
                  <label className="text-muted font-bold block mb-1">PRESCRIBED WORKING SETS (1–20)</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={configExercise.config.prescribedSets ?? 1}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setConfigExercise({
                        ...configExercise,
                        config: {
                          ...configExercise.config,
                          prescribedSets: Number.isNaN(val) ? 0 : val,
                        },
                      });
                    }}
                    className="w-full p-2.5 rounded-xl bg-surface border border-ctrl text-ink focus:outline-none focus:border-gold"
                  />
                </div>

                {/* Prescribed Reps */}
                <div>
                  <label className="text-muted font-bold block mb-1">PRESCRIBED REPETITIONS</label>
                  <input
                    type="text"
                    value={configExercise.config.prescribedReps ?? ''}
                    onChange={(e) =>
                      setConfigExercise({
                        ...configExercise,
                        config: { ...configExercise.config, prescribedReps: e.target.value },
                      })
                    }
                    placeholder="e.g. 6-8 or 8-10"
                    className="w-full p-2.5 rounded-xl bg-surface border border-ctrl text-ink focus:outline-none focus:border-gold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Rest Intervals */}
                <div>
                  <label className="text-muted font-bold block mb-1">REST INTERVAL (SEC)</label>
                  <input
                    type="number"
                    min="0"
                    max="900"
                    step="15"
                    value={configExercise.config.restIntervalSec ?? 180}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setConfigExercise({
                        ...configExercise,
                        config: {
                          ...configExercise.config,
                          restIntervalSec: Number.isNaN(val) ? 0 : val,
                        },
                      });
                    }}
                    className="w-full p-2.5 rounded-xl bg-surface border border-ctrl text-ink focus:outline-none focus:border-gold"
                  />
                </div>

                {/* Tempo */}
                <div>
                  <label className="text-muted font-bold block mb-1">CADENCE / TEMPO</label>
                  <input
                    type="text"
                    value={configExercise.config.tempo ?? ''}
                    onChange={(e) =>
                      setConfigExercise({
                        ...configExercise,
                        config: { ...configExercise.config, tempo: e.target.value },
                      })
                    }
                    placeholder="4-0-2-0"
                    className="w-full p-2.5 rounded-xl bg-surface border border-ctrl text-ink focus:outline-none focus:border-gold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Optional Prescribed Weight */}
                <div>
                  <label className="text-muted font-bold block mb-1">
                    PRESCRIBED LOAD ({profile.unit.toUpperCase()}, OPTIONAL)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={configExercise.config.prescribedWeight ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      setConfigExercise({
                        ...configExercise,
                        config: {
                          ...configExercise.config,
                          prescribedWeight: raw === '' ? undefined : parseFloat(raw),
                        },
                      });
                    }}
                    placeholder="Auto from 1RM / history"
                    className="w-full p-2.5 rounded-xl bg-surface border border-ctrl text-ink placeholder-faint focus:outline-none focus:border-gold"
                  />
                </div>

                {/* Set Type */}
                <div>
                  <label className="text-muted font-bold block mb-1">SET TYPE</label>
                  <select
                    value={configExercise.config.setType || 'failure'}
                    onChange={(e) =>
                      setConfigExercise({
                        ...configExercise,
                        config: {
                          ...configExercise.config,
                          setType: e.target.value as SetType,
                        },
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-surface border border-ctrl text-ink focus:outline-none focus:border-gold"
                  >
                    <option value="failure">All-Out Failure</option>
                    <option value="working">Working Set</option>
                    <option value="cluster">Cluster Protocol</option>
                    <option value="dropset">Drop Set</option>
                    <option value="partial">Partial / Lengthened</option>
                    <option value="warmup">Warmup</option>
                  </select>
                </div>
              </div>

              {/* Progression Rule */}
              <div>
                <label className="text-muted font-bold block mb-1">PROGRESSION RULE</label>
                <select
                  value={configExercise.config.progressionRule || 'double_progression'}
                  onChange={(e) =>
                    setConfigExercise({
                      ...configExercise,
                      config: {
                        ...configExercise.config,
                        progressionRule: e.target.value as ProgressionRuleType,
                      },
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-surface border border-ctrl text-ink focus:outline-none focus:border-gold"
                >
                  <option value="double_progression">Double Progression (Reps then Weight)</option>
                  <option value="linear_load">Linear Load (+2.5 / +5)</option>
                  <option value="rpe_autoregulated">RPE / RIR Autoregulated</option>
                  <option value="maintaining">Maintenance</option>
                  <option value="manual">Manual Selection</option>
                </select>
              </div>

              {/* Intensity Percentage */}
              <div>
                <label className="text-muted font-bold block mb-1">TRAINING INTENSITY (% OF 1RM)</label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="50"
                    max="100"
                    step="5"
                    value={configExercise.config.intensityPercentage || 80}
                    onChange={(e) =>
                      setConfigExercise({
                        ...configExercise,
                        config: { ...configExercise.config, intensityPercentage: parseInt(e.target.value, 10) || 80 },
                      })
                    }
                    className="flex-1 accent-gold"
                  />
                  <span className="font-bold text-gold-text w-12 text-right">
                    {configExercise.config.intensityPercentage || 80}%
                  </span>
                </div>
              </div>

              {/* Personal Notes */}
              <div>
                <label className="text-muted font-bold block mb-1">PERSONAL EXERCISE NOTES</label>
                <textarea
                  value={configExercise.config.notes || ''}
                  onChange={(e) =>
                    setConfigExercise({
                      ...configExercise,
                      config: { ...configExercise.config, notes: e.target.value },
                    })
                  }
                  rows={2}
                  placeholder="e.g. Set seat height to pin 4, focus on peak contraction..."
                  className="w-full p-2.5 rounded-xl bg-surface border border-ctrl text-ink placeholder-faint font-sans focus:outline-none focus:border-gold"
                />
              </div>

              {/* Optional Cluster Protocol Override (Custom Splits Only) */}
              <div className="p-3 rounded-xl bg-surface border border-ctrl space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="text-muted font-bold block">
                      CLUSTER PROTOCOL OVERRIDE (OPTIONAL)
                    </label>
                    <span className="text-[11px] text-ink">
                      {configExercise.config.protocolConfig
                        ? configExercise.config.protocolConfig.customName ||
                          getProtocolDisplayName(configExercise.config.protocolConfig.protocolId)
                        : 'Default Heavy Duty (1 working set to failure)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfigProtocolModalOpen(true)}
                      className="px-2.5 py-1.5 rounded-lg bg-linen hover:bg-track border border-ctrl text-gold-text font-bold"
                    >
                      {configExercise.config.protocolConfig ? 'Edit' : 'Attach'}
                    </button>
                    {configExercise.config.protocolConfig && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfigExercise({
                            ...configExercise,
                            config: { ...configExercise.config, protocolConfig: undefined },
                          })
                        }
                        className="px-2 py-1.5 rounded-lg bg-danger-soft text-danger border border-danger/30 font-bold"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {configError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-danger-soft border border-danger-border text-danger text-xs font-mono font-semibold"
                >
                  {configError}
                </div>
              )}

              {/* Save Button */}
              <button
                onClick={() => handleSaveExerciseConfig(configExercise.config)}
                className="w-full py-3 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-bold font-mono text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all mt-4"
              >
                <Check className="w-4 h-4 text-cta-accent" />
                Apply Configuration
              </button>
            </div>
          </div>
        </div>
      )}

      {configExercise && (
        <ProtocolLibraryModal
          isOpen={configProtocolModalOpen}
          onClose={() => setConfigProtocolModalOpen(false)}
          initialProtocolId={configExercise.config.protocolConfig?.protocolId || 'double_cluster'}
          initialConfig={configExercise.config.protocolConfig}
          referenceMax={
            resolveExerciseWorkingWeight({
              exercise: allExercises.find((e) => e.id === configExercise.exerciseId),
              exerciseId: configExercise.exerciseId,
              exerciseEntryId: configExercise.config.exerciseEntryId,
              prescription: configExercise.config,
              profile,
              customRatios: customExerciseRatios,
              sessions,
            }).weight
          }
          unit={profile.unit}
          increment={profile.unit === 'lbs' ? 5 : 2.5}
          exercise={allExercises.find((e) => e.id === configExercise.exerciseId)}
          allExercises={allExercises}
          savedCustomProtocols={sbdState.savedCustomProtocols}
          onSaveCustomProtocol={saveCustomProtocol}
          onDeleteCustomProtocol={deleteCustomProtocol}
          onSelectProtocol={(chosenConfig) => {
            setConfigExercise({
              ...configExercise,
              config: {
                ...configExercise.config,
                protocolConfig: JSON.parse(JSON.stringify(chosenConfig)),
              },
            });
          }}
        />
      )}

      {/* Delete Custom Programme Confirmation Modal */}
      {confirmDeleteSplit && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setConfirmDeleteSplit(null)}
        >
          <div
            className="bg-surface border border-line rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4 text-ink"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-danger font-bold block mb-1">
                Delete Custom Programme
              </span>
              <h3 className="font-display text-xl uppercase font-bold text-ink">
                {confirmDeleteSplit.name}
              </h3>
              <p className="text-xs text-ink-2 font-sans mt-2 leading-relaxed">
                This will permanently remove this custom split programme and its custom day templates. Your past workout history will remain intact.
              </p>
              {activeSplitProgram.id === confirmDeleteSplit.id && (
                <div className="mt-3 p-3 rounded-xl bg-warn-soft border border-warn-border text-warn text-xs font-sans font-medium">
                  This is currently your active programme. Deleting it will automatically switch your active split back to Mike Mentzer Heavy Duty (Day 1).
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteSplit(null)}
                className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-linen hover:bg-track border border-ctrl text-ink font-mono text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const idToDelete = confirmDeleteSplit.id;
                  deleteCustomSplitProgram(idToDelete);
                  setConfirmDeleteSplit(null);
                  if (expandedSplitId === idToDelete) {
                    setExpandedSplitId(null);
                  }
                }}
                className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-danger-solid hover:opacity-90 text-white font-mono text-xs font-bold"
              >
                Delete Programme
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
