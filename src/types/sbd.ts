import { WeightUnit } from '../types';

export type SBDLiftKey = 'squat' | 'bench' | 'deadlift';

export type SBDWeekNumber = 1 | 2 | 3 | 4;

export type SBDTrainingPhase =
  | 'Heavy Cluster Accumulation'
  | 'Higher-Intensity Heavy Clusters'
  | 'Peak Loading'
  | 'Reload & Fatigue Reduction';

export type ClusterProtocolId =
  | 'hcs'
  | 'strength_accumulation'
  | 'cat_only'
  | 'reload'
  | 'custom'
  | 'general_cluster'
  | 'poliquin'
  | 'carl_miller_volume'
  | 'carl_miller_intensity'
  | 'mentzer_cluster'
  | 'maximal_singles'
  | 'double_cluster'
  | 'five_to_eight'
  | 'josh_bryant_powerlifting'
  | 'eccentric_overload'
  | 'giant_cluster'
  | 'hscs'
  | 'jscs'
  | 'timed_commercial_gym';

export type SBDProtocolType = ClusterProtocolId;

export type ProtocolCategory =
  | 'strength'
  | 'power_acceleration'
  | 'time_density'
  | 'hypertrophy'
  | 'specialised';

export type ProtocolLoadingBasis =
  | 'tested_1rm'
  | 'estimated_1rm'
  | 'training_max'
  | 'rm_load'
  | 'fixed_load'
  | 'rpe_target'
  | 'eccentric_dual';

export type ProtocolExecutionPattern =
  | 'individual_singles'
  | 'repeated_clusters'
  | 'descending_sequence'
  | 'repeated_doubles'
  | 'five_to_eight_rest_pause'
  | 'heavy_plus_cat'
  | 'eccentric_overload_singles'
  | 'time_density_window'
  | 'fixed_duration_cluster'
  | 'commercial_gym_circuit'
  | 'straight_sets';

export type ProtocolTerminationCategory =
  | 'completed'
  | 'technical_failure'
  | 'concentric_failure'
  | 'voluntary_termination'
  | 'missed_rep'
  | 'time_expired'
  | 'pain_or_equipment';

export interface ProtocolSuitabilityMeta {
  suitableForSbdPrimary: boolean;
  suitableForSecondaryCompound: boolean;
  suitableForHypertrophyAccessory: boolean;
  requiresSpecialisedEquipment: boolean;
  advancedHighFatigue: boolean;
  usesFailureOrAmrap: boolean;
  usesTimeDensityWindow: boolean;
  autoRecommendAllowed: boolean;
  difficulty: 'Intermediate' | 'Advanced' | 'Advanced / Experimental' | 'Equipment-Dependent';
  equipmentRequired: string[];
  cautionNotes?: string;
}

export interface CommercialGymExerciseBlock {
  id: string;
  exerciseId: string;
  exerciseName: string;
  durationSec: number; // default ~300-360s (5-6 min)
  repsPerBout: number; // default 3-6
  restBetweenBoutsSec: number; // default 15-25s
  workingLoad?: number;
}

export interface ClusterProtocolConfig {
  protocolId: ClusterProtocolId;
  customName?: string;
  loadingBasis: ProtocolLoadingBasis;
  targetPercent: number;
  fixedLoad?: number;
  rmReferenceLabel?: string; // e.g., '5-8RM', '5RM', '10-15RM', '15RM'
  rpeCeiling?: number;

  // General, Poliquin, Carl Miller, Double Cluster parameters
  clusterPattern: number[]; // e.g. [3,3,3], [2,2,2], [1,1,1,1,1]
  clustersCount: number; // total working sets / clusters
  repsPerCluster: number; // used by Poliquin / Carl Miller / Double Cluster
  intraRestSec: number; // intra-set or intra-rep rest
  interClusterRestSec: number; // rest between clusters/working sets
  interBlockRestSec: number; // transition rest before secondary block (e.g. CAT)

  // Mentzer Descending Sequence (individual % per repetition)
  descendingPercents: number[]; // default [100, 98, 95, 90, 87]

