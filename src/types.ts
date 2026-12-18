import type {
  ClusterProtocolConfig,
  ProtocolRunRecord,
  SBDSessionBlockRecord,
  SBDState,
} from './types/sbd';
export * from './types/sbd';

export type WeightUnit = 'kg' | 'lbs';

export type ThemeMode = 'light' | 'dark' | 'easy-eye';

export type MuscleCategory = 'legs' | 'chest' | 'back' | 'shoulders' | 'arms' | 'core';

export type BenchmarkLift = 'squat' | 'bench' | 'deadlift';

export type WorkoutSplitId = string;

export type SetType = 'warmup' | 'working' | 'failure' | 'dropset' | 'cluster' | 'partial';

export type ProgressionRuleType =
  | 'double_progression'
  | 'linear_load'
  | 'rpe_autoregulated'
  | 'maintaining'
  | 'manual';

export interface ExercisePrescription {
  exerciseEntryId?: string;
  exerciseId: string;
  prescribedSets?: number;
  prescribedReps?: string;
  prescribedWeight?: number;
  restIntervalSec?: number;
  tempo?: string;
  intensityPercentage?: number;
  rpeTarget?: number;
  rirTarget?: number;
  setType?: SetType;
  progressionRule?: ProgressionRuleType;
  notes?: string;
  protocolConfig?: ClusterProtocolConfig;
}

export type DayExerciseConfig = ExercisePrescription;

export interface SplitDayDefinition {
  id: string;
  name: string;
  shortName?: string;
  order: number;
  description: string;
  recommendedExerciseIds: string[];
  focusMuscles?: MuscleCategory[];
  exerciseConfigs?: DayExerciseConfig[];
}

export interface WorkoutSplitProgram {
  id: string;
  name: string;
  shortName: string;
  category: 'hit' | 'hypertrophy' | 'bodybuilding' | 'powerbuilding' | 'fullbody' | 'custom';
  authorOrOrigin: string;
  description: string;
  scientificRationale: string;
  recommendedFrequency: string;
  days: SplitDayDefinition[];
  isCustom?: boolean;
}

export type GoalMode = 'hit' | 'hypertrophy' | 'strength' | 'athletic' | 'recomp';

export interface ExerciseDefinition {
  id: string;
  name: string;
  category: MuscleCategory;
  primaryBenchmark: BenchmarkLift;
  relativeLoadRatio: number; // multiplier against major 1RM
  isDumbbell?: boolean; // per hand
  isHandwritten?: boolean; // true for user's pinned handwritten notes
  movementPattern?: 'push' | 'pull' | 'squat' | 'hinge' | 'isolation' | 'carry' | 'lunge';
  equipment?: 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'smith' | 'bodyweight';
  failureSuitability?: 'HIGH' | 'MODERATE' | 'LOW';
  instructions?: string[];
  alternatives?: string[];
  defaultReps: string;
  notes?: string;

  // Biomechanical Intelligence & Functional Anatomy
  primaryMuscles?: string[];
  secondaryMuscles?: string[];
  stabilizingMuscles?: string[];
  difficulty?: 'beginner' | 'intermediate' | 'advanced' | 'elite';
  movementClassification?: 'compound' | 'isolation';
  mechanics?: 'bilateral' | 'unilateral';
  jointActions?: string[];
  rangeOfMotion?: string;
  resistanceProfile?: 'ascending' | 'descending' | 'bell-shaped' | 'constant';
  lengthenedBias?: 'lengthened' | 'shortened' | 'mid-range';
  stretchMediatedHypertrophy?: boolean;
  stabilityRequirements?: 'high' | 'moderate' | 'low';
  mechanicalTensionAnalysis?: string;
  momentArmAnalysis?: string;
  commonMistakes?: string[];
  injuryConsiderations?: string;
}

export type HITTechniqueType =
  | 'standard'
  | 'rest-pause'
  | 'pre-exhaustion'
  | 'negative-only'
  | 'static-hold'
  | 'forced-reps';

