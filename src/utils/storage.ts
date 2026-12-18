import {
  AppData,
  BodyMeasurement,
  DayExerciseConfig,
  ExerciseDefinition,
  ExerciseSessionLog,
  NutritionEntry,
  OverloadVerdict,
  ProgressionRecommendation,
  SetLog,
  UserProfile,
  WeightUnit,
  WorkoutSession,
  WorkoutSplitProgram,
  WalkingData,
} from '../types';
import {
  migrateAndEnsureSBDData,
  createInitialSBDState,
  SBD_TIMER_STORAGE_KEY,
} from './sbdEngine';
import { createDemoAppData } from '../data/demoData';
import { getLocalDateKey, getLocalDateKeyFromIso } from './dateUtils';
import { ALL_EXERCISES } from '../data/defaultExercises';
import {
  computeMuscleTimestampsFromSessions,
  mergeMuscleRecoveryTimestamps,
} from './recoveryEngine';

export const CURRENT_SCHEMA_VERSION = 3;
export const BASE_STORAGE_KEY = 'heavyduty_hit_data_v2';
export const PRE_V3_BACKUP_KEY = 'heavyduty_hit_backup_pre_v3';
export const DEMO_MODE_FLAG_KEY = 'praxis_demo_mode_v1';
export const DEMO_DATA_STORAGE_KEY = 'praxis_demo_data_v1';