  // Maximal Singles
  openEndedMaxSingles?: number; // soft ceiling for display, voluntary stop always allowed

  // 5 to 8 Method
  initialReps?: number; // default 5
  followupSingles?: number; // default 3

  // Josh Bryant Powerlifting (Block A + Block B CAT)
  topSetReps?: number; // 1, 2, 3 or custom
  topSetSets?: number; // default 1-2
  topSetPercent?: number; // default 87.5-92.5
  includeCatBlock?: boolean;
  catOverride?: CATConfig;

  // Eccentric Overload (Weight Releasers)
  eccentricConcentricPercent?: number; // 80-90%
  eccentricTotalPercent?: number; // 100-115%
  eccentricManualBarLoad?: number;
  eccentricManualReleaserLoad?: number;
  eccentricEquipmentConfirmed?: boolean;
  eccentricRackConfirmed?: boolean;
  eccentricSpotterConfirmed?: boolean;

  // Mentzer / Extreme Safety Acknowledgements
  extremeRiskAcknowledged?: boolean;
  supervisionConfirmed?: boolean;

  // Giant Cluster (Time-Density Window)
  giantPresetKey?: '80_20m' | '85_15m' | '90_12m' | 'custom';
  timeWindowMin?: number; // 20, 15, 12
  repsPerSet?: number; // 3, 2, 1
  targetSetsMin?: number; // 12, 9, 7
  targetSetsMax?: number; // 15, 12, 10

  // HSCS & JSCS (Hypertrophy / High-Effort Clusters)
  hypertrophyDurationMin?: number; // default 5
  stepDownSequence?: number[]; // HSCS: [5, 4, 3]
  escalatedRestSec?: number; // HSCS: 20s when 3 reps get unmanageable
  allowOptionalAmrap?: boolean;
  jscsTerminationRule?: 'technical_failure' | 'max_duration' | 'voluntary_stop';

  // Timed Commercial-Gym Multi-Exercise Template
  commercialSessionDurationMin?: number; // default 30
  commercialBlocks?: CommercialGymExerciseBlock[];
}

export interface ProtocolCatalogEntry {
  id: ClusterProtocolId;
  name: string;
  shortName: string;
  category: ProtocolCategory;
  executionPattern: ProtocolExecutionPattern;
  defaultLoadingBasis: ProtocolLoadingBasis;
  objective: string;
  repStructureSummary: string;
  restStructureSummary: string;
  expectedDurationSummary: string;
  schematicFormula: string;
  briefExplanation: string;
  detailedNotes: string[];
  progressionRuleSummary: string;
  suitability: ProtocolSuitabilityMeta;
  defaultConfig: ClusterProtocolConfig;
}

export interface SavedCustomProtocol {
  id: string;
  name: string;
  notes?: string;
  exerciseId?: string;
  protocolId: ClusterProtocolId;
  config: ClusterProtocolConfig;
  createdAt: string;
}

export interface ProtocolPlanStep {
  stepNumber: number;
  clusterGroupIndex: number;
  repsInStep: number;
  targetPercent: number;
  exactLoad: number;
  roundedLoad: number;
  eccentricTotalLoad?: number;
  releaserLoad?: number;
  phaseLabel: string;
  cumulativeRepsAfterStep: number;
  restAfterType: 'intra' | 'inter_cluster' | 'inter_block' | 'none';
  restAfterSec: number;
}

export interface ProtocolExecutionPlan {
  protocolId: ClusterProtocolId;
  protocolName: string;
  modeLabel: string;
  executionPattern: ProtocolExecutionPattern;
  targetPercent: number;
  steps: ProtocolPlanStep[];
  totalPrescribedReps: number;
  intraRestSec: number;
  interClusterRestSec: number;
  interBlockRestSec: number;
  isTimeWindowMode: boolean;
  timeWindowSec?: number;
  targetSetsMin?: number;
  targetSetsMax?: number;
  isOpenEnded?: boolean;
  isEccentricDualLoad?: boolean;
  concentricBarLoad?: number;
  releaserLoad?: number;
  totalEccentricLoad?: number;
}