export interface RestPauseDetails {
  initialReps: number;
  restIntervalSec: number;
  restIntervalSeconds?: number;
  subsequentReps: number | number[];
  totalReps: number;
}

export interface PreExhaustionDetails {
  isolationExerciseId: string;
  isolationExerciseName: string;
  compoundExerciseId: string;
  compoundExerciseName: string;
  transitionTimeSec: number;
  transitionSeconds?: number;
}

export interface NegativeRepDetails {
  eccentricDurationSec: number;
  eccentricDurationSeconds?: number;
  assistanceType:
    | 'unassisted_machine'
    | 'partner_assisted'
    | 'self_assisted_unilateral'
    | 'machine-assisted'
    | 'partner-assisted'
    | 'self-assisted'
    | 'unassisted';
  repetitions: number;
}

export interface StaticHoldDetails {
  holdDurationSec: number;
  holdDurationSeconds?: number;
  holdPosition: 'contracted' | 'mid-range' | 'lengthened';
  position?: 'contracted' | 'mid-range' | 'lengthened';
}

export interface ForcedRepDetails {
  unassistedReps: number;
  forcedReps: number;
  assistedReps?: number;
  partnerInvolvement:
    | 'light_fingertip'
    | 'moderate'
    | 'heavy_liftoff'
    | 'light-fingertip'
    | 'heavy';
}

export interface SetLog {
  id: string;
  setNumber: number;
  setType?: SetType;
  isWarmup: boolean;
  weight: number;
  reps: number;
  rir?: number; // Repetitions In Reserve (0 = failure, 1, 2, 3+)
  rpe?: number; // Rate of Perceived Exertion (6 to 10)
  tempo?: string; // e.g., "4-0-2-0"
  notes?: string;
  isPainOrDiscomfort?: boolean;
  reachedFailure: boolean; // false if Honesty Gate marked submaximal
  isSubmaximal?: boolean;
  isNegativeOnly: boolean;
  isAdditionalWorkingSet?: boolean; // added working set during session
  technique?: HITTechniqueType;
  hitTechnique?: HITTechniqueType;
  techniques?: string[];
  restPauseData?: RestPauseDetails;
  restPause?: RestPauseDetails;
  preExhaustionData?: PreExhaustionDetails;
  preExhaustion?: PreExhaustionDetails;
  negativeRepData?: NegativeRepDetails;
  negativeRepDetails?: NegativeRepDetails;
  staticHoldData?: StaticHoldDetails;
  staticHoldDetails?: StaticHoldDetails;
  forcedRepData?: ForcedRepDetails;
  forcedRepDetails?: ForcedRepDetails;
  timestamp: string;
}

export type OverloadVerdict = 'PROGRESS' | 'NO_PROGRESS' | 'BASELINE';

export interface ExerciseSessionLog {
  exerciseEntryId?: string;
  exerciseId: string;
  exerciseName: string;
  prescribed?: ExercisePrescription;
  performedNotes?: string;
  sets: SetLog[];
  workingWeight: number;
  workingReps: number;
  verdict: OverloadVerdict;
  deltaWeight: number;
  deltaReps: number;
  isConsecutiveStall?: boolean;
  estimated1RM?: number;
  totalVolume?: number;
  sbdBlockId?: string;
  isSBDPrimary?: boolean;
  protocolConfig?: ClusterProtocolConfig;
  substitutedFromExerciseId?: string;
  substitutedFromName?: string;
}

export interface ReadinessScore {
  sleep: number; // 1-10
  soreness: number; // 1-10 (high = warning)
  motivation: number; // 1-10
}

export interface OverrideLog {
  id: string;
  timestamp: string;
  splitId: WorkoutSplitId;
  splitName: string;
  elapsedDays: number;
  requiredDays: number;
  reason: string;
}

export type WorkoutSessionStatus =
  | 'PREPARING'
  | 'ACTIVE'
  | 'RESTING'
  | 'PAUSED'
  | 'COMPLETING'
  | 'COMPLETED'
  | 'ABANDONED';

