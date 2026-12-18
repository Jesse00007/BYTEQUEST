import {
  AdjustmentReason,
  AutoregulationEvent,
  CATConfig,
  CATSetRecord,
  ClusterRepRecord,
  ExerciseDefinition,
  FourWeekCycle,
  HCSConfig,
  MovementQualityRating,
  ReferenceHistoryEntry,
  ReferenceMaxSource,
  ReloadConfig,
  SBDLiftConfig,
  SBDLiftKey,
  SBDPresetId,
  SBDProgramme,
  SBDProtocolType,
  SBDSessionBlockRecord,
  SBDState,
  SBDTimerMode,
  SBDTimerState,
  SBDTrainingPhase,
  SBDWeekLiftPrescription,
  SBDWeekNumber,
  SplitDayDefinition,
  StrengthAccumulationConfig,
  StrengthAssessment,
  UserProfile,
  WeightUnit,
  WorkoutSession,
} from '../types';

export const SBD_TIMER_STORAGE_KEY = 'praxis_sbd_timer_v1';

export const SBD_LIFT_LABELS: Record<SBDLiftKey, string> = {
  squat: 'Squat',
  bench: 'Bench Press',
  deadlift: 'Deadlift',
};

export const SBD_DEFAULT_EXERCISE_ID: Record<SBDLiftKey, string> = {
  squat: 'squat',
  bench: 'bench-press',
  deadlift: 'deadlift',
};

export const SBD_VARIATION_OPTIONS: Record<SBDLiftKey, string[]> = {
  squat: ['squat', 'front-squat', 'safety-bar-squat', 'belt-squat', 'hack-squat', 'pendulum-squat'],
  bench: ['bench-press', 'sm-incline-bench', 'incline-barbell-bench', 'decline-barbell-bench', 'close-grip-bench', 'sm-reverse-grip-bench'],
  deadlift: ['deadlift', 'conventional-deadlift', 'sumo-deadlift', 'stiff-leg-deadlift', 'rdl'],
};

export const SBD_PHASE_BY_WEEK: Record<SBDWeekNumber, SBDTrainingPhase> = {
  1: 'Heavy Cluster Accumulation',
  2: 'Higher-Intensity Heavy Clusters',
  3: 'Peak Loading',
  4: 'Reload & Fatigue Reduction',
};

export const SBD_PRESET_META: Array<{
  id: SBDPresetId;
  name: string;
  summary: string;
}> = [
  {
    id: 'heavy_cluster_cat',
    name: 'Heavy Cluster + CAT',
    summary: 'Flagship 85–90% extended singles followed by submaximal speed-strength CAT work.',
  },
  {
    id: 'heavy_cluster_focus',
    name: 'Heavy Cluster Focus',
    summary: '85–90% extended cluster singles only, minimizing secondary fatigue.',
  },
  {
    id: 'strength_accumulation',
    name: 'Strength Accumulation',
    summary: 'Structured mini-clusters (e.g. 2+1 @ 75–82.5%) for higher force-volume accumulation.',
  },
  {
    id: 'cat_focus',
    name: 'CAT Focus',
    summary: 'Explosive Compensatory Acceleration sets (60–70% 1RM) prioritising bar speed.',
  },
  {
    id: 'reload',
    name: 'Reload',
    summary: 'Fatigue-reduction straight sets (65–75% S/B, 60–70% D) with CAT omitted.',
  },
  {
    id: 'custom',
    name: 'Custom Configuration',
    summary: 'User-defined percentages, rest intervals, cluster patterns, and weekly progression.',
  },
];

export const ADJUSTMENT_REASONS: AdjustmentReason[] = [
  'Insufficient strength',
  'Technical breakdown',
  'Loss of positioning',
  'Equipment or setup issue',
  'Pain or discomfort',
  'Other',
];

export const MOVEMENT_QUALITY_OPTIONS: Array<{
  value: MovementQualityRating;
  label: string;
  description: string;
  recommendStop: boolean;
}> = [
  {
    value: 'fast_consistent',
    label: 'Fast and consistent',
    description: 'Crisp concentric intent and stable bar path across all reps.',
    recommendStop: false,
  },
  {
    value: 'slightly_slower',
    label: 'Slightly slower than previous set',
    description: 'Minor speed drop while maintaining crisp technical mechanics.',
    recommendStop: false,
  },
  {
    value: 'significant_speed_drop',
    label: 'Significant speed deterioration',
    description: 'Explosive velocity has dropped noticeably; stop CAT to preserve adaptation.',
    recommendStop: true,
  },
  {
    value: 'technique_deterioration',
    label: 'Technique deterioration',
    description: 'Form deviation or loss of position; terminate CAT immediately.',
    recommendStop: true,
  },
];

export const RPE_INTERPRETATION_GUIDE = [
  { range: '6–7', title: 'Relatively comfortable', guidance: 'Continue if technique is sound.' },
  { range: '7.5–8', title: 'Productive heavy work', guidance: 'Optimal heavy cluster stimulus. Continue as planned.' },
  { range: '8.5', title: 'Challenging', guidance: 'Avoid unnecessary additional loading.' },
  { range: '9', title: 'Very demanding', guidance: 'Consider stopping heavy work before form breaks down.' },
  { range: '9.5–10', title: 'Near-maximal or maximal', guidance: 'Stop routine progression and prioritise recovery.' },
];