export interface ProtocolRunRecord {
  id: string;
  sessionId: string;
  exerciseId: string;
  exerciseName: string;
  protocolId: ClusterProtocolId;
  protocolName: string;
  prescribedConfig: ClusterProtocolConfig;
  performedConfig: ClusterProtocolConfig;
  referenceStrength: number;
  referenceSource: ReferenceMaxSource;
  workingLoad: number;
  eccentricBarLoad?: number;
  eccentricReleaserLoad?: number;
  eccentricTotalLoad?: number;
  prescribedRepsTotal: number;
  completedRepsTotal: number;
  clustersOrSetsCompleted: number;
  missedRepsTotal: number;
  repSequence: Array<{
    stepIndex: number;
    clusterIndex: number;
    reps: number;
    targetPercent: number;
    actualLoad: number;
    eccentricTotalLoad?: number;
    restTakenSec?: number;
    status: 'completed' | 'missed' | 'skipped_terminated';
    quality?: MovementQualityRating;
    rpe?: number;
    isAmrap?: boolean;
    timestamp: string;
  }>;
  catRecords?: CATSetRecord[];
  elapsedDurationSec: number;
  timeWindowSec?: number;
  rpe?: number;
  movementQualitySummary?: MovementQualityRating;
  terminationCategory: ProtocolTerminationCategory;
  terminationReason?: string;
  amrapReps?: number;
  totalVolume: number;
  notes?: string;
  completedAt: string;
}

export type HCSMode = 'extended_singles' | 'structured_cluster';

export type ReferenceMaxSource =
  | 'tested_1rm'
  | 'estimated_1rm'
  | 'training_max'
  | 'assessment_e1rm';

export type SBDPresetId =
  | 'heavy_cluster_focus'
  | 'heavy_cluster_cat'
  | 'strength_accumulation'
  | 'cat_focus'
  | 'reload'
  | 'custom';

export type MovementQualityRating =
  | 'fast_consistent'
  | 'slightly_slower'
  | 'significant_speed_drop'
  | 'technique_deterioration';

export type AdjustmentReason =
  | 'Insufficient strength'
  | 'Technical breakdown'
  | 'Loss of positioning'
  | 'Equipment or setup issue'
  | 'Pain or discomfort'
  | 'Voluntary stop to preserve quality'
  | 'Other';

export interface SBDReferenceSnapshot {
  value: number;
  source: ReferenceMaxSource;
  exerciseId: string;
  updatedAt: string;
}

export interface HCSConfig {
  enabled: boolean;
  mode: HCSMode;
  targetPercent: number; // Default 85-90%
  prescribedSingles: number; // Used when mode === 'extended_singles'
  clusterPattern: number[]; // e.g., [1, 1], [1, 1, 1], [2, 1], [2, 2]
  clusterCount: number; // Number of clusters when mode === 'structured_cluster'
  intraRestSec: number; // Short rest between reps inside cluster (Timer A)
  interClusterRestSec: number; // Rest between mini-clusters if structured
  interBlockRestSec: number; // Longer recovery after HCS before CAT (Timer B, 180-300s)
}

export interface StrengthAccumulationConfig {
  enabled: boolean;
  targetPercent: number; // Default 75-82.5%
  clusterPattern: number[]; // Default [2, 1] -> 3 total reps per cluster
  clusterCount: number; // Default 3-4 clusters
  intraRestSec: number; // Default 15-30s
  interClusterRestSec: number; // Default 120-180s
}

export interface CATConfig {
  enabled: boolean;
  isHighVolumeBookPreset: boolean; // Optional 5x3 @ 65-70%
  targetPercent: number; // Squat 60-65%, Bench 60-70%, Deadlift 55-60%
  sets: number; // Default Squat 2-3, Bench 2-3, Deadlift 1-2
  repsPerSet: number; // Default 3 (or 2-3 Deadlift)
  restSec: number; // Default 60-90s
  velocityLossThresholdPercent: number; // 10-15% configurable prompt threshold
}