export interface WorkoutDraftSet {
  id: string;
  setNumber: number;
  setType: SetType;
  weightInput: string;
  repsInput: string;
  rir: number;
  rpe: number;
  tempo: string;
  notes: string;
  painDetected: boolean;
  intensityTechniques: string[];
  completed?: boolean;
}

export interface WorkoutEntryDraft {
  exerciseEntryId: string;
  exerciseId: string;
  weightInput: string;
  repsInput: string;
  rir: number;
  rpe: number;
  tempo: string;
  setType: SetType;
  notes: string;
  painDetected: boolean;
  intensityTechniques: string[];
  extraWorkingSets: WorkoutDraftSet[];
  updatedAt: string;
}

export interface WorkoutSession {
  id: string;
  status?: WorkoutSessionStatus;
  prescribedDayId?: string;
  timestamp: string;
  splitId: WorkoutSplitId;
  splitName: string;
  readiness: ReadinessScore;
  exercises: ExerciseSessionLog[];
  wasRecoveryOverridden: boolean;
  overrideReason?: string;
  restDaysSinceLastWorkout: number;
  completedAt: string;
  notes?: string;
  sbdBlocks?: SBDSessionBlockRecord[];
  protocolRuns?: ProtocolRunRecord[];
  draftsByEntryId?: Record<string, WorkoutEntryDraft>;
  isExtraUnscheduled?: boolean;
  sessionTemplateType?:
    | 'standard_split'
    | 'timed_commercial_gym'
    | 'four_quarter_powerbuilding'
    | 'custom_protocol';
}

export interface NutritionEntry {
  id: string;
  date: string;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  waterLiters: number;
}

export interface BodyMeasurement {
  id: string;
  date: string;
  recordedAt?: string;
  bodyweight: number;
  waistCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
  notes?: string;
}

