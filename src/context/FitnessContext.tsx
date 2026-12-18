import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  ActiveTab,
  AppData,
  AutoregulationEvent,
  CATSetRecord,
  ChatMessage,
  ClusterProtocolConfig,
  ClusterProtocolId,
  ClusterRepRecord,
  CoachInsight,
  Exercise,
  ExerciseDefinition,
  ExerciseSessionLog,
  NutritionLog,
  NutritionEntry,
  PhysiquePhoto,
  ProtocolRunRecord,
  ReferenceHistoryEntry,
  ReferenceMaxSource,
  SavedCustomProtocol,
  SavedSBDPreset,
  SBDLiftConfig,
  SBDLiftKey,
  SBDPresetId,
  SBDProgramme,
  SBDReadinessCheck,
  SBDSessionBlockRecord,
  SBDState,
  SBDTimerMode,
  SBDTimerState,
  SBDWeekNumber,
  SplitDayDefinition,
  SplitRoutine,
  StrengthAssessment,
  Trophy,
  UserProfile,
  WalkEntry,
  WorkoutSession,
  WorkoutSet,
  WorkoutSplitProgram,
} from '../types';
import { ALL_EXERCISES } from '../data/defaultExercises';
import {
  DEFAULT_HEAVY_DUTY_SPLIT,
  PRESET_WORKOUT_SPLITS,
} from '../data/workoutSplits';
import {
  loadAppData,
  saveAppData,
  resetRecordedPersonalData,
  calculateRestDisciplineScore,
  calculateEstimated1RM,
  calculateTargetWeight,
  getLatestExerciseLog,
  sortBodyMeasurements,
  getLatestBodyweightKg,
  createExerciseEntryId,
  isDemoModeEnabled,
  setDemoModeEnabled,
  loadDemoAppData,
  saveDemoAppData,
  resetDemoAppData,
  INITIAL_PROFILE,
} from '../utils/storage';
import { useAuth } from './AuthContext';
import {
  MASTER_ACHIEVEMENTS_CATALOG,
  evaluateGamification,
} from '../utils/gamificationEngine';
import {
  adjustSBDTimerSeconds,
  applyPresetToLiftConfig,
  buildCycleFromProgramme,
  calculateRpeAdjustedE1RM,
  calculateSBDLoad,
  checkRepeatedPoorPerformance,
  cloneWeeklyPrescriptions,
  createIdleTimerState,
  createInitialSBDState,
  evaluateAssessmentProgression,
  getEffectiveReference,
  getEquipmentIncrement,
  getLiftDisplayName,
  getSbdLiftsForSplitDay,
  getSBDTimerRemainingSec,
  loadPersistedSBDTimer,
  migrateAndEnsureSBDData,
  pauseSBDTimer,
  resumeSBDTimer,
  roundToEquipmentIncrement,
  savePersistedSBDTimer,
  startSBDTimer,
} from '../utils/sbdEngine';
import {
  createBaseConfig,
  DEFAULT_COMMERCIAL_GYM_BLOCKS,
  FOUR_QUARTER_TEMPLATE_QUARTERS,
  getProtocolDisplayName,
} from '../data/clusterProtocols';
import {
  buildExtendedPrescriptionPlan,
  buildProtocolExecutionPlan,
  calculateEccentricOverloadLoads,
  weekPrescriptionToProtocolConfig,
} from '../utils/protocolEngine';
import {
  buildExercisePrescriptionSnapshot,
  resolveExerciseWorkingWeight,
} from '../utils/prescriptionWeight';
import {
  assessDayMuscleReadiness,
  CanonicalMuscleId,
  computeAllMuscleExposure,
  computeMuscleGroupSummaries,
  DayMuscleReadinessReport,
  extractMuscleTimestampsFromSession,
  hasPerformedWorkingWork,
  mergeMuscleRecoveryTimestamps,
  MuscleExposureSummary,
  MuscleGroupRecoverySummary,
} from '../utils/recoveryEngine';
import { getLocalDateKey, formatLocalDateDisplay } from '../utils/dateUtils';
import { postAuthenticatedAi } from '../utils/aiAuthFetch';
import {
  savePhotoImage,
  loadAllPhotoImagesForScope,
  deletePhotoImage,
  purgePhotoImagesForScope,
} from '../utils/photoDb';

const createInitialCoachMessage = (): ChatMessage => ({
  id: 'msg-1',
  sender: 'assistant',
  text: "I'm your Heavy Duty training assistant. Ask about your logged sessions, recovery schedule, exercise execution, or progression—observations are grounded in your recorded workout history.",
  timestamp: Date.now(),
});

interface SubmitAssessmentInput {
  lift: SBDLiftKey;
  mode: 'submaximal' | 'true_1rm';
  submaxAttempt?: {
    load: number;
    reps: number;
    rpe: number;
    techniqueRating: 'Clean' | 'Controlled' | 'Technical Deviation';
    notes?: string;
  };
  true1RMAttempts?: Array<{
    load: number;
    success: boolean;
    rpe?: number;
    notes?: string;
  }>;
  testedMax?: number;
}

interface FitnessContextType {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  commandSheetOpen: boolean;
  setCommandSheetOpen: (open: boolean) => void;

  // App Data & Profile
  appData: AppData;
  profile: UserProfile;
  updateProfile: (partial: Partial<UserProfile>) => void;
  sessions: WorkoutSession[];

  // Splits & Programmes
  activeSplitId: string;
  setActiveSplitId: (id: string) => void;
  activeSplitProgram: WorkoutSplitProgram;
  setActiveSplitProgramId: (programId: string) => void;
  allSplits: WorkoutSplitProgram[];
  splits: SplitRoutine[];
  currentSplitDay: SplitDayDefinition;
  advanceSplitDay: () => void;
  addCustomSplitProgram: (program: WorkoutSplitProgram) => void;
  updateCustomSplitProgram: (program: WorkoutSplitProgram) => void;
  deleteCustomSplitProgram: (programId: string) => void;

  // Exercises Catalogue
  exercises: Exercise[];
  allExercises: ExerciseDefinition[];

  // Workout Session State & Persistence
  activeWorkoutSession: WorkoutSession | null;
  startActiveWorkoutSession: (
    day?: SplitDayDefinition,
    wasRecoveryOverridden?: boolean,
    overrideReason?: string,
    options?: { isExtraUnscheduled?: boolean }
  ) => void;
  updateActiveWorkoutSession: (session: WorkoutSession) => void;
  finishActiveWorkoutSession: (completedSession: WorkoutSession) => WorkoutSession;
  cancelActiveWorkoutSession: () => void;

  // SBD Cluster Training & Four-Week Progression Engine
  sbdState: SBDState;
  sbdTimer: SBDTimerState;
  startSbdRestTimer: (params: {
    mode: SBDTimerMode;
    durationSec: number;
    label: string;
    lift?: SBDLiftKey;
    sessionId?: string;
  }) => void;
  pauseSbdTimerState: () => void;
  resumeSbdTimerState: () => void;
  skipSbdTimerState: () => void;
  resetSbdTimerState: (durationSec?: number) => void;
  adjustSbdTimerState: (deltaSec: number) => void;
  updateSbdProgramme: (updater: (prev: SBDProgramme) => SBDProgramme) => void;
  updateSbdLiftConfig: (lift: SBDLiftKey, updater: (prev: SBDLiftConfig) => SBDLiftConfig) => void;
  applySbdPreset: (lift: SBDLiftKey, presetId: SBDPresetId) => void;
  saveCustomSbdPreset: (name: string, description: string) => void;
  applySavedSbdPreset: (presetId: string) => void;
  deleteSavedSbdPreset: (presetId: string) => void;
  setSbdReferenceMax: (
    lift: SBDLiftKey,
    value: number,
    source: ReferenceMaxSource,
    note?: string,
    syncProfile1RM?: boolean
  ) => void;
  startNewSbdCycle: () => void;
  pauseSbdCycle: () => void;
  resumeSbdCycle: () => void;
  resetSbdCycle: () => void;
  setSbdCycleWeek: (week: SBDWeekNumber) => void;
  skipSbdCycle: () => void;
  recordSbdReadiness: (check: SBDReadinessCheck) => void;
  upsertActiveSbdBlock: (block: SBDSessionBlockRecord) => void;
  saveCustomProtocol: (input: Omit<SavedCustomProtocol, 'id' | 'createdAt'>) => SavedCustomProtocol;
  deleteCustomProtocol: (id: string) => void;
  switchActiveBlockProtocol: (
    blockId: string,
    newProtocolId: ClusterProtocolId,
    overrideConfig?: Partial<ClusterProtocolConfig>
  ) => void;
  upsertActiveProtocolRun: (run: ProtocolRunRecord) => void;
  startExtraProtocolWorkoutSession: (params: {
    mode: 'timed_commercial_gym' | 'four_quarter_powerbuilding' | 'exercise_protocol';
    title?: string;
    protocolConfig?: ClusterProtocolConfig;
    exerciseId?: string;
    sbdLift?: SBDLiftKey;
  }) => void;
  submitSbdAssessment: (input: SubmitAssessmentInput) => StrengthAssessment;
  resolveSbdAssessment: (
    assessmentId: string,
    decision: 'accepted' | 'maintained' | 'manual_increase' | 'manual_decrease' | 'reassess',
    manualValue?: number,
    syncProfile1RM?: boolean
  ) => void;
  advanceToNextSbdCycle: () => void;

  // Legacy/Compatibility Workout History
  workoutHistory: WorkoutSet[];
  logWorkoutSet: (set: Omit<WorkoutSet, 'id' | 'timestamp' | 'date'>) => WorkoutSet;

  // Strength 1RM Benchmarks & Custom Ratios
  oneRepMaxes: { squat: number; bench: number; deadlift: number };
  updateOneRepMax: (lift: 'squat' | 'bench' | 'deadlift', val: number) => void;
  customExerciseRatios: Record<string, number>;
  updateCustomRatio: (exerciseId: string, ratio: number) => void;
  resetCustomRatio: (exerciseId: string) => void;
  resetCustomRatios: () => void;
  updateExerciseIntensityOverride: (exerciseId: string, intensity: number) => void;

  // Walking & Active Recovery
  walks: WalkEntry[];
  logWalk: (walk: Omit<WalkEntry, 'id' | 'timestamp'>) => void;
  resetWalkingData: () => void;

  // Nutrition & Body Measurements
  nutrition: NutritionLog;
  updateNutrition: (data: Partial<NutritionLog>) => void;
  nutritionLogs: NutritionEntry[];
  addNutritionEntry: (entry: NutritionEntry) => void;
  deleteNutritionEntry: (id: string) => void;
  resetNutritionData: (todayOnly?: boolean) => void;
  bodyweightHistory: { date: string; weightKg: number }[];
  latestBodyweightKg: number | null;
  logBodyweight: (weightKg: number) => void;
  resetPhysiqueData: () => void;
  resetPhysiqueAndMacros: () => void;

  // Progress Photos
  photos: PhysiquePhoto[];
  addPhoto: (photo: PhysiquePhoto) => void;
  updatePhoto: (photo: PhysiquePhoto) => void;
  deletePhoto: (photoId: string) => void;

  // Gamification & Quests
  trophies: Trophy[];
  masterAchievements: any[];

  // Coach Desk
  coachInsights: CoachInsight[];
  messages: ChatMessage[];
  sendMessage: (text: string) => Promise<void>;
  isAnalyzingCoach: boolean;

  // Biological Readiness & Per-Muscle Recovery Guidance
  restDisciplinePercent: number;
  lastWorkoutTimestamp: number;
  restDaysTarget: number;
  daysResting: number;
  isSystemPrimed: boolean;
  dayMuscleReadiness: DayMuscleReadinessReport;
  muscleExposureMap: Record<CanonicalMuscleId, MuscleExposureSummary>;
  muscleGroupRecovery: MuscleGroupRecoverySummary[];

  // In-Runner Exercise Navigation & Substitution
  activeExerciseIndex: number;
  setActiveExerciseIndex: (idx: number) => void;
  reorderActiveSplitExercises: (newOrder: string[]) => void;
  substituteActiveExercise: (entryIndex: number, newExerciseId: string) => void;

  // Demo Mode & Account-Scoped Data Reset
  isDemoMode: boolean;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  resetDemoData: () => void;
  resetAllData: () => void;
}

const FitnessContext = createContext<FitnessContextType | undefined>(undefined);

