import {
  ExerciseDefinition,
  ExercisePrescription,
  SplitDayDefinition,
  UserProfile,
  WorkoutSession,
} from '../types';
import { calculateTargetWeight, createExerciseEntryId, getLatestExerciseLog } from './storage';

export type WorkingWeightSource =
  | 'sbd_block'
  | 'prescribed'
  | 'one_rep_max'
  | 'previous_log'
  | 'unconfigured';

export interface ResolvedWorkingWeight {
  weight: number;
  source: WorkingWeightSource;
  isConfigured: boolean;
  detailText: string;
  targetPercent?: number;
}

/**
 * Resolves working weight in strict priority order without ever fabricating fallback numbers:
 * 1. Active SBD block rounded load (if provided)
 * 2. Explicit prescribedWeight (> 0)
 * 3. Valid intensity percentage * calibrated 1RM * exercise relativeLoadRatio
 * 4. Previous logged performance (matching exerciseEntryId first, then exerciseId)
 * 5. 0 / unconfigured (requires explicit user entry)
 */
export function resolveExerciseWorkingWeight(params: {
  exercise?: ExerciseDefinition | null;
  exerciseId: string;
  exerciseEntryId?: string;
  prescription?: Partial<ExercisePrescription> | null;
  profile: UserProfile;
  customRatios?: Record<string, number>;
  sessions: WorkoutSession[];
  sbdRoundedLoad?: number;
}): ResolvedWorkingWeight {
  const {
    exercise,
    exerciseId,
    exerciseEntryId,
    prescription,
    profile,
    customRatios,
    sessions,
    sbdRoundedLoad,
  } = params;

  const unit = profile.unit || 'kg';

  if (typeof sbdRoundedLoad === 'number' && Number.isFinite(sbdRoundedLoad) && sbdRoundedLoad > 0) {
    return {
      weight: sbdRoundedLoad,
      source: 'sbd_block',
      isConfigured: true,
      detailText: `SBD cycle target (${sbdRoundedLoad} ${unit})`,
    };
  }

  const prescribedWeight = prescription?.prescribedWeight;
  if (typeof prescribedWeight === 'number' && Number.isFinite(prescribedWeight) && prescribedWeight > 0) {
    return {
      weight: prescribedWeight,
      source: 'prescribed',
      isConfigured: true,
      detailText: `Prescribed load (${prescribedWeight} ${unit})`,
    };
  }

  if (exercise) {
    const intensityOverride =
      typeof prescription?.intensityPercentage === 'number' && prescription.intensityPercentage > 0
        ? prescription.intensityPercentage
        : undefined;
    const calc = calculateTargetWeight(exercise, profile, customRatios, intensityOverride);
    if (calc.isCalibrated && calc.targetWeight > 0) {
      return {
        weight: calc.targetWeight,
        source: 'one_rep_max',
        isConfigured: true,
        targetPercent: calc.intensityPercent,
        detailText: calc.displayText,
      };
    }
  }

  const prevLog = getLatestExerciseLog(sessions, exerciseId, exerciseEntryId);
  if (prevLog && typeof prevLog.workingWeight === 'number' && prevLog.workingWeight > 0) {
    return {
      weight: prevLog.workingWeight,
      source: 'previous_log',
      isConfigured: true,
      detailText: `Last logged (${prevLog.workingWeight} ${unit} × ${prevLog.workingReps})`,
    };
  }

  return {
    weight: 0,
    source: 'unconfigured',
    isConfigured: false,
    detailText: 'Set weight manually or calibrate 1RM',
  };
}

/**
 * Builds an explicit, immutable ExercisePrescription snapshot for a day slot.
 */
export function buildExercisePrescriptionSnapshot(params: {
  day: SplitDayDefinition;
  index: number;
  exercise?: ExerciseDefinition | null;
  exerciseId: string;
  fallbackEntryId?: string;
}): ExercisePrescription {
  const { day, index, exercise, exerciseId, fallbackEntryId } = params;
  const cfg = day.exerciseConfigs?.[index];
  const entryId = cfg?.exerciseEntryId || fallbackEntryId || createExerciseEntryId(`entry-${index}`);

  return {
    exerciseEntryId: entryId,
    exerciseId,
    prescribedSets:
      typeof cfg?.prescribedSets === 'number' && cfg.prescribedSets > 0 ? cfg.prescribedSets : 1,
    prescribedReps:
      cfg?.prescribedReps?.trim() || exercise?.defaultReps || '6-10',
    prescribedWeight:
      typeof cfg?.prescribedWeight === 'number' && cfg.prescribedWeight > 0
        ? cfg.prescribedWeight
        : undefined,
    restIntervalSec:
      typeof cfg?.restIntervalSec === 'number' && cfg.restIntervalSec >= 0
        ? cfg.restIntervalSec
        : 180,
    tempo: cfg?.tempo?.trim() || '4-0-2-0',
    intensityPercentage:
      typeof cfg?.intensityPercentage === 'number' && cfg.intensityPercentage > 0
        ? cfg.intensityPercentage
        : undefined,
    rpeTarget: typeof cfg?.rpeTarget === 'number' ? cfg.rpeTarget : undefined,
    rirTarget: typeof cfg?.rirTarget === 'number' ? cfg.rirTarget : undefined,
    setType: cfg?.setType || 'failure',
    progressionRule: cfg?.progressionRule || 'double_progression',
    notes: cfg?.notes || exercise?.notes,
    protocolConfig: cfg?.protocolConfig
      ? JSON.parse(JSON.stringify(cfg.protocolConfig))
      : undefined,
  };
}