export interface ProgressionRecommendation {
  exerciseId: string;
  exerciseName: string;
  type: 'INCREASE_LOAD' | 'INCREASE_REPS' | 'MAINTAIN' | 'INVESTIGATE_STALL';
  currentWeight: number;
  currentReps: number;
  targetWeight: number;
  targetReps: number;
  reasoning: string;
  confidence: 'HIGH' | 'MODERATE' | 'LOW';
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface UserProfile {
  unit: WeightUnit;
  oneRepMax: {
    squat: number;
    bench: number;
    deadlift: number;
  };
  goalMode: GoalMode;
  targetIntensityPercentage: number; // e.g. 80% (range 70-90)
  defaultRecoveryDays: number; // 0 to 14 days (0 = no minimum scheduled rest interval)
  extraRestDaysDueToStalls: number; // added when consecutive stalls occur
  isDeloadWeekActive: boolean;
  lastWorkoutTimestamp: string | null;
  lastSplitIndex: number;
  overrides: OverrideLog[];
  activeSplitProgramId?: string; // e.g. 'mentzer-heavy-duty', 'ppl-hypertrophy', etc.
  showPercentages?: boolean; // Global 1RM percentage display toggle
  exercisePercentageOverrides?: Record<string, boolean>; // Optional exercise-specific toggle
  exerciseIntensityOverrides?: Record<string, number>; // Optional exercise-specific intensity percentage
  oneRepMaxLastUpdated?: { squat?: string; bench?: string; deadlift?: string };
  bodyweightKg?: number;
  /** Independent per-muscle last-trained UTC ISO timestamps derived from completed working sets */
  muscleRecoveryTimestamps?: Record<string, string>;
}

export type ProgressPhotoPose =
  | 'front-relaxed'
  | 'front-double-biceps'
  | 'side-relaxed'
  | 'back-relaxed'
  | 'back-double-biceps'
  | 'front'
  | 'back'
  | 'side'
  | 'posing'
  | 'other';

export interface ProgressPhotoAnalysis {
  /** @deprecated Legacy numeric score retained only for reading previously saved analyses */
  overallScorePercent?: number;
  /** @deprecated Legacy BF estimate retained only for reading previously saved analyses */
  estimatedCurrentBodyFatPercent?: number;
  /** @deprecated Legacy BF range retained only for reading previously saved analyses */
  bodyFatRange?: string;
  /** @deprecated Legacy timeline estimate retained only for reading previously saved analyses */
  estimatedWeeksToGoal?: string;
  currentConditionAssessment: string;
  hypertrophyHighlights: string[];
  progressionDelta?: string; // Apparent changes across comparable photographs
  visibleDefinitionChanges?: string; // Changes in visible muscular definition
  symmetryObservations?: string; // Bilateral symmetry observations where visible
  poseAndLightingNotes?: string; // Pose consistency, lighting, and framing observations
  uncertaintyDisclaimer?: string; // Explicit distinction between visible facts and uncertainty
  isEstimate?: boolean;
  priorityLaggingAreas: Array<{
    muscleGroup: string;
    observation: string;
    recommendedExercises: string[];
  }>;
  actionableDirectives: {
    training: string[];
    nutrition: string[];
    recovery: string[];
  };
  trainingNote?: string;
  /** @deprecated Legacy note field retained for reading previously saved analyses */
  mentzerDirective?: string;
  analyzedAt: string;
}

export interface ProgressPhotoEntry {
  id: string;
  date: string;
  timestamp: string;
  pose: ProgressPhotoPose;
  imageDataUrl: string;
  notes?: string;
  bodyweight?: number;
  targetGoalDescription: string;
  analysis?: ProgressPhotoAnalysis;
  isFavorite?: boolean;
}

// Goals, Motivation & Gamification Types
export type MilestoneCategory = 'strength' | 'hypertrophy' | 'consistency' | 'bodyweight' | 'habit';

export interface MilestoneGoal {
  id: string;
  title: string;
  category: MilestoneCategory;
  targetValue: number;
  currentValue: number;
  unit: string;
  targetDate?: string;
  achieved: boolean;
  achievedDate?: string;
  rewardBadgeTitle?: string;
  notes?: string;
}

export interface TrainingAchievement {
  id: string;
  title: string;
  description: string;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum' | 'onyx';
  icon: string;
  unlocked: boolean;
  unlockedAt?: string;
  progressPercent: number;
  requirement: string;
}

export interface TrainingChallenge {
  id: string;
  title: string;
  description: string;
  durationDays: number;
  completed: boolean;
  tasks: Array<{ id: string; description: string; completed: boolean }>;
}

// Master Gamification & Achievement Architecture
export type MasterAchievementCategory =
  | 'strength'
  | 'hit'
  | 'consistency'
  | 'physique'
  | 'recovery'
  | 'mastery'
  | 'records'
  | 'volume'
  | 'experimentation'
  | 'secret';

export type MasterAchievementRarity =
  | 'common' // Iron
  | 'uncommon' // Bronze
  | 'rare' // Silver
  | 'epic' // Gold
  | 'legendary' // Platinum
  | 'mythic' // Diamond
  | 'transcendent'; // Obsidian

export interface MasterAchievement {
  id: string;
  name: string;
  description: string;
  category: MasterAchievementCategory;
  rarity: MasterAchievementRarity;
  xpReward: number;
  icon: string;
  hidden: boolean;
  unlocked: boolean;
  unlockedAt?: string;
  progressCurrent: number;
  progressTarget: number;
  progressPercent: number;
  requirementText: string;
  tierGroup?: string;
  tierLevel?: number;
  maxTierLevel?: number;
}

export type MasterUserRank =
  | 'Novice'
  | 'Initiate'
  | 'Apprentice'
  | 'Adept'
  | 'Veteran'
  | 'Elite'
  | 'Master'
  | 'Grandmaster'
  | 'Titan';

export type MasterPrestigeLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface XPTransaction {
  id: string;
  eventId: string; // Used for deduplication
  action: string;
  xpAmount: number;
  timestamp: string;
  description: string;
}

export interface QuestStage {
  stageNumber: number;
  title: string;
  requirementText: string;
  completed: boolean;
  xpReward: number;
}

export interface MasterQuestChain {
  id: string;
  title: string;
  description: string;
  stages: QuestStage[];
  currentStage: number;
  completed: boolean;
}

export interface EarnedTitle {
  id: string;
  title: string;
  unlocked: boolean;
  unlockedAt?: string;
  requirement: string;
}

export interface MasterDailyChallenge {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  completed: boolean;
}

export interface MasterWeeklyChallenge {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  completed: boolean;
}

export interface MasterMonthlyQuest {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  completed: boolean;
}

export interface UserGamificationProfile {
  totalXP: number;
  currentRank: MasterUserRank;
  currentLevel: number;
  prestigeLevel: MasterPrestigeLevel;
  equippedTitle: string;
  pinnedAchievementIds: string[]; // max 5 pinned
  xpTransactions: XPTransaction[];
  earnedTitles: EarnedTitle[];
  questChains: MasterQuestChain[];
  dailyChallenges: MasterDailyChallenge[];
  weeklyChallenges: MasterWeeklyChallenge[];
  monthlyQuests: MasterMonthlyQuest[];
  achievements: Record<string, MasterAchievement>;
  settings: {
    soundEnabled: boolean;
    animationsEnabled: boolean;
    showHiddenBeforeUnlock: boolean;
  };
}

export interface CustomPlateSpec {
  id: string;
  weight: number;
  color: string;
  diameterPercent: number;
  label: string;
  enabled: boolean;
}

export interface CustomPlateInventory {
  unit: WeightUnit;
  plates: CustomPlateSpec[];
  barbellWeight: number;
}

export type WalkPaceType = 'leisurely' | 'moderate' | 'brisk' | 'power' | 'ruck';

export interface WalkLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: string; // ISO string
  title: string;
  durationMinutes: number;
  steps: number;
  distanceKm: number;
  caloriesBurned: number;
  paceMinPerKm?: number;
  paceType?: WalkPaceType;
  inclinePercent?: number;
  weightedVestKg?: number;
  notes?: string;
}