export interface ReloadConfig {
  enabled: boolean; // Active in Week 4 by default
  useStraightSets: boolean; // True by default (conventional straight sets, not clusters)
  omitCatByDefault: boolean; // True by default
  targetPercent: number; // Squat/Bench 65-75% (70%), Deadlift 60-70% (65%)
  sets: number; // Squat/Bench 3, Deadlift 2
  repsPerSet: number; // 3
  restSec: number; // 120-180s
}

export interface SBDWeekLiftPrescription {
  weekNumber: SBDWeekNumber;
  phase: SBDTrainingPhase;
  protocol: SBDProtocolType;
  hcs: HCSConfig;
  strengthAccumulation: StrengthAccumulationConfig;
  cat: CATConfig;
  reload: ReloadConfig;
  activeProtocolConfig?: ClusterProtocolConfig;
}

export interface SBDLiftConfig {
  lift: SBDLiftKey;
  enabled: boolean;
  variationExerciseId: string;
  variationReferenceMax?: number; // Separate reference when using a variation
  variationReferenceSource?: ReferenceMaxSource;
  presetId: SBDPresetId;
  protocol: SBDProtocolType;
  hcsEnabled: boolean;
  catEnabled: boolean;
  useStrengthAccumulation: boolean;
  referenceMax: number;
  referenceSource: ReferenceMaxSource;
  tested1RM?: number;
  estimated1RM?: number;
  trainingMax?: number;
  trainingMaxPercent?: number; // e.g., 90 if using a training max derived from 1RM
  rpeCeiling: number; // Default 9
  preferredAssessmentMode: 'submaximal' | 'true_1rm';
  progressionIncrementPercent: number; // 2.5 to 5 default guideline
  equipmentIncrementOverride?: number; // Optional per-lift override
  weeklyPrescriptions: Record<SBDWeekNumber, SBDWeekLiftPrescription>;
}

export interface SBDProgramme {
  enabled: boolean;
  cycleStatus: 'active' | 'paused' | 'awaiting_assessment';
  activeCycleId: string;
  activeCycleNumber: number;
  equipmentIncrementKg: number; // 2.5 default, configurable (2.5, 1.25, 0.5)
  equipmentIncrementLbs: number; // 5 default, configurable (5, 2.5, 1)
  /** Maps split day IDs to primary SBD lift(s). Day 3 Shoulders & Arms maps to [] by default. */
  splitDayLiftMap: Record<string, SBDLiftKey[]>;
  lifts: Record<SBDLiftKey, SBDLiftConfig>;
}

export interface FourWeekCycle {
  id: string;
  cycleNumber: number;
  startedAt: string;
  completedAt?: string;
  status: 'in_progress' | 'completed' | 'skipped' | 'archived';
  currentWeek: SBDWeekNumber;
  completedWeeksByLift: Record<SBDLiftKey, SBDWeekNumber[]>;
  startingReferences: Record<SBDLiftKey, SBDReferenceSnapshot>;
  endingReferences?: Record<SBDLiftKey, SBDReferenceSnapshot>;
  weekSnapshots: Record<SBDLiftKey, Record<SBDWeekNumber, SBDWeekLiftPrescription>>;
  assessmentStatus: Record<SBDLiftKey, 'pending' | 'completed' | 'skipped'>;
}

export interface ClusterRepRecord {
  id: string;
  sessionId: string;
  lift: SBDLiftKey;
  exerciseId: string;
  cycleNumber: number;
  weekNumber: SBDWeekNumber;
  phase: SBDTrainingPhase;
  protocolId?: ClusterProtocolId;
  prescribedPercent: number;
  referenceMax: number;
  referenceSource: ReferenceMaxSource;
  calculatedTargetLoad: number;
  roundedWorkingLoad: number;
  actualLoad: number;
  eccentricTotalLoad?: number;
  releaserLoad?: number;
  repIndex: number; // 1..N across extended cluster or within structured clusters
  clusterGroupIndex: number; // Always 1 in extended singles; 1..C in structured/accumulation clusters
  repsPerformed: number; // 1 for single, or cluster step count
  status: 'completed' | 'missed' | 'skipped_terminated';
  rpe?: number;
  quality?: MovementQualityRating;
  isAmrap?: boolean;
  reason?: AdjustmentReason;
  notes?: string;
  timestamp: string;
}