export function getStorageKeyForAccount(accountScopeId?: string | null): string {
  if (!accountScopeId || accountScopeId === 'guest') {
    return BASE_STORAGE_KEY;
  }
  const safeId = accountScopeId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${BASE_STORAGE_KEY}_acct_${safeId}`;
}

export function createExerciseEntryId(prefix = 'entry'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const INITIAL_PROFILE: UserProfile = {
  unit: 'kg',
  goalMode: 'hit',
  oneRepMax: {
    squat: 0,
    bench: 0,
    deadlift: 0,
  },
  targetIntensityPercentage: 80,
  defaultRecoveryDays: 4,
  extraRestDaysDueToStalls: 0,
  isDeloadWeekActive: false,
  lastWorkoutTimestamp: null,
  lastSplitIndex: 0,
  activeSplitProgramId: 'mentzer-heavy-duty',
  showPercentages: true,
  overrides: [],
  bodyweightKg: undefined,
  muscleRecoveryTimestamps: {},
};

export const INITIAL_NUTRITION: NutritionEntry[] = [];

export const INITIAL_MEASUREMENTS: BodyMeasurement[] = [];

export const INITIAL_WALKING_DATA: WalkingData = {
  dailyStepGoal: 10000,
  strideLengthMeters: 0.76,
  records: {},
  walks: [],
};

export const INITIAL_SESSIONS: WorkoutSession[] = [];

export function createEmptyAppData(preserveProfile?: Partial<UserProfile>): AppData {
  const profile: UserProfile = {
    ...INITIAL_PROFILE,
    ...(preserveProfile || {}),
    oneRepMax: {
      squat: preserveProfile?.oneRepMax?.squat ?? 0,
      bench: preserveProfile?.oneRepMax?.bench ?? 0,
      deadlift: preserveProfile?.oneRepMax?.deadlift ?? 0,
    },
    overrides: preserveProfile?.overrides ?? [],
  };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    profile,
    sessions: [],
    customExerciseRatios: {},
    customExercises: [],
    customSplitPrograms: [],
    nutritionLogs: [],
    bodyMeasurements: [],
    progressPhotos: [],
    milestones: [],
    achievements: [],
    aiChatHistory: [],
    walkingData: {
      dailyStepGoal: 10000,
      strideLengthMeters: 0.76,
      records: {},
      walks: [],
    },
    sbdState: createInitialSBDState(profile),
  };
}

/**
 * Canonical chronological sorting for bodyweight measurements.
 * Handles YYYY-MM-DD dates, ISO timestamps, recordedAt, and tie-breaking by id/index.
 */
export function getMeasurementTimestamp(m: Pick<BodyMeasurement, 'id' | 'date' | 'recordedAt'>): number {
  if (m.recordedAt) {
    const t = new Date(m.recordedAt).getTime();
    if (Number.isFinite(t) && t > 0) return t;
  }
  if (m.date) {
    const t = new Date(m.date).getTime();
    if (Number.isFinite(t) && t > 0) return t;
  }
  const idMatch = typeof m.id === 'string' ? m.id.match(/(\d{10,13})/) : null;
  if (idMatch) {
    const parsed = Number(idMatch[1]);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export function sortBodyMeasurements(
  measurements: BodyMeasurement[],
  order: 'desc' | 'asc' = 'desc'
): BodyMeasurement[] {
  const valid = (Array.isArray(measurements) ? measurements : []).filter(
    (m): m is BodyMeasurement =>
      Boolean(m) &&
      typeof m === 'object' &&
      typeof m.bodyweight === 'number' &&
      Number.isFinite(m.bodyweight) &&
      m.bodyweight > 0
  );

  return valid
    .map((m, index) => ({
      item: m,
      ts: getMeasurementTimestamp(m),
      index,
    }))
    .sort((a, b) => {
      if (a.ts !== b.ts) {
        return order === 'desc' ? b.ts - a.ts : a.ts - b.ts;
      }
      // On identical timestamps, preserve newest-prepended semantics (smaller index is newer)
      return order === 'desc' ? a.index - b.index : b.index - a.index;
    })
    .map((entry) => entry.item);
}

export function getLatestBodyweightKg(
  measurements: BodyMeasurement[] | undefined,
  profile?: UserProfile
): number | null {
  const sorted = sortBodyMeasurements(measurements || [], 'desc');
  if (sorted.length > 0 && sorted[0].bodyweight > 0) {
    return sorted[0].bodyweight;
  }
  if (profile?.bodyweightKg && Number.isFinite(profile.bodyweightKg) && profile.bodyweightKg > 0) {
    return profile.bodyweightKg;
  }
  return null;
}

function ensureDayConfigsHaveEntryIds(configs: DayExerciseConfig[] | undefined, exerciseIds: string[]): DayExerciseConfig[] {
  const existing = Array.isArray(configs) ? configs : [];
  const seen = new Set<string>();

  if (existing.length > 0) {
    return existing.map((cfg, idx) => {
      let entryId = cfg.exerciseEntryId;
      if (!entryId || seen.has(entryId)) {
        entryId = createExerciseEntryId(`cfg-${idx}`);
      }
      seen.add(entryId);
      return {
        ...cfg,
        exerciseEntryId: entryId,
      };
    });
  }

  return (Array.isArray(exerciseIds) ? exerciseIds : []).map((exerciseId, idx) => {
    const entryId = createExerciseEntryId(`cfg-${idx}`);
    seen.add(entryId);
    return {
      exerciseEntryId: entryId,
      exerciseId,
    };
  });
}

function migrateSplitProgram(program: WorkoutSplitProgram): WorkoutSplitProgram {
  return {
    ...program,
    days: (Array.isArray(program.days) ? program.days : []).map((day) => {
      const normalizedConfigs = ensureDayConfigsHaveEntryIds(
        day.exerciseConfigs,
        day.recommendedExerciseIds || []
      );
      return {
        ...day,
        recommendedExerciseIds: normalizedConfigs.map((c) => c.exerciseId),
        exerciseConfigs: normalizedConfigs,
      };
    }),
  };
}

function migrateSessionExercises(session: WorkoutSession): WorkoutSession {
  const seen = new Set<string>();
  return {
    ...session,
    exercises: (Array.isArray(session.exercises) ? session.exercises : []).map((ex, idx) => {
      let entryId = ex.exerciseEntryId;
      if (!entryId || seen.has(entryId)) {
        entryId = createExerciseEntryId(`sess-ex-${idx}`);
      }
      seen.add(entryId);
      return {
        ...ex,
        exerciseEntryId: entryId,
      };
    }),
  };
}

const LEGACY_SEED_SESSION_IDS = new Set(['sess-1', 'sess-2', 'sess-3']);
const LEGACY_SEED_OVERRIDE_IDS = new Set(['ov-seed-1']);
const LEGACY_SEED_WALK_IDS = new Set(['walk-seed-1', 'walk-seed-2', 'walk-seed-3']);
const LEGACY_SEED_NUTRITION_IDS = new Set(['nut-1', 'nut-2']);
const LEGACY_SEED_MEASUREMENT_IDS = new Set(['meas-1', 'meas-2']);

function isLegacyUntouched1RM(profile: Partial<UserProfile> | undefined): boolean {
  if (!profile?.oneRepMax) return true;
  const { squat, bench, deadlift } = profile.oneRepMax;
  const matchesOldDefaults = squat === 140 && bench === 100 && deadlift === 175;
  const hasExplicitCalibrationDate = Boolean(
    profile.oneRepMaxLastUpdated?.squat ||
      profile.oneRepMaxLastUpdated?.bench ||
      profile.oneRepMaxLastUpdated?.deadlift
  );
  return matchesOldDefaults && !hasExplicitCalibrationDate;
}

/**
 * Safely migrates raw parsed storage (v1/v2/v3 or partial backups) to CURRENT_SCHEMA_VERSION.
 * Strips legacy fabricated seed records while preserving every genuine user record.
 */
export function migrateAppData(rawParsed: unknown): AppData {
  if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
    return createEmptyAppData();
  }

  const parsed = rawParsed as Partial<AppData>;
  const incomingVersion = typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 2;
  const isLegacyMigration = incomingVersion < CURRENT_SCHEMA_VERSION;

  const rawProfile = (parsed.profile && typeof parsed.profile === 'object' ? parsed.profile : {}) as Partial<UserProfile>;

  const rawSessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
  const filteredSessions = isLegacyMigration
    ? rawSessions.filter((s) => s && typeof s === 'object' && !LEGACY_SEED_SESSION_IDS.has(s.id))
    : rawSessions.filter((s) => s && typeof s === 'object');
  const migratedSessions = filteredSessions.map(migrateSessionExercises);

  const rawOverrides = Array.isArray(rawProfile.overrides) ? rawProfile.overrides : [];
  const filteredOverrides = isLegacyMigration
    ? rawOverrides.filter((o) => o && !LEGACY_SEED_OVERRIDE_IDS.has(o.id))
    : rawOverrides;

  const rawNutrition = Array.isArray(parsed.nutritionLogs) ? parsed.nutritionLogs : [];
  const filteredNutrition = isLegacyMigration
    ? rawNutrition.filter((n) => n && !LEGACY_SEED_NUTRITION_IDS.has(n.id))
    : rawNutrition;

  const rawMeasurements = Array.isArray(parsed.bodyMeasurements) ? parsed.bodyMeasurements : [];
  const filteredMeasurements = isLegacyMigration
    ? rawMeasurements.filter(
        (m) =>
          m &&
          !(
            LEGACY_SEED_MEASUREMENT_IDS.has(m.id) &&
            (m.bodyweight === 85.2 || m.bodyweight === 84.5)
          )
      )
    : rawMeasurements;

  const normalizedMeasurements = sortBodyMeasurements(
    filteredMeasurements.map((m) => ({
      ...m,
      recordedAt: m.recordedAt || (m.date ? new Date(m.date).toISOString() : new Date().toISOString()),
    })),
    'desc'
  );

  const rawWalking = parsed.walkingData;
  const migratedWalks = Array.isArray(rawWalking?.walks)
    ? (isLegacyMigration
        ? rawWalking.walks.filter((w) => w && !LEGACY_SEED_WALK_IDS.has(w.id))
        : rawWalking.walks)
    : [];

  let migratedWalkRecords =
    rawWalking?.records && typeof rawWalking.records === 'object' ? { ...rawWalking.records } : {};
  if (isLegacyMigration && migratedWalks.length === 0 && rawWalking?.walks?.some((w) => LEGACY_SEED_WALK_IDS.has(w.id))) {
    // Only legacy seed walks existed; clear synthetic daily step records too
    migratedWalkRecords = {};
  }

  const shouldClearLegacyDefault1RM =
    isLegacyMigration && migratedSessions.length === 0 && isLegacyUntouched1RM(rawProfile);

  const oneRepMax = shouldClearLegacyDefault1RM
    ? { squat: 0, bench: 0, deadlift: 0 }
    : {
        squat: typeof rawProfile.oneRepMax?.squat === 'number' && rawProfile.oneRepMax.squat > 0 ? rawProfile.oneRepMax.squat : 0,
        bench: typeof rawProfile.oneRepMax?.bench === 'number' && rawProfile.oneRepMax.bench > 0 ? rawProfile.oneRepMax.bench : 0,
        deadlift: typeof rawProfile.oneRepMax?.deadlift === 'number' && rawProfile.oneRepMax.deadlift > 0 ? rawProfile.oneRepMax.deadlift : 0,
      };

  const latestBw = getLatestBodyweightKg(normalizedMeasurements, rawProfile as UserProfile);
  const lastSessionTs =
    migratedSessions.length > 0
      ? migratedSessions[0].completedAt || migratedSessions[0].timestamp
      : isLegacyMigration && rawSessions.length > 0 && migratedSessions.length === 0
      ? null
      : rawProfile.lastWorkoutTimestamp ?? null;

  const sessionMuscleTs = computeMuscleTimestampsFromSessions(migratedSessions, ALL_EXERCISES);
  const existingMuscleTs =
    isLegacyMigration && rawSessions.length > 0 && migratedSessions.length === 0
      ? {}
      : rawProfile.muscleRecoveryTimestamps && typeof rawProfile.muscleRecoveryTimestamps === 'object'
      ? rawProfile.muscleRecoveryTimestamps
      : {};
  const mergedMuscleTs = mergeMuscleRecoveryTimestamps(existingMuscleTs, sessionMuscleTs);

  const migratedProfile: UserProfile = {
    ...INITIAL_PROFILE,
    ...rawProfile,
    unit: rawProfile.unit === 'lbs' ? 'lbs' : 'kg',
    oneRepMax,
    overrides: filteredOverrides,
    lastWorkoutTimestamp: lastSessionTs,
    muscleRecoveryTimestamps: mergedMuscleTs,
    activeSplitProgramId: rawProfile.activeSplitProgramId || 'mentzer-heavy-duty',
    bodyweightKg:
      latestBw ??
      (rawProfile.bodyweightKg && rawProfile.bodyweightKg > 0 ? rawProfile.bodyweightKg : undefined),
  };

  const migratedSplits = Array.isArray(parsed.customSplitPrograms)
    ? parsed.customSplitPrograms.map(migrateSplitProgram)
    : [];

  const migratedData: AppData = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    profile: migratedProfile,
    sessions: migratedSessions,
    customExerciseRatios:
      parsed.customExerciseRatios && typeof parsed.customExerciseRatios === 'object'
        ? parsed.customExerciseRatios
        : {},
    customExercises: Array.isArray(parsed.customExercises) ? parsed.customExercises : [],
    customSplitPrograms: migratedSplits,
    nutritionLogs: filteredNutrition,
    bodyMeasurements: normalizedMeasurements,
    progressPhotos: Array.isArray(parsed.progressPhotos) ? parsed.progressPhotos : [],
    milestones: Array.isArray(parsed.milestones) ? parsed.milestones : [],
    achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
    gamification: parsed.gamification,
    customPlates: parsed.customPlates,
    aiChatHistory: Array.isArray(parsed.aiChatHistory) ? parsed.aiChatHistory : [],
    walkingData: {
      dailyStepGoal: rawWalking?.dailyStepGoal || 10000,
      strideLengthMeters: rawWalking?.strideLengthMeters || 0.76,
      records: migratedWalkRecords,
      walks: migratedWalks,
    },
    sbdState: migrateAndEnsureSBDData(parsed.sbdState, migratedProfile),
  };

  return migratedData;
}

export function loadAppData(accountScopeId?: string | null): AppData {
  const storageKey = getStorageKeyForAccount(accountScopeId);

  try {
    let raw = localStorage.getItem(storageKey);

    // If an account-scoped key is empty on first sign-in, check if guest/default local data exists to migrate once
    if (!raw && storageKey !== BASE_STORAGE_KEY) {
      const legacyGuestRaw = localStorage.getItem(BASE_STORAGE_KEY);
      const alreadyBoundFlag = localStorage.getItem(`${storageKey}_initialized`);
      if (legacyGuestRaw && !alreadyBoundFlag) {
        raw = legacyGuestRaw;
      }
    }

    let appData: AppData;

    if (!raw) {
      const legacyV1Raw = storageKey === BASE_STORAGE_KEY ? localStorage.getItem('heavyduty_hit_data_v1') : null;
      if (legacyV1Raw) {
        const parsedLegacy = JSON.parse(legacyV1Raw);
        appData = migrateAppData({
          schemaVersion: 1,
          profile: parsedLegacy?.profile || {},
          sessions: parsedLegacy?.sessions || [],
          customExerciseRatios: parsedLegacy?.customExerciseRatios || {},
        });
      } else {
        appData = createEmptyAppData();
      }
    } else {
      const parsed = JSON.parse(raw);
      const prevVersion = typeof parsed?.schemaVersion === 'number' ? parsed.schemaVersion : 2;
      if (prevVersion < CURRENT_SCHEMA_VERSION && !localStorage.getItem(PRE_V3_BACKUP_KEY)) {
        try {
          localStorage.setItem(PRE_V3_BACKUP_KEY, raw);
        } catch {
          // Ignore quota error for backup snapshot
        }
      }
      appData = migrateAppData(parsed);
      if (prevVersion < CURRENT_SCHEMA_VERSION) {
        saveAppData(appData, accountScopeId);
      }
    }

    // Legacy modular praxis_* key migration (only runs once on base storage)
    if (storageKey === BASE_STORAGE_KEY) {
      const migratedKeysFlag = localStorage.getItem('praxis_migrated_v2');
      if (!migratedKeysFlag) {
        try {
          const rawHistory = localStorage.getItem('praxis_history');
          if (rawHistory) {
            const parsedHistory = JSON.parse(rawHistory);
            if (Array.isArray(parsedHistory) && parsedHistory.length > 0) {
              const existingIds = new Set(appData.sessions.map((s) => s.id));
              const newSessions = parsedHistory
                .filter((s: any) => s && s.id && !existingIds.has(s.id) && !LEGACY_SEED_SESSION_IDS.has(s.id))
                .map(migrateSessionExercises);
              if (newSessions.length > 0) {
                appData.sessions = [...newSessions, ...appData.sessions];
              }
            }
          }

          const rawSplits = localStorage.getItem('praxis_splits');
          if (rawSplits) {
            const parsedSplits = JSON.parse(rawSplits);
            if (Array.isArray(parsedSplits) && parsedSplits.length > 0) {
              const existingSplits = appData.customSplitPrograms || [];
              const existingSplitIds = new Set(existingSplits.map((s) => s.id));
              const newSplits = parsedSplits
                .filter((s: any) => s && s.id && !existingSplitIds.has(s.id))
                .map(migrateSplitProgram);
              if (newSplits.length > 0) {
                appData.customSplitPrograms = [...existingSplits, ...newSplits];
              }
            }
          }

          const raw1rm = localStorage.getItem('praxis_1rm');
          if (raw1rm) {
            const parsed1rm = JSON.parse(raw1rm);
            if (parsed1rm && typeof parsed1rm === 'object') {
              appData.profile.oneRepMax = {
                squat: parsed1rm.squat > 0 ? parsed1rm.squat : appData.profile.oneRepMax.squat,
                bench: parsed1rm.bench > 0 ? parsed1rm.bench : appData.profile.oneRepMax.bench,
                deadlift: parsed1rm.deadlift > 0 ? parsed1rm.deadlift : appData.profile.oneRepMax.deadlift,
              };
            }
          }

          const rawWalks = localStorage.getItem('praxis_walks');
          if (rawWalks) {
            const parsedWalks = JSON.parse(rawWalks);
            if (Array.isArray(parsedWalks) && parsedWalks.length > 0) {
              const currentWalkData = appData.walkingData || INITIAL_WALKING_DATA;
              const existingWalkIds = new Set((currentWalkData.walks || []).map((w) => w.id));
              const newWalks = parsedWalks.filter((w: any) => w && w.id && !existingWalkIds.has(w.id));
              if (newWalks.length > 0) {
                appData.walkingData = {
                  ...currentWalkData,
                  walks: [...newWalks, ...(currentWalkData.walks || [])],
                };
              }
            }
          }

          const rawNutrition = localStorage.getItem('praxis_nutrition');
          if (rawNutrition) {
            const parsedNutrition = JSON.parse(rawNutrition);
            if (Array.isArray(parsedNutrition) && parsedNutrition.length > 0) {
              const existingNutr = appData.nutritionLogs || [];
              const existingDates = new Set(existingNutr.map((n) => n.date));
              const newNutrition = parsedNutrition.filter((n: any) => n && n.date && !existingDates.has(n.date));
              if (newNutrition.length > 0) {
                appData.nutritionLogs = [...newNutrition, ...existingNutr];
              }
            }
          }

          const rawWeight = localStorage.getItem('praxis_weight_hist');
          if (rawWeight) {
            const parsedWeight = JSON.parse(rawWeight);
            if (Array.isArray(parsedWeight) && parsedWeight.length > 0) {
              const existingMeas = appData.bodyMeasurements || [];
              const existingDates = new Set(existingMeas.map((m) => m.date));
              const newWeight = parsedWeight.filter((m: any) => m && m.date && !existingDates.has(m.date));
              if (newWeight.length > 0) {
                appData.bodyMeasurements = sortBodyMeasurements([...newWeight, ...existingMeas], 'desc');
              }
            }
          }

          const rawPhotos = localStorage.getItem('praxis_photos');
          if (rawPhotos) {
            const parsedPhotos = JSON.parse(rawPhotos);
            if (Array.isArray(parsedPhotos) && parsedPhotos.length > 0) {
              const existingPhotos = appData.progressPhotos || [];
              const existingPhotoIds = new Set(existingPhotos.map((p) => p.id));
              const newPhotos = parsedPhotos.filter((p: any) => p && p.id && !existingPhotoIds.has(p.id));
              if (newPhotos.length > 0) {
                appData.progressPhotos = [...newPhotos, ...existingPhotos];
              }
            }
          }

          localStorage.setItem('praxis_migrated_v2', 'true');
          saveAppData(appData, accountScopeId);
        } catch (migErr) {
          console.warn('Error executing praxis_* key migration:', migErr);
        }
      }
    }

    if (storageKey !== BASE_STORAGE_KEY) {
      localStorage.setItem(`${storageKey}_initialized`, 'true');
    }

    return appData;
  } catch (e) {
    console.error('Error loading app data, recovering cleanly to empty state:', e);
    return createEmptyAppData();
  }
}

export function saveAppData(data: AppData, accountScopeId?: string | null): void {
  try {
    const storageKey = getStorageKeyForAccount(accountScopeId);
    const payload: AppData = {
      ...data,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    };
    localStorage.setItem(storageKey, JSON.stringify(payload));
  } catch (e) {
    console.error('Failed to save to localStorage', e);
  }
}

// Isolated Demo Mode Persistence
export function isDemoModeEnabled(): boolean {
  try {
    return localStorage.getItem(DEMO_MODE_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setDemoModeEnabled(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(DEMO_MODE_FLAG_KEY, 'true');
    } else {
      localStorage.removeItem(DEMO_MODE_FLAG_KEY);
    }
  } catch (e) {
    console.warn('Demo mode flag update failed:', e);
  }
}

export function loadDemoAppData(): AppData {
  try {
    const raw = localStorage.getItem(DEMO_DATA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return migrateAppData(parsed);
    }
  } catch {
    // Recreate clean demo dataset on parse error
  }
  const freshDemo = createDemoAppData();
  saveDemoAppData(freshDemo);
  return freshDemo;
}

export function saveDemoAppData(data: AppData): void {
  try {
    localStorage.setItem(DEMO_DATA_STORAGE_KEY, JSON.stringify({
      ...data,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    }));
  } catch (e) {
    console.warn('Failed to save demo data:', e);
  }
}

export function resetDemoAppData(): AppData {
  const fresh = createDemoAppData();
  saveDemoAppData(fresh);
  return fresh;
}

/**
 * Calculates Estimated 1RM via Epley formula
 * 1RM = Weight * (1 + Reps / 30)
 */
export function calculateEstimated1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  const est = weight * (1 + reps / 30);
  return Math.round(est * 10) / 10;
}

/**
 * Calculates working target weight based on 1RM and exercise relative ratio.
 * Never invents working weights when benchmark 1RM is not configured.
 */
export function calculateTargetWeight(
  exercise: ExerciseDefinition,
  profile: UserProfile,
  customRatios?: Record<string, number>,
  intensityOverride?: number
): {
  targetWeight: number;
  benchmarkWeight: number;
  ratio: number;
  estimatedExerciseMax: number;
  intensityPercent: number;
  isCalibrated: boolean;
  displayText: string;
} {
  const benchmarkLift = exercise.primaryBenchmark;
  const benchmarkWeight = profile?.oneRepMax?.[benchmarkLift] ?? 0;
  const ratio = customRatios?.[exercise.id] ?? exercise.relativeLoadRatio;
  const targetIntensity =
    intensityOverride ??
    profile?.exerciseIntensityOverrides?.[exercise.id] ??
    profile?.targetIntensityPercentage ??
    80;
  const intensity = targetIntensity / 100;
  const intensityPercent = Math.round(targetIntensity);

  if (!ratio || ratio <= 0 || !benchmarkWeight || benchmarkWeight <= 0) {
    return {
      targetWeight: 0,
      benchmarkWeight: benchmarkWeight || 0,
      ratio: ratio || 0,
      estimatedExerciseMax: 0,
      intensityPercent,
      isCalibrated: false,
      displayText: '1RM not configured',
    };
  }

  const estimatedExerciseMax = Math.round(benchmarkWeight * ratio * 10) / 10;
  const rawTarget = estimatedExerciseMax * intensity;

  const unit = profile.unit || 'kg';
  let rounded = 0;
  if (unit === 'lbs') {
    const inc = exercise.isDumbbell ? 2.5 : 5;
    rounded = Math.round(rawTarget / inc) * inc;
  } else if (exercise.isDumbbell) {
    rounded = Math.round(rawTarget * 2) / 2;
  } else {
    rounded = Math.round(rawTarget / 2.5) * 2.5;
  }

  const minLoad = unit === 'lbs' ? (exercise.isDumbbell ? 5 : 20) : (exercise.isDumbbell ? 2.5 : 10);
  const targetWeight = Math.max(rounded, minLoad);
  const displayText = `${targetWeight} ${unit} · ${intensityPercent}% estimated exercise maximum`;

  return {
    targetWeight,
    benchmarkWeight,
    ratio,
    estimatedExerciseMax,
    intensityPercent,
    isCalibrated: true,
    displayText,
  };
}

/**
 * Executes a complete, clean reset of recorded personal training data,
 * strictly preserving selected preferences, exercise catalogue, custom split definitions,
 * and never injecting fabricated workouts or strength numbers.
 */
export function resetRecordedPersonalData(accountScopeId?: string | null): AppData {
  const current = loadAppData(accountScopeId);

  const cleanedProfile: UserProfile = {
    ...current.profile,
    oneRepMax: {
      squat: 0,
      bench: 0,
      deadlift: 0,
    },
    oneRepMaxLastUpdated: undefined,
    bodyweightKg: undefined,
    lastWorkoutTimestamp: null,
    muscleRecoveryTimestamps: {},
    lastSplitIndex: 0,
    activeSplitProgramId: current.profile.activeSplitProgramId || 'mentzer-heavy-duty',
    extraRestDaysDueToStalls: 0,
    isDeloadWeekActive: false,
    overrides: [],
    showPercentages: current.profile.showPercentages ?? true,
    exercisePercentageOverrides: {},
    exerciseIntensityOverrides: {},
  };

  const emptyData: AppData = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    profile: cleanedProfile,
    sessions: [],
    customExerciseRatios: {},
    customExercises: current.customExercises || [],
    customSplitPrograms: current.customSplitPrograms || [],
    nutritionLogs: [],
    bodyMeasurements: [],
    progressPhotos: [],
    milestones: [],
    achievements: [],
    gamification: {
      totalXP: 0,
      currentRank: 'Novice',
      currentLevel: 1,
      prestigeLevel: 0,
      equippedTitle: 'Novice Recruit',
      pinnedAchievementIds: [],
      xpTransactions: [],
      earnedTitles: [],
      questChains: [],
      dailyChallenges: [],
      weeklyChallenges: [],
      monthlyQuests: [],
      achievements: {},
      settings: {
        soundEnabled: current.gamification?.settings?.soundEnabled ?? true,
        animationsEnabled: current.gamification?.settings?.animationsEnabled ?? true,
        showHiddenBeforeUnlock: current.gamification?.settings?.showHiddenBeforeUnlock ?? false,
      },
    },
    customPlates: current.customPlates,
    aiChatHistory: [],
    walkingData: {
      dailyStepGoal: current.walkingData?.dailyStepGoal || 10000,
      strideLengthMeters: current.walkingData?.strideLengthMeters || 0.76,
      records: {},
      walks: [],
    },
    sbdState: createInitialSBDState(cleanedProfile),
  };

  saveAppData(emptyData, accountScopeId);

  try {
    const sessionKey = accountScopeId && accountScopeId !== 'guest'
      ? `praxis_active_session_${accountScopeId.replace(/[^a-zA-Z0-9_-]/g, '_')}`
      : 'praxis_active_session';
    localStorage.removeItem(sessionKey);
    localStorage.removeItem('praxis_active_session');
    localStorage.removeItem(SBD_TIMER_STORAGE_KEY);
    localStorage.removeItem('praxis_workout_history');
    localStorage.removeItem('praxis_nutrition_log');
    localStorage.removeItem('praxis_physique_photos');
    localStorage.removeItem('praxis_bodyweight_history');
    localStorage.removeItem('praxis_walk_logs');
    localStorage.removeItem('praxis_debrief_history');
  } catch (e) {
    console.warn('Storage purge warning:', e);
  }

  return emptyData;
}

/**
 * Converts kg to lbs or vice versa
 */
export function convertWeight(weight: number, from: WeightUnit, to: WeightUnit): number {
  if (from === to) return weight;
  if (from === 'kg' && to === 'lbs') {
    return Math.round(weight * 2.20462 * 2) / 2;
  }
  return Math.round((weight / 2.20462) * 2) / 2;
}

/**
 * Finds the latest session log for a given exercise ID (or specific exerciseEntryId)
 */
export function getLatestExerciseLog(
  sessions: WorkoutSession[],
  exerciseId: string,
  exerciseEntryId?: string
): ExerciseSessionLog | null {
  if (exerciseEntryId) {
    for (const session of sessions) {
      const exact = session.exercises.find((ex) => ex.exerciseEntryId === exerciseEntryId);
      if (exact) return exact;
    }
  }
  for (const session of sessions) {
    const match = session.exercises.find((ex) => ex.exerciseId === exerciseId);
    if (match) return match;
  }
  return null;
}

import type { ExercisePrescription } from '../types';

/**
 * Collects complete history for an exercise across all sessions (oldest to newest)
 */
export function getExerciseHistory(sessions: WorkoutSession[], exerciseId: string): Array<{
  sessionId: string;
  exerciseEntryId?: string;
  date: string;
  weight: number;
  reps: number;
  rir?: number;
  rpe?: number;
  tempo?: string;
  verdict: OverloadVerdict;
  hasNegativeOnly: boolean;
  isSubmaximal: boolean;
  estimated1RM: number;
  totalVolume: number;
  deltaWeight: number;
  deltaReps: number;
  splitName: string;
  sets: SetLog[];
  notes?: string;
  prescribed?: ExercisePrescription;
  performedNotes?: string;
}> {
  const history: Array<{
    sessionId: string;
    exerciseEntryId?: string;
    date: string;
    weight: number;
    reps: number;
    rir?: number;
    rpe?: number;
    tempo?: string;
    verdict: OverloadVerdict;
    hasNegativeOnly: boolean;
    isSubmaximal: boolean;
    estimated1RM: number;
    totalVolume: number;
    deltaWeight: number;
    deltaReps: number;
    splitName: string;
    sets: SetLog[];
    notes?: string;
    prescribed?: ExercisePrescription;
    performedNotes?: string;
  }> = [];

  const sorted = [...sessions].sort(
    (a, b) => new Date(a.completedAt || a.timestamp).getTime() - new Date(b.completedAt || b.timestamp).getTime()
  );

  for (const s of sorted) {
    const matches = s.exercises.filter((e) => e.exerciseId === exerciseId);
    for (const ex of matches) {
      if (Array.isArray(ex.sets) && ex.sets.length === 0) continue;
      const workingSet = ex.sets.find((set) => !set.isWarmup) || ex.sets[0];
      const est1RM = ex.estimated1RM || calculateEstimated1RM(ex.workingWeight, ex.workingReps);

      history.push({
        sessionId: s.id,
        exerciseEntryId: ex.exerciseEntryId,
        date: s.completedAt || s.timestamp,
        weight: ex.workingWeight,
        reps: ex.workingReps,
        rir: workingSet?.rir,
        rpe: workingSet?.rpe,
        tempo: workingSet?.tempo,
        verdict: ex.verdict,
        hasNegativeOnly: workingSet?.isNegativeOnly || false,
        isSubmaximal: workingSet ? !workingSet.reachedFailure : false,
        estimated1RM: est1RM,
        totalVolume: ex.totalVolume || ex.workingWeight * ex.workingReps,
        deltaWeight: ex.deltaWeight || 0,
        deltaReps: ex.deltaReps || 0,
        splitName: s.splitName || 'Heavy Duty Session',
        sets: ex.sets || [],
        notes: ex.performedNotes || workingSet?.notes,
        prescribed: ex.prescribed,
        performedNotes: ex.performedNotes,
      });
    }
  }

  return history;
}

/**
 * Checks if this exercise has 2 consecutive stalls (NO_PROGRESS)
 */
export function checkConsecutiveStalls(sessions: WorkoutSession[], exerciseId: string): boolean {
  const history = getExerciseHistory(sessions, exerciseId);
  if (history.length < 2) return false;
  const last1 = history[history.length - 1];
  const last2 = history[history.length - 2];
  return last1.verdict === 'NO_PROGRESS' && last2.verdict === 'NO_PROGRESS';
}

/**
 * Generates an intelligent progressive overload recommendation
 */
export function generateProgressionRecommendation(
  exercise: ExerciseDefinition,
  sessions: WorkoutSession[],
  unit: WeightUnit
): ProgressionRecommendation {
  const history = getExerciseHistory(sessions, exercise.id);

  if (history.length === 0) {
    return {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      type: 'MAINTAIN',
      currentWeight: 0,
      currentReps: 0,
      targetWeight: 0,
      targetReps: 8,
      reasoning: 'Initial baseline set. Target 6–10 repetitions with strict 4-second eccentric cadence to gauge failure point.',
      confidence: 'LOW',
    };
  }

  const latest = history[history.length - 1];
  const isStalled = checkConsecutiveStalls(sessions, exercise.id);

  const repCeiling = exercise.category === 'shoulders' || exercise.category === 'arms' ? 12 : 10;
  const repFloor = 6;

  if (isStalled) {
    return {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      type: 'INVESTIGATE_STALL',
      currentWeight: latest.weight,
      currentReps: latest.reps,
      targetWeight: latest.weight,
      targetReps: latest.reps,
      reasoning: 'Two consecutive sessions without load or rep progression. Consider reviewing sleep, form consistency, nutrition, or allowing extra recovery before repeating.',
      confidence: 'HIGH',
    };
  }

  if (latest.reps >= repCeiling && !latest.isSubmaximal) {
    const increment =
      unit === 'lbs' ? (exercise.isDumbbell ? 2.5 : 5) : (exercise.isDumbbell ? 2 : 2.5);
    return {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      type: 'INCREASE_LOAD',
      currentWeight: latest.weight,
      currentReps: latest.reps,
      targetWeight: latest.weight + increment,
      targetReps: repFloor,
      reasoning: `Repetition ceiling (${repCeiling} reps) achieved with true failure. Increase load by +${increment} ${unit} and reset target to ${repFloor} reps.`,
      confidence: 'HIGH',
    };
  }

  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    type: 'INCREASE_REPS',
    currentWeight: latest.weight,
    currentReps: latest.reps,
    targetWeight: latest.weight,
    targetReps: latest.reps + 1,
    reasoning: `Maintain ${latest.weight} ${unit}. Progressive overload target: achieve ${latest.reps + 1} reps with strict 4-0-2-0 tempo.`,
    confidence: 'HIGH',
  };
}

/**
 * Resets history for a single exercise from all sessions
 */
export function resetSingleExerciseHistory(
  sessions: WorkoutSession[],
  exerciseId: string
): WorkoutSession[] {
  return sessions
    .map((session) => ({
      ...session,
      exercises: session.exercises.filter((ex) => ex.exerciseId !== exerciseId),
    }))
    .filter((session) => session.exercises.length > 0);
}

/**
 * Resets all session history (clear ledger)
 */
export function resetAllSessionHistory(): WorkoutSession[] {
  return [];
}

/**
 * Computes Rest Discipline Score
 */
export function calculateRestDisciplineScore(sessions: WorkoutSession[], _profile: UserProfile): number {
  if (sessions.length === 0) return 100;
  const recentSessions = sessions.slice(0, 8);
  const total = recentSessions.length;
  const overriddenCount = recentSessions.filter((s) => s.wasRecoveryOverridden).length;
  const score = Math.max(10, Math.round(((total - overriddenCount) / total) * 100));
  return score;
}

/**
 * Export JSON backup
 */
export function exportDataAsJson(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `heavyduty-backup-${getLocalDateKey()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Export workout history to CSV format
 */
export function exportWorkoutHistoryAsCSV(sessions: WorkoutSession[], unit: WeightUnit): void {
  const headers = [
    'Date',
    'Split',
    'Exercise',
    'Set Number',
    'Set Type',
    `Weight (${unit})`,
    'Reps',
    'RIR',
    'RPE',
    'Tempo',
    'Verdict',
    'Negative-Only',
    'Form Notes',
  ];

  const rows: string[] = [headers.join(',')];

  sessions.forEach((s) => {
    const dateStr = getLocalDateKeyFromIso(s.completedAt || s.timestamp);
    const splitName = `"${s.splitName.replace(/"/g, '""')}"`;

    s.exercises.forEach((ex) => {
      const exName = `"${ex.exerciseName.replace(/"/g, '""')}"`;
      ex.sets.forEach((st) => {
        const row = [
          dateStr,
          splitName,
          exName,
          st.setNumber,
          st.isWarmup ? 'Warmup' : 'Working (Failure)',
          st.weight,
          st.reps,
          st.rir ?? (st.reachedFailure ? 0 : 1),
          st.rpe ?? 10,
          st.tempo ? `"${st.tempo}"` : '"4-0-2-0"',
          ex.verdict,
          st.isNegativeOnly ? 'Yes' : 'No',
          st.notes ? `"${st.notes.replace(/"/g, '""')}"` : '""',
        ];
        rows.push(row.join(','));
      });
    });
  });

  const csvContent = rows.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `heavyduty-training-log-${getLocalDateKey()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