export interface DailyStepRecord {
  date: string; // YYYY-MM-DD
  steps: number;
  goal: number;
  distanceKm: number;
  caloriesBurned: number;
  walksCount: number;
  notes?: string;
}

export interface WalkingData {
  dailyStepGoal: number; // default 10000
  strideLengthMeters: number; // default 0.76 (~2.5 ft)
  records: Record<string, DailyStepRecord>;
  walks: WalkLogEntry[];
}

export interface AppData {
  schemaVersion?: number;
  profile: UserProfile;
  sessions: WorkoutSession[];
  customExerciseRatios?: Record<string, number>;
  customExercises?: ExerciseDefinition[];
  customSplitPrograms?: WorkoutSplitProgram[];
  nutritionLogs?: NutritionEntry[];
  bodyMeasurements?: BodyMeasurement[];
  progressPhotos?: ProgressPhotoEntry[];
  milestones?: MilestoneGoal[];
  achievements?: TrainingAchievement[];
  gamification?: UserGamificationProfile;
  customPlates?: CustomPlateInventory;
  aiChatHistory?: AIChatMessage[];
  walkingData?: WalkingData;
  sbdState?: SBDState;
}

// UI Navigation and View Models
export type ActiveTab =
  | 'home'
  | 'workout'
  | 'walking'
  | 'coach'
  | 'community'
  | 'matrix'
  | 'ledger'
  | 'library'
  | 'physique'
  | 'anatomy'
  | 'photos'
  | 'quests'
  | 'settings'
  | 'splits'
  | 'sbd';

export interface TraineeProfile {
  userId: string;
  displayName: string;
  photoURL?: string;
  bio?: string;
  streak?: number;
  totalWorkouts?: number;
  primarySplit?: string;
  joinedAt?: string;
  lastActive?: string;
}

