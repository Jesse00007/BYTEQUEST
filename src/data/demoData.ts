import {
  AppData,
  BodyMeasurement,
  NutritionEntry,
  UserProfile,
  WalkingData,
  WorkoutSession,
} from '../types';
import { createInitialSBDState } from '../utils/sbdEngine';
import { getLocalDateKey } from '../utils/dateUtils';

/**
 * Isolated Demo Mode dataset.
 * Never written into personal user storage or treated as genuine user history.
 */
export function createDemoAppData(): AppData {
  const now = Date.now();
  const dayMs = 86400000;
  const isoDay = (daysAgo: number) => getLocalDateKey(new Date(now - daysAgo * dayMs));
  const isoTime = (daysAgo: number) => new Date(now - daysAgo * dayMs).toISOString();

  const demoProfile: UserProfile = {
    unit: 'kg',
    goalMode: 'hit',
    oneRepMax: {
      squat: 140,
      bench: 100,
      deadlift: 175,
    },
    targetIntensityPercentage: 80,
    defaultRecoveryDays: 4,
    extraRestDaysDueToStalls: 0,
    isDeloadWeekActive: false,
    lastWorkoutTimestamp: isoTime(4.5),
    lastSplitIndex: 1,
    activeSplitProgramId: 'mentzer-heavy-duty',
    showPercentages: true,
    bodyweightKg: 85.2,
    overrides: [],
  };

  const demoNutrition: NutritionEntry[] = [
    {
      id: 'demo-nut-1',
      date: isoDay(0),
      calories: 2720,
      proteinGrams: 195,
      carbsGrams: 305,
      fatsGrams: 74,
      waterLiters: 3.6,
    },
    {
      id: 'demo-nut-2',
      date: isoDay(1),
      calories: 2680,
      proteinGrams: 190,
      carbsGrams: 295,
      fatsGrams: 70,
      waterLiters: 3.5,
    },
  ];

  const demoMeasurements: BodyMeasurement[] = [
    {
      id: 'demo-meas-2',
      date: isoDay(1),
      recordedAt: isoTime(1),
      bodyweight: 85.2,
      waistCm: 81.5,
      chestCm: 109,
      armCm: 41.5,
      thighCm: 63.5,
    },
    {
      id: 'demo-meas-1',
      date: isoDay(14),
      recordedAt: isoTime(14),
      bodyweight: 84.5,
      waistCm: 82,
      chestCm: 108,
      armCm: 41,
      thighCm: 63,
    },
  ];

  const demoWalking: WalkingData = {
    dailyStepGoal: 10000,
    strideLengthMeters: 0.76,
    records: {
      [isoDay(0)]: {
        date: isoDay(0),
        steps: 7420,
        goal: 10000,
        distanceKm: 5.64,
        caloriesBurned: 295,
        walksCount: 1,
      },
      [isoDay(1)]: {
        date: isoDay(1),
        steps: 10850,
        goal: 10000,
        distanceKm: 8.25,
        caloriesBurned: 435,
        walksCount: 2,
      },
    },
    walks: [
      {
        id: 'demo-walk-1',
        date: isoDay(0),
        timestamp: new Date(now - 3 * 3600000).toISOString(),
        title: 'Demo Recovery Walk',
        durationMinutes: 35,
        steps: 4200,
        distanceKm: 3.19,
        caloriesBurned: 168,
        paceMinPerKm: 11.0,
        paceType: 'brisk',
        inclinePercent: 0,
        weightedVestKg: 0,
        notes: 'Demo sample recovery walk.',
      },
    ],
  };

  const demoSessions: WorkoutSession[] = [
    {
      id: 'demo-sess-2',
      timestamp: isoTime(4.5),
      completedAt: isoTime(4.5),
      splitId: 'legs',
      splitName: 'Legs',
      readiness: { sleep: 8, soreness: 2, motivation: 9 },
      wasRecoveryOverridden: false,
      restDaysSinceLastWorkout: 6,
      exercises: [
        {
          exerciseEntryId: 'demo-entry-leg-1',
          exerciseId: 'hack-squat',
          exerciseName: 'Hack Squat',
          workingWeight: 117.5,
          workingReps: 8,
          verdict: 'PROGRESS',
          deltaWeight: 2.5,
          deltaReps: 0,
          estimated1RM: 148.8,
          totalVolume: 940,
          sets: [
            {
              id: 'demo-s10',
              setNumber: 1,
              isWarmup: true,
              weight: 60,
              reps: 4,
              rir: 4,
              rpe: 6,
              tempo: '3-0-1-0',
              reachedFailure: false,
              isNegativeOnly: false,
              timestamp: isoTime(4.5),
            },
            {
              id: 'demo-s11',
              setNumber: 2,
              isWarmup: false,
              weight: 117.5,
              reps: 8,
              rir: 0,
              rpe: 10,
              tempo: '4-0-2-0',
              reachedFailure: true,
              isNegativeOnly: false,
              timestamp: isoTime(4.5),
            },
          ],
        },
        {
          exerciseEntryId: 'demo-entry-leg-2',
          exerciseId: 'leg-press',
          exerciseName: 'Leg Press',
          workingWeight: 220,
          workingReps: 11,
          verdict: 'PROGRESS',
          deltaWeight: 0,
          deltaReps: 2,
          estimated1RM: 300.6,
          totalVolume: 2420,
          sets: [
            {
              id: 'demo-s12',
              setNumber: 1,
              isWarmup: false,
              weight: 220,
              reps: 11,
              rir: 0,
              rpe: 10,
              tempo: '4-0-2-0',
              reachedFailure: true,
              isNegativeOnly: false,
              timestamp: isoTime(4.5),
            },
          ],
        },
      ],
    },
    {
      id: 'demo-sess-1',
      timestamp: isoTime(11),
      completedAt: isoTime(11),
      splitId: 'chest-back',
      splitName: 'Chest and Back',
      readiness: { sleep: 9, soreness: 1, motivation: 10 },
      wasRecoveryOverridden: false,
      restDaysSinceLastWorkout: 6,
      exercises: [
        {
          exerciseEntryId: 'demo-entry-cb-1',
          exerciseId: 'bench-press',
          exerciseName: 'Barbell Flat Bench Press',
          workingWeight: 80,
          workingReps: 7,
          verdict: 'BASELINE',
          deltaWeight: 0,
          deltaReps: 0,
          estimated1RM: 98.7,
          totalVolume: 560,
          sets: [
            {
              id: 'demo-s6',
              setNumber: 1,
              isWarmup: true,
              weight: 40,
              reps: 5,
              rir: 4,
              rpe: 6,
              tempo: '3-0-1-0',
              reachedFailure: false,
              isNegativeOnly: false,
              timestamp: isoTime(11),
            },
            {
              id: 'demo-s7',
              setNumber: 2,
              isWarmup: false,
              weight: 80,
              reps: 7,
              rir: 0,
              rpe: 10,
              tempo: '4-0-2-0',
              reachedFailure: true,
              isNegativeOnly: false,
              timestamp: isoTime(11),
            },
          ],
        },
      ],
    },
  ];

  return {
    schemaVersion: 3,
    profile: demoProfile,
    sessions: demoSessions,
    customExerciseRatios: {},
    customExercises: [],
    customSplitPrograms: [],
    nutritionLogs: demoNutrition,
    bodyMeasurements: demoMeasurements,
    progressPhotos: [],
    milestones: [],
    achievements: [],
    aiChatHistory: [],
    walkingData: demoWalking,
    sbdState: createInitialSBDState(demoProfile),
  };
}