export interface CATSetRecord {
  id: string;
  sessionId: string;
  lift: SBDLiftKey;
  exerciseId: string;
  cycleNumber: number;
  weekNumber: SBDWeekNumber;
  setNumber: number;
  prescribedPercent: number;
  referenceMax: number;
  calculatedTargetLoad: number;
  roundedWorkingLoad: number;
  actualLoad: number;
  targetReps: number;
  completedReps: number;
  status: 'completed' | 'terminated_early' | 'omitted';
  movementQuality?: MovementQualityRating;
  omittedReason?: string;
  firstRepVelocity?: number; // Strictly optional user/device measured m/s, never fabricated
  avgVelocity?: number;
  bestVelocity?: number;
  velocityLossPercent?: number;
  timestamp: string;
}

export interface ReloadSetRecord {
  id: string;
  setNumber: number;
  prescribedPercent: number;
  calculatedTargetLoad: number;
  roundedWorkingLoad: number;
  actualLoad: number;
  targetReps: number;
  completedReps: number;
  completed: boolean;
  rpe?: number;
  notes?: string;
  timestamp: string;
}

export type SBDTimerMode =
  | 'idle'
  | 'timer_a_intra'
  | 'timer_b_inter_block'
  | 'timer_c_inter_cluster'
  | 'cat_rest'
  | 'reload_rest'
  | 'density_window'
  | 'commercial_block';

export interface SBDTimerState {
  mode: SBDTimerMode;
  lift?: SBDLiftKey;
  sessionId?: string;
  label: string;
  durationSec: number;
  startedAtMs: number | null;
  pausedRemainingSec: number | null;
  isRunning: boolean;
  completedAtMs: number | null;
}

export interface StrengthAssessment {
  id: string;
  cycleId: string;
  cycleNumber: number;
  lift: SBDLiftKey;
  exerciseId: string;
  mode: 'submaximal' | 'true_1rm';
  timestamp: string;
  previousReferenceMax: number;
  previousReferenceSource: ReferenceMaxSource;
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
  assessed1RM: number;
  e1rmCalculationFormula: string;
  changeAbsolute: number;
  changePercent: number;
  recommendationCategory:
    | 'regression'
    | 'maintain'
    | 'modest'
    | 'clear_supported'
    | 'excellent';
  recommendedNextReference: number;
  recommendationExplanation: string;
  poorPerformanceFlagged: boolean;
  userDecision:
    | 'pending'
    | 'accepted'
    | 'maintained'
    | 'manual_increase'
    | 'manual_decrease'
    | 'reassess';
  approvedNextReference?: number;
  decisionTimestamp?: string;
}

export interface ReferenceHistoryEntry {
  id: string;
  lift: SBDLiftKey;
  exerciseId: string;
  cycleNumber: number;
  value: number;
  source: ReferenceMaxSource;
  unit: WeightUnit;
  timestamp: string;
  note: string;
  assessmentId?: string;
}

export interface AutoregulationEvent {
  id: string;
  sessionId: string;
  lift: SBDLiftKey;
  cycleNumber: number;
  weekNumber: SBDWeekNumber;
  blockType: 'hcs' | 'strength_accumulation' | 'cat' | 'reload' | 'protocol';
  trigger:
    | 'missed_rep'
    | 'difficulty_reported'
    | 'rpe_ceiling'
    | 'cat_deterioration'
    | 'protocol_switched'
    | 'voluntary_stop';
  actionTaken:
    | 'continue'
    | 'stop_cluster'
    | 'reduce_singles'
    | 'reduce_load'
    | 'omit_cat'
    | 'end_lift_for_day'
    | 'switch_protocol';
  reason: AdjustmentReason;
  notes?: string;
  rpe?: number;
  painFlagged?: boolean;
  timestamp: string;
}