const getActiveSessionStorageKey = (scopeId: string, demo: boolean) => {
  if (demo) return 'praxis_demo_active_session';
  if (!scopeId || scopeId === 'guest') return 'praxis_active_session';
  return `praxis_active_session_${scopeId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
};

export const FitnessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const accountScopeId = user?.uid || 'guest';

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [commandSheetOpen, setCommandSheetOpen] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => isDemoModeEnabled());

  // Unified App Data (isolated between personal account-scoped storage and Demo Mode)
  const [appData, setAppData] = useState<AppData>(() =>
    isDemoModeEnabled() ? loadDemoAppData() : loadAppData(accountScopeId)
  );

  // Active workout runner session (scoped per account / demo mode)
  const [activeWorkoutSession, setActiveWorkoutSession] = useState<WorkoutSession | null>(() => {
    try {
      const key = getActiveSessionStorageKey(accountScopeId, isDemoModeEnabled());
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Persistent SBD dual timer (Intra-cluster Timer A / Inter-block Timer B / CAT Rest)
  const [sbdTimer, setSbdTimer] = useState<SBDTimerState>(() => loadPersistedSBDTimer());

  const [activeExerciseIndex, setActiveExerciseIndex] = useState(0);
  const [isAnalyzingCoach, setIsAnalyzingCoach] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const syncClock = () => setNowMs(Date.now());
    const interval = window.setInterval(syncClock, 60000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncClock();
    };
    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const photoScopeKey = isDemoMode ? 'demo' : accountScopeId;
  const [photoImageMap, setPhotoImageMap] = useState<Record<string, string>>({});

  // Chat messages (isolated per account/demo session)
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createInitialCoachMessage()]);

  // Reload personal dataset & isolate coach chat whenever signed-in account or demo mode changes
  const prevScopeRef = React.useRef<{ scope: string; demo: boolean }>({
    scope: accountScopeId,
    demo: isDemoMode,
  });
  useEffect(() => {
    if (
      prevScopeRef.current.scope === accountScopeId &&
      prevScopeRef.current.demo === isDemoMode
    ) {
      return;
    }
    prevScopeRef.current = { scope: accountScopeId, demo: isDemoMode };

    if (isDemoMode) {
      setAppData(loadDemoAppData());
    } else {
      setAppData(loadAppData(accountScopeId));
    }

    try {
      const sessionKey = getActiveSessionStorageKey(accountScopeId, isDemoMode);
      const savedSession = localStorage.getItem(sessionKey);
      setActiveWorkoutSession(savedSession ? JSON.parse(savedSession) : null);
    } catch {
      setActiveWorkoutSession(null);
    }
    setActiveExerciseIndex(0);
    setMessages([createInitialCoachMessage()]);
  }, [accountScopeId, isDemoMode]);

  // Hydrate photo images from IndexedDB and migrate any legacy inline data URLs out of localStorage
  const hasLegacyInlinePhotos = useMemo(
    () =>
      (appData.progressPhotos || []).some(
        (p) => typeof p.imageDataUrl === 'string' && p.imageDataUrl.startsWith('data:')
      ),
    [appData.progressPhotos]
  );

  useEffect(() => {
    let cancelled = false;

    const syncPhotosFromIndexedDb = async () => {
      const storedMap = await loadAllPhotoImagesForScope(photoScopeKey);
      const legacyEntries = (appData.progressPhotos || []).filter(
        (p) => typeof p.imageDataUrl === 'string' && p.imageDataUrl.startsWith('data:')
      );

      if (legacyEntries.length > 0) {
        const nextMap = { ...storedMap };
        await Promise.all(
          legacyEntries.map(async (entry) => {
            nextMap[entry.id] = entry.imageDataUrl;
            await savePhotoImage(photoScopeKey, entry.id, entry.imageDataUrl);
          })
        );
        if (!cancelled) {
          setPhotoImageMap(nextMap);
          setAppData((prev) => ({
            ...prev,
            progressPhotos: (prev.progressPhotos || []).map((p) =>
              typeof p.imageDataUrl === 'string' && p.imageDataUrl.startsWith('data:')
                ? { ...p, imageDataUrl: '' }
                : p
            ),
          }));
        }
      } else if (!cancelled) {
        setPhotoImageMap(storedMap);
      }
    };

    syncPhotosFromIndexedDb();
    return () => {
      cancelled = true;
    };
  }, [photoScopeKey, hasLegacyInlinePhotos]);

  // Persist appData cleanly to either isolated demo store or account-scoped personal store
  useEffect(() => {
    if (isDemoMode) {
      saveDemoAppData(appData);
    } else {
      saveAppData(appData, accountScopeId);
    }
  }, [appData, accountScopeId, isDemoMode]);

  // Persist active workout session under account-scoped or demo key
  useEffect(() => {
    const key = getActiveSessionStorageKey(accountScopeId, isDemoMode);
    if (activeWorkoutSession) {
      try {
        localStorage.setItem(key, JSON.stringify(activeWorkoutSession));
      } catch (e) {
        console.error('Failed to save active session', e);
      }
    } else {
      localStorage.removeItem(key);
    }
  }, [activeWorkoutSession, accountScopeId, isDemoMode]);

  // Persist SBD timer state whenever it changes
  useEffect(() => {
    savePersistedSBDTimer(sbdTimer);
  }, [sbdTimer]);

  const profile = appData.profile || INITIAL_PROFILE;
  const sessions = appData.sessions || [];
  const customExerciseRatios = useMemo(
    () => appData.customExerciseRatios || {},
    [appData.customExerciseRatios]
  );

  const sbdState: SBDState = useMemo(() => {
    return migrateAndEnsureSBDData(appData.sbdState, profile);
  }, [appData.sbdState, profile]);

  const updateSbdState = useCallback(
    (updater: (prev: SBDState) => SBDState) => {
      setAppData((prev) => {
        const currentSbd = migrateAndEnsureSBDData(prev.sbdState, prev.profile || INITIAL_PROFILE);
        return {
          ...prev,
          sbdState: updater(currentSbd),
        };
      });
    },
    []
  );

  // Timer Actions
  const startSbdRestTimer = useCallback(
    (params: {
      mode: SBDTimerMode;
      durationSec: number;
      label: string;
      lift?: SBDLiftKey;
      sessionId?: string;
    }) => {
      setSbdTimer(startSBDTimer(params));
    },
    []
  );

  const pauseSbdTimerState = useCallback(() => {
    setSbdTimer((prev) => pauseSBDTimer(prev));
  }, []);

  const resumeSbdTimerState = useCallback(() => {
    setSbdTimer((prev) => resumeSBDTimer(prev));
  }, []);

  const skipSbdTimerState = useCallback(() => {
    setSbdTimer(createIdleTimerState());
  }, []);

  const resetSbdTimerState = useCallback((durationSec?: number) => {
    setSbdTimer((prev) => {
      if (prev.mode === 'idle') return prev;
      return startSBDTimer({
        mode: prev.mode,
        durationSec: durationSec ?? (prev.durationSec || 30),
        label: prev.label,
        lift: prev.lift,
        sessionId: prev.sessionId,
      });
    });
  }, []);

  const adjustSbdTimerState = useCallback((deltaSec: number) => {
    setSbdTimer((prev) => adjustSBDTimerSeconds(prev, deltaSec));
  }, []);

  const updateProfile = (partial: Partial<UserProfile>) => {
    setAppData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...partial,
      },
    }));
  };

  // Preset splits + custom splits
  const allSplits = useMemo(() => {
    const custom = appData.customSplitPrograms || [];
    return [...PRESET_WORKOUT_SPLITS, ...custom];
  }, [appData.customSplitPrograms]);

  // Active split program: defaults strictly to DEFAULT_HEAVY_DUTY_SPLIT
  const activeSplitProgram = useMemo(() => {
    const id = profile.activeSplitProgramId || 'mentzer-heavy-duty';
    return allSplits.find((s) => s.id === id) || DEFAULT_HEAVY_DUTY_SPLIT;
  }, [allSplits, profile.activeSplitProgramId]);

  // Active day in the split rotation: calculated from profile.lastSplitIndex
  const currentSplitDay = useMemo(() => {
    const days = activeSplitProgram.days;
    if (!days || days.length === 0) return DEFAULT_HEAVY_DUTY_SPLIT.days[0];
    const index = Math.abs(profile.lastSplitIndex || 0) % days.length;
    return days[index];
  }, [activeSplitProgram, profile.lastSplitIndex]);

  const activeSplitId = currentSplitDay.id;

  const setActiveSplitProgramId = (programId: string) => {
    updateProfile({
      activeSplitProgramId: programId,
      lastSplitIndex: 0,
    });
  };

  const setActiveSplitId = (splitId: string) => {
    const dayIndex = activeSplitProgram.days.findIndex((d) => d.id === splitId);
    if (dayIndex !== -1) {
      updateProfile({ lastSplitIndex: dayIndex });
    }
  };

  const advanceSplitDay = () => {
    const days = activeSplitProgram.days;
    if (!days || days.length === 0) return;
    const nextIndex = ((profile.lastSplitIndex || 0) + 1) % days.length;
    updateProfile({ lastSplitIndex: nextIndex });
  };

  const addCustomSplitProgram = (program: WorkoutSplitProgram) => {
    setAppData((prev) => ({
      ...prev,
      customSplitPrograms: [...(prev.customSplitPrograms || []), program],
    }));
  };

  const updateCustomSplitProgram = (program: WorkoutSplitProgram) => {
    setAppData((prev) => {
      const custom = prev.customSplitPrograms || [];
      const exists = custom.some((p) => p.id === program.id);
      return {
        ...prev,
        customSplitPrograms: exists
          ? custom.map((p) => (p.id === program.id ? program : p))
          : [...custom, program],
      };
    });
  };

  const deleteCustomSplitProgram = (programId: string) => {
    setAppData((prev) => {
      const remaining = (prev.customSplitPrograms || []).filter((p) => p.id !== programId);
      const deletingActive = prev.profile?.activeSplitProgramId === programId;
      return {
        ...prev,
        customSplitPrograms: remaining,
        profile: deletingActive
          ? {
              ...prev.profile,
              activeSplitProgramId: DEFAULT_HEAVY_DUTY_SPLIT.id,
              lastSplitIndex: 0,
            }
          : prev.profile,
      };
    });
  };

  // Convert full exercise catalogue into Exercise format
  const exercises: Exercise[] = useMemo(() => {
    return ALL_EXERCISES.map((def) => ({
      id: def.id,
      name: def.name,
      muscle: def.category
        ? def.category.charAt(0).toUpperCase() + def.category.slice(1)
        : 'Legs',
      isCore30:
        Boolean(def.isHandwritten) ||
        def.id.includes('squat') ||
        def.id.includes('press') ||
        def.id.includes('row') ||
        def.id.includes('curls'),
      cadence: '4-0-2-0',
      defaultWeight: 0,
      defaultReps: 8,
      instructions: def.instructions || 'Control the eccentric cadence strictly.',
      mentzerPrinciple:
        def.notes || 'Maximum intensity triggers the adaptive machinery.',
      equipment: def.equipment,
      category: def.category,
      primaryBenchmark: def.primaryBenchmark,
      relativeLoadRatio: def.relativeLoadRatio,
      primaryMuscles: def.primaryMuscles,
      difficulty: def.difficulty,
      movementClassification: def.movementClassification,
      rangeOfMotion: def.rangeOfMotion,
      commonMistakes: def.commonMistakes,
      injuryConsiderations: def.injuryConsiderations,
    }));
  }, []);

  // Split routines compatibility
  const splits: SplitRoutine[] = useMemo(() => {
    return activeSplitProgram.days.map((day) => ({
      id: day.id,
      name: day.name,
      focus: day.focusMuscles?.join(', ') || day.description,
      exerciseIds: day.recommendedExerciseIds,
    }));
  }, [activeSplitProgram]);

  // Independent Per-Muscle Recovery & Global Readiness Calculations
  const restDaysTarget = (profile.defaultRecoveryDays ?? 4) + (profile.extraRestDaysDueToStalls || 0);
  const lastWorkoutTimestampMs = profile.lastWorkoutTimestamp
    ? new Date(profile.lastWorkoutTimestamp).getTime()
    : sessions && sessions.length > 0 && sessions[0].completedAt
    ? new Date(sessions[0].completedAt).getTime()
    : null;

  const msElapsed = lastWorkoutTimestampMs !== null ? nowMs - lastWorkoutTimestampMs : null;
  const daysResting = msElapsed !== null ? Math.max(0, +(msElapsed / 86400000).toFixed(1)) : 0;
  const isSystemPrimed = lastWorkoutTimestampMs === null || daysResting >= restDaysTarget;
  const restDisciplinePercent = calculateRestDisciplineScore(sessions, profile);
  const lastWorkoutTimestamp = lastWorkoutTimestampMs || 0;

  const muscleExposureMap = useMemo(
    () =>
      computeAllMuscleExposure({
        sessions,
        allExercises: ALL_EXERCISES,
        profile,
        windowDays: 14,
        nowMs,
      }),
    [sessions, profile, nowMs]
  );

  const muscleGroupRecovery = useMemo(
    () => computeMuscleGroupSummaries(muscleExposureMap),
    [muscleExposureMap]
  );

  const dayMuscleReadiness = useMemo(
    () =>
      assessDayMuscleReadiness({
        day: currentSplitDay,
        allExercises: ALL_EXERCISES,
        sessions,
        profile,
        nowMs,
      }),
    [currentSplitDay, sessions, profile, nowMs]
  );

  // Build immutable SBD block snapshot for a split day when starting a session
  const createInitialSbdBlocksForDay = (
    day: SplitDayDefinition,
    sessionId: string
  ): SBDSessionBlockRecord[] => {
    const mappedLifts = getSbdLiftsForSplitDay(day, sbdState.programme);
    if (mappedLifts.length === 0) return [];

    const weekNum = sbdState.activeCycle.currentWeek;
    const nowMs = Date.now();
    return mappedLifts.map((lift) => {
      const liftCfg = sbdState.programme.lifts[lift];
      const weekSpec =
        sbdState.activeCycle.weekSnapshots[lift]?.[weekNum] ||
        liftCfg.weeklyPrescriptions[weekNum];
      const eff = getEffectiveReference(liftCfg);
      const increment = getEquipmentIncrement(sbdState.programme, liftCfg, profile.unit);
      const protocolCfg = weekPrescriptionToProtocolConfig(weekSpec);
      const plan = buildExtendedPrescriptionPlan({
        prescription: weekSpec,
        referenceMax: eff.referenceMax,
        unit: profile.unit,
        increment,
      });

      const firstStepLoad = plan.steps[0]?.roundedLoad ?? 0;
      const primaryCalc = calculateSBDLoad(eff.referenceMax, plan.targetPercent, increment);
      const effectiveCat =
        plan.protocolId === 'josh_bryant_powerlifting' && protocolCfg.includeCatBlock !== false
          ? protocolCfg.catOverride || weekSpec.cat
          : weekSpec.cat;
      const catEnabled =
        plan.protocolId === 'josh_bryant_powerlifting'
          ? protocolCfg.includeCatBlock !== false
          : plan.protocolId === 'cat_only'
          ? true
          : weekSpec.cat.enabled &&
            plan.protocolId !== 'reload' &&
            !weekSpec.reload.enabled &&
            (plan.protocolId === 'hcs' || plan.protocolId === 'strength_accumulation');

      const catCalc = calculateSBDLoad(eff.referenceMax, effectiveCat.targetPercent, increment);
      const isAccum = plan.protocolId === 'strength_accumulation';
      const isStructured =
        plan.protocolId === 'hcs' && weekSpec.hcs.mode === 'structured_cluster';
      const clusterPatternUsed = isAccum
        ? weekSpec.strengthAccumulation.clusterPattern
        : isStructured
        ? weekSpec.hcs.clusterPattern
        : protocolCfg.clusterPattern;

      const eccBreakdown =
        plan.protocolId === 'eccentric_overload'
          ? calculateEccentricOverloadLoads({
              referenceMax: eff.referenceMax,
              concentricPercent: protocolCfg.eccentricConcentricPercent || 85,
              totalEccentricPercent: protocolCfg.eccentricTotalPercent || 107.5,
              increment,
              manualBarLoad: protocolCfg.eccentricManualBarLoad,
              manualReleaserLoad: protocolCfg.eccentricManualReleaserLoad,
            })
          : undefined;

      return {
        id: `sbd-block-${lift}-${sessionId}`,
        lift,
        exerciseId: liftCfg.variationExerciseId,
        exerciseName: getLiftDisplayName(lift, liftCfg.variationExerciseId, ALL_EXERCISES),
        cycleId: sbdState.activeCycle.id,
        cycleNumber: sbdState.activeCycle.cycleNumber,
        weekNumber: weekNum,
        phase: weekSpec.phase,
        protocolUsed: plan.protocolId,
        protocolNameUsed: getProtocolDisplayName(plan.protocolId),
        prescribedProtocolConfig: JSON.parse(JSON.stringify(protocolCfg)),
        performedProtocolConfig: JSON.parse(JSON.stringify(protocolCfg)),
        hcsModeUsed: plan.protocolId === 'hcs' ? weekSpec.hcs.mode : undefined,
        clusterPatternUsed,
        referenceMaxSnapshot: eff.referenceMax,
        referenceSourceSnapshot: eff.referenceSource,
        primaryTargetPercent: primaryCalc.targetPercent,
        calculatedTargetLoadExact: plan.steps[0]?.exactLoad ?? primaryCalc.exactTargetLoad,
        roundedWorkingLoad: firstStepLoad || primaryCalc.roundedWorkingLoad,
        eccentricBarLoad: eccBreakdown?.concentricBarLoad,
        eccentricReleaserLoad: eccBreakdown?.releaserLoad,
        eccentricTotalLoad: eccBreakdown?.totalEccentricLoad,
        prescribedRepsTotal: plan.totalPrescribedReps,
        completedRepsTotal: 0,
        missedRepsTotal: 0,
        intraRestSec: plan.intraRestSec,
        interBlockRestSec: plan.interBlockRestSec,
        startedAtMs: nowMs,
        elapsedDurationSec: 0,
        densitySetsCompleted: 0,
        densityTargetMin: plan.targetSetsMin,
        densityTargetMax: plan.targetSetsMax,
        densityWindowSec: plan.timeWindowSec,
        hscsCurrentTargetReps:
          plan.protocolId === 'hscs' ? protocolCfg.stepDownSequence?.[0] || 5 : undefined,
        hscsCurrentRestSec:
          plan.protocolId === 'hscs' ? protocolCfg.intraRestSec || 15 : undefined,
        repRecords: [],
        reloadSets: [],
        catEnabledInSession: Boolean(catEnabled),
        catTargetPercent: catEnabled ? catCalc.targetPercent : undefined,
        catTargetLoadExact: catEnabled ? catCalc.exactTargetLoad : undefined,
        catWorkingLoadRounded: catEnabled ? catCalc.roundedWorkingLoad : undefined,
        catPrescribedSets: catEnabled ? effectiveCat.sets : undefined,
        catPrescribedReps: catEnabled ? effectiveCat.repsPerSet : undefined,
        catOmittedSets: 0,
        catRecords: [],
        terminatedEarly: false,
        autoregulationEvents: [],
        readinessSnapshot: sbdState.lastReadinessCheck,
      };
    });
  };

  // Active workout session methods
  const startActiveWorkoutSession = (
    day?: SplitDayDefinition,
    wasRecoveryOverridden = false,
    overrideReason?: string,
    options?: { isExtraUnscheduled?: boolean }
  ) => {
    const targetDay = day || currentSplitDay;
    const isExtraUnscheduled = Boolean(options?.isExtraUnscheduled);
    const nowIso = new Date().toISOString();
    const sessionId = `sess-${Date.now()}`;
    const initialSbdBlocks = createInitialSbdBlocksForDay(targetDay, sessionId);

    const initialProtocolRuns: ProtocolRunRecord[] = [];

    const sessionExercises = targetDay.recommendedExerciseIds.map((exId, idx) => {
      const found = exercises.find((e) => e.id === exId);
      const foundDef = ALL_EXERCISES.find((e) => e.id === exId);
      const matchedSbd = initialSbdBlocks.find(
        (b) => b.exerciseId === exId || b.lift === (exId === 'bench-press' ? 'bench' : exId)
      );
      const exCfg = targetDay.exerciseConfigs?.[idx];
      const exerciseEntryId = exCfg?.exerciseEntryId || createExerciseEntryId(`entry-${idx}`);
      const prescribedSnapshot = buildExercisePrescriptionSnapshot({
        day: targetDay,
        index: idx,
        exercise: foundDef,
        exerciseId: exId,
        fallbackEntryId: exerciseEntryId,
      });
      const attachedProtocol = prescribedSnapshot.protocolConfig;

      const prevLog = getLatestExerciseLog(sessions, exId, exerciseEntryId);
      const resolved = resolveExerciseWorkingWeight({
        exercise: foundDef,
        exerciseId: exId,
        exerciseEntryId,
        prescription: prescribedSnapshot,
        profile,
        customRatios: customExerciseRatios,
        sessions,
        sbdRoundedLoad: matchedSbd?.roundedWorkingLoad,
      });

      if (attachedProtocol && !matchedSbd) {
        const isTimedHypertrophy =
          attachedProtocol.protocolId === 'hscs' || attachedProtocol.protocolId === 'jscs';
        initialProtocolRuns.push({
          id: `run-${exId}-${sessionId}-${idx}`,
          sessionId,
          exerciseId: exId,
          exerciseName: found?.name || exId,
          protocolId: attachedProtocol.protocolId,
          protocolName:
            attachedProtocol.customName || getProtocolDisplayName(attachedProtocol.protocolId),
          prescribedConfig: JSON.parse(JSON.stringify(attachedProtocol)),
          performedConfig: JSON.parse(JSON.stringify(attachedProtocol)),
          referenceStrength: resolved.weight,
          referenceSource: 'estimated_1rm',
          workingLoad: attachedProtocol.fixedLoad || resolved.weight,
          prescribedRepsTotal: isTimedHypertrophy
            ? 40
            : Math.max(1, attachedProtocol.clustersCount) *
              Math.max(1, attachedProtocol.repsPerCluster || 5),
          completedRepsTotal: 0,
          clustersOrSetsCompleted: 0,
          missedRepsTotal: 0,
          repSequence: [],
          elapsedDurationSec: 0,
          timeWindowSec: attachedProtocol.hypertrophyDurationMin
            ? attachedProtocol.hypertrophyDurationMin * 60
            : attachedProtocol.timeWindowMin
            ? attachedProtocol.timeWindowMin * 60
            : undefined,
          terminationCategory: 'completed',
          totalVolume: 0,
          completedAt: '',
        });
      }

      const parsedPrescribedReps = parseInt(prescribedSnapshot.prescribedReps || '', 10);
      const defaultTargetReps =
        Number.isFinite(parsedPrescribedReps) && parsedPrescribedReps > 0
          ? parsedPrescribedReps
          : found?.defaultReps || 8;

      return {
        exerciseEntryId,
        exerciseId: exId,
        exerciseName: found?.name || exId,
        prescribed: prescribedSnapshot,
        workingWeight: resolved.weight,
        workingReps: matchedSbd ? 1 : prevLog?.workingReps || defaultTargetReps,
        verdict: 'BASELINE' as const,
        deltaWeight: 0,
        deltaReps: 0,
        sets: [],
        sbdBlockId: matchedSbd?.id,
        isSBDPrimary: Boolean(matchedSbd),
        protocolConfig: attachedProtocol,
      };
    });

    const session: WorkoutSession = {
      id: sessionId,
      status: 'ACTIVE',
      prescribedDayId: targetDay.id,
      timestamp: nowIso,
      splitId: targetDay.id,
      splitName: isExtraUnscheduled ? `${targetDay.name} (Extra)` : targetDay.name,
      wasRecoveryOverridden,
      overrideReason,
      restDaysSinceLastWorkout: daysResting,
      isExtraUnscheduled,
      sessionTemplateType: 'standard_split',
      readiness: {
        sleep: sbdState.lastReadinessCheck?.generalReadiness ?? 8,
        soreness: sbdState.lastReadinessCheck?.muscleSoreness ?? 2,
        motivation: sbdState.lastReadinessCheck?.perceivedPreparedness ?? 9,
      },
      completedAt: '',
      sbdBlocks: initialSbdBlocks,
      protocolRuns: initialProtocolRuns,
      draftsByEntryId: {},
      exercises: sessionExercises,
    };

    setActiveWorkoutSession(session);
    setActiveExerciseIndex(0);
    setSbdTimer(createIdleTimerState());
    setActiveTab('workout');
  };

  const updateActiveWorkoutSession = (session: WorkoutSession) => {
    setActiveWorkoutSession(session);
  };

  const upsertActiveSbdBlock = useCallback((block: SBDSessionBlockRecord) => {
    setActiveWorkoutSession((prev) => {
      if (!prev) return prev;
      const existing = prev.sbdBlocks || [];
      const existsIdx = existing.findIndex((b) => b.id === block.id || b.lift === block.lift);
      const updatedBlocks =
        existsIdx >= 0
          ? existing.map((b, i) => (i === existsIdx ? block : b))
          : [...existing, block];

      // Sync lightweight summary into matching ExerciseSessionLog if present without altering other exercises
      const updatedExercises = prev.exercises.map((ex) => {
        const matchesPrimary =
          ex.sbdBlockId === block.id ||
          ex.exerciseId === block.exerciseId ||
          (block.lift === 'bench' && ex.exerciseId === 'bench-press') ||
          ex.exerciseId === block.lift;
        if (!matchesPrimary) return ex;

        const repCompletedSets = block.repRecords
          .filter((r) => r.status === 'completed')
          .map((r) => ({
            id: r.id,
            setNumber: r.repIndex,
            isWarmup: false,
            weight: r.actualLoad,
            reps: r.repsPerformed,
            rpe: r.rpe ?? block.blockRpe,
            reachedFailure: false,
            isNegativeOnly: false,
            timestamp: r.timestamp,
            notes: `SBD ${block.protocolUsed.toUpperCase()} Rep ${r.repIndex}`,
          }));

        const reloadDoneSets = (block.reloadSets || [])
          .filter((rs) => rs.completed)
          .map((rs) => ({
            id: rs.id,
            setNumber: rs.setNumber,
            isWarmup: false,
            weight: rs.actualLoad,
            reps: rs.completedReps,
            rpe: rs.rpe ?? block.blockRpe,
            reachedFailure: false,
            isNegativeOnly: false,
            timestamp: rs.timestamp,
            notes: 'SBD Week 4 Reload Straight Set',
          }));

        const catDoneSets = block.catRecords
          .filter((cs) => cs.status === 'completed')
          .map((cs) => ({
            id: cs.id,
            setNumber: repCompletedSets.length + cs.setNumber,
            isWarmup: false,
            weight: cs.actualLoad,
            reps: cs.completedReps,
            reachedFailure: false,
            isNegativeOnly: false,
            timestamp: cs.timestamp,
            notes: 'SBD CAT Speed Set',
          }));

        // Preserve any user-logged additional working set on that exercise
        const manualExtraSets = (ex.sets || []).filter((s) => s.isAdditionalWorkingSet);

        const combinedSets = [...repCompletedSets, ...reloadDoneSets, ...catDoneSets, ...manualExtraSets];
        const topLoad =
          repCompletedSets[0]?.weight ??
          reloadDoneSets[0]?.weight ??
          block.roundedWorkingLoad ??
          ex.workingWeight;
        const totalReps =
          block.completedRepsTotal +
          (block.reloadSets || []).filter((r) => r.completed).reduce((sum, r) => sum + r.completedReps, 0);

        return {
          ...ex,
          sbdBlockId: block.id,
          isSBDPrimary: true,
          workingWeight: topLoad,
          workingReps: Math.max(1, totalReps || ex.workingReps),
          totalVolume:
            repCompletedSets.reduce((acc, s) => acc + s.weight * s.reps, 0) +
            reloadDoneSets.reduce((acc, s) => acc + s.weight * s.reps, 0) +
            catDoneSets.reduce((acc, s) => acc + s.weight * s.reps, 0),
          sets: combinedSets.length > 0 ? combinedSets : ex.sets,
        };
      });

      return {
        ...prev,
        sbdBlocks: updatedBlocks,
        exercises: updatedExercises,
      };
    });
  }, []);

  const finishActiveWorkoutSession = (completedSession: WorkoutSession): WorkoutSession => {
    // Idempotent completion guard against duplicate submission
    const existingCompleted = sessions.find((s) => s.id === completedSession.id);
    if (completedSession.status === 'COMPLETED' || existingCompleted) {
      setActiveWorkoutSession(null);
      setSbdTimer(createIdleTimerState());
      localStorage.removeItem(getActiveSessionStorageKey(accountScopeId, isDemoMode));
      return existingCompleted || completedSession;
    }

    const nowIso = new Date().toISOString();
    const finalizedBlocks = (completedSession.sbdBlocks || []).map((b) => ({
      ...b,
      completedAt: b.completedAt || nowIso,
    }));

    const { draftsByEntryId: _discardedDrafts, ...sessionWithoutDrafts } = completedSession;
    const finished: WorkoutSession = {
      ...sessionWithoutDrafts,
      status: 'COMPLETED',
      completedAt: nowIso,
      sbdBlocks: finalizedBlocks,
    };

    // Filter strictly to exercises with performed working work, then calculate overload verdicts
    const performedExercises = finished.exercises.filter((ex) =>
      hasPerformedWorkingWork(ex, finished)
    );

    const updatedExercises = performedExercises.map((ex) => {
      const prevExLog = getLatestExerciseLog(sessions, ex.exerciseId, ex.exerciseEntryId);
      const currentEst1RM = calculateEstimated1RM(ex.workingWeight, ex.workingReps);

      if (!prevExLog) {
        return {
          ...ex,
          verdict: 'BASELINE' as const,
          estimated1RM: currentEst1RM,
        };
      }

      const prevWeight = prevExLog.workingWeight;
      const prevReps = prevExLog.workingReps;
      const deltaWeight = ex.workingWeight - prevWeight;
      const deltaReps = ex.workingReps - prevReps;
      const prevEst1RM = calculateEstimated1RM(prevWeight, prevReps);

      let verdict: 'PROGRESS' | 'NO_PROGRESS' | 'BASELINE' = 'NO_PROGRESS';
      if (deltaWeight >= 0 && deltaReps > 0) {
        verdict = 'PROGRESS';
      } else if (deltaWeight > 0 && deltaReps === 0) {
        verdict = 'PROGRESS';
      } else if (deltaWeight > 0 && deltaReps < 0) {
        if (currentEst1RM > prevEst1RM && ex.workingReps >= 4) {
          verdict = 'PROGRESS';
        } else {
          verdict = 'NO_PROGRESS';
        }
      } else {
        verdict = 'NO_PROGRESS';
      }

      return {
        ...ex,
        deltaWeight,
        deltaReps,
        verdict,
        estimated1RM: currentEst1RM,
      };
    });

    const finalizedSession: WorkoutSession = {
      ...finished,
      exercises: updatedExercises,
    };

    // Update independent per-muscle recovery timestamps from actually performed working sets
    const sessionMuscleUpdates = extractMuscleTimestampsFromSession(
      finalizedSession,
      ALL_EXERCISES
    );
    const mergedMuscleTimestamps = mergeMuscleRecoveryTimestamps(
      profile.muscleRecoveryTimestamps,
      sessionMuscleUpdates as Record<string, string>
    );

    // Extra / unscheduled workouts NEVER alter the scheduled split rotation
    const daysCount = Math.max(1, activeSplitProgram.days.length);
    const nextSplitIndex = completedSession.isExtraUnscheduled
      ? profile.lastSplitIndex || 0
      : ((profile.lastSplitIndex || 0) + 1) % daysCount;

    const updatedProfile: UserProfile = {
      ...profile,
      lastWorkoutTimestamp: finalizedSession.completedAt || nowIso,
      lastSplitIndex: nextSplitIndex,
      muscleRecoveryTimestamps: mergedMuscleTimestamps,
    };

    const newSessions = [finalizedSession, ...sessions];

    // Commit SBD block records and protocol runs, and advance cycle week state if applicable
    let nextSbdState = migrateAndEnsureSBDData(appData.sbdState, updatedProfile);
    const finalizedProtocolRuns = (finalizedSession.protocolRuns || []).map((pr) => ({
      ...pr,
      completedAt: pr.completedAt || nowIso,
    }));

    if (finalizedBlocks.length > 0 || finalizedProtocolRuns.length > 0) {
      const newReps: ClusterRepRecord[] = [];
      const newCats: CATSetRecord[] = [];
      const newEvents: AutoregulationEvent[] = [];
      const updatedCompletedByLift = { ...nextSbdState.activeCycle.completedWeeksByLift };

      for (const blk of finalizedBlocks) {
        newReps.push(...(blk.repRecords || []));
        newCats.push(...(blk.catRecords || []));
        newEvents.push(...(blk.autoregulationEvents || []));

        const didMeaningfulWork =
          blk.completedRepsTotal > 0 ||
          (blk.reloadSets || []).some((rs) => rs.completed) ||
          blk.catRecords.some((cs) => cs.status === 'completed');

        if (
          !finalizedSession.isExtraUnscheduled &&
          didMeaningfulWork &&
          blk.cycleId === nextSbdState.activeCycle.id
        ) {
          const prevList = updatedCompletedByLift[blk.lift] || [];
          if (!prevList.includes(blk.weekNumber)) {
            updatedCompletedByLift[blk.lift] = [...prevList, blk.weekNumber].sort((a, b) => a - b) as SBDWeekNumber[];
          }
        }
      }

      // Advance cycle week automatically once all enabled SBD lifts have completed currentWeek
      const currentWeek = nextSbdState.activeCycle.currentWeek;
      const enabledLifts = (['squat', 'bench', 'deadlift'] as SBDLiftKey[]).filter(
        (l) => nextSbdState.programme.lifts[l]?.enabled
      );
      const allLiftsDoneCurrentWeek =
        !finalizedSession.isExtraUnscheduled &&
        enabledLifts.length > 0 &&
        enabledLifts.every((l) => updatedCompletedByLift[l]?.includes(currentWeek));

      let nextWeek = currentWeek;
      let nextCycleStatus = nextSbdState.programme.cycleStatus;

      if (allLiftsDoneCurrentWeek) {
        if (currentWeek < 4) {
          nextWeek = (currentWeek + 1) as SBDWeekNumber;
        } else {
          // Week 4 reload finished -> initiate post-reload strength assessment workflow!
          nextCycleStatus = 'awaiting_assessment';
        }
      }

      nextSbdState = {
        ...nextSbdState,
        programme: {
          ...nextSbdState.programme,
          cycleStatus: nextCycleStatus,
        },
        activeCycle: {
          ...nextSbdState.activeCycle,
          currentWeek: nextWeek,
          completedWeeksByLift: updatedCompletedByLift,
        },
        repRecords: [...newReps, ...nextSbdState.repRecords],
        catRecords: [...newCats, ...nextSbdState.catRecords],
        autoregulationEvents: [...newEvents, ...nextSbdState.autoregulationEvents],
        protocolRuns: [...finalizedProtocolRuns, ...(nextSbdState.protocolRuns || [])],
      };
    }

    // Evaluate gamification and award XP
    let updatedGamification = appData.gamification;
    try {
      const evalResult = evaluateGamification({
        ...appData,
        profile: updatedProfile,
        sessions: newSessions,
      });
      updatedGamification = evalResult.profile;
    } catch (e) {
      console.warn('Gamification evaluation error:', e);
    }

    setAppData((prev) => ({
      ...prev,
      profile: updatedProfile,
      sessions: newSessions,
      gamification: updatedGamification,
      sbdState: nextSbdState,
    }));

    setActiveWorkoutSession(null);
    setSbdTimer(createIdleTimerState());
    localStorage.removeItem(getActiveSessionStorageKey(accountScopeId, isDemoMode));

    return finalizedSession;
  };

  const cancelActiveWorkoutSession = () => {
    setActiveWorkoutSession(null);
    setSbdTimer(createIdleTimerState());
    localStorage.removeItem(getActiveSessionStorageKey(accountScopeId, isDemoMode));
  };

  // =============================================
  // SBD PROGRAMME, PRESETS, REFERENCES & CYCLES
  // =============================================
  const updateSbdProgramme = useCallback(
    (updater: (prev: SBDProgramme) => SBDProgramme) => {
      updateSbdState((prev) => ({
        ...prev,
        programme: updater(prev.programme),
      }));
    },
    [updateSbdState]
  );

  const updateSbdLiftConfig = useCallback(
    (lift: SBDLiftKey, updater: (prev: SBDLiftConfig) => SBDLiftConfig) => {
      updateSbdState((prev) => {
        const nextLift = updater(prev.programme.lifts[lift]);
        const nextProgramme: SBDProgramme = {
          ...prev.programme,
          lifts: {
            ...prev.programme.lifts,
            [lift]: nextLift,
          },
        };
        // Update future weeks snapshot in activeCycle without touching completed past workout sessions
        const currentWeek = prev.activeCycle.currentWeek;
        const updatedWeekSnapshots = {
          ...prev.activeCycle.weekSnapshots,
          [lift]: {
            ...prev.activeCycle.weekSnapshots[lift],
          },
        };
        ([1, 2, 3, 4] as SBDWeekNumber[]).forEach((w) => {
          const alreadyCompleted = prev.activeCycle.completedWeeksByLift[lift]?.includes(w);
          if (!alreadyCompleted || w >= currentWeek) {
            updatedWeekSnapshots[lift][w] = cloneWeeklyPrescriptions(nextLift.weeklyPrescriptions)[w];
          }
        });

        return {
          ...prev,
          programme: nextProgramme,
          activeCycle: {
            ...prev.activeCycle,
            weekSnapshots: updatedWeekSnapshots,
          },
        };
      });
    },
    [updateSbdState]
  );

  const applySbdPreset = useCallback(
    (lift: SBDLiftKey, presetId: SBDPresetId) => {
      updateSbdLiftConfig(lift, (prevCfg) => applyPresetToLiftConfig(prevCfg, presetId));
    },
    [updateSbdLiftConfig]
  );

  const saveCustomSbdPreset = useCallback(
    (name: string, description: string) => {
      if (!name.trim()) return;
      updateSbdState((prev) => {
        const lifts = prev.programme.lifts;
        const newPreset: SavedSBDPreset = {
          id: `sbd-preset-${Date.now()}`,
          name: name.trim(),
          description: description.trim() || 'Custom user SBD cluster configuration',
          createdAt: new Date().toISOString(),
          liftConfigs: {
            squat: {
              presetId: lifts.squat.presetId,
              protocol: lifts.squat.protocol,
              hcsEnabled: lifts.squat.hcsEnabled,
              catEnabled: lifts.squat.catEnabled,
              useStrengthAccumulation: lifts.squat.useStrengthAccumulation,
              rpeCeiling: lifts.squat.rpeCeiling,
              weeklyPrescriptions: cloneWeeklyPrescriptions(lifts.squat.weeklyPrescriptions),
            },
            bench: {
              presetId: lifts.bench.presetId,
              protocol: lifts.bench.protocol,
              hcsEnabled: lifts.bench.hcsEnabled,
              catEnabled: lifts.bench.catEnabled,
              useStrengthAccumulation: lifts.bench.useStrengthAccumulation,
              rpeCeiling: lifts.bench.rpeCeiling,
              weeklyPrescriptions: cloneWeeklyPrescriptions(lifts.bench.weeklyPrescriptions),
            },
            deadlift: {
              presetId: lifts.deadlift.presetId,
              protocol: lifts.deadlift.protocol,
              hcsEnabled: lifts.deadlift.hcsEnabled,
              catEnabled: lifts.deadlift.catEnabled,
              useStrengthAccumulation: lifts.deadlift.useStrengthAccumulation,
              rpeCeiling: lifts.deadlift.rpeCeiling,
              weeklyPrescriptions: cloneWeeklyPrescriptions(lifts.deadlift.weeklyPrescriptions),
            },
          },
        };
        return {
          ...prev,
          savedPresets: [newPreset, ...(prev.savedPresets || [])],
        };
      });
    },
    [updateSbdState]
  );

  const applySavedSbdPreset = useCallback(
    (presetId: string) => {
      updateSbdState((prev) => {
        const preset = prev.savedPresets.find((p) => p.id === presetId);
        if (!preset) return prev;
        const nextLifts = { ...prev.programme.lifts };
        (['squat', 'bench', 'deadlift'] as SBDLiftKey[]).forEach((l) => {
          const pCfg = preset.liftConfigs[l];
          nextLifts[l] = {
            ...nextLifts[l],
            ...pCfg,
            weeklyPrescriptions: cloneWeeklyPrescriptions(pCfg.weeklyPrescriptions),
          };
        });
        return {
          ...prev,
          programme: {
            ...prev.programme,
            lifts: nextLifts,
          },
        };
      });
    },
    [updateSbdState]
  );

  const deleteSavedSbdPreset = useCallback(
    (presetId: string) => {
      updateSbdState((prev) => ({
        ...prev,
        savedPresets: prev.savedPresets.filter((p) => p.id !== presetId),
      }));
    },
    [updateSbdState]
  );

  const setSbdReferenceMax = useCallback(
    (
      lift: SBDLiftKey,
      value: number,
      source: ReferenceMaxSource,
      note = 'Manual strength reference update',
      syncProfile1RM = false
    ) => {
      const cleanVal = Math.max(0, Math.round(value * 100) / 100);
      const nowIso = new Date().toISOString();

      setAppData((prev) => {
        const currentSbd = migrateAndEnsureSBDData(prev.sbdState, prev.profile || INITIAL_PROFILE);
        const liftCfg = currentSbd.programme.lifts[lift];
        const eff = getEffectiveReference(liftCfg);
        const isVariation = eff.isVariation;

        const updatedLiftCfg: SBDLiftConfig = isVariation
          ? {
              ...liftCfg,
              variationReferenceMax: cleanVal,
              variationReferenceSource: source,
            }
          : {
              ...liftCfg,
              referenceMax: cleanVal,
              referenceSource: source,
              tested1RM: source === 'tested_1rm' ? cleanVal : liftCfg.tested1RM,
              estimated1RM:
                source === 'estimated_1rm' || source === 'assessment_e1rm'
                  ? cleanVal
                  : liftCfg.estimated1RM,
              trainingMax: source === 'training_max' ? cleanVal : liftCfg.trainingMax,
            };

        const refEntry: ReferenceHistoryEntry = {
          id: `ref-${lift}-${Date.now()}`,
          lift,
          exerciseId: liftCfg.variationExerciseId,
          cycleNumber: currentSbd.activeCycle.cycleNumber,
          value: cleanVal,
          source,
          unit: prev.profile.unit || 'kg',
          timestamp: nowIso,
          note,
        };

        const nextProfile =
          syncProfile1RM && !isVariation
            ? {
                ...prev.profile,
                oneRepMax: {
                  ...prev.profile.oneRepMax,
                  [lift]: Math.round(cleanVal),
                },
                oneRepMaxLastUpdated: {
                  ...(prev.profile.oneRepMaxLastUpdated || {}),
                  [lift]: nowIso,
                },
              }
            : prev.profile;

        return {
          ...prev,
          profile: nextProfile,
          sbdState: {
            ...currentSbd,
            programme: {
              ...currentSbd.programme,
              lifts: {
                ...currentSbd.programme.lifts,
                [lift]: updatedLiftCfg,
              },
            },
            referenceHistory: [refEntry, ...currentSbd.referenceHistory],
          },
        };
      });
    },
    []
  );

  const startNewSbdCycle = useCallback(() => {
    updateSbdState((prev) => {
      const archivedCycle = {
        ...prev.activeCycle,
        completedAt: prev.activeCycle.completedAt || new Date().toISOString(),
        status: 'completed' as const,
      };
      const nextNumber = prev.programme.activeCycleNumber + 1;
      const nextCycle = buildCycleFromProgramme(prev.programme, nextNumber);
      return {
        ...prev,
        programme: {
          ...prev.programme,
          enabled: true,
          cycleStatus: 'active',
          activeCycleId: nextCycle.id,
          activeCycleNumber: nextNumber,
        },
        activeCycle: nextCycle,
        cycleHistory: [archivedCycle, ...prev.cycleHistory],
      };
    });
  }, [updateSbdState]);

  const pauseSbdCycle = useCallback(() => {
    updateSbdProgramme((prev) => ({ ...prev, cycleStatus: 'paused' }));
  }, [updateSbdProgramme]);

  const resumeSbdCycle = useCallback(() => {
    updateSbdProgramme((prev) => ({ ...prev, enabled: true, cycleStatus: 'active' }));
  }, [updateSbdProgramme]);

  const resetSbdCycle = useCallback(() => {
    updateSbdState((prev) => {
      const fresh = buildCycleFromProgramme(prev.programme, prev.programme.activeCycleNumber);
      return {
        ...prev,
        programme: {
          ...prev.programme,
          cycleStatus: 'active',
          activeCycleId: fresh.id,
        },
        activeCycle: fresh,
      };
    });
  }, [updateSbdState]);

  const setSbdCycleWeek = useCallback(
    (week: SBDWeekNumber) => {
      updateSbdState((prev) => ({
        ...prev,
        programme: {
          ...prev.programme,
          cycleStatus: 'active',
        },
        activeCycle: {
          ...prev.activeCycle,
          currentWeek: week,
        },
      }));
    },
    [updateSbdState]
  );

  const skipSbdCycle = useCallback(() => {
    updateSbdState((prev) => {
      const skipped = {
        ...prev.activeCycle,
        completedAt: new Date().toISOString(),
        status: 'skipped' as const,
      };
      const nextNum = prev.programme.activeCycleNumber + 1;
      const nextCycle = buildCycleFromProgramme(prev.programme, nextNum);
      return {
        ...prev,
        programme: {
          ...prev.programme,
          cycleStatus: 'active',
          activeCycleId: nextCycle.id,
          activeCycleNumber: nextNum,
        },
        activeCycle: nextCycle,
        cycleHistory: [skipped, ...prev.cycleHistory],
      };
    });
  }, [updateSbdState]);

  const recordSbdReadiness = useCallback(
    (check: SBDReadinessCheck) => {
      updateSbdState((prev) => ({
        ...prev,
        lastReadinessCheck: check,
      }));
    },
    [updateSbdState]
  );

  const submitSbdAssessment = useCallback(
    (input: SubmitAssessmentInput): StrengthAssessment => {
      const liftCfg = sbdState.programme.lifts[input.lift];
      const eff = getEffectiveReference(liftCfg);
      const increment = getEquipmentIncrement(sbdState.programme, liftCfg, profile.unit);
      const poorCheck = checkRepeatedPoorPerformance(input.lift, sessions, sbdState);

      let assessed1RM = 0;
      let formulaDesc = '';

      if (input.mode === 'true_1rm') {
        const successfulLoads = (input.true1RMAttempts || [])
          .filter((a) => a.success)
          .map((a) => a.load);
        const bestSuccess =
          successfulLoads.length > 0 ? Math.max(...successfulLoads) : input.testedMax || 0;
        assessed1RM = Math.round(bestSuccess * 10) / 10;
        formulaDesc = 'Tested True 1RM Verification';
      } else {
        const attempt = input.submaxAttempt || {
          load: roundToEquipmentIncrement(eff.referenceMax * 0.92, increment),
          reps: 1,
          rpe: 8.5,
          techniqueRating: 'Clean' as const,
        };
        const res = calculateRpeAdjustedE1RM(attempt.load, attempt.reps, attempt.rpe);
        assessed1RM = res.e1RM;
        formulaDesc = res.formula;
      }

      const alreadyAssessedThisCycle = sbdState.assessments.some(
        (a) =>
          a.cycleId === sbdState.activeCycle.id &&
          a.lift === input.lift &&
          a.userDecision !== 'pending' &&
          a.userDecision !== 'reassess'
      );

      const rec = evaluateAssessmentProgression({
        lift: input.lift,
        mode: input.mode,
        assessed1RM,
        previousReferenceMax: eff.referenceMax,
        increment,
        poorPerformanceFlagged: poorCheck.flagged,
        techniqueRating: input.submaxAttempt?.techniqueRating,
        alreadyAssessedThisCycle,
      });

      const assessment: StrengthAssessment = {
        id: `assess-${input.lift}-${Date.now()}`,
        cycleId: sbdState.activeCycle.id,
        cycleNumber: sbdState.activeCycle.cycleNumber,
        lift: input.lift,
        exerciseId: liftCfg.variationExerciseId,
        mode: input.mode,
        timestamp: new Date().toISOString(),
        previousReferenceMax: eff.referenceMax,
        previousReferenceSource: eff.referenceSource,
        submaxAttempt: input.submaxAttempt,
        true1RMAttempts: input.true1RMAttempts,
        assessed1RM,
        e1rmCalculationFormula: formulaDesc,
        changeAbsolute: rec.changeAbsolute,
        changePercent: rec.changePercent,
        recommendationCategory: rec.category,
        recommendedNextReference: rec.recommendedNextReference,
        recommendationExplanation: rec.explanation,
        poorPerformanceFlagged: poorCheck.flagged,
        userDecision: 'pending',
      };

      updateSbdState((prev) => ({
        ...prev,
        assessments: [assessment, ...prev.assessments],
      }));

      return assessment;
    },
    [profile.unit, sbdState, sessions, updateSbdState]
  );

  const resolveSbdAssessment = useCallback(
    (
      assessmentId: string,
      decision: 'accepted' | 'maintained' | 'manual_increase' | 'manual_decrease' | 'reassess',
      manualValue?: number,
      syncProfile1RM = true
    ) => {
      const target = sbdState.assessments.find((a) => a.id === assessmentId);
      if (!target) return;

      const lift = target.lift;
      const liftCfg = sbdState.programme.lifts[lift];
      const increment = getEquipmentIncrement(sbdState.programme, liftCfg, profile.unit);
      const eff = getEffectiveReference(liftCfg);
      const nowIso = new Date().toISOString();

      let nextRef = target.previousReferenceMax;
      if (decision === 'accepted') {
        nextRef = target.recommendedNextReference;
      } else if (decision === 'maintained' || decision === 'reassess') {
        nextRef = target.previousReferenceMax;
      } else if (decision === 'manual_increase') {
        nextRef =
          manualValue && manualValue > 0
            ? Math.round(manualValue * 100) / 100
            : roundToEquipmentIncrement(target.previousReferenceMax * 1.025, increment);
      } else if (decision === 'manual_decrease') {
        nextRef =
          manualValue && manualValue > 0
            ? Math.round(manualValue * 100) / 100
            : roundToEquipmentIncrement(target.previousReferenceMax * 0.975, increment);
      }

      const nextSource: ReferenceMaxSource =
        decision === 'maintained' || decision === 'reassess'
          ? eff.referenceSource
          : target.mode === 'true_1rm'
          ? 'tested_1rm'
          : 'assessment_e1rm';

      setAppData((prev) => {
        const curSbd = migrateAndEnsureSBDData(prev.sbdState, prev.profile || INITIAL_PROFILE);
        const curLift = curSbd.programme.lifts[lift];

        const updatedAssessmentList = curSbd.assessments.map((a) =>
          a.id === assessmentId
            ? {
                ...a,
                userDecision: decision,
                approvedNextReference: nextRef,
                decisionTimestamp: nowIso,
              }
            : a
        );

        const nextLiftCfg: SBDLiftConfig =
          decision === 'reassess'
            ? curLift
            : eff.isVariation
            ? {
                ...curLift,
                variationReferenceMax: nextRef,
                variationReferenceSource: nextSource,
              }
            : {
                ...curLift,
                referenceMax: nextRef,
                referenceSource: nextSource,
                tested1RM: nextSource === 'tested_1rm' ? nextRef : curLift.tested1RM,
                estimated1RM: nextSource === 'assessment_e1rm' ? nextRef : curLift.estimated1RM,
              };

        const refEntry: ReferenceHistoryEntry = {
          id: `ref-assess-${lift}-${Date.now()}`,
          lift,
          exerciseId: curLift.variationExerciseId,
          cycleNumber: curSbd.activeCycle.cycleNumber,
          value: nextRef,
          source: nextSource,
          unit: prev.profile.unit || 'kg',
          timestamp: nowIso,
          note: `Cycle ${curSbd.activeCycle.cycleNumber} post-reload assessment (${decision.replace('_', ' ')}).`,
          assessmentId,
        };

        const nextAssessStatus = {
          ...curSbd.activeCycle.assessmentStatus,
          [lift]: decision === 'reassess' ? ('pending' as const) : ('completed' as const),
        };

        const shouldSyncProfile =
          syncProfile1RM && !eff.isVariation && decision !== 'reassess' && decision !== 'maintained';

        const nextProfile = shouldSyncProfile
          ? {
              ...prev.profile,
              oneRepMax: {
                ...prev.profile.oneRepMax,
                [lift]: Math.round(nextRef),
              },
              oneRepMaxLastUpdated: {
                ...(prev.profile.oneRepMaxLastUpdated || {}),
                [lift]: nowIso,
              },
            }
          : prev.profile;

        return {
          ...prev,
          profile: nextProfile,
          sbdState: {
            ...curSbd,
            programme: {
              ...curSbd.programme,
              lifts: {
                ...curSbd.programme.lifts,
                [lift]: nextLiftCfg,
              },
            },
            activeCycle: {
              ...curSbd.activeCycle,
              assessmentStatus: nextAssessStatus,
            },
            assessments: updatedAssessmentList,
            referenceHistory:
              decision === 'reassess'
                ? curSbd.referenceHistory
                : [refEntry, ...curSbd.referenceHistory],
          },
        };
      });
    },
    [profile.unit, sbdState.assessments, sbdState.programme, updateSbdState]
  );

  const advanceToNextSbdCycle = useCallback(() => {
    updateSbdState((prev) => {
      const nowIso = new Date().toISOString();
      const endingRefs = {
        squat: {
          value: getEffectiveReference(prev.programme.lifts.squat).referenceMax,
          source: getEffectiveReference(prev.programme.lifts.squat).referenceSource,
          exerciseId: prev.programme.lifts.squat.variationExerciseId,
          updatedAt: nowIso,
        },
        bench: {
          value: getEffectiveReference(prev.programme.lifts.bench).referenceMax,
          source: getEffectiveReference(prev.programme.lifts.bench).referenceSource,
          exerciseId: prev.programme.lifts.bench.variationExerciseId,
          updatedAt: nowIso,
        },
        deadlift: {
          value: getEffectiveReference(prev.programme.lifts.deadlift).referenceMax,
          source: getEffectiveReference(prev.programme.lifts.deadlift).referenceSource,
          exerciseId: prev.programme.lifts.deadlift.variationExerciseId,
          updatedAt: nowIso,
        },
      };

      const archived: typeof prev.activeCycle = {
        ...prev.activeCycle,
        completedAt: nowIso,
        status: 'completed',
        endingReferences: endingRefs,
      };

      const nextNum = prev.programme.activeCycleNumber + 1;
      const nextCycle = buildCycleFromProgramme(prev.programme, nextNum);

      return {
        ...prev,
        programme: {
          ...prev.programme,
          cycleStatus: 'active',
          activeCycleId: nextCycle.id,
          activeCycleNumber: nextNum,
        },
        activeCycle: nextCycle,
        cycleHistory: [archived, ...prev.cycleHistory],
      };
    });
  }, [updateSbdState]);

  const saveCustomProtocol = useCallback(
    (input: Omit<SavedCustomProtocol, 'id' | 'createdAt'>): SavedCustomProtocol => {
      const record: SavedCustomProtocol = {
        ...input,
        id: `custom-proto-${Date.now()}`,
        createdAt: new Date().toISOString(),
        config: JSON.parse(JSON.stringify(input.config)),
      };
      updateSbdState((prev) => ({
        ...prev,
        savedCustomProtocols: [record, ...(prev.savedCustomProtocols || [])],
      }));
      return record;
    },
    [updateSbdState]
  );

  const deleteCustomProtocol = useCallback(
    (id: string) => {
      updateSbdState((prev) => ({
        ...prev,
        savedCustomProtocols: (prev.savedCustomProtocols || []).filter((p) => p.id !== id),
      }));
    },
    [updateSbdState]
  );

  const switchActiveBlockProtocol = useCallback(
    (
      blockId: string,
      newProtocolId: ClusterProtocolId,
      overrideConfig?: Partial<ClusterProtocolConfig>
    ) => {
      setActiveWorkoutSession((prev) => {
        if (!prev || !prev.sbdBlocks) return prev;
        const targetBlk = prev.sbdBlocks.find((b) => b.id === blockId);
        if (!targetBlk) return prev;

        const baseCfg = createBaseConfig(newProtocolId);
        const mergedCfg: ClusterProtocolConfig = {
          ...baseCfg,
          ...overrideConfig,
          protocolId: newProtocolId,
        };

        const liftCfg = sbdState.programme.lifts[targetBlk.lift];
        const increment = getEquipmentIncrement(sbdState.programme, liftCfg, profile.unit);
        const plan = buildProtocolExecutionPlan({
          config: mergedCfg,
          referenceMax: targetBlk.referenceMaxSnapshot,
          unit: profile.unit,
          increment,
          stepPercentOverrides: targetBlk.stepPercentOverrides,
          stepLoadOverrides: targetBlk.stepLoadOverrides,
        });

        const firstStepLoad = plan.steps[0]?.roundedLoad ?? targetBlk.roundedWorkingLoad;
        const catEnabled =
          newProtocolId === 'josh_bryant_powerlifting'
            ? mergedCfg.includeCatBlock !== false
            : newProtocolId === 'cat_only' || targetBlk.catEnabledInSession;

        const ecc =
          newProtocolId === 'eccentric_overload'
            ? calculateEccentricOverloadLoads({
                referenceMax: targetBlk.referenceMaxSnapshot,
                concentricPercent: mergedCfg.eccentricConcentricPercent || 85,
                totalEccentricPercent: mergedCfg.eccentricTotalPercent || 107.5,
                increment,
                manualBarLoad: mergedCfg.eccentricManualBarLoad,
                manualReleaserLoad: mergedCfg.eccentricManualReleaserLoad,
              })
            : undefined;

        const switchEvent: AutoregulationEvent = {
          id: `auto-switch-${Date.now()}`,
          sessionId: prev.id,
          lift: targetBlk.lift,
          cycleNumber: targetBlk.cycleNumber,
          weekNumber: targetBlk.weekNumber,
          blockType: 'protocol',
          trigger: 'protocol_switched',
          actionTaken: 'switch_protocol',
          reason: 'Other',
          notes: `Mid-session switch from ${getProtocolDisplayName(targetBlk.protocolUsed)} to ${getProtocolDisplayName(newProtocolId)}. Logged reps preserved (${targetBlk.repRecords.length}).`,
          timestamp: new Date().toISOString(),
        };

        const updatedBlk: SBDSessionBlockRecord = {
          ...targetBlk,
          protocolUsed: newProtocolId,
          protocolNameUsed: getProtocolDisplayName(newProtocolId),
          performedProtocolConfig: JSON.parse(JSON.stringify(mergedCfg)),
          clusterPatternUsed: mergedCfg.clusterPattern,
          primaryTargetPercent: plan.targetPercent,
          calculatedTargetLoadExact: plan.steps[0]?.exactLoad ?? targetBlk.calculatedTargetLoadExact,
          roundedWorkingLoad: firstStepLoad,
          eccentricBarLoad: ecc?.concentricBarLoad,
          eccentricReleaserLoad: ecc?.releaserLoad,
          eccentricTotalLoad: ecc?.totalEccentricLoad,
          prescribedRepsTotal: Math.max(targetBlk.completedRepsTotal, plan.totalPrescribedReps),
          intraRestSec: plan.intraRestSec,
          interBlockRestSec: plan.interBlockRestSec,
          densityWindowSec: plan.timeWindowSec,
          densityTargetMin: plan.targetSetsMin,
          densityTargetMax: plan.targetSetsMax,
          hscsCurrentTargetReps:
            newProtocolId === 'hscs' ? mergedCfg.stepDownSequence?.[0] || 5 : undefined,
          hscsCurrentRestSec:
            newProtocolId === 'hscs' ? mergedCfg.intraRestSec || 15 : undefined,
          catEnabledInSession: Boolean(catEnabled),
          terminatedEarly: false,
          autoregulationEvents: [switchEvent, ...(targetBlk.autoregulationEvents || [])],
        };

        return {
          ...prev,
          sbdBlocks: prev.sbdBlocks.map((b) => (b.id === blockId ? updatedBlk : b)),
        };
      });
    },
    [profile.unit, sbdState.programme]
  );

  const upsertActiveProtocolRun = useCallback((run: ProtocolRunRecord) => {
    setActiveWorkoutSession((prev) => {
      if (!prev) return prev;
      const existing = prev.protocolRuns || [];
      const existsIdx = existing.findIndex((r) => r.id === run.id);
      const updatedRuns =
        existsIdx >= 0
          ? existing.map((r, i) => (i === existsIdx ? run : r))
          : [...existing, run];

      const hasMatchingEx = prev.exercises.some((e) => e.exerciseId === run.exerciseId);
      const mappedSets = run.repSequence
        .filter((r) => r.status === 'completed')
        .map((r, idx) => ({
          id: `${run.id}-set-${idx + 1}`,
          setNumber: idx + 1,
          isWarmup: false,
          weight: r.actualLoad,
          reps: r.reps,
          rpe: r.rpe ?? run.rpe,
          reachedFailure: r.isAmrap || run.terminationCategory === 'technical_failure',
          isNegativeOnly: false,
          timestamp: r.timestamp,
          notes: `${run.protocolName} Step ${r.stepIndex}`,
        }));

      const updatedExercises = hasMatchingEx
        ? prev.exercises.map((e) =>
            e.exerciseId === run.exerciseId
              ? {
                  ...e,
                  workingWeight: run.workingLoad || e.workingWeight,
                  workingReps: Math.max(1, run.completedRepsTotal || e.workingReps),
                  totalVolume: run.totalVolume,
                  sets: mappedSets.length > 0 ? mappedSets : e.sets,
                }
              : e
          )
        : [
            ...prev.exercises,
            {
              exerciseId: run.exerciseId,
              exerciseName: run.exerciseName,
              workingWeight: run.workingLoad || 40,
              workingReps: Math.max(1, run.completedRepsTotal || 5),
              verdict: 'BASELINE' as const,
              deltaWeight: 0,
              deltaReps: 0,
              totalVolume: run.totalVolume,
              sets: mappedSets,
            },
          ];

      return {
        ...prev,
        protocolRuns: updatedRuns,
        exercises: updatedExercises,
      };
    });
  }, []);

  const startExtraProtocolWorkoutSession = useCallback(
    (params: {
      mode: 'timed_commercial_gym' | 'four_quarter_powerbuilding' | 'exercise_protocol';
      title?: string;
      protocolConfig?: ClusterProtocolConfig;
      exerciseId?: string;
      sbdLift?: SBDLiftKey;
    }) => {
      const nowIso = new Date().toISOString();
      const sessionId = `sess-extra-${Date.now()}`;

      if (params.mode === 'timed_commercial_gym') {
        const cfg = params.protocolConfig || createBaseConfig('timed_commercial_gym');
        const blocks =
          cfg.commercialBlocks && cfg.commercialBlocks.length > 0
            ? cfg.commercialBlocks
            : DEFAULT_COMMERCIAL_GYM_BLOCKS;

        const initialRun: ProtocolRunRecord = {
          id: `run-cg-${sessionId}`,
          sessionId,
          exerciseId: blocks[0]?.exerciseId || 'rack-pull',
          exerciseName: blocks.map((b) => b.exerciseName).join(' · '),
          protocolId: 'timed_commercial_gym',
          protocolName: 'Timed Commercial-Gym Cluster Workout (30m)',
          prescribedConfig: JSON.parse(JSON.stringify(cfg)),
          performedConfig: JSON.parse(JSON.stringify(cfg)),
          referenceStrength: 0,
          referenceSource: 'estimated_1rm',
          workingLoad: blocks[0]?.workingLoad || 60,
          prescribedRepsTotal: blocks.length * (blocks[0]?.repsPerBout || 4) * 6,
          completedRepsTotal: 0,
          clustersOrSetsCompleted: 0,
          missedRepsTotal: 0,
          repSequence: [],
          elapsedDurationSec: 0,
          timeWindowSec: (cfg.commercialSessionDurationMin || 30) * 60,
          terminationCategory: 'completed',
          totalVolume: 0,
          completedAt: '',
        };

        const session: WorkoutSession = {
          id: sessionId,
          status: 'ACTIVE',
          prescribedDayId: 'extra-commercial-gym',
          timestamp: nowIso,
          splitId: 'extra-commercial-gym',
          splitName: params.title || 'Timed Commercial-Gym 30m Cluster (Extra)',
          wasRecoveryOverridden: false,
          restDaysSinceLastWorkout: daysResting,
          isExtraUnscheduled: true,
          sessionTemplateType: 'timed_commercial_gym',
          readiness: {
            sleep: sbdState.lastReadinessCheck?.generalReadiness ?? 8,
            soreness: sbdState.lastReadinessCheck?.muscleSoreness ?? 2,
            motivation: sbdState.lastReadinessCheck?.perceivedPreparedness ?? 9,
          },
          completedAt: '',
          sbdBlocks: [],
          protocolRuns: [initialRun],
          exercises: blocks.map((blk, idx) => {
            const entryId = createExerciseEntryId(`extra-cg-${idx}`);
            return {
              exerciseEntryId: entryId,
              exerciseId: blk.exerciseId,
              exerciseName: blk.exerciseName,
              prescribed: {
                exerciseEntryId: entryId,
                exerciseId: blk.exerciseId,
                prescribedSets: 6,
                prescribedReps: String(blk.repsPerBout || 4),
                prescribedWeight:
                  typeof blk.workingLoad === 'number' && blk.workingLoad > 0
                    ? blk.workingLoad
                    : undefined,
                setType: 'cluster',
              },
              workingWeight: blk.workingLoad || 0,
              workingReps: blk.repsPerBout,
              verdict: 'BASELINE' as const,
              deltaWeight: 0,
              deltaReps: 0,
              sets: [],
            };
          }),
        };

        setActiveWorkoutSession(session);
        setActiveExerciseIndex(0);
        setSbdTimer(createIdleTimerState());
        setActiveTab('workout');
        return;
      }

      if (params.mode === 'four_quarter_powerbuilding') {
        const liftKey: SBDLiftKey = params.sbdLift || 'bench';
        const liftCfg = sbdState.programme.lifts[liftKey];
        const eff = getEffectiveReference(liftCfg);
        const increment = getEquipmentIncrement(sbdState.programme, liftCfg, profile.unit);
        const q1Cfg = createBaseConfig('poliquin');
        const q1Plan = buildProtocolExecutionPlan({
          config: q1Cfg,
          referenceMax: eff.referenceMax,
          unit: profile.unit,
          increment,
        });
        const catCfg = createBaseConfig('cat_only');
        const catCalc = calculateSBDLoad(eff.referenceMax, catCfg.targetPercent, increment);

        const q1Block: SBDSessionBlockRecord = {
          id: `sbd-block-4q-${sessionId}`,
          lift: liftKey,
          exerciseId: liftCfg.variationExerciseId,
          exerciseName: getLiftDisplayName(liftKey, liftCfg.variationExerciseId, ALL_EXERCISES),
          cycleId: sbdState.activeCycle.id,
          cycleNumber: sbdState.activeCycle.cycleNumber,
          weekNumber: sbdState.activeCycle.currentWeek,
          phase: 'Heavy Cluster Accumulation',
          protocolUsed: 'poliquin',
          protocolNameUsed: 'Q1–Q2 · Poliquin Cluster + CAT',
          prescribedProtocolConfig: JSON.parse(JSON.stringify(q1Cfg)),
          performedProtocolConfig: JSON.parse(JSON.stringify(q1Cfg)),
          referenceMaxSnapshot: eff.referenceMax,
          referenceSourceSnapshot: eff.referenceSource,
          primaryTargetPercent: q1Plan.targetPercent,
          calculatedTargetLoadExact: q1Plan.steps[0]?.exactLoad ?? 0,
          roundedWorkingLoad: q1Plan.steps[0]?.roundedLoad ?? 0,
          prescribedRepsTotal: q1Plan.totalPrescribedReps,
          completedRepsTotal: 0,
          missedRepsTotal: 0,
          intraRestSec: q1Plan.intraRestSec,
          interBlockRestSec: 210,
          startedAtMs: Date.now(),
          repRecords: [],
          reloadSets: [],
          catEnabledInSession: true,
          catTargetPercent: catCalc.targetPercent,
          catTargetLoadExact: catCalc.exactTargetLoad,
          catWorkingLoadRounded: catCalc.roundedWorkingLoad,
          catPrescribedSets: catCfg.clustersCount,
          catPrescribedReps: catCfg.repsPerCluster,
          catOmittedSets: 0,
          catRecords: [],
          terminatedEarly: false,
          autoregulationEvents: [],
        };

        const q3ExId = liftKey === 'bench' ? 'incline-dumbbell-press' : liftKey === 'squat' ? 'leg-press' : 'cable-seated-row';
        const q4ExId = liftKey === 'bench' ? 'pec-deck' : liftKey === 'squat' ? 'leg-extensions' : 'dumbbell-curls';
        const q3Ex = ALL_EXERCISES.find((e) => e.id === q3ExId) || ALL_EXERCISES[0];
        const q4Ex = ALL_EXERCISES.find((e) => e.id === q4ExId) || ALL_EXERCISES[1];

        const q3Resolved = resolveExerciseWorkingWeight({
          exercise: q3Ex,
          exerciseId: q3Ex.id,
          profile,
          customRatios: customExerciseRatios,
          sessions,
        });
        const q4Resolved = resolveExerciseWorkingWeight({
          exercise: q4Ex,
          exerciseId: q4Ex.id,
          profile,
          customRatios: customExerciseRatios,
          sessions,
        });

        const q3Cfg = createBaseConfig('hscs');
        const q4Cfg = createBaseConfig('jscs');

        const q3Run: ProtocolRunRecord = {
          id: `run-q3-${sessionId}`,
          sessionId,
          exerciseId: q3Ex.id,
          exerciseName: q3Ex.name,
          protocolId: 'hscs',
          protocolName: `Q3 · ${FOUR_QUARTER_TEMPLATE_QUARTERS[2].title}`,
          prescribedConfig: q3Cfg,
          performedConfig: q3Cfg,
          referenceStrength: eff.referenceMax,
          referenceSource: eff.referenceSource,
          workingLoad: q3Resolved.weight,
          prescribedRepsTotal: 40,
          completedRepsTotal: 0,
          clustersOrSetsCompleted: 0,
          missedRepsTotal: 0,
          repSequence: [],
          elapsedDurationSec: 0,
          timeWindowSec: (q3Cfg.hypertrophyDurationMin || 5) * 60,
          terminationCategory: 'completed',
          totalVolume: 0,
          completedAt: '',
        };

        const q4Run: ProtocolRunRecord = {
          id: `run-q4-${sessionId}`,
          sessionId,
          exerciseId: q4Ex.id,
          exerciseName: q4Ex.name,
          protocolId: 'jscs',
          protocolName: `Q4 · ${FOUR_QUARTER_TEMPLATE_QUARTERS[3].title}`,
          prescribedConfig: q4Cfg,
          performedConfig: q4Cfg,
          referenceStrength: eff.referenceMax,
          referenceSource: eff.referenceSource,
          workingLoad: q4Resolved.weight,
          prescribedRepsTotal: 35,
          completedRepsTotal: 0,
          clustersOrSetsCompleted: 0,
          missedRepsTotal: 0,
          repSequence: [],
          elapsedDurationSec: 0,
          timeWindowSec: (q4Cfg.hypertrophyDurationMin || 6) * 60,
          terminationCategory: 'completed',
          totalVolume: 0,
          completedAt: '',
        };

        const q1EntryId = createExerciseEntryId('4q-1');
        const q3EntryId = createExerciseEntryId('4q-3');
        const q4EntryId = createExerciseEntryId('4q-4');

        const session: WorkoutSession = {
          id: sessionId,
          status: 'ACTIVE',
          prescribedDayId: 'extra-four-quarter',
          timestamp: nowIso,
          splitId: 'extra-four-quarter',
          splitName: params.title || `4-Quarter Powerbuilding Session (${liftKey.toUpperCase()})`,
          wasRecoveryOverridden: false,
          restDaysSinceLastWorkout: daysResting,
          isExtraUnscheduled: true,
          sessionTemplateType: 'four_quarter_powerbuilding',
          readiness: {
            sleep: sbdState.lastReadinessCheck?.generalReadiness ?? 8,
            soreness: sbdState.lastReadinessCheck?.muscleSoreness ?? 2,
            motivation: sbdState.lastReadinessCheck?.perceivedPreparedness ?? 9,
          },
          completedAt: '',
          sbdBlocks: [q1Block],
          protocolRuns: [q3Run, q4Run],
          exercises: [
            {
              exerciseEntryId: q1EntryId,
              exerciseId: q1Block.exerciseId,
              exerciseName: q1Block.exerciseName,
              workingWeight: q1Block.roundedWorkingLoad,
              workingReps: 1,
              verdict: 'BASELINE',
              deltaWeight: 0,
              deltaReps: 0,
              sets: [],
              sbdBlockId: q1Block.id,
              isSBDPrimary: true,
            },
            {
              exerciseEntryId: q3EntryId,
              exerciseId: q3Ex.id,
              exerciseName: q3Ex.name,
              workingWeight: q3Run.workingLoad,
              workingReps: 5,
              verdict: 'BASELINE',
              deltaWeight: 0,
              deltaReps: 0,
              sets: [],
            },
            {
              exerciseEntryId: q4EntryId,
              exerciseId: q4Ex.id,
              exerciseName: q4Ex.name,
              workingWeight: q4Run.workingLoad,
              workingReps: 5,
              verdict: 'BASELINE',
              deltaWeight: 0,
              deltaReps: 0,
              sets: [],
            },
          ],
        };

        setActiveWorkoutSession(session);
        setActiveExerciseIndex(0);
        setSbdTimer(createIdleTimerState());
        setActiveTab('workout');
        return;
      }

      // Standalone single exercise protocol run
      const exDef =
        ALL_EXERCISES.find((e) => e.id === params.exerciseId) ||
        ALL_EXERCISES.find((e) => e.id === 'incline-dumbbell-press') ||
        ALL_EXERCISES[0];
      const cfg = params.protocolConfig || createBaseConfig('hscs');
      const resolvedProtoWeight = resolveExerciseWorkingWeight({
        exercise: exDef,
        exerciseId: exDef.id,
        prescription: { prescribedWeight: cfg.fixedLoad },
        profile,
        customRatios: customExerciseRatios,
        sessions,
      });
      const entryId = createExerciseEntryId('extra-proto');
      const run: ProtocolRunRecord = {
        id: `run-ex-${sessionId}`,
        sessionId,
        exerciseId: exDef.id,
        exerciseName: exDef.name,
        protocolId: cfg.protocolId,
        protocolName: getProtocolDisplayName(cfg.protocolId),
        prescribedConfig: JSON.parse(JSON.stringify(cfg)),
        performedConfig: JSON.parse(JSON.stringify(cfg)),
        referenceStrength: resolvedProtoWeight.weight,
        referenceSource: 'estimated_1rm',
        workingLoad: cfg.fixedLoad || resolvedProtoWeight.weight,
        prescribedRepsTotal:
          cfg.protocolId === 'hscs' || cfg.protocolId === 'jscs'
            ? 40
            : cfg.clustersCount * (cfg.repsPerCluster || 5),
        completedRepsTotal: 0,
        clustersOrSetsCompleted: 0,
        missedRepsTotal: 0,
        repSequence: [],
        elapsedDurationSec: 0,
        timeWindowSec: cfg.hypertrophyDurationMin ? cfg.hypertrophyDurationMin * 60 : undefined,
        terminationCategory: 'completed',
        totalVolume: 0,
        completedAt: '',
      };

      const session: WorkoutSession = {
        id: sessionId,
        status: 'ACTIVE',
        prescribedDayId: 'extra-protocol-run',
        timestamp: nowIso,
        splitId: 'extra-protocol-run',
        splitName: params.title || `${getProtocolDisplayName(cfg.protocolId)} · ${exDef.name} (Extra)`,
        wasRecoveryOverridden: false,
        restDaysSinceLastWorkout: daysResting,
        isExtraUnscheduled: true,
        sessionTemplateType: 'custom_protocol',
        readiness: {
          sleep: sbdState.lastReadinessCheck?.generalReadiness ?? 8,
          soreness: sbdState.lastReadinessCheck?.muscleSoreness ?? 2,
          motivation: sbdState.lastReadinessCheck?.perceivedPreparedness ?? 9,
        },
        completedAt: '',
        sbdBlocks: [],
        protocolRuns: [run],
        exercises: [
          {
            exerciseEntryId: entryId,
            exerciseId: exDef.id,
            exerciseName: exDef.name,
            prescribed: {
              exerciseEntryId: entryId,
              exerciseId: exDef.id,
              prescribedSets: cfg.clustersCount || 1,
              prescribedReps: String(cfg.repsPerCluster || 5),
              prescribedWeight: cfg.fixedLoad || resolvedProtoWeight.weight || undefined,
              setType: 'cluster',
              protocolConfig: JSON.parse(JSON.stringify(cfg)),
            },
            workingWeight: run.workingLoad,
            workingReps: cfg.repsPerCluster || 5,
            verdict: 'BASELINE',
            deltaWeight: 0,
            deltaReps: 0,
            sets: [],
            protocolConfig: cfg,
          },
        ],
      };

      setActiveWorkoutSession(session);
      setActiveExerciseIndex(0);
      setSbdTimer(createIdleTimerState());
      setActiveTab('workout');
    },
    [customExerciseRatios, daysResting, profile, sbdState, sessions]
  );

  // Derived legacy workout history sets for matrix/ledger compatibility
  const workoutHistory: WorkoutSet[] = useMemo(() => {
    const list: WorkoutSet[] = [];
    sessions.forEach((s) => {
      s.exercises.forEach((ex, exIdx) => {
        const workingSet = ex.sets?.find((st) => !st.isWarmup) || ex.sets?.[0];
        list.push({
          id: ex.exerciseEntryId || `${s.id}-${ex.exerciseId}-${exIdx}`,
          exerciseEntryId: ex.exerciseEntryId,
          exerciseId: ex.exerciseId,
          exerciseName: ex.exerciseName,
          weight: ex.workingWeight,
          reps: ex.workingReps,
          rir: workingSet?.rir ?? 0,
          rpe: workingSet?.rpe ?? 10,
          tempo: workingSet?.tempo ?? '4-0-2-0',
          trueFailure: workingSet?.reachedFailure ?? true,
          painDetected:
            workingSet?.isPainOrDiscomfort ??
            workingSet?.notes?.toLowerCase().includes('discomfort') ??
            workingSet?.notes?.toLowerCase().includes('pain') ??
            false,
          intensityTechniques:
            workingSet?.techniques && workingSet.techniques.length > 0
              ? workingSet.techniques
              : workingSet?.isNegativeOnly
              ? ['negative-only']
              : [],
          timestamp: new Date(s.completedAt || s.timestamp).getTime(),
          date: formatLocalDateDisplay(s.completedAt || s.timestamp),
          isOverload: ex.verdict === 'PROGRESS',
        });
      });
    });
    return list;
  }, [sessions]);

  const logWorkoutSet = (setData: Omit<WorkoutSet, 'id' | 'timestamp' | 'date'>): WorkoutSet => {
    const dateStr = formatLocalDateDisplay(getLocalDateKey());

    const newSet: WorkoutSet = {
      ...setData,
      id: `set-${Date.now()}`,
      timestamp: Date.now(),
      date: dateStr,
      isOverload: true,
    };

    return newSet;
  };

  // 1RM Benchmarks (unknown values remain 0 until explicitly configured)
  const oneRepMaxes = profile.oneRepMax || { squat: 0, bench: 0, deadlift: 0 };

  const updateOneRepMax = (lift: 'squat' | 'bench' | 'deadlift', val: number) => {
    const todayIso = new Date().toISOString();
    const roundedVal = Math.max(0, Math.round(val));
    setAppData((prev) => {
      const currentSbd = migrateAndEnsureSBDData(prev.sbdState, prev.profile || INITIAL_PROFILE);
      const liftCfg = currentSbd.programme.lifts[lift];
      const nextLiftCfg: SBDLiftConfig = {
        ...liftCfg,
        referenceMax: roundedVal,
        tested1RM: liftCfg.referenceSource === 'tested_1rm' ? roundedVal : liftCfg.tested1RM,
      };
      return {
        ...prev,
        profile: {
          ...prev.profile,
          oneRepMax: {
            ...(prev.profile.oneRepMax || { squat: 0, bench: 0, deadlift: 0 }),
            [lift]: roundedVal,
          },
          oneRepMaxLastUpdated: {
            ...(prev.profile.oneRepMaxLastUpdated || {}),
            [lift]: todayIso,
          },
        },
        sbdState: {
          ...currentSbd,
          programme: {
            ...currentSbd.programme,
            lifts: {
              ...currentSbd.programme.lifts,
              [lift]: nextLiftCfg,
            },
          },
        },
      };
    });
  };

  const updateCustomRatio = (exerciseId: string, ratio: number) => {
    setAppData((prev) => ({
      ...prev,
      customExerciseRatios: {
        ...(prev.customExerciseRatios || {}),
        [exerciseId]: ratio,
      },
    }));
  };

  const resetCustomRatio = (exerciseId: string) => {
    setAppData((prev) => {
      const copy = { ...(prev.customExerciseRatios || {}) };
      delete copy[exerciseId];
      return {
        ...prev,
        customExerciseRatios: copy,
      };
    });
  };

  const resetCustomRatios = () => {
    setAppData((prev) => ({
      ...prev,
      customExerciseRatios: {},
    }));
  };

  const updateExerciseIntensityOverride = (exerciseId: string, intensity: number) => {
    updateProfile({
      exerciseIntensityOverrides: {
        ...(profile.exerciseIntensityOverrides || {}),
        [exerciseId]: intensity,
      },
    });
  };

  // Walking & Active Recovery
  const walks: WalkEntry[] = useMemo(() => {
    const stored = appData.walkingData?.walks || [];
    return stored.map((w) => ({
      id: w.id,
      timestamp: new Date(w.timestamp).getTime(),
      date: w.date,
      title: w.title,
      durationMinutes: w.durationMinutes,
      steps: w.steps,
      distanceKm: w.distanceKm,
      calories: w.caloriesBurned,
      caloriesBurned: w.caloriesBurned,
      paceType: w.paceType || 'Brisk',
      weightedVestKg: w.weightedVestKg || 0,
      inclinePercent: w.inclinePercent || 0,
      notes: w.notes,
    }));
  }, [appData.walkingData]);

  const logWalk = (walkData: Omit<WalkEntry, 'id' | 'timestamp'>) => {
    const isoToday = getLocalDateKey();
    const normalizedDate =
      walkData.date && /^\d{4}-\d{2}-\d{2}$/.test(walkData.date) ? walkData.date : isoToday;
    const newEntry = {
      id: `walk-${Date.now()}`,
      date: normalizedDate,
      timestamp: new Date().toISOString(),
      title: walkData.title || 'Recovery Walk',
      durationMinutes: walkData.durationMinutes,
      steps: walkData.steps,
      distanceKm: walkData.distanceKm,
      caloriesBurned: walkData.caloriesBurned || walkData.calories || 150,
      paceType: (walkData.paceType?.toLowerCase() as any) || 'brisk',
      inclinePercent: walkData.inclinePercent || 0,
      weightedVestKg: walkData.weightedVestKg || 0,
      notes: walkData.notes || '',
    };

    const currentRecords = appData.walkingData?.records || {};
    const dateKey = newEntry.date;
    const existingRec = currentRecords[dateKey];

    const updatedRec = {
      date: dateKey,
      steps: (existingRec?.steps || 0) + newEntry.steps,
      goal: appData.walkingData?.dailyStepGoal || 10000,
      distanceKm: +((existingRec?.distanceKm || 0) + newEntry.distanceKm).toFixed(2),
      caloriesBurned: (existingRec?.caloriesBurned || 0) + newEntry.caloriesBurned,
      walksCount: (existingRec?.walksCount || 0) + 1,
    };

    setAppData((prev) => ({
      ...prev,
      walkingData: {
        dailyStepGoal: prev.walkingData?.dailyStepGoal || 10000,
        strideLengthMeters: prev.walkingData?.strideLengthMeters || 0.76,
        records: {
          ...currentRecords,
          [dateKey]: updatedRec,
        },
        walks: [newEntry, ...(prev.walkingData?.walks || [])],
      },
    }));
  };

  const resetWalkingData = () => {
    setAppData((prev) => ({
      ...prev,
      walkingData: {
        dailyStepGoal: 10000,
        strideLengthMeters: 0.76,
        records: {},
        walks: [],
      },
    }));
  };

  // Nutrition
  const todayStr = getLocalDateKey(new Date(nowMs));
  const nutrition: NutritionLog = useMemo(() => {
    const todayLogs = (appData.nutritionLogs || []).filter((l) => l.date === todayStr);
    if (todayLogs.length > 0) {
      const calories = todayLogs.reduce((sum, l) => sum + (Number(l.calories) || 0), 0);
      const proteinGrams = todayLogs.reduce((sum, l) => sum + (Number(l.proteinGrams) || 0), 0);
      const carbsGrams = todayLogs.reduce((sum, l) => sum + (Number(l.carbsGrams) || 0), 0);
      const fatsGrams = todayLogs.reduce((sum, l) => sum + (Number(l.fatsGrams) || 0), 0);
      const waterLiters = todayLogs.reduce((sum, l) => sum + (Number(l.waterLiters) || 0), 0);
      return {
        date: todayStr,
        calories: Math.round(calories),
        caloriesTarget: 2800,
        targetCalories: 2800,
        protein: Math.round(proteinGrams),
        proteinG: Math.round(proteinGrams),
        proteinTarget: 200,
        targetProtein: 200,
        carbs: Math.round(carbsGrams),
        carbsG: Math.round(carbsGrams),
        carbsTarget: 300,
        targetCarbs: 300,
        fats: Math.round(fatsGrams),
        fatsG: Math.round(fatsGrams),
        fatsTarget: 75,
        waterMl: Math.round(waterLiters * 1000),
      };
    }
    return {
      date: todayStr,
      calories: 0,
      caloriesTarget: 2800,
      targetCalories: 2800,
      protein: 0,
      proteinG: 0,
      proteinTarget: 200,
      targetProtein: 200,
      carbs: 0,
      carbsG: 0,
      carbsTarget: 300,
      targetCarbs: 300,
      fats: 0,
      fatsG: 0,
      fatsTarget: 75,
      waterMl: 0,
    };
  }, [appData.nutritionLogs, todayStr]);

  const resetNutritionData = (todayOnly = false) => {
    if (todayOnly) {
      setAppData((prev) => ({
        ...prev,
        nutritionLogs: (prev.nutritionLogs || []).filter((l) => l.date !== todayStr),
      }));
    } else {
      setAppData((prev) => ({
        ...prev,
        nutritionLogs: [],
      }));
    }
  };

  const resetPhysiqueData = () => {
    setAppData((prev) => ({
      ...prev,
      bodyMeasurements: [],
      progressPhotos: [],
    }));
    setPhotoImageMap({});
    void purgePhotoImagesForScope(photoScopeKey);
  };

  const resetPhysiqueAndMacros = () => {
    setAppData((prev) => ({
      ...prev,
      nutritionLogs: [],
      bodyMeasurements: [],
    }));
  };

  const updateNutrition = (data: Partial<NutritionLog>) => {
    const targetCalories = Math.max(0, data.calories ?? nutrition.calories ?? 0);
    const targetProtein = Math.max(0, data.protein ?? data.proteinG ?? nutrition.protein ?? 0);
    const targetCarbs = Math.max(0, data.carbs ?? data.carbsG ?? nutrition.carbs ?? 0);
    const targetFats = Math.max(0, data.fats ?? data.fatsG ?? nutrition.fats ?? 0);
    const targetWaterMl = Math.max(0, data.waterMl ?? nutrition.waterMl ?? 0);

    setAppData((prev) => {
      const logs = prev.nutritionLogs || [];
      const manualId = `nut-manual-${todayStr}`;
      const mealLogs = logs.filter((l) => l.date === todayStr && l.id !== manualId);
      const otherDays = logs.filter((l) => l.date !== todayStr);

      if (mealLogs.length === 0) {
        const singleEntry: NutritionEntry = {
          id: manualId,
          date: todayStr,
          calories: targetCalories,
          proteinGrams: targetProtein,
          carbsGrams: targetCarbs,
          fatsGrams: targetFats,
          waterLiters: +(targetWaterMl / 1000).toFixed(2),
        };
        return {
          ...prev,
          nutritionLogs: [singleEntry, ...otherDays],
        };
      }

      const mealCal = mealLogs.reduce((s, l) => s + (Number(l.calories) || 0), 0);
      const mealProt = mealLogs.reduce((s, l) => s + (Number(l.proteinGrams) || 0), 0);
      const mealCarbs = mealLogs.reduce((s, l) => s + (Number(l.carbsGrams) || 0), 0);
      const mealFats = mealLogs.reduce((s, l) => s + (Number(l.fatsGrams) || 0), 0);
      const mealWaterMl = mealLogs.reduce((s, l) => s + (Number(l.waterLiters) || 0) * 1000, 0);

      const remCal = targetCalories - mealCal;
      const remProt = targetProtein - mealProt;
      const remCarbs = targetCarbs - mealCarbs;
      const remFats = targetFats - mealFats;
      const remWaterMl = targetWaterMl - mealWaterMl;

      // If any manual target sits below logged meal items, replace today's logs with a single exact summary
      if (remCal < 0 || remProt < 0 || remCarbs < 0 || remFats < 0 || remWaterMl < 0) {
        const singleEntry: NutritionEntry = {
          id: manualId,
          date: todayStr,
          calories: targetCalories,
          proteinGrams: targetProtein,
          carbsGrams: targetCarbs,
          fatsGrams: targetFats,
          waterLiters: +(targetWaterMl / 1000).toFixed(2),
        };
        return {
          ...prev,
          nutritionLogs: [singleEntry, ...otherDays],
        };
      }

      const hasDelta = remCal > 0 || remProt > 0 || remCarbs > 0 || remFats > 0 || remWaterMl > 0;
      const adjustmentEntry: NutritionEntry | null = hasDelta
        ? {
            id: manualId,
            date: todayStr,
            calories: remCal,
            proteinGrams: remProt,
            carbsGrams: remCarbs,
            fatsGrams: remFats,
            waterLiters: +(remWaterMl / 1000).toFixed(2),
          }
        : null;

      return {
        ...prev,
        nutritionLogs: adjustmentEntry
          ? [adjustmentEntry, ...mealLogs, ...otherDays]
          : [...mealLogs, ...otherDays],
      };
    });
  };

  // Bodyweight History (canonical newest-first chronology across all modules)
  const bodyweightHistory = useMemo(() => {
    return sortBodyMeasurements(appData.bodyMeasurements || [], 'desc').map((b) => ({
      date: b.date,
      weightKg: b.bodyweight,
    }));
  }, [appData.bodyMeasurements]);

  const latestBodyweightKg = useMemo(() => {
    return getLatestBodyweightKg(appData.bodyMeasurements, profile);
  }, [appData.bodyMeasurements, profile]);

  const logBodyweight = (weightKg: number) => {
    if (!Number.isFinite(weightKg) || weightKg <= 0) return;
    const now = new Date();
    const nowIso = now.toISOString();
    const newMeas = {
      id: `meas-${Date.now()}`,
      date: getLocalDateKey(now),
      recordedAt: nowIso,
      bodyweight: weightKg,
    };
    setAppData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        bodyweightKg: weightKg,
      },
      bodyMeasurements: sortBodyMeasurements([newMeas, ...(prev.bodyMeasurements || [])], 'desc'),
    }));
  };

  // Photos (image blobs stored in IndexedDB via photoDb; metadata in localStorage)
  const photos: PhysiquePhoto[] = useMemo(() => {
    return (appData.progressPhotos || []).map((p) => ({
      id: p.id,
      date: p.date,
      timestamp: new Date(p.timestamp).getTime(),
      imageUrl: photoImageMap[p.id] || p.imageDataUrl || '',
      pose: p.pose,
      poseName: p.pose,
      notes: p.notes,
      bodyweight: p.bodyweight,
      aiAnalysis: p.analysis,
    }));
  }, [appData.progressPhotos, photoImageMap]);

  const addPhoto = (photo: PhysiquePhoto) => {
    const id = photo.id || `photo-${Date.now()}`;
    const rawImage = photo.imageUrl || '';
    const isDataUrl = rawImage.startsWith('data:');

    if (rawImage) {
      setPhotoImageMap((prev) => ({ ...prev, [id]: rawImage }));
      if (isDataUrl) {
        void savePhotoImage(photoScopeKey, id, rawImage);
      }
    }

    const newEntry = {
      id,
      date: photo.date || todayStr,
      timestamp: new Date().toISOString(),
      imageDataUrl: isDataUrl ? '' : rawImage,
      pose: ((photo.pose || photo.poseName || 'front-relaxed').toLowerCase() as any),
      notes: photo.notes,
      bodyweight: photo.bodyweight,
      targetGoalDescription: 'Heavy Duty Muscle Hypertrophy',
      analysis: photo.aiAnalysis,
    };
    setAppData((prev) => ({
      ...prev,
      progressPhotos: [newEntry, ...(prev.progressPhotos || [])],
    }));
  };

  const updatePhoto = (photo: PhysiquePhoto) => {
    setAppData((prev) => ({
      ...prev,
      progressPhotos: (prev.progressPhotos || []).map((p) =>
        p.id === photo.id
          ? {
              ...p,
              pose: ((photo.pose || photo.poseName || p.pose).toLowerCase() as any),
              notes: photo.notes ?? p.notes,
              bodyweight: photo.bodyweight ?? p.bodyweight,
              analysis: photo.aiAnalysis ?? p.analysis,
            }
          : p
      ),
    }));
  };

  const deletePhoto = (photoId: string) => {
    setAppData((prev) => ({
      ...prev,
      progressPhotos: (prev.progressPhotos || []).filter((p) => p.id !== photoId),
    }));
    setPhotoImageMap((prev) => {
      const next = { ...prev };
      delete next[photoId];
      return next;
    });
    void deletePhotoImage(photoScopeKey, photoId);
  };

  const nutritionLogs = useMemo(() => {
    return appData.nutritionLogs || [];
  }, [appData.nutritionLogs]);

  const addNutritionEntry = (entry: NutritionEntry) => {
    setAppData((prev) => ({
      ...prev,
      nutritionLogs: [entry, ...(prev.nutritionLogs || [])],
    }));
  };

  const deleteNutritionEntry = (id: string) => {
    setAppData((prev) => ({
      ...prev,
      nutritionLogs: (prev.nutritionLogs || []).filter((n) => n.id !== id),
    }));
  };

  // Gamification & Trophies
  const masterAchievements = useMemo(() => {
    return MASTER_ACHIEVEMENTS_CATALOG;
  }, []);

  const trophies: Trophy[] = useMemo(() => {
    const achMap = appData.gamification?.achievements || {};
    return MASTER_ACHIEVEMENTS_CATALOG.map((ach) => {
      const live = achMap[ach.id];
      const isUnlocked = live ? live.unlocked : ach.unlocked;
      const unlockedDate =
        isUnlocked && live?.unlockedAt
          ? formatLocalDateDisplay(live.unlockedAt)
          : isUnlocked
          ? 'Unlocked'
          : undefined;
      return {
        id: ach.id,
        title: ach.name,
        name: ach.name,
        desc: ach.description,
        description: ach.description,
        icon: ach.icon,
        iconName: ach.icon,
        unlocked: isUnlocked,
        dateUnlocked: unlockedDate,
      };
    });
  }, [appData.gamification]);

  // Coach Insights: derived from real logs when present, plus practical coaching topics
  const coachInsights: CoachInsight[] = useMemo(() => {
    const dynamicInsights: CoachInsight[] = [];

    if (sessions.length > 0) {
      const latestSession = sessions[0];
      const stalledExercises = latestSession.exercises.filter((e) => e.isConsecutiveStall || e.verdict === 'NO_PROGRESS');
      if (stalledExercises.length > 0) {
        const stalled = stalledExercises[0];
        dynamicInsights.push({
          id: 'ins-stall-real',
          badge: 'PLATEAU CHECK',
          title: `Review Progression on ${stalled.exerciseName}`,
          subtitle: `Latest logged set: ${stalled.workingWeight} ${profile.unit} × ${stalled.workingReps} reps. Ask how to break through.`,
          prompt: `My recent log on ${stalled.exerciseName} was ${stalled.workingWeight}${profile.unit} × ${stalled.workingReps} reps (${stalled.verdict}). How should I adjust recovery, cadence, or load next session?`,
        });
      }

      dynamicInsights.push({
        id: 'ins-recovery-real',
        badge: isSystemPrimed ? 'RECOVERY WINDOW MET' : 'RECOVERY IN PROGRESS',
        title: isSystemPrimed
          ? `${daysResting} Days Since Last Session (Target: ${restDaysTarget}d)`
          : `${Math.max(0, +(restDaysTarget - daysResting).toFixed(1))} Days Remaining in Configured Rest Window`,
        subtitle: `Based on your configured ${restDaysTarget}-day recovery interval.`,
        prompt: `I am currently ${daysResting} days after my last workout (${latestSession.splitName}) with a ${restDaysTarget}-day target. How should I warm up and approach today's ${currentSplitDay.name} session?`,
      });
    } else {
      dynamicInsights.push({
        id: 'ins-baseline',
        badge: 'GETTING STARTED',
        title: `Plan Your First ${currentSplitDay.name} Session`,
        subtitle: 'No workouts recorded yet. Get guidance on warmups, cadence, and starting weights.',
        prompt: `I am preparing for my first ${currentSplitDay.name} workout in the ${activeSplitProgram.name} split. How should I pick conservative starting weights and warm up properly?`,
      });
    }

    dynamicInsights.push(
      {
        id: 'ins-cadence',
        badge: 'TECHNIQUE GUIDE',
        title: 'Controlled 4-0-2-0 Rep Execution & Failure',
        subtitle: 'Learn how strict tempo and controlled negatives keep tension on the target muscle.',
        prompt: 'Explain how to execute the 4-0-2-0 tempo safely and tell the difference between true concentric failure and stopping early due to fatigue.',
      },
      {
        id: 'ins-progression',
        badge: 'PROGRAMMING',
        title: 'Double Progression & Adding Weight Safely',
        subtitle: 'Practical criteria for when to add weight vs. when to add reps.',
        prompt: 'What is the cleanest rule for deciding when to increase weight versus adding reps on compound and isolation movements?',
      }
    );

    return dynamicInsights;
  }, [sessions, profile.unit, isSystemPrimed, daysResting, restDaysTarget, currentSplitDay.name, activeSplitProgram.name]);

  const sendMessage = async (text: string) => {
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsAnalyzingCoach(true);

    const unavailableText =
      'AI Coach is temporarily unavailable. Please try again when the service is connected.';

    try {
      const stalledExercises = (sessions[0]?.exercises || [])
        .filter((e) => e.verdict === 'NO_PROGRESS')
        .map((e) => e.exerciseName);

      const result = await postAuthenticatedAi<{ reply?: string; text?: string }>(
        '/api/ai/coach',
        {
          message: text,
          userContext: {
            goalMode: profile.goalMode,
            unit: profile.unit,
            oneRepMax: profile.oneRepMax,
            restDaysTarget,
            activeSplit: activeSplitProgram.name,
            currentSplitDay: currentSplitDay.name,
            daysResting,
            isSystemPrimed,
            restingMuscles: muscleGroupRecovery.filter((m) => m.isResting).map((m) => `${m.label} (${m.hoursUntilAvailable}h left)`),
            availableMuscles: muscleGroupRecovery.filter((m) => !m.isResting).map((m) => m.label),
            restDisciplinePercent,
            stalledExercises,
            sbdCycle: `Cycle ${sbdState.activeCycle.cycleNumber} · Week ${sbdState.activeCycle.currentWeek}/4`,
            recentSessions: sessions.slice(0, 3).map((s) => ({
              splitName: s.splitName,
              date: s.completedAt || s.timestamp,
              exercises: s.exercises.map(
                (e) => `${e.exerciseName}: ${e.workingWeight}${profile.unit} x ${e.workingReps} (${e.verdict})`
              ),
            })),
          },
        }
      );

      if (!result.ok || !result.data) {
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now() + 1}`,
            sender: 'assistant',
            text: result.error || unavailableText,
            timestamp: Date.now(),
          },
        ]);
        return;
      }

      const reply =
        typeof result.data.reply === 'string' && result.data.reply.trim()
          ? result.data.reply.trim()
          : typeof result.data.text === 'string' && result.data.text.trim()
            ? result.data.text.trim()
            : '';

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: 'assistant',
        text: reply || unavailableText,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: 'assistant',
        text: unavailableText,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setIsAnalyzingCoach(false);
    }
  };

  const reorderActiveSplitExercises = (newOrder: string[]) => {
    if (activeWorkoutSession) {
      const used = new Set<number>();
      const reordered: typeof activeWorkoutSession.exercises = [];
      for (const token of newOrder) {
        const idx = activeWorkoutSession.exercises.findIndex(
          (e, i) => !used.has(i) && (e.exerciseEntryId === token || e.exerciseId === token)
        );
        if (idx !== -1) {
          used.add(idx);
          reordered.push(activeWorkoutSession.exercises[idx]);
        }
      }
      if (reordered.length > 0) {
        setActiveWorkoutSession({
          ...activeWorkoutSession,
          exercises: reordered,
        });
      }
    }
  };

  const substituteActiveExercise = (entryIndex: number, newExerciseId: string) => {
    if (!activeWorkoutSession) return;
    const current = activeWorkoutSession.exercises[entryIndex];
    if (!current || current.exerciseId === newExerciseId) return;

    const newDef = ALL_EXERCISES.find((e) => e.id === newExerciseId);
    const found = exercises.find((e) => e.id === newExerciseId);
    if (!newDef && !found) return;

    const prevLog = getLatestExerciseLog(sessions, newExerciseId);
    const newEntryId = createExerciseEntryId('sub');
    const resolved = resolveExerciseWorkingWeight({
      exercise: newDef,
      exerciseId: newExerciseId,
      exerciseEntryId: newEntryId,
      profile,
      customRatios: customExerciseRatios,
      sessions,
    });

    const parsedDefaultReps = parseInt(found?.defaultReps ? String(found.defaultReps) : '', 10);
    const fallbackReps = Number.isFinite(parsedDefaultReps) && parsedDefaultReps > 0 ? parsedDefaultReps : 8;
    const replacementReps = prevLog?.workingReps && prevLog.workingReps > 0 ? prevLog.workingReps : fallbackReps;
    const prescribedSnapshot = {
      exerciseEntryId: newEntryId,
      exerciseId: newExerciseId,
      prescribedSets: current.prescribed?.prescribedSets || 1,
      prescribedReps: found?.defaultReps ? String(found.defaultReps) : current.prescribed?.prescribedReps || '6-10',
      tempo: current.prescribed?.tempo || '4-0-2-0',
      restIntervalSec: current.prescribed?.restIntervalSec ?? 180,
      intensityPercentage: current.prescribed?.intensityPercentage ?? 80,
      setType: current.prescribed?.setType || ('failure' as const),
      progressionRule: current.prescribed?.progressionRule || ('double_progression' as const),
    };

    const replacementEntry: ExerciseSessionLog = {
      exerciseEntryId: newEntryId,
      exerciseId: newExerciseId,
      exerciseName: found?.name || newDef?.name || newExerciseId,
      substitutedFromExerciseId: current.exerciseId,
      substitutedFromName: current.exerciseName,
      prescribed: prescribedSnapshot,
      workingWeight: resolved.weight,
      workingReps: replacementReps,
      verdict: 'BASELINE',
      deltaWeight: 0,
      deltaReps: 0,
      sets: [],
    };

    const hasLoggedWorkOnCurrent = hasPerformedWorkingWork(current, activeWorkoutSession);
    const nextExercises = [...activeWorkoutSession.exercises];
    const nextDrafts = { ...(activeWorkoutSession.draftsByEntryId || {}) };
    const currentKey = current.exerciseEntryId || `${current.exerciseId}-${entryIndex}`;

    if (hasLoggedWorkOnCurrent) {
      // Preserve completed sets on current exercise and insert replacement immediately after it
      nextExercises.splice(entryIndex + 1, 0, replacementEntry);
      setActiveWorkoutSession({
        ...activeWorkoutSession,
        exercises: nextExercises,
        draftsByEntryId: nextDrafts,
      });
      setActiveExerciseIndex(entryIndex + 1);
    } else {
      // Replace slot in place and clear stale draft belonging to old exercise
      nextExercises[entryIndex] = replacementEntry;
      delete nextDrafts[currentKey];
      setActiveWorkoutSession({
        ...activeWorkoutSession,
        exercises: nextExercises,
        draftsByEntryId: nextDrafts,
      });
    }
  };

  const enterDemoMode = useCallback(() => {
    // Persist any unsaved personal data before switching into isolated demo environment
    if (!isDemoMode) {
      saveAppData(appData, accountScopeId);
    }
    setDemoModeEnabled(true);
    setIsDemoMode(true);
    setAppData(loadDemoAppData());
    setActiveWorkoutSession(null);
    setSbdTimer(createIdleTimerState());
    setActiveExerciseIndex(0);
  }, [accountScopeId, appData, isDemoMode]);

  const exitDemoMode = useCallback(() => {
    setDemoModeEnabled(false);
    setIsDemoMode(false);
    setAppData(loadAppData(accountScopeId));
    try {
      const key = getActiveSessionStorageKey(accountScopeId, false);
      const saved = localStorage.getItem(key);
      setActiveWorkoutSession(saved ? JSON.parse(saved) : null);
    } catch {
      setActiveWorkoutSession(null);
    }
    setSbdTimer(createIdleTimerState());
    setActiveExerciseIndex(0);
  }, [accountScopeId]);

  const resetDemoData = useCallback(() => {
    void purgePhotoImagesForScope('demo');
    const freshDemo = resetDemoAppData();
    if (isDemoMode) {
      setAppData(freshDemo);
      setPhotoImageMap({});
      setActiveWorkoutSession(null);
      setSbdTimer(createIdleTimerState());
      setActiveExerciseIndex(0);
    }
  }, [isDemoMode]);

  const resetAllData = () => {
    if (isDemoMode) {
      resetDemoData();
      return;
    }
    void purgePhotoImagesForScope(accountScopeId);
    const empty = resetRecordedPersonalData(accountScopeId);
    setAppData(empty);
    setPhotoImageMap({});
    setActiveWorkoutSession(null);
    setSbdTimer(createIdleTimerState());
    setActiveExerciseIndex(0);
  };

  return (
    <FitnessContext.Provider
      value={{
        activeTab,
        setActiveTab,
        commandSheetOpen,
        setCommandSheetOpen,
        appData,
        profile,
        updateProfile,
        sessions,
        activeSplitId,
        setActiveSplitId,
        activeSplitProgram,
        setActiveSplitProgramId,
        allSplits,
        splits,
        currentSplitDay,
        advanceSplitDay,
        addCustomSplitProgram,
        updateCustomSplitProgram,
        deleteCustomSplitProgram,
        exercises,
        allExercises: ALL_EXERCISES,
        activeWorkoutSession,
        startActiveWorkoutSession,
        updateActiveWorkoutSession,
        finishActiveWorkoutSession,
        cancelActiveWorkoutSession,
        sbdState,
        sbdTimer,
        startSbdRestTimer,
        pauseSbdTimerState,
        resumeSbdTimerState,
        skipSbdTimerState,
        resetSbdTimerState,
        adjustSbdTimerState,
        updateSbdProgramme,
        updateSbdLiftConfig,
        applySbdPreset,
        saveCustomSbdPreset,
        applySavedSbdPreset,
        deleteSavedSbdPreset,
        setSbdReferenceMax,
        startNewSbdCycle,
        pauseSbdCycle,
        resumeSbdCycle,
        resetSbdCycle,
        setSbdCycleWeek,
        skipSbdCycle,
        recordSbdReadiness,
        upsertActiveSbdBlock,
        saveCustomProtocol,
        deleteCustomProtocol,
        switchActiveBlockProtocol,
        upsertActiveProtocolRun,
        startExtraProtocolWorkoutSession,
        submitSbdAssessment,
        resolveSbdAssessment,
        advanceToNextSbdCycle,
        workoutHistory,
        logWorkoutSet,
        oneRepMaxes,
        updateOneRepMax,
        customExerciseRatios,
        updateCustomRatio,
        resetCustomRatio,
        resetCustomRatios,
        updateExerciseIntensityOverride,
        walks,
        logWalk,
        resetWalkingData,
        nutrition,
        updateNutrition,
        nutritionLogs,
        addNutritionEntry,
        deleteNutritionEntry,
        resetNutritionData,
        bodyweightHistory,
        latestBodyweightKg,
        logBodyweight,
        resetPhysiqueData,
        resetPhysiqueAndMacros,
        photos,
        addPhoto,
        updatePhoto,
        deletePhoto,
        trophies,
        masterAchievements,
        coachInsights,
        messages,
        sendMessage,
        isAnalyzingCoach,
        restDisciplinePercent,
        lastWorkoutTimestamp,
        restDaysTarget,
        daysResting,
        isSystemPrimed,
        dayMuscleReadiness,
        muscleExposureMap,
        muscleGroupRecovery,
        activeExerciseIndex,
        setActiveExerciseIndex,
        reorderActiveSplitExercises,
        substituteActiveExercise,
        isDemoMode,
        enterDemoMode,
        exitDemoMode,
        resetDemoData,
        resetAllData,
      }}
    >
      {children}
    </FitnessContext.Provider>
  );
};

export const useFitness = () => {
  const context = useContext(FitnessContext);
  if (!context) {
    throw new Error('useFitness must be used within a FitnessProvider');
  }
  return context;
};