export function sanitizeNumber(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val) || Number.isNaN(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function sanitizePercent(pct: number, fallback = 85): number {
  return Math.round(sanitizeNumber(pct, 30, 105, fallback) * 10) / 10;
}

export function sanitizeRestSec(sec: number, fallback = 30, maxSec = 600): number {
  return Math.round(sanitizeNumber(sec, 5, maxSec, fallback));
}

export function createDefaultReloadConfig(lift: SBDLiftKey): ReloadConfig {
  if (lift === 'deadlift') {
    return {
      enabled: true,
      useStraightSets: true,
      omitCatByDefault: true,
      targetPercent: 65,
      sets: 2,
      repsPerSet: 3,
      restSec: 180,
    };
  }
  return {
    enabled: true,
    useStraightSets: true,
    omitCatByDefault: true,
    targetPercent: 70,
    sets: 3,
    repsPerSet: 3,
    restSec: 150,
  };
}

export function createDefaultCATConfig(lift: SBDLiftKey, week: SBDWeekNumber, enabledByDefault = true): CATConfig {
  if (week === 4) {
    // Reload week removes CAT by default
    return {
      enabled: false,
      isHighVolumeBookPreset: false,
      targetPercent: lift === 'deadlift' ? 55 : 60,
      sets: lift === 'deadlift' ? 1 : 2,
      repsPerSet: lift === 'deadlift' ? 2 : 3,
      restSec: 75,
      velocityLossThresholdPercent: 12,
    };
  }
  if (lift === 'deadlift') {
    return {
      enabled: enabledByDefault,
      isHighVolumeBookPreset: false,
      targetPercent: week === 3 ? 55 : 57.5,
      sets: week === 3 ? 1 : 2,
      repsPerSet: 2,
      restSec: 90,
      velocityLossThresholdPercent: 12,
    };
  }
  if (lift === 'bench') {
    return {
      enabled: enabledByDefault,
      isHighVolumeBookPreset: false,
      targetPercent: week === 3 ? 62.5 : 65,
      sets: week === 3 ? 2 : 3,
      repsPerSet: 3,
      restSec: 75,
      velocityLossThresholdPercent: 12,
    };
  }
  // Squat
  return {
    enabled: enabledByDefault,
    isHighVolumeBookPreset: false,
    targetPercent: week === 3 ? 60 : 62.5,
    sets: week === 3 ? 2 : 3,
    repsPerSet: 3,
    restSec: 75,
    velocityLossThresholdPercent: 12,
  };
}

export function createDefaultStrengthAccumulationConfig(
  lift: SBDLiftKey,
  week: SBDWeekNumber,
  enabled = false
): StrengthAccumulationConfig {
  const pctByWeek: Record<SBDWeekNumber, number> = {
    1: 77.5,
    2: 80,
    3: 82.5,
    4: 65,
  };
  return {
    enabled,
    targetPercent: pctByWeek[week],
    clusterPattern: [2, 1], // 3 total reps per cluster (e.g. 2 reps -> 20s -> 1 rep)
    clusterCount: lift === 'deadlift' ? 3 : 4,
    intraRestSec: lift === 'deadlift' ? 25 : 20,
    interClusterRestSec: lift === 'deadlift' ? 180 : 150,
  };
}

export function createDefaultHCSConfig(lift: SBDLiftKey, week: SBDWeekNumber): HCSConfig {
  if (week === 4) {
    return {
      enabled: false,
      mode: 'extended_singles',
      targetPercent: 70,
      prescribedSingles: 3,
      clusterPattern: [1, 1],
      clusterCount: 1,
      intraRestSec: 30,
      interClusterRestSec: 120,
      interBlockRestSec: 180,
    };
  }

  if (lift === 'deadlift') {
    const pctMap: Record<1 | 2 | 3, number> = { 1: 85, 2: 87.5, 3: 90 };
    const singlesMap: Record<1 | 2 | 3, number> = { 1: 6, 2: 6, 3: 5 };
    const intraMap: Record<1 | 2 | 3, number> = { 1: 45, 2: 50, 3: 55 };
    return {
      enabled: true,
      mode: 'extended_singles',
      targetPercent: pctMap[week],
      prescribedSingles: singlesMap[week],
      clusterPattern: [1, 1],
      clusterCount: 3,
      intraRestSec: intraMap[week],
      interClusterRestSec: 150,
      interBlockRestSec: 270,
    };
  }

  if (lift === 'bench') {
    const pctMap: Record<1 | 2 | 3, number> = { 1: 85, 2: 88, 3: 90 };
    const singlesMap: Record<1 | 2 | 3, number> = { 1: 10, 2: 10, 3: 8 };
    const intraMap: Record<1 | 2 | 3, number> = { 1: 25, 2: 30, 3: 35 };
    return {
      enabled: true,
      mode: 'extended_singles',
      targetPercent: pctMap[week],
      prescribedSingles: singlesMap[week],
      clusterPattern: [1, 1],
      clusterCount: 4,
      intraRestSec: intraMap[week],
      interClusterRestSec: 120,
      interBlockRestSec: 210,
    };
  }

  // Squat
  const pctMap: Record<1 | 2 | 3, number> = { 1: 85, 2: 88, 3: 90 };
  const singlesMap: Record<1 | 2 | 3, number> = { 1: 10, 2: 10, 3: 8 };
  const intraMap: Record<1 | 2 | 3, number> = { 1: 30, 2: 35, 3: 40 };
  return {
    enabled: true,
    mode: 'extended_singles',
    targetPercent: pctMap[week],
    prescribedSingles: singlesMap[week],
    clusterPattern: [1, 1],
    clusterCount: 4,
    intraRestSec: intraMap[week],
    interClusterRestSec: 150,
    interBlockRestSec: 240,
  };
}

export function createDefaultWeeklyPrescriptions(
  lift: SBDLiftKey
): Record<SBDWeekNumber, SBDWeekLiftPrescription> {
  const weeks: SBDWeekNumber[] = [1, 2, 3, 4];
  const record = {} as Record<SBDWeekNumber, SBDWeekLiftPrescription>;
  for (const w of weeks) {
    record[w] = {
      weekNumber: w,
      phase: SBD_PHASE_BY_WEEK[w],
      protocol: w === 4 ? 'reload' : 'hcs',
      hcs: createDefaultHCSConfig(lift, w),
      strengthAccumulation: createDefaultStrengthAccumulationConfig(lift, w, false),
      cat: createDefaultCATConfig(lift, w, w !== 4),
      reload: {
        ...createDefaultReloadConfig(lift),
        enabled: w === 4,
      },
    };
  }
  return record;
}

export function createDefaultLiftConfig(
  lift: SBDLiftKey,
  profile: UserProfile
): SBDLiftConfig {
  const profileMax = profile.oneRepMax?.[lift];
  const initialMax = typeof profileMax === 'number' && profileMax > 0 ? profileMax : 0;
  return {
    lift,
    enabled: true,
    variationExerciseId: SBD_DEFAULT_EXERCISE_ID[lift],
    presetId: 'heavy_cluster_cat',
    protocol: 'hcs',
    hcsEnabled: true,
    catEnabled: true,
    useStrengthAccumulation: false,
    referenceMax: initialMax,
    referenceSource: 'tested_1rm',
    tested1RM: initialMax,
    estimated1RM: initialMax,
    rpeCeiling: 9,
    preferredAssessmentMode: 'submaximal',
    progressionIncrementPercent: 2.5,
    weeklyPrescriptions: createDefaultWeeklyPrescriptions(lift),
  };
}

export function cloneWeeklyPrescriptions(
  source: Record<SBDWeekNumber, SBDWeekLiftPrescription>
): Record<SBDWeekNumber, SBDWeekLiftPrescription> {
  return JSON.parse(JSON.stringify(source));
}

export function applyPresetToLiftConfig(
  current: SBDLiftConfig,
  presetId: SBDPresetId
): SBDLiftConfig {
  const lift = current.lift;
  const freshWeeks = createDefaultWeeklyPrescriptions(lift);

  if (presetId === 'custom') {
    return {
      ...current,
      presetId: 'custom',
      protocol: 'custom',
    };
  }

  if (presetId === 'heavy_cluster_focus') {
    ([1, 2, 3] as SBDWeekNumber[]).forEach((w) => {
      freshWeeks[w].protocol = 'hcs';
      freshWeeks[w].hcs.enabled = true;
      freshWeeks[w].strengthAccumulation.enabled = false;
      freshWeeks[w].cat.enabled = false;
      freshWeeks[w].reload.enabled = false;
    });
    return {
      ...current,
      presetId,
      protocol: 'hcs',
      hcsEnabled: true,
      catEnabled: false,
      useStrengthAccumulation: false,
      weeklyPrescriptions: freshWeeks,
    };
  }

  if (presetId === 'heavy_cluster_cat') {
    ([1, 2, 3] as SBDWeekNumber[]).forEach((w) => {
      freshWeeks[w].protocol = 'hcs';
      freshWeeks[w].hcs.enabled = true;
      freshWeeks[w].strengthAccumulation.enabled = false;
      freshWeeks[w].cat.enabled = true;
      freshWeeks[w].reload.enabled = false;
    });
    return {
      ...current,
      presetId,
      protocol: 'hcs',
      hcsEnabled: true,
      catEnabled: true,
      useStrengthAccumulation: false,
      weeklyPrescriptions: freshWeeks,
    };
  }

  if (presetId === 'strength_accumulation') {
    ([1, 2, 3] as SBDWeekNumber[]).forEach((w) => {
      freshWeeks[w].protocol = 'strength_accumulation';
      freshWeeks[w].hcs.enabled = false;
      freshWeeks[w].strengthAccumulation.enabled = true;
      freshWeeks[w].cat.enabled = false; // Do not silently combine full accum + full CAT unless user opts in
      freshWeeks[w].reload.enabled = false;
    });
    return {
      ...current,
      presetId,
      protocol: 'strength_accumulation',
      hcsEnabled: false,
      catEnabled: false,
      useStrengthAccumulation: true,
      weeklyPrescriptions: freshWeeks,
    };
  }

  if (presetId === 'cat_focus') {
    const pctMap: Record<1 | 2 | 3, number> = { 1: 65, 2: 67.5, 3: 70 };
    ([1, 2, 3] as const).forEach((w) => {
      freshWeeks[w].protocol = 'cat_only';
      freshWeeks[w].hcs.enabled = false;
      freshWeeks[w].strengthAccumulation.enabled = false;
      freshWeeks[w].cat = {
        ...freshWeeks[w].cat,
        enabled: true,
        isHighVolumeBookPreset: true,
        sets: 5,
        repsPerSet: 3,
        targetPercent: pctMap[w],
        restSec: 75,
      };
      freshWeeks[w].reload.enabled = false;
    });
    return {
      ...current,
      presetId,
      protocol: 'cat_only',
      hcsEnabled: false,
      catEnabled: true,
      useStrengthAccumulation: false,
      weeklyPrescriptions: freshWeeks,
    };
  }

  // 'reload'
  ([1, 2, 3, 4] as SBDWeekNumber[]).forEach((w) => {
    freshWeeks[w].protocol = 'reload';
    freshWeeks[w].hcs.enabled = false;
    freshWeeks[w].strengthAccumulation.enabled = false;
    freshWeeks[w].cat.enabled = false;
    freshWeeks[w].reload = {
      ...createDefaultReloadConfig(lift),
      enabled: true,
    };
  });
  return {
    ...current,
    presetId: 'reload',
    protocol: 'reload',
    hcsEnabled: false,
    catEnabled: false,
    useStrengthAccumulation: false,
    weeklyPrescriptions: freshWeeks,
  };
}

export function buildCycleFromProgramme(
  programme: SBDProgramme,
  cycleNumber: number
): FourWeekCycle {
  const nowIso = new Date().toISOString();
  const id = `cycle-${cycleNumber}-${Date.now()}`;
  const lifts: SBDLiftKey[] = ['squat', 'bench', 'deadlift'];
  const startingReferences = {} as Record<SBDLiftKey, any>;
  const weekSnapshots = {} as Record<SBDLiftKey, Record<SBDWeekNumber, SBDWeekLiftPrescription>>;

  for (const l of lifts) {
    const cfg = programme.lifts[l];
    const eff = getEffectiveReference(cfg);
    startingReferences[l] = {
      value: eff.referenceMax,
      source: eff.referenceSource,
      exerciseId: cfg.variationExerciseId,
      updatedAt: nowIso,
    };
    weekSnapshots[l] = cloneWeeklyPrescriptions(cfg.weeklyPrescriptions);
  }

  return {
    id,
    cycleNumber,
    startedAt: nowIso,
    status: 'in_progress',
    currentWeek: 1,
    completedWeeksByLift: {
      squat: [],
      bench: [],
      deadlift: [],
    },
    startingReferences,
    weekSnapshots,
    assessmentStatus: {
      squat: 'pending',
      bench: 'pending',
      deadlift: 'pending',
    },
  };
}

export function createInitialSBDState(profile: UserProfile): SBDState {
  const squatCfg = createDefaultLiftConfig('squat', profile);
  const benchCfg = createDefaultLiftConfig('bench', profile);
  const deadliftCfg = createDefaultLiftConfig('deadlift', profile);

  const cycleId = `cycle-1-${Date.now()}`;
  const programme: SBDProgramme = {
    enabled: true,
    cycleStatus: 'active',
    activeCycleId: cycleId,
    activeCycleNumber: 1,
    equipmentIncrementKg: 2.5,
    equipmentIncrementLbs: 5,
    splitDayLiftMap: {
      legs: ['squat'],
      'chest-back': ['bench'],
      'shoulders-arms': [], // Day 3 must remain unaffected by default
      'legs-back': ['deadlift'],
    },
    lifts: {
      squat: squatCfg,
      bench: benchCfg,
      deadlift: deadliftCfg,
    },
  };

  const activeCycle = buildCycleFromProgramme(programme, 1);
  programme.activeCycleId = activeCycle.id;

  const nowIso = new Date().toISOString();
  const referenceHistory: ReferenceHistoryEntry[] = (['squat', 'bench', 'deadlift'] as SBDLiftKey[])
    .filter((l) => programme.lifts[l].referenceMax > 0)
    .map((l) => ({
      id: `ref-init-${l}-${Date.now()}`,
      lift: l,
      exerciseId: programme.lifts[l].variationExerciseId,
      cycleNumber: 1,
      value: programme.lifts[l].referenceMax,
      source: programme.lifts[l].referenceSource,
      unit: profile.unit || 'kg',
      timestamp: nowIso,
      note: 'Initial SBD Cycle 1 baseline reference derived from user profile.',
    }));

  return {
    programme,
    activeCycle,
    cycleHistory: [],
    repRecords: [],
    catRecords: [],
    assessments: [],
    referenceHistory,
    autoregulationEvents: [],
    savedPresets: [],
    savedCustomProtocols: [],
    protocolRuns: [],
  };
}

export function migrateAndEnsureSBDData(
  existingSbd: SBDState | undefined,
  profile: UserProfile
): SBDState {
  if (!existingSbd || !existingSbd.programme || !existingSbd.activeCycle) {
    return createInitialSBDState(profile);
  }
  const fallback = createInitialSBDState(profile);
  const mergedProgramme: SBDProgramme = {
    ...fallback.programme,
    ...existingSbd.programme,
    splitDayLiftMap: {
      ...fallback.programme.splitDayLiftMap,
      ...(existingSbd.programme.splitDayLiftMap || {}),
    },
    lifts: {
      squat: { ...fallback.programme.lifts.squat, ...(existingSbd.programme.lifts?.squat || {}) },
      bench: { ...fallback.programme.lifts.bench, ...(existingSbd.programme.lifts?.bench || {}) },
      deadlift: { ...fallback.programme.lifts.deadlift, ...(existingSbd.programme.lifts?.deadlift || {}) },
    },
  };
  return {
    programme: mergedProgramme,
    activeCycle: {
      ...fallback.activeCycle,
      ...existingSbd.activeCycle,
    },
    cycleHistory: existingSbd.cycleHistory || [],
    repRecords: existingSbd.repRecords || [],
    catRecords: existingSbd.catRecords || [],
    assessments: existingSbd.assessments || [],
    referenceHistory: existingSbd.referenceHistory || fallback.referenceHistory,
    autoregulationEvents: existingSbd.autoregulationEvents || [],
    savedPresets: existingSbd.savedPresets || [],
    savedCustomProtocols: existingSbd.savedCustomProtocols || [],
    protocolRuns: existingSbd.protocolRuns || [],
    lastReadinessCheck: existingSbd.lastReadinessCheck,
  };
}

/**
 * Resolves the effective strength reference for a lift, strictly honoring variation independence
 * (Part 9.3: if user selects an exercise variation, do not silently copy primary 1RM).
 */
export function getEffectiveReference(liftConfig: SBDLiftConfig): {
  referenceMax: number;
  referenceSource: ReferenceMaxSource;
  isVariation: boolean;
  isVariationUnset: boolean;
} {
  const defaultId = SBD_DEFAULT_EXERCISE_ID[liftConfig.lift];
  const isVariation = liftConfig.variationExerciseId !== defaultId;

  if (isVariation) {
    const vMax = liftConfig.variationReferenceMax ?? 0;
    return {
      referenceMax: vMax,
      referenceSource: liftConfig.variationReferenceSource || 'estimated_1rm',
      isVariation: true,
      isVariationUnset: !(vMax > 0),
    };
  }

  let baseMax = liftConfig.referenceMax;
  if (liftConfig.referenceSource === 'tested_1rm' && liftConfig.tested1RM && liftConfig.tested1RM > 0) {
    baseMax = liftConfig.tested1RM;
  } else if (liftConfig.referenceSource === 'estimated_1rm' && liftConfig.estimated1RM && liftConfig.estimated1RM > 0) {
    baseMax = liftConfig.estimated1RM;
  } else if (liftConfig.referenceSource === 'training_max' && liftConfig.trainingMax && liftConfig.trainingMax > 0) {
    baseMax = liftConfig.trainingMax;
  }

  return {
    referenceMax: Math.max(0, baseMax),
    referenceSource: liftConfig.referenceSource,
    isVariation: false,
    isVariationUnset: false,
  };
}

export function getEquipmentIncrement(
  programme: SBDProgramme,
  liftConfig: SBDLiftConfig,
  unit: WeightUnit
): number {
  if (liftConfig.equipmentIncrementOverride && liftConfig.equipmentIncrementOverride > 0) {
    return liftConfig.equipmentIncrementOverride;
  }
  return unit === 'lbs'
    ? programme.equipmentIncrementLbs || 5
    : programme.equipmentIncrementKg || 2.5;
}

export interface CalculatedLoadDetails {
  targetPercent: number;
  referenceMax: number;
  exactTargetLoad: number;
  roundedWorkingLoad: number;
  increment: number;
}

export function calculateSBDLoad(
  referenceMax: number,
  targetPercent: number,
  increment: number
): CalculatedLoadDetails {
  const pct = sanitizePercent(targetPercent, 85);
  const safeMax = Math.max(0, referenceMax || 0);
  const safeInc = increment > 0 ? increment : 2.5;

  const exactTargetLoad = Math.round(safeMax * (pct / 100) * 100) / 100;
  const roundedRaw = Math.round(exactTargetLoad / safeInc) * safeInc;
  const roundedWorkingLoad =
    safeMax > 0 ? Math.max(safeInc, Math.round(roundedRaw * 100) / 100) : 0;

  return {
    targetPercent: pct,
    referenceMax: safeMax,
    exactTargetLoad,
    roundedWorkingLoad,
    increment: safeInc,
  };
}

/**
 * Determines which SBD primary lifts belong to a split day without corrupting Day 3 (Shoulders & Arms)
 * or triggering Squat Heavy Clusters on Day 4 (Legs & Back, whose primary SBD lift is Deadlift).
 */
export function getSbdLiftsForSplitDay(
  day: SplitDayDefinition,
  programme: SBDProgramme
): SBDLiftKey[] {
  if (!programme.enabled || programme.cycleStatus === 'paused') {
    return [];
  }

  // 1. Check explicit day mapping first (preserves Day 1=Squat, Day 2=Bench, Day 3=None, Day 4=Deadlift)
  if (programme.splitDayLiftMap && Object.prototype.hasOwnProperty.call(programme.splitDayLiftMap, day.id)) {
    const mapped = programme.splitDayLiftMap[day.id] || [];
    return mapped.filter((liftKey) => programme.lifts[liftKey]?.enabled);
  }

  // 2. Fallback heuristic for custom user splits
  const dayNameLower = (day.name || '').toLowerCase();
  if (dayNameLower.includes('shoulder') && dayNameLower.includes('arm')) {
    return [];
  }

  const detected: SBDLiftKey[] = [];
  (['squat', 'bench', 'deadlift'] as SBDLiftKey[]).forEach((liftKey) => {
    const cfg = programme.lifts[liftKey];
    if (!cfg?.enabled) return;
    const variationId = cfg.variationExerciseId;
    const defaultId = SBD_DEFAULT_EXERCISE_ID[liftKey];
    if (
      day.recommendedExerciseIds.includes(variationId) ||
      day.recommendedExerciseIds.includes(defaultId)
    ) {
      detected.push(liftKey);
    }
  });

  return detected;
}

export interface ClusterStep {
  stepNumber: number; // 1..totalSteps
  clusterGroupIndex: number; // 1..C
  repsInStep: number; // 1 for extended singles, or cluster pattern step
  cumulativeRepsAfterStep: number;
  restAfterType: 'intra' | 'inter_cluster' | 'inter_block' | 'none';
  restAfterSec: number;
}

export function buildClusterSteps(
  prescription: SBDWeekLiftPrescription
): {
  modeLabel: string;
  protocolUsed: SBDProtocolType;
  targetPercent: number;
  steps: ClusterStep[];
  totalPrescribedReps: number;
  intraRestSec: number;
  interClusterRestSec: number;
  interBlockRestSec: number;
} {
  const catFollows = prescription.cat.enabled && prescription.protocol !== 'reload' && !prescription.reload.enabled;

  // Week 4 Reload or explicit reload uses conventional straight sets (no intra-cluster singles)
  if (prescription.protocol === 'reload' || prescription.reload.enabled) {
    const sets = Math.max(1, prescription.reload.sets);
    const repsPerSet = Math.max(1, prescription.reload.repsPerSet);
    const steps: ClusterStep[] = [];
    for (let i = 1; i <= sets; i++) {
      steps.push({
        stepNumber: i,
        clusterGroupIndex: i,
        repsInStep: repsPerSet,
        cumulativeRepsAfterStep: i * repsPerSet,
        restAfterType: i < sets ? 'inter_cluster' : 'none',
        restAfterSec: i < sets ? prescription.reload.restSec : 0,
      });
    }
    return {
      modeLabel: `Reload Straight Sets (${sets} × ${repsPerSet})`,
      protocolUsed: 'reload',
      targetPercent: prescription.reload.targetPercent,
      steps,
      totalPrescribedReps: sets * repsPerSet,
      intraRestSec: 0,
      interClusterRestSec: prescription.reload.restSec,
      interBlockRestSec: 0,
    };
  }

  // Strength-Accumulation Clusters (Part 5)
  if (prescription.protocol === 'strength_accumulation' || (prescription.strengthAccumulation.enabled && !prescription.hcs.enabled)) {
    const acc = prescription.strengthAccumulation;
    const pattern = acc.clusterPattern.length > 0 ? acc.clusterPattern : [2, 1];
    const clusterCount = Math.max(1, acc.clusterCount);
    const steps: ClusterStep[] = [];
    let cumReps = 0;
    let stepNum = 0;

    for (let c = 1; c <= clusterCount; c++) {
      for (let p = 0; p < pattern.length; p++) {
        const r = Math.max(1, pattern[p]);
        stepNum += 1;
        cumReps += r;
        const isLastStepInCluster = p === pattern.length - 1;
        const isFinalCluster = c === clusterCount;

        let restAfterType: ClusterStep['restAfterType'] = 'intra';
        let restAfterSec = acc.intraRestSec;

        if (isLastStepInCluster) {
          if (isFinalCluster) {
            restAfterType = catFollows ? 'inter_block' : 'none';
            restAfterSec = catFollows ? 180 : 0;
          } else {
            restAfterType = 'inter_cluster';
            restAfterSec = acc.interClusterRestSec;
          }
        }

        steps.push({
          stepNumber: stepNum,
          clusterGroupIndex: c,
          repsInStep: r,
          cumulativeRepsAfterStep: cumReps,
          restAfterType,
          restAfterSec,
        });
      }
    }

    return {
      modeLabel: `Strength Accumulation (${clusterCount} × [${pattern.join('+')}])`,
      protocolUsed: 'strength_accumulation',
      targetPercent: acc.targetPercent,
      steps,
      totalPrescribedReps: cumReps,
      intraRestSec: acc.intraRestSec,
      interClusterRestSec: acc.interClusterRestSec,
      interBlockRestSec: catFollows ? 180 : 0,
    };
  }

  // CAT-only protocol (no main cluster block)
  if (prescription.protocol === 'cat_only' || (!prescription.hcs.enabled && prescription.cat.enabled)) {
    return {
      modeLabel: 'CAT Speed-Strength Focus',
      protocolUsed: 'cat_only',
      targetPercent: prescription.cat.targetPercent,
      steps: [],
      totalPrescribedReps: 0,
      intraRestSec: 0,
      interClusterRestSec: 0,
      interBlockRestSec: 0,
    };
  }

  // Primary Heavy Cluster Sets (HCS)
  const hcs = prescription.hcs;
  if (hcs.mode === 'structured_cluster') {
    const pattern = hcs.clusterPattern.length > 0 ? hcs.clusterPattern : [1, 1];
    const clusterCount = Math.max(1, hcs.clusterCount);
    const steps: ClusterStep[] = [];
    let cumReps = 0;
    let stepNum = 0;

    for (let c = 1; c <= clusterCount; c++) {
      for (let p = 0; p < pattern.length; p++) {
        const r = Math.max(1, pattern[p]);
        stepNum += 1;
        cumReps += r;
        const isLastInCluster = p === pattern.length - 1;
        const isLastCluster = c === clusterCount;

        let restAfterType: ClusterStep['restAfterType'] = 'intra';
        let restAfterSec = hcs.intraRestSec;

        if (isLastInCluster) {
          if (isLastCluster) {
            restAfterType = catFollows ? 'inter_block' : 'none';
            restAfterSec = catFollows ? hcs.interBlockRestSec : 0;
          } else {
            restAfterType = 'inter_cluster';
            restAfterSec = hcs.interClusterRestSec;
          }
        }

        steps.push({
          stepNumber: stepNum,
          clusterGroupIndex: c,
          repsInStep: r,
          cumulativeRepsAfterStep: cumReps,
          restAfterType,
          restAfterSec,
        });
      }
    }

    return {
      modeLabel: `Heavy Cluster (${clusterCount} × [${pattern.join('+')}])`,
      protocolUsed: 'hcs',
      targetPercent: hcs.targetPercent,
      steps,
      totalPrescribedReps: cumReps,
      intraRestSec: hcs.intraRestSec,
      interClusterRestSec: hcs.interClusterRestSec,
      interBlockRestSec: hcs.interBlockRestSec,
    };
  }

  // Default: Extended Cluster of Individual Singles (e.g., 10 singles @ 85%)
  const singles = Math.max(1, hcs.prescribedSingles);
  const steps: ClusterStep[] = [];
  for (let i = 1; i <= singles; i++) {
    const isFinal = i === singles;
    steps.push({
      stepNumber: i,
      clusterGroupIndex: 1, // Single extended cluster
      repsInStep: 1,
      cumulativeRepsAfterStep: i,
      restAfterType: isFinal ? (catFollows ? 'inter_block' : 'none') : 'intra',
      restAfterSec: isFinal ? (catFollows ? hcs.interBlockRestSec : 0) : hcs.intraRestSec,
    });
  }

  return {
    modeLabel: `Extended Cluster (${singles} Singles)`,
    protocolUsed: 'hcs',
    targetPercent: hcs.targetPercent,
    steps,
    totalPrescribedReps: singles,
    intraRestSec: hcs.intraRestSec,
    interClusterRestSec: 0,
    interBlockRestSec: hcs.interBlockRestSec,
  };
}

export function getCATFatigueWarning(prescription: SBDWeekLiftPrescription): string | null {
  if (!prescription.cat.enabled) return null;
  const highVolumeCat = prescription.cat.isHighVolumeBookPreset || prescription.cat.sets >= 4;
  const heavyClusterVolumeHigh =
    (prescription.hcs.enabled &&
      (prescription.hcs.prescribedSingles >= 8 || prescription.hcs.targetPercent >= 87.5)) ||
    (prescription.strengthAccumulation.enabled && prescription.strengthAccumulation.clusterCount >= 4);

  if (highVolumeCat && heavyClusterVolumeHigh) {
    return 'High cumulative fatigue caution: Pairing Book-style 5×3 CAT with high-volume heavy cluster work increases CNS and connective-tissue strain. Stop CAT immediately if bar speed or technique degrades.';
  }
  return null;
}

export function getRPEInterpretation(rpe: number): {
  label: string;
  guidance: string;
  severity: 'ok' | 'info' | 'warn' | 'danger';
} {
  if (rpe <= 7) {
    return {
      label: 'Relatively comfortable',
      guidance: 'Continue if technique is sound.',
      severity: 'ok',
    };
  }
  if (rpe <= 8) {
    return {
      label: 'Productive heavy work',
      guidance: 'Continue as planned.',
      severity: 'info',
    };
  }
  if (rpe <= 8.5) {
    return {
      label: 'Challenging',
      guidance: 'Avoid unnecessary additional loading.',
      severity: 'warn',
    };
  }
  if (rpe <= 9) {
    return {
      label: 'Very demanding',
      guidance: 'Consider stopping heavy work.',
      severity: 'warn',
    };
  }
  return {
    label: 'Near-maximal or maximal',
    guidance: 'Stop routine progression and prioritise recovery.',
    severity: 'danger',
  };
}

/**
 * RTS / Tuchscherer RPE-adjusted percentage of 1RM lookup table (reps 1..10, RPE 6..10).
 * Ensures RPE 10 @ 1 rep = 100% (exact tested load) and clean submaximal single e1RM estimation.
 */
const RPE_PERCENT_TABLE: Record<number, Record<number, number>> = {
  1: { 10: 1.0, 9.5: 0.978, 9: 0.955, 8.5: 0.939, 8: 0.922, 7.5: 0.907, 7: 0.892, 6.5: 0.878, 6: 0.863 },
  2: { 10: 0.955, 9.5: 0.939, 9: 0.922, 8.5: 0.907, 8: 0.892, 7.5: 0.878, 7: 0.863, 6.5: 0.85, 6: 0.837 },
  3: { 10: 0.922, 9.5: 0.907, 9: 0.892, 8.5: 0.878, 8: 0.863, 7.5: 0.85, 7: 0.837, 6.5: 0.824, 6: 0.811 },
  4: { 10: 0.892, 9.5: 0.878, 9: 0.863, 8.5: 0.85, 8: 0.837, 7.5: 0.824, 7: 0.811, 6.5: 0.799, 6: 0.786 },
  5: { 10: 0.863, 9.5: 0.85, 9: 0.837, 8.5: 0.824, 8: 0.811, 7.5: 0.799, 7: 0.786, 6.5: 0.774, 6: 0.762 },
  6: { 10: 0.837, 9.5: 0.824, 9: 0.811, 8.5: 0.799, 8: 0.786, 7.5: 0.774, 7: 0.762, 6.5: 0.751, 6: 0.739 },
  7: { 10: 0.811, 9.5: 0.799, 9: 0.786, 8.5: 0.774, 8: 0.762, 7.5: 0.751, 7: 0.739, 6.5: 0.728, 6: 0.717 },
  8: { 10: 0.786, 9.5: 0.774, 9: 0.762, 8.5: 0.751, 8: 0.739, 7.5: 0.728, 7: 0.717, 6.5: 0.707, 6: 0.697 },
  9: { 10: 0.762, 9.5: 0.751, 9: 0.739, 8.5: 0.728, 8: 0.717, 7.5: 0.707, 7: 0.697, 6.5: 0.687, 6: 0.677 },
  10: { 10: 0.739, 9.5: 0.728, 9: 0.717, 8.5: 0.707, 8: 0.697, 7.5: 0.687, 7: 0.677, 6.5: 0.667, 6: 0.658 },
};

export function calculateRpeAdjustedE1RM(
  load: number,
  reps: number,
  rpe: number
): { e1RM: number; percentUsed: number; formula: string } {
  const safeLoad = Math.max(0, load);
  const safeReps = Math.max(1, Math.min(12, Math.round(reps)));
  const snappedRpe = Math.round(Math.max(6, Math.min(10, rpe)) * 2) / 2;

  if (safeReps === 1 && snappedRpe >= 10) {
    return {
      e1RM: Math.round(safeLoad * 10) / 10,
      percentUsed: 100,
      formula: 'Tested / Maximal Single (1 rep @ RPE 10 = 100%)',
    };
  }

  const row = RPE_PERCENT_TABLE[Math.min(10, safeReps)];
  if (row && row[snappedRpe]) {
    const fraction = row[snappedRpe];
    const e1RM = Math.round((safeLoad / fraction) * 10) / 10;
    return {
      e1RM,
      percentUsed: Math.round(fraction * 1000) / 10,
      formula: `RPE-Adjusted e1RM (${safeReps} rep${safeReps > 1 ? 's' : ''} @ RPE ${snappedRpe} ≈ ${(fraction * 100).toFixed(1)}% 1RM)`,
    };
  }

  // Fallback Epley with RIR for >10 reps
  const rir = Math.max(0, 10 - snappedRpe);
  const effReps = safeReps + rir;
  const e1RM = Math.round(safeLoad * (1 + effReps / 30) * 10) / 10;
  return {
    e1RM,
    percentUsed: Math.round((safeLoad / Math.max(1, e1RM)) * 1000) / 10,
    formula: `Epley + RIR (${safeReps} + ${rir} RIR effective reps)`,
  };
}

/**
 * Checks recent SBD blocks & autoregulation events for repeated poor performance (Part 8.4).
 */
export function checkRepeatedPoorPerformance(
  lift: SBDLiftKey,
  sessions: WorkoutSession[],
  sbdState: SBDState
): {
  flagged: boolean;
  reasonCount: number;
  summary: string;
} {
  const liftBlocks: SBDSessionBlockRecord[] = [];
  for (const s of sessions) {
    if (s.sbdBlocks) {
      for (const b of s.sbdBlocks) {
        if (b.lift === lift) liftBlocks.push(b);
      }
    }
  }

  const recentBlocks = liftBlocks.slice(0, 3);
  if (recentBlocks.length === 0) {
    return { flagged: false, reasonCount: 0, summary: 'No SBD blocks logged yet.' };
  }

  const rpeCeiling = sbdState.programme.lifts[lift]?.rpeCeiling || 9;
  let poorCount = 0;

  for (const b of recentBlocks) {
    const completionRatio =
      b.prescribedRepsTotal > 0 ? b.completedRepsTotal / b.prescribedRepsTotal : 1;
    const missedAny = b.missedRepsTotal > 0;
    const highRpe = (b.blockRpe ?? 0) >= 9.5 || (b.blockRpe ?? 0) > rpeCeiling;
    if (missedAny || b.terminatedEarly || completionRatio < 0.75 || highRpe) {
      poorCount += 1;
    }
  }

  if (poorCount >= 2) {
    return {
      flagged: true,
      reasonCount: poorCount,
      summary: `${poorCount} of the last ${recentBlocks.length} ${SBD_LIFT_LABELS[lift]} sessions showed missed singles, early termination, incomplete volume, or RPE exceeding ${rpeCeiling}. Avoid escalating the next cycle reference until recovery stabilises.`,
    };
  }

  return {
    flagged: false,
    reasonCount: poorCount,
    summary: 'Performance and exertion remain within sustainable parameters.',
  };
}

export function roundToEquipmentIncrement(val: number, increment: number): number {
  const safeInc = increment > 0 ? increment : 2.5;
  const rounded = Math.round(val / safeInc) * safeInc;
  return Math.max(safeInc, Math.round(rounded * 100) / 100);
}

/**
 * Part 7 Progression Engine — computes non-double-counting recommendation (2.5–5% rules).
 */
export function evaluateAssessmentProgression(params: {
  lift: SBDLiftKey;
  mode: 'submaximal' | 'true_1rm';
  assessed1RM: number;
  previousReferenceMax: number;
  increment: number;
  poorPerformanceFlagged: boolean;
  techniqueRating?: 'Clean' | 'Controlled' | 'Technical Deviation';
  alreadyAssessedThisCycle?: boolean;
}): {
  changeAbsolute: number;
  changePercent: number;
  category: StrengthAssessment['recommendationCategory'];
  recommendedNextReference: number;
  explanation: string;
} {
  const {
    lift,
    mode,
    assessed1RM,
    previousReferenceMax,
    increment,
    poorPerformanceFlagged,
    techniqueRating,
    alreadyAssessedThisCycle,
  } = params;

  const liftName = SBD_LIFT_LABELS[lift];
  const changeAbsolute = Math.round((assessed1RM - previousReferenceMax) * 100) / 100;
  const changePercent =
    previousReferenceMax > 0
      ? Math.round((changeAbsolute / previousReferenceMax) * 10000) / 100
      : 0;

  // Guard against duplicate assessments on the same cycle auto-stacking gains
  if (alreadyAssessedThisCycle) {
    const roundedCurrent = roundToEquipmentIncrement(previousReferenceMax, increment);
    return {
      changeAbsolute,
      changePercent,
      category: 'maintain',
      recommendedNextReference: roundedCurrent,
      explanation: `An assessment has already been recorded for ${liftName} this cycle. Maintaining ${roundedCurrent} prevents double-counting cycle progression unless you choose to override manually.`,
    };
  }

  // Repeated poor performance suppresses automatic escalation (Part 8.4)
  if (poorPerformanceFlagged) {
    if (changePercent <= -2) {
      const reduced = roundToEquipmentIncrement(previousReferenceMax * 0.9625, increment);
      return {
        changeAbsolute,
        changePercent,
        category: 'regression',
        recommendedNextReference: reduced,
        explanation: `Repeated poor performance/high RPE was flagged for ${liftName} alongside a ${changePercent}% assessment change. Reducing working reference by ~3.75% to ${reduced} to restore technical mastery and recovery.`,
      };
    }
    const maintained = roundToEquipmentIncrement(previousReferenceMax, increment);
    return {
      changeAbsolute,
      changePercent,
      category: 'maintain',
      recommendedNextReference: maintained,
      explanation: `Recent ${liftName} sessions flagged repeated high RPE or missed volume. Maintaining reference at ${maintained} rather than escalating load for the next 4-week wave.`,
    };
  }

  if (techniqueRating === 'Technical Deviation' && changePercent > 0) {
    const maintained = roundToEquipmentIncrement(previousReferenceMax, increment);
    return {
      changeAbsolute,
      changePercent,
      category: 'maintain',
      recommendedNextReference: maintained,
      explanation: `Assessed e1RM rose by +${changePercent}%, but technical deviation was noted. Maintaining ${maintained} so speed and positioning consolidate before adding weight.`,
    };
  }

  if (changePercent <= -2.0) {
    // Clear strength regression -> reduce ~2.5-5%
    const targetDown = Math.max(assessed1RM, previousReferenceMax * 0.95);
    const boundedDown = Math.min(targetDown, previousReferenceMax * 0.975);
    const recommended = roundToEquipmentIncrement(boundedDown, increment);
    return {
      changeAbsolute,
      changePercent,
      category: 'regression',
      recommendedNextReference: recommended,
      explanation: `Measured ${changePercent}% regression from ${previousReferenceMax}. Recommending a 2.5–5% reduction to ${recommended} and reviewing recovery/sleep before escalating.`,
    };
  }

  if (changePercent < 1.0) {
    const maintained = roundToEquipmentIncrement(previousReferenceMax, increment);
    return {
      changeAbsolute,
      changePercent,
      category: 'maintain',
      recommendedNextReference: maintained,
      explanation: `No meaningful change (${changePercent >= 0 ? '+' : ''}${changePercent}%) relative to ${previousReferenceMax}. Maintaining current working reference (${maintained}) keeps Week 1–3 percentages well-calibrated.`,
    };
  }

  if (changePercent < 2.5) {
    const roundedAssessed = roundToEquipmentIncrement(assessed1RM, increment);
    return {
      changeAbsolute,
      changePercent,
      category: 'modest',
      recommendedNextReference: roundedAssessed,
      explanation: `Modest +${changePercent}% gain supported by assessment (${assessed1RM} vs ${previousReferenceMax}). Suggesting direct update to ${roundedAssessed} without adding any duplicate bonus percentage.`,
    };
  }

  if (changePercent <= 5.0) {
    // Non-double-counting rule: the new assessed value IS already the +2.5–5% progression!
    const roundedAssessed = roundToEquipmentIncrement(assessed1RM, increment);
    return {
      changeAbsolute,
      changePercent,
      category: 'clear_supported',
      recommendedNextReference: roundedAssessed,
      explanation: `Clear, well-supported +${changePercent}% improvement (${assessed1RM} vs ${previousReferenceMax}). Suggesting ${roundedAssessed} directly — no second 2.5–5% increment is stacked on top of the measured result.`,
    };
  }

  // >5% increase: cap standard cycle recommendation at +5% unless user explicitly opts into full true 1RM
  const fivePercentCap = roundToEquipmentIncrement(previousReferenceMax * 1.05, increment);
  const roundedAssessed = roundToEquipmentIncrement(assessed1RM, increment);

  if (mode === 'true_1rm') {
    return {
      changeAbsolute,
      changePercent,
      category: 'excellent',
      recommendedNextReference: fivePercentCap,
      explanation: `Exceptional tested 1RM gain (+${changePercent}% -> ${roundedAssessed}). Standard cycle progression recommends capping next training reference at +5% (${fivePercentCap}) to protect connective-tissue pacing, or you may manually apply ${roundedAssessed}.`,
    };
  }

  return {
    changeAbsolute,
    changePercent,
    category: 'excellent',
    recommendedNextReference: fivePercentCap,
    explanation: `Strong submaximal performance (+${changePercent}% estimated -> ${roundedAssessed}). Recommending the upper +5% cycle progression ceiling (${fivePercentCap}) rather than an aggressive jump; no duplicate percentages applied.`,
  };
}

/**
 * Timestamp-based dual timer calculation (never fabricates countdown across interruptions).
 */
export function createIdleTimerState(): SBDTimerState {
  return {
    mode: 'idle',
    label: 'Ready',
    durationSec: 0,
    startedAtMs: null,
    pausedRemainingSec: null,
    isRunning: false,
    completedAtMs: null,
  };
}

export function startSBDTimer(params: {
  mode: SBDTimerMode;
  durationSec: number;
  label: string;
  lift?: SBDLiftKey;
  sessionId?: string;
  nowMs?: number;
}): SBDTimerState {
  const maxAllowed =
    params.mode === 'density_window' || params.mode === 'commercial_block' ? 3600 : 600;
  const safeDuration = sanitizeRestSec(params.durationSec, 30, maxAllowed);
  const now = params.nowMs ?? Date.now();
  return {
    mode: params.mode,
    lift: params.lift,
    sessionId: params.sessionId,
    label: params.label,
    durationSec: safeDuration,
    startedAtMs: now,
    pausedRemainingSec: null,
    isRunning: true,
    completedAtMs: null,
  };
}

export function getSBDTimerRemainingSec(
  timer: SBDTimerState,
  nowMs = Date.now()
): number {
  if (timer.mode === 'idle') return 0;
  if (!timer.isRunning) {
    return Math.max(0, timer.pausedRemainingSec ?? 0);
  }
  if (!timer.startedAtMs) return 0;
  const elapsedMs = nowMs - timer.startedAtMs;
  const remaining = Math.ceil((timer.durationSec * 1000 - elapsedMs) / 1000);
  return Math.max(0, remaining);
}

export function pauseSBDTimer(timer: SBDTimerState, nowMs = Date.now()): SBDTimerState {
  if (!timer.isRunning) return timer;
  const rem = getSBDTimerRemainingSec(timer, nowMs);
  return {
    ...timer,
    isRunning: false,
    startedAtMs: null,
    pausedRemainingSec: rem,
  };
}

export function resumeSBDTimer(timer: SBDTimerState, nowMs = Date.now()): SBDTimerState {
  if (timer.isRunning || timer.mode === 'idle') return timer;
  const rem = Math.max(0, timer.pausedRemainingSec ?? timer.durationSec);
  if (rem === 0) return timer;
  return {
    ...timer,
    durationSec: rem,
    startedAtMs: nowMs,
    pausedRemainingSec: null,
    isRunning: true,
    completedAtMs: null,
  };
}

export function adjustSBDTimerSeconds(
  timer: SBDTimerState,
  deltaSec: number,
  nowMs = Date.now()
): SBDTimerState {
  if (timer.mode === 'idle') return timer;
  const maxSec =
    timer.mode === 'density_window' || timer.mode === 'commercial_block' ? 3600 : 600;
  if (timer.isRunning && timer.startedAtMs) {
    const currentRemaining = getSBDTimerRemainingSec(timer, nowMs);
    const nextRemaining = Math.max(0, Math.min(maxSec, currentRemaining + deltaSec));
    return {
      ...timer,
      durationSec: nextRemaining,
      startedAtMs: nowMs,
      pausedRemainingSec: null,
      isRunning: nextRemaining > 0,
      completedAtMs: nextRemaining === 0 ? nowMs : null,
    };
  }
  const currentPaused = timer.pausedRemainingSec ?? 0;
  const nextPaused = Math.max(0, Math.min(maxSec, currentPaused + deltaSec));
  return {
    ...timer,
    durationSec: Math.max(timer.durationSec, nextPaused),
    pausedRemainingSec: nextPaused,
  };
}

export function loadPersistedSBDTimer(): SBDTimerState {
  try {
    const raw = localStorage.getItem(SBD_TIMER_STORAGE_KEY);
    if (!raw) return createIdleTimerState();
    const parsed = JSON.parse(raw) as SBDTimerState;
    if (!parsed || !parsed.mode) return createIdleTimerState();
    // If timer was running and already expired while app was closed, mark finished rather than faking active countdown
    if (parsed.isRunning && parsed.startedAtMs) {
      const rem = getSBDTimerRemainingSec(parsed, Date.now());
      if (rem <= 0) {
        return {
          ...parsed,
          isRunning: false,
          pausedRemainingSec: 0,
          completedAtMs: parsed.startedAtMs + parsed.durationSec * 1000,
        };
      }
    }
    return parsed;
  } catch {
    return createIdleTimerState();
  }
}

export function savePersistedSBDTimer(timer: SBDTimerState): void {
  try {
    localStorage.setItem(SBD_TIMER_STORAGE_KEY, JSON.stringify(timer));
  } catch {
    // ignore storage quota errors
  }
}

export function calculateVelocityLossPercent(
  firstOrBestVelocity: number | undefined,
  avgOrCurrentVelocity: number | undefined
): number | undefined {
  if (
    typeof firstOrBestVelocity !== 'number' ||
    typeof avgOrCurrentVelocity !== 'number' ||
    firstOrBestVelocity <= 0 ||
    avgOrCurrentVelocity < 0
  ) {
    return undefined;
  }
  const loss = ((firstOrBestVelocity - avgOrCurrentVelocity) / firstOrBestVelocity) * 100;
  return Math.round(loss * 10) / 10;
}

export function getLiftDisplayName(
  lift: SBDLiftKey,
  exerciseId: string,
  allExercises: ExerciseDefinition[]
): string {
  const found = allExercises.find((e) => e.id === exerciseId);
  return found ? found.name : SBD_LIFT_LABELS[lift];
}

export function formatDurationSec(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