export interface SBDReadinessCheck {
  generalReadiness: number; // 1-10
  fatigue: number; // 1-10 (10 = high fatigue)
  muscleSoreness: number; // 1-10 (10 = severe soreness)
  perceivedPreparedness: number; // 1-10
  timestamp: string;
}

export interface SBDSessionBlockRecord {
  id: string;
  lift: SBDLiftKey;
  exerciseId: string;
  exerciseName: string;
  cycleId: string;
  cycleNumber: number;
  weekNumber: SBDWeekNumber;
  phase: SBDTrainingPhase;
  protocolUsed: SBDProtocolType;
  protocolNameUsed?: string;
  prescribedProtocolConfig?: ClusterProtocolConfig;
  performedProtocolConfig?: ClusterProtocolConfig;
  stepPercentOverrides?: Record<number, number>; // 1-based stepNumber -> %
  stepLoadOverrides?: Record<number, number>; // 1-based stepNumber -> external weight
  hcsModeUsed?: HCSMode;
  clusterPatternUsed?: number[];
  referenceMaxSnapshot: number;
  referenceSourceSnapshot: ReferenceMaxSource;
  primaryTargetPercent: number;
  calculatedTargetLoadExact: number;
  roundedWorkingLoad: number;
  eccentricBarLoad?: number;
  eccentricReleaserLoad?: number;
  eccentricTotalLoad?: number;
  prescribedRepsTotal: number;
  completedRepsTotal: number;
  missedRepsTotal: number;
  intraRestSec: number;
  interBlockRestSec: number;
  startedAtMs?: number;
  elapsedDurationSec?: number;
  densitySetsCompleted?: number;
  densityTargetMin?: number;
  densityTargetMax?: number;
  densityWindowSec?: number;
  hscsCurrentTargetReps?: number; // tracks dynamic step-down 5 -> 4 -> 3
  hscsCurrentRestSec?: number; // tracks dynamic step-up 15s -> 20s
  amrapReps?: number;
  repRecords: ClusterRepRecord[];
  reloadSets: ReloadSetRecord[];
  catEnabledInSession: boolean;
  catTargetPercent?: number;
  catTargetLoadExact?: number;
  catWorkingLoadRounded?: number;
  catPrescribedSets?: number;
  catPrescribedReps?: number;
  catOmittedSets?: number;
  catRecords: CATSetRecord[];
  catTerminationReason?: string;
  blockRpe?: number;
  terminatedEarly: boolean;
  terminationCategory?: ProtocolTerminationCategory;
  terminationReason?: string;
  autoregulationEvents: AutoregulationEvent[];
  readinessSnapshot?: SBDReadinessCheck;
  notes?: string;
  completedAt?: string;
}

export interface SavedSBDPreset {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  liftConfigs: Record<
    SBDLiftKey,
    {
      presetId: SBDPresetId;
      protocol: SBDProtocolType;
      hcsEnabled: boolean;
      catEnabled: boolean;
      useStrengthAccumulation: boolean;
      rpeCeiling: number;
      weeklyPrescriptions: Record<SBDWeekNumber, SBDWeekLiftPrescription>;
    }
  >;
}

export interface SBDState {
  programme: SBDProgramme;
  activeCycle: FourWeekCycle;
  cycleHistory: FourWeekCycle[];
  repRecords: ClusterRepRecord[];
  catRecords: CATSetRecord[];
  assessments: StrengthAssessment[];
  referenceHistory: ReferenceHistoryEntry[];
  autoregulationEvents: AutoregulationEvent[];
  savedPresets: SavedSBDPreset[];
  savedCustomProtocols: SavedCustomProtocol[];
  protocolRuns: ProtocolRunRecord[];
  lastReadinessCheck?: SBDReadinessCheck;
}