export interface UserPrivateAccount {
  email: string;
  loginCount: number;
  lastLoginAt?: string;
  welcomeMessage?: string;
}

export interface CommunityPost {
  id: string;
  userId: string;
  authorName: string;
  authorPhoto?: string;
  title: string;
  content: string;
  postType: 'workout_log' | 'personal_record' | 'discussion' | 'recovery_walk';
  exerciseName?: string;
  weightKg?: number;
  reps?: number;
  fistBumpsCount?: number;
  commentsCount?: number;
  createdAt: string;
}

export interface CommunityComment {
  id: string;
  postId: string;
  userId: string;
  authorName: string;
  authorPhoto?: string;
  content: string;
  createdAt: string;
}

export interface PostReaction {
  userId: string;
  userName?: string;
  reactionType: 'fist_bump' | 'fire' | 'respect' | 'iron_mind';
  createdAt: string;
}


export type MuscleGroup =
  | 'All'
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Deltoids'
  | 'Arms'
  | 'Biceps'
  | 'Triceps'
  | 'Legs'
  | 'Quads'
  | 'Hamstrings'
  | 'Calves'
  | 'Abs'
  | 'Core';

export interface Exercise {
  id: string;
  name: string;
  muscle: string;
  isCore30?: boolean;
  cadence: string;
  defaultWeight: number;
  defaultReps: number;
  instructions: string | string[];
  mentzerPrinciple: string;
  equipment?: string;
  category?: MuscleCategory;
  primaryBenchmark?: BenchmarkLift;
  relativeLoadRatio?: number;
  primaryMuscles?: string[];
  difficulty?: 'beginner' | 'intermediate' | 'advanced' | 'elite';
  movementClassification?: 'compound' | 'isolation';
  rangeOfMotion?: string;
  commonMistakes?: string[];
  injuryConsiderations?: string;
}

export interface SplitRoutine {
  id: string;
  name: string;
  focus: string;
  exerciseIds: string[];
}

export interface WorkoutSet {
  id: string;
  exerciseEntryId?: string;
  exerciseId: string;
  exerciseName: string;
  muscle?: string;
  weight: number;
  reps: number;
  isWarmup?: boolean;
  rir?: number;
  rpe?: number;
  tempo?: string;
  trueFailure?: boolean;
  painDetected?: boolean;
  intensityTechniques?: string[];
  timestamp: number;
  date: string;
  isOverload?: boolean;
}

export interface WalkEntry {
  id: string;
  timestamp: number;
  date?: string;
  title?: string;
  durationMinutes: number;
  steps: number;
  distanceKm: number;
  calories?: number;
  caloriesBurned?: number;
  paceType: string;
  weightedVestKg?: number;
  inclinePercent?: number;
  notes?: string;
}

export interface NutritionLog {
  date: string;
  calories: number;
  caloriesTarget?: number;
  targetCalories?: number;
  protein?: number;
  proteinG?: number;
  proteinTarget?: number;
  targetProtein?: number;
  carbs?: number;
  carbsG?: number;
  carbsTarget?: number;
  fats?: number;
  fatsG?: number;
  fatsTarget?: number;
  waterMl?: number;
}

export interface BodyweightEntry {
  date: string;
  weightKg: number;
}

export interface PhysiquePhotoAnalysis {
  hypertrophyRating: string;
  deltoidLateralSpread: string;
  pectoralDensity: string;
  mentzerFeedback: string;
  recoveryScore: number;
}

export interface PhysiquePhoto {
  id: string;
  date: string;
  timestamp?: number;
  imageUrl?: string;
  pose?: string;
  poseName?: string;
  aspectRatio?: string;
  svgPlaceholder?: string;
  notes?: string;
  bodyweight?: number;
  estimatedBodyFat?: number;
  aiAnalysis?: any;
}

export interface Trophy {
  id: string;
  title: string;
  desc?: string;
  description?: string;
  icon?: string;
  iconName?: string;
  unlocked: boolean;
  dateUnlocked?: string;
}

export interface CoachInsight {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  prompt: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: number;
}
