import {
  ClusterProtocolConfig,
  ClusterProtocolId,
  CommercialGymExerciseBlock,
  ProtocolCatalogEntry,
  ProtocolCategory,
  SBDLiftKey,
} from '../types';

export const PROTOCOL_CATEGORY_META: Array<{
  id: ProtocolCategory;
  label: string;
  description: string;
}> = [
  {
    id: 'strength',
    label: 'Strength',
    description: 'High-tension cluster methodologies targeting maximal force, volume accumulation, and strength endurance.',
  },
  {
    id: 'power_acceleration',
    label: 'Power / Acceleration',
    description: 'Heavy top-end work paired with or focused on Compensatory Acceleration Training (CAT).',
  },
  {
    id: 'time_density',
    label: 'Time / Density',
    description: 'Time-capped quality set accumulation and multi-exercise commercial gym cluster sessions.',
  },
  {
    id: 'hypertrophy',
    label: 'Hypertrophy',
    description: 'High-effort short-rest metabolic/mechanical hypertrophy clusters for manual selection.',
  },
  {
    id: 'specialised',
    label: 'Specialised',
    description: 'Equipment-dependent overloaded eccentric protocols requiring weight releasers and supervision.',
  },
];

export const GIANT_CLUSTER_PRESETS = [
  {
    key: '80_20m' as const,
    label: '80% · 20 min · 3 reps',
    targetPercent: 80,
    timeWindowMin: 20,
    repsPerSet: 3,
    targetSetsMin: 12,
    targetSetsMax: 15,
    summary: 'Higher density 3-rep sets across 20 min (Goal: 12–15 quality sets)',
  },
  {
    key: '85_15m' as const,
    label: '85% · 15 min · 2 reps',
    targetPercent: 85,
    timeWindowMin: 15,
    repsPerSet: 2,
    targetSetsMin: 9,
    targetSetsMax: 12,
    summary: 'Heavy doubles across 15 min (Goal: 9–12 quality sets)',
  },
  {
    key: '90_12m' as const,
    label: '90% · 12 min · 1 rep',
    targetPercent: 90,
    timeWindowMin: 12,
    repsPerSet: 1,
    targetSetsMin: 7,
    targetSetsMax: 10,
    summary: 'Crisp heavy singles across 12 min (Goal: 7–10 quality sets)',
  },
];

export const GENERAL_CLUSTER_PATTERNS: Array<{
  label: string;
  pattern: number[];
}> = [
  { label: '2+2+2 (6 reps/set)', pattern: [2, 2, 2] },
  { label: '3+3+3 (9 reps/set)', pattern: [3, 3, 3] },
  { label: '2+2+2+2 (8 reps/set)', pattern: [2, 2, 2, 2] },
  { label: '1+1+1+1+1 (5 reps/set)', pattern: [1, 1, 1, 1, 1] },
  { label: '3+2+2 (7 reps/set)', pattern: [3, 2, 2] },
];

export const DEFAULT_COMMERCIAL_GYM_BLOCKS: CommercialGymExerciseBlock[] = [
  {
    id: 'cg-block-1',
    exerciseId: 'rack-pull',
    exerciseName: 'Rack Pull (Below/Above Knee)',
    durationSec: 360,
    repsPerBout: 4,
    restBetweenBoutsSec: 20,
  },
  {
    id: 'cg-block-2',
    exerciseId: 'pull-ups',
    exerciseName: 'Pull-Ups (Bodyweight / Weighted)',
    durationSec: 360,
    repsPerBout: 4,
    restBetweenBoutsSec: 20,
  },
  {
    id: 'cg-block-3',
    exerciseId: 'cable-seated-row',
    exerciseName: 'Seated Cable Row',
    durationSec: 300,
    repsPerBout: 5,
    restBetweenBoutsSec: 20,
  },
  {
    id: 'cg-block-4',
    exerciseId: 'straight-arm-pulldown',
    exerciseName: 'Straight-Arm Cable Pulldown',
    durationSec: 300,
    repsPerBout: 6,
    restBetweenBoutsSec: 15,
  },
];

export const COMMERCIAL_GYM_TEMPLATES: Array<{
  id: string;
  name: string;
  description: string;
  blocks: CommercialGymExerciseBlock[];
}> = [
  {
    id: 'back_density_30m',
    name: 'Back Density 30-Min Cluster',
    description: 'Rack-pull, pull-up, seated row, and straight-arm pulldown density blocks (5–6 min each).',
    blocks: DEFAULT_COMMERCIAL_GYM_BLOCKS,
  },
  {
    id: 'upper_push_pull_30m',
    name: 'Upper Push/Pull Commercial 30-Min',
    description: 'Incline press, chest-supported row, cable fly, and tricep pushdown bouts (editable).',
    blocks: [
      {
        id: 'cg-up-1',
        exerciseId: 'sm-incline-bench',
        exerciseName: 'SM Incline Press',
        durationSec: 360,
        repsPerBout: 4,
        restBetweenBoutsSec: 20,
      },
      {
        id: 'cg-up-2',
        exerciseId: 'chest-supported-tbar-row',
        exerciseName: 'Chest-Supported T-Bar Row',
        durationSec: 360,
        repsPerBout: 5,
        restBetweenBoutsSec: 20,
      },
      {
        id: 'cg-up-3',
        exerciseId: 'pec-deck',
        exerciseName: 'Pec Deck (Chest Fly)',
        durationSec: 300,
        repsPerBout: 5,
        restBetweenBoutsSec: 15,
      },
      {
        id: 'cg-up-4',
        exerciseId: 'tricep-pushdowns',
        exerciseName: 'Tricep Cable Pushdowns',
        durationSec: 300,
        repsPerBout: 6,
        restBetweenBoutsSec: 15,
      },
    ],
  },
];

export function createBaseConfig(protocolId: ClusterProtocolId): ClusterProtocolConfig {
  switch (protocolId) {
    case 'general_cluster':
      return {
        protocolId: 'general_cluster',
        loadingBasis: 'estimated_1rm',
        targetPercent: 82.5,
        rpeCeiling: 9,
        clusterPattern: [3, 3, 3],
        clustersCount: 3,
        repsPerCluster: 9,
        intraRestSec: 15,
        interClusterRestSec: 210,
        interBlockRestSec: 180,
        descendingPercents: [100, 98, 95, 90, 87],
      };

    case 'poliquin':
      return {
        protocolId: 'poliquin',
        loadingBasis: 'tested_1rm',
        targetPercent: 90,
        rpeCeiling: 9.5,
        clusterPattern: [1, 1, 1, 1, 1],
        clustersCount: 5,
        repsPerCluster: 5,
        intraRestSec: 15,
        interClusterRestSec: 180,
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
      };

    case 'carl_miller_volume':
      return {
        protocolId: 'carl_miller_volume',
        loadingBasis: 'tested_1rm',
        targetPercent: 87.5, // Book SBD strength range 85-92%
        rpeCeiling: 9,
        clusterPattern: [1, 1, 1, 1, 1, 1],
        clustersCount: 4, // 3-5 clusters
        repsPerCluster: 6, // 5-7 reps per cluster
        intraRestSec: 35, // 30-45s between reps
        interClusterRestSec: 150, // 2-3 min between clusters
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
      };

    case 'carl_miller_intensity':
      return {
        protocolId: 'carl_miller_intensity',
        loadingBasis: 'tested_1rm',
        targetPercent: 91, // Book SBD strength range 87-95%
        rpeCeiling: 9.5,
        clusterPattern: [1, 1, 1],
        clustersCount: 3, // 3-4 clusters
        repsPerCluster: 3, // 2-3 reps per cluster
        intraRestSec: 50, // 45-60s between reps
        interClusterRestSec: 180, // 2-3 min between completed clusters
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
      };

    case 'mentzer_cluster':
      return {
        protocolId: 'mentzer_cluster',
        loadingBasis: 'tested_1rm',
        targetPercent: 100,
        rpeCeiling: 10,
        clusterPattern: [1, 1, 1, 1, 1],
        clustersCount: 1,
        repsPerCluster: 5,
        intraRestSec: 20, // 15-30s
        interClusterRestSec: 0,
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
        extremeRiskAcknowledged: false,
        supervisionConfirmed: false,
      };

    case 'maximal_singles':
      return {
        protocolId: 'maximal_singles',
        loadingBasis: 'tested_1rm',
        targetPercent: 90,
        rpeCeiling: 9.5,
        clusterPattern: [1],
        clustersCount: 1,
        repsPerCluster: 1,
        intraRestSec: 60, // 60s between singles
        interClusterRestSec: 0,
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
        openEndedMaxSingles: 15,
      };

    case 'double_cluster':
      return {
        protocolId: 'double_cluster',
        loadingBasis: 'rm_load',
        rmReferenceLabel: '5-8RM',
        targetPercent: 82.5,
        rpeCeiling: 9,
        clusterPattern: [2],
        clustersCount: 8, // 6-10 x 2
        repsPerCluster: 2,
        intraRestSec: 20, // 15-30s between doubles
        interClusterRestSec: 0,
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
      };

    case 'five_to_eight':
      return {
        protocolId: 'five_to_eight',
        loadingBasis: 'rm_load',
        rmReferenceLabel: '5RM',
        targetPercent: 85,
        rpeCeiling: 9,
        clusterPattern: [5, 1, 1, 1],
        clustersCount: 4, // 3-5 sequences
        repsPerCluster: 8,
        intraRestSec: 15,
        interClusterRestSec: 180,
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
        initialReps: 5,
        followupSingles: 3,
      };

    case 'josh_bryant_powerlifting':
      return {
        protocolId: 'josh_bryant_powerlifting',
        loadingBasis: 'tested_1rm',
        targetPercent: 90,
        rpeCeiling: 9,
        clusterPattern: [1],
        clustersCount: 1,
        repsPerCluster: 1,
        intraRestSec: 0,
        interClusterRestSec: 180,
        interBlockRestSec: 210,
        descendingPercents: [100, 98, 95, 90, 87],
        topSetReps: 1,
        topSetSets: 1,
        topSetPercent: 90,
        includeCatBlock: true,
        catOverride: {
          enabled: true,
          isHighVolumeBookPreset: true,
          targetPercent: 65,
          sets: 4,
          repsPerSet: 3,
          restSec: 75,
          velocityLossThresholdPercent: 12,
        },
      };

    case 'cat_only':
      return {
        protocolId: 'cat_only',
        loadingBasis: 'tested_1rm',
        targetPercent: 65,
        rpeCeiling: 7.5,
        clusterPattern: [3],
        clustersCount: 5,
        repsPerCluster: 3,
        intraRestSec: 0,
        interClusterRestSec: 75,
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
      };

    case 'giant_cluster':
      return {
        protocolId: 'giant_cluster',
        loadingBasis: 'estimated_1rm',
        targetPercent: 80,
        rpeCeiling: 9,
        clusterPattern: [3],
        clustersCount: 15,
        repsPerCluster: 3,
        intraRestSec: 0,
        interClusterRestSec: 0, // Self-paced readiness
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
        giantPresetKey: '80_20m',
        timeWindowMin: 20,
        repsPerSet: 3,
        targetSetsMin: 12,
        targetSetsMax: 15,
      };

    case 'timed_commercial_gym':
      return {
        protocolId: 'timed_commercial_gym',
        loadingBasis: 'fixed_load',
        targetPercent: 70,
        rpeCeiling: 8.5,
        clusterPattern: [4],
        clustersCount: 4,
        repsPerCluster: 4,
        intraRestSec: 20,
        interClusterRestSec: 90,
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
        commercialSessionDurationMin: 30,
        commercialBlocks: DEFAULT_COMMERCIAL_GYM_BLOCKS.map((b) => ({ ...b })),
      };

    case 'hscs':
      return {
        protocolId: 'hscs',
        loadingBasis: 'rm_load',
        rmReferenceLabel: '10-15RM',
        targetPercent: 67.5,
        rpeCeiling: 9.5,
        clusterPattern: [5],
        clustersCount: 10,
        repsPerCluster: 5,
        intraRestSec: 15,
        interClusterRestSec: 0,
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
        hypertrophyDurationMin: 5,
        stepDownSequence: [5, 4, 3],
        escalatedRestSec: 20,
        allowOptionalAmrap: true,
      };

    case 'jscs':
      return {
        protocolId: 'jscs',
        loadingBasis: 'rm_load',
        rmReferenceLabel: '15RM',
        targetPercent: 62.5,
        rpeCeiling: 10,
        clusterPattern: [5],
        clustersCount: 12,
        repsPerCluster: 5,
        intraRestSec: 20,
        interClusterRestSec: 0,
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
        hypertrophyDurationMin: 6,
        allowOptionalAmrap: true,
        jscsTerminationRule: 'technical_failure',
      };

    case 'eccentric_overload':
      return {
        protocolId: 'eccentric_overload',
        loadingBasis: 'eccentric_dual',
        targetPercent: 85,
        rpeCeiling: 9.5,
        clusterPattern: [1],
        clustersCount: 1,
        repsPerCluster: 10, // 8-12 singles
        intraRestSec: 105, // 90-120s
        interClusterRestSec: 0,
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
        eccentricConcentricPercent: 85,
        eccentricTotalPercent: 107.5,
        eccentricEquipmentConfirmed: false,
        eccentricRackConfirmed: false,
        eccentricSpotterConfirmed: false,
      };

    case 'strength_accumulation':
      return {
        protocolId: 'strength_accumulation',
        loadingBasis: 'tested_1rm',
        targetPercent: 80,
        rpeCeiling: 8.5,
        clusterPattern: [2, 1],
        clustersCount: 4,
        repsPerCluster: 3,
        intraRestSec: 20,
        interClusterRestSec: 150,
        interBlockRestSec: 180,
        descendingPercents: [100, 98, 95, 90, 87],
      };

    case 'reload':
      return {
        protocolId: 'reload',
        loadingBasis: 'tested_1rm',
        targetPercent: 70,
        rpeCeiling: 7,
        clusterPattern: [3],
        clustersCount: 3,
        repsPerCluster: 3,
        intraRestSec: 0,
        interClusterRestSec: 150,
        interBlockRestSec: 0,
        descendingPercents: [100, 98, 95, 90, 87],
      };

    case 'hcs':
    default:
      return {
        protocolId: protocolId === 'custom' ? 'custom' : 'hcs',
        loadingBasis: 'tested_1rm',
        targetPercent: 85,
        rpeCeiling: 9,
        clusterPattern: [1, 1],
        clustersCount: 10,
        repsPerCluster: 1,
        intraRestSec: 30,
        interClusterRestSec: 150,
        interBlockRestSec: 210,
        descendingPercents: [100, 98, 95, 90, 87],
      };
  }
}

export const CLUSTER_PROTOCOLS_CATALOG: ProtocolCatalogEntry[] = [
  // ======================== STRENGTH ========================
  {
    id: 'general_cluster',
    name: 'General Cluster Sets',
    shortName: 'General Cluster',
    category: 'strength',
    executionPattern: 'repeated_clusters',
    defaultLoadingBasis: 'estimated_1rm',
    objective: 'Foundational high-force sets split into mini-clusters with 10–20s intra-set recovery.',
    repStructureSummary: '2–5 clusters/set (e.g. 3+3+3, 2+2+2, 2+2+2+2, 1×5, 3+2+2)',
    restStructureSummary: '10–20s intra-set · 3–5 min inter-set',
    expectedDurationSummary: '12–18 min',
    schematicFormula: '3 → 15s → 3 → 15s → 3 (× 3–5 min)',
    briefExplanation:
      'Divides a heavy working set into user-defined mini-clusters so phosphagen stores partially replenish mid-set, sustaining bar speed and form under heavier loads.',
    detailedNotes: [
      'Distinct separation between short intra-set rest (10–20s) and full inter-set rest (3–5 min).',
      'Supports both % 1RM/e1RM loading and fixed external barbell/machine weights.',
      'Ideal foundation for Squat, Bench, Deadlift, and heavy secondary compounds.',
    ],
    progressionRuleSummary: 'Increase working load by 1 equipment increment once all prescribed mini-clusters complete below RPE ceiling.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: false,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: false,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: false,
      autoRecommendAllowed: true,
      difficulty: 'Intermediate',
      equipmentRequired: ['Standard Barbell / Rack'],
    },
    defaultConfig: createBaseConfig('general_cluster'),
  },
  {
    id: 'poliquin',
    name: 'Poliquin Cluster Sets',
    shortName: 'Poliquin 5×1',
    category: 'strength',
    executionPattern: 'repeated_clusters',
    defaultLoadingBasis: 'tested_1rm',
    objective: 'High-intensity maximal strength development at ~90% 1RM across 5 clusters of 5 singles.',
    repStructureSummary: '5 clusters × 5 singles (25 total heavy singles)',
    restStructureSummary: '15s intra-rep · 2–4 min inter-cluster',
    expectedDurationSummary: '18–25 min',
    schematicFormula: '1 → 15s → 1 → 15s → 1 → 15s → 1 → 15s → 1',
    briefExplanation:
      'Charles Poliquin’s demanding high-intensity protocol: 5 single repetitions separated by 15s @ ~90% 1RM, repeated across 5 clusters with 2–4 min recovery.',
    detailedNotes: [
      'Separate from General Clusters: enforces high relative intensity (~90% book reference) with strict 15s rack-and-re-brace cadence.',
      'Prominent fatigue warning: 25 heavy singles creates substantial neural and connective-tissue stress.',
      'All cluster count, rep, percentage, and rest parameters remain fully editable.',
    ],
    progressionRuleSummary: 'Complete all 5 clusters at target % cleanly before progressing +2.5% to +5% across cycles.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: false,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: true,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: false,
      autoRecommendAllowed: true,
      difficulty: 'Advanced',
      equipmentRequired: ['Standard Barbell / Safety Pins'],
      cautionNotes: 'High cumulative fatigue at ~90% 1RM; terminate cluster immediately if bar path or speed collapses.',
    },
    defaultConfig: createBaseConfig('poliquin'),
  },
  {
    id: 'carl_miller_volume',
    name: 'Carl Miller — Volume-Based Clusters',
    shortName: 'Miller Volume',
    category: 'strength',
    executionPattern: 'repeated_clusters',
    defaultLoadingBasis: 'tested_1rm',
    objective: 'Heavy strength volume accumulation (5–7 reps/cluster @ 85–92% with 30–45s intra-rest).',
    repStructureSummary: '3–5 clusters × 5–7 singles @ 85–92% (SBD)',
    restStructureSummary: '30–45s intra-rep · 2–3 min inter-cluster',
    expectedDurationSummary: '20–30 min',
    schematicFormula: '5–7 × [1 rep → 30–45s] × 3–5 clusters',
    briefExplanation:
      'Carl Miller’s volume-accumulation variation calibrated specifically to strength movements (85–92% S/B/D, never Olympic percentages). Every rep and intra-rep interval is logged individually.',
    detailedNotes: [
      '30–45s intra-rep rest restores ATP-PCr enough to perform 5–7 crisp singles per cluster.',
      'Uses book strength-movement loading (85–92%), not snatch/clean & jerk ranges.',
    ],
    progressionRuleSummary: 'Expand clusters cleanly from 5→7 reps or 3→5 clusters, then step load up modestly.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: false,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: true,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: false,
      autoRecommendAllowed: true,
      difficulty: 'Advanced',
      equipmentRequired: ['Standard Barbell / Rack'],
    },
    defaultConfig: createBaseConfig('carl_miller_volume'),
  },
  {
    id: 'carl_miller_intensity',
    name: 'Carl Miller — Intensity-Based Clusters',
    shortName: 'Miller Intensity',
    category: 'strength',
    executionPattern: 'repeated_clusters',
    defaultLoadingBasis: 'tested_1rm',
    objective: 'Peak heavy strength exposure (2–3 reps/cluster @ 87–95% with 45–60s intra-rep rest).',
    repStructureSummary: '3–4 clusters × 2–3 singles @ 87–95% (SBD)',
    restStructureSummary: '45–60s intra-rep · 2–3 min inter-cluster',
    expectedDurationSummary: '15–22 min',
    schematicFormula: '2–3 × [1 rep → 45–60s] × 3–4 clusters',
    briefExplanation:
      'Carl Miller’s separate peak-intensity method using longer 45–60s intra-rep rest to support near-maximal 87–95% SBD singles.',
    detailedNotes: [
      'Independent configuration & execution flow from Miller Volume-Based Clusters.',
      'Longer 45–60s intra-rep rest allows maximal neural drive on 90–95% lifts.',
    ],
    progressionRuleSummary: 'Only progress working reference after completing prescribed clusters below RPE 9.5 with solid mechanics.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: false,
      suitableForHypertrophyAccessory: false,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: true,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: false,
      autoRecommendAllowed: true,
      difficulty: 'Advanced',
      equipmentRequired: ['Standard Barbell / Rack'],
    },
    defaultConfig: createBaseConfig('carl_miller_intensity'),
  },
  {
    id: 'mentzer_cluster',
    name: 'Mentzer Cluster Sets',
    shortName: 'Mentzer Descending',
    category: 'strength',
    executionPattern: 'descending_sequence',
    defaultLoadingBasis: 'tested_1rm',
    objective: 'Extreme descending-load single cluster starting near maximal intensity (100%→98%→95%→90%→87%).',
    repStructureSummary: '1 extended cluster · Individual % per rep',
    restStructureSummary: '15–30s between descending reps',
    expectedDurationSummary: '5–8 min (Extreme Effort)',
    schematicFormula: '100% → 20s → 98% → 20s → 95% → 20s → 90% → 20s → 87%',
    briefExplanation:
      'An exceptionally demanding experimental protocol using rapid descending percentages (100%, 98%, 95%, 90%, 87%) inside one extended cluster.',
    detailedNotes: [
      'Each repetition stores and calculates its own independent percentage field.',
      'ADVANCED / EXPERIMENTAL: Never auto-recommended or defaulted on SBD days.',
      'Requires explicit risk + equipment/supervision acknowledgement before starting; stop immediately on miss or form breakdown.',
    ],
    progressionRuleSummary: 'No automatic escalation. Manual reassessment only after confirmed recovery.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: false,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: true,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: false,
      autoRecommendAllowed: false,
      difficulty: 'Advanced / Experimental',
      equipmentRequired: ['Safety Pins / Spotters / Rapid Plate Stripping'],
      cautionNotes: 'EXTREME INTENSITY WARNING: 100% opening load is a maximal attempt. Requires supervision and safety rack.',
    },
    defaultConfig: createBaseConfig('mentzer_cluster'),
  },
  {
    id: 'maximal_singles',
    name: 'Maximal Singles Cluster',
    shortName: 'Maximal Singles',
    category: 'strength',
    executionPattern: 'individual_singles',
    defaultLoadingBasis: 'tested_1rm',
    objective: 'Open-ended heavy single accumulation at 90% 1RM with 60s rest until voluntary stop or quality limit.',
    repStructureSummary: '1 extended open-ended cluster · 90% 1RM singles',
    restStructureSummary: '60s between individual singles',
    expectedDurationSummary: 'Variable (Elapsed tracked live)',
    schematicFormula: '1 (90%) → 60s → 1 → 60s → ... (Voluntary Stop / Tech Limit)',
    briefExplanation:
      'Distinct from Week 1–3 Extended Heavy Cluster: accumulates crisp 90% singles on a strict 60s clock until you choose to stop or technical quality drops.',
    detailedNotes: [
      'Voluntary termination is encouraged BEFORE missed attempts or technical breakdown.',
      'Tracks successful singles, total volume, RPE, elapsed time, and termination reason.',
      'Outlier high rep counts do not trigger automatic extreme 1RM jumps.',
    ],
    progressionRuleSummary: 'Evaluates consistent quality single count & RPE trends across exposures without reacting to one outlier.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: false,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: true,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: false,
      autoRecommendAllowed: true,
      difficulty: 'Advanced',
      equipmentRequired: ['Standard Barbell / Rack'],
    },
    defaultConfig: createBaseConfig('maximal_singles'),
  },
  {
    id: 'double_cluster',
    name: 'Double Cluster',
    shortName: 'Double Cluster',
    category: 'strength',
    executionPattern: 'repeated_doubles',
    defaultLoadingBasis: 'rm_load',
    objective: 'Repeated heavy doubles (6–10 × 2 @ 5–8RM) with brief 15–30s rest between doubles.',
    repStructureSummary: '6–10 clusters × 2 reps @ 5–8RM load',
    restStructureSummary: '15–30s between doubles',
    expectedDurationSummary: '8–14 min',
    schematicFormula: '6–10 × [2 reps → 15–30s rest] @ 5–8RM',
    briefExplanation:
      'Accumulates 12–20 heavy, explosive doubles at a 5–8RM weight without grinding reps out continuously in straight sets.',
    detailedNotes: [
      'Tracks RM reference (e.g. 5–8RM), actual load, optional extra reps, and RPE.',
      'Not equivalent to a conventional 3×2 — builds substantial high-threshold fiber work.',
      'Never auto-progresses load after an incomplete session.',
    ],
    progressionRuleSummary: 'Increase working weight only after completing all prescribed double clusters with clean performance.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: true,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: false,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: false,
      autoRecommendAllowed: true,
      difficulty: 'Intermediate',
      equipmentRequired: ['Standard Barbell / Machine'],
    },
    defaultConfig: createBaseConfig('double_cluster'),
  },
  {
    id: 'five_to_eight',
    name: 'The 5 to 8 Method',
    shortName: '5 to 8 Method',
    category: 'strength',
    executionPattern: 'five_to_eight_rest_pause',
    defaultLoadingBasis: 'rm_load',
    objective: 'Turns a crisp 5RM weight into 8 total reps per sequence via 3 rest-pause singles (5+1+1+1).',
    repStructureSummary: '5 reps + 3 singles = 8 reps/sequence (× 3–5 sets)',
    restStructureSummary: '15s intra-sequence · 3 min between sequences',
    expectedDurationSummary: '15–20 min',
    schematicFormula: '5 → 15s → 1 → 15s → 1 → 15s → 1',
    briefExplanation:
      'Perform 5 crisp reps at ~5RM load (stopping shy of failure), rest 15s, then hit 3 individual singles separated by 15s for functional strength & hypertrophy.',
    detailedNotes: [
      'Initial 5 reps must stay challenging yet short of failure so the final 3 singles remain strong.',
      'Displayed as explicit structured steps (5 → REST → 1 → REST → 1 → REST → 1), never a straight set.',
    ],
    progressionRuleSummary: 'Once all sequences (3–5 × 8 total reps) complete cleanly, add 1 plate increment.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: true,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: false,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: false,
      autoRecommendAllowed: true,
      difficulty: 'Intermediate',
      equipmentRequired: ['Standard Barbell / Machine'],
    },
    defaultConfig: createBaseConfig('five_to_eight'),
  },

  // ==================== POWER / ACCELERATION ====================
  {
    id: 'josh_bryant_powerlifting',
    name: 'Josh Bryant Powerlifting Cluster Sets',
    shortName: 'Bryant Heavy + CAT',
    category: 'power_acceleration',
    executionPattern: 'heavy_plus_cat',
    defaultLoadingBasis: 'tested_1rm',
    objective: 'Combines heavy SBD primary top-set work (Block A) directly with submaximal CAT speed sets (Block B).',
    repStructureSummary: 'Block A (1–3 reps heavy) + Block B (2–4 reps CAT)',
    restStructureSummary: '3–4 min Block transition · 60–90s CAT rest',
    expectedDurationSummary: '18–25 min',
    schematicFormula: 'Block A (Heavy Top) → 3m+ → Block B (CAT Speed Sets)',
    briefExplanation:
      'Post-activation potentiation & powerbuilding combined: peak neural recruitment on a heavy top single/double/triple, then submaximal sets pushed with maximum concentric acceleration.',
    detailedNotes: [
      'Both Block A and Block B remain independently editable.',
      'Directly reuses the Praxis CAT movement-quality & optional velocity-loss engine.',
    ],
    progressionRuleSummary: 'Independent progression: Block A tracks heavy top-set e1RM/RPE; Block B monitors CAT speed quality.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: false,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: true,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: false,
      autoRecommendAllowed: true,
      difficulty: 'Advanced',
      equipmentRequired: ['Standard Barbell / Rack'],
    },
    defaultConfig: createBaseConfig('josh_bryant_powerlifting'),
  },
  {
    id: 'cat_only',
    name: 'Compensatory Acceleration Training (CAT)',
    shortName: 'CAT Speed Focus',
    category: 'power_acceleration',
    executionPattern: 'repeated_clusters',
    defaultLoadingBasis: 'tested_1rm',
    objective: 'Pure submaximal speed-strength work (60–70% 1RM) focusing on maximum concentric bar velocity.',
    repStructureSummary: '2–5 sets × 2–3 explosive reps @ 55–70%',
    restStructureSummary: '60–90s between speed sets',
    expectedDurationSummary: '10–14 min',
    schematicFormula: '3 explosive reps → 60–90s → Repeat (Stop on speed drop)',
    briefExplanation:
      'Accelerate submaximal loads through the entire concentric range of motion; terminate early if bar speed or technique degrades.',
    detailedNotes: [
      'Includes movement-quality ratings and optional VBT velocity loss threshold checks.',
      'Book high-volume 5×3 @ 65–70% preset selectable inside config.',
    ],
    progressionRuleSummary: 'Cycle wave progression (65% → 67.5% → 70%) while preserving crisp velocity.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: false,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: false,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: false,
      autoRecommendAllowed: true,
      difficulty: 'Intermediate',
      equipmentRequired: ['Standard Barbell / Rack'],
    },
    defaultConfig: createBaseConfig('cat_only'),
  },

  // ======================= TIME / DENSITY =======================
  {
    id: 'giant_cluster',
    name: 'The Giant Cluster',
    shortName: 'Giant Cluster',
    category: 'time_density',
    executionPattern: 'time_density_window',
    defaultLoadingBasis: 'estimated_1rm',
    objective: 'Accumulate technically sound sets within a fixed time cap using self-paced readiness rest.',
    repStructureSummary: '80%/20m (12–15×3) · 85%/15m (9–12×2) · 90%/12m (7–10×1)',
    restStructureSummary: 'Self-paced readiness rest (no forced fake rest)',
    expectedDurationSummary: '12, 15, or 20 min window',
    schematicFormula: 'Countdown Window → Perform Quality Sets as Ready → Target Range',
    briefExplanation:
      'Choose a book-based intensity/duration preset (80%/20m, 85%/15m, or 90%/12m) or custom window and perform high-quality sets based on real readiness.',
    detailedNotes: [
      'Rest is user-controlled based on readiness and form — never turned into a sloppy timed race.',
      'Live countdown tracks remaining time, completed sets/reps, target range, and per-set quality.',
    ],
    progressionRuleSummary: 'Recommend a small load increase only after consistently reaching the upper end of the target set range cleanly.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: false,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: true,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: true,
      autoRecommendAllowed: true,
      difficulty: 'Advanced',
      equipmentRequired: ['Standard Barbell / Rack'],
    },
    defaultConfig: createBaseConfig('giant_cluster'),
  },
  {
    id: 'timed_commercial_gym',
    name: 'Timed Commercial-Gym Cluster Workout',
    shortName: '30m Commercial Gym',
    category: 'time_density',
    executionPattern: 'commercial_gym_circuit',
    defaultLoadingBasis: 'fixed_load',
    objective: '30-minute multi-exercise density session (5–6 min/exercise, repeated 3–6 rep bouts).',
    repStructureSummary: '4 exercises × 5–6 min density blocks (3–6 reps/bout)',
    restStructureSummary: '15–25s between bouts · rapid block transition',
    expectedDurationSummary: '30 min total workout',
    schematicFormula: 'Block 1 (6m) → Block 2 (6m) → Block 3 (5m) → Block 4 (5m)',
    briefExplanation:
      'High-efficiency commercial gym template: pick or substitute any exercises (e.g. Rack Pull, Pull-Up, Seated Row, Straight-Arm Pulldown) and execute repeated short bouts inside 5–6 min blocks.',
    detailedNotes: [
      'Tracks per-block timer, bout counter, rest countdown, total reps, tonnage, and overall 30-min clock.',
      'Built for extra unscheduled workouts WITHOUT changing your 4-day Mentzer split rotation.',
    ],
    progressionRuleSummary: 'Track total reps and tonnage within the fixed block time; nudge external load once total bouts/reps rise cleanly.',
    suitability: {
      suitableForSbdPrimary: false,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: true,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: false,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: true,
      autoRecommendAllowed: false,
      difficulty: 'Intermediate',
      equipmentRequired: ['Commercial Gym Machines / Cables / Bars'],
    },
    defaultConfig: createBaseConfig('timed_commercial_gym'),
  },

  // ========================= HYPERTROPHY =========================
  {
    id: 'hscs',
    name: 'Hypertrophy-Specific Cluster Sets (HSCS)',
    shortName: 'HSCS (5-min Hypertrophy)',
    category: 'hypertrophy',
    executionPattern: 'fixed_duration_cluster',
    defaultLoadingBasis: 'rm_load',
    objective: '5-minute metabolic/mechanical cluster at 10–15RM with adaptive rep step-down (5→4→3) & optional AMRAP finish.',
    repStructureSummary: '5 reps → 15s rest (step down 5→4→3, rest →20s if needed)',
    restStructureSummary: '15s intra-rest (increases to 20s if 3 reps stall)',
    expectedDurationSummary: '~5 min per exercise',
    schematicFormula: '5 reps → 15s → Repeat 5m (Step-down 5→4→3, Optional AMRAP)',
    briefExplanation:
      'Perform repeated 5-rep clusters at 10–15RM with 15s rest across 5 minutes. When fatigue hits, drop target to 4 then 3 reps, or extend rest to 20s.',
    detailedNotes: [
      'Manual selection ONLY — never auto-attached to SBD lifts or Mentzer 1-set accessories.',
      'Includes dynamic rep-target step-down buttons (5 → 4 → 3) and optional last-set AMRAP logger.',
    ],
    progressionRuleSummary: 'Increase working weight once completed cluster reps/bouts remain consistently high across the 5-min window.',
    suitability: {
      suitableForSbdPrimary: false,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: true,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: true,
      usesFailureOrAmrap: true,
      usesTimeDensityWindow: true,
      autoRecommendAllowed: false,
      difficulty: 'Intermediate',
      equipmentRequired: ['Barbell / Machine / Dumbbell / Cable'],
      cautionNotes: 'Designed primarily for accessories/secondary compounds. Manual selection only; do not apply blindly to maximal SBD.',
    },
    defaultConfig: createBaseConfig('hscs'),
  },
  {
    id: 'jscs',
    name: 'Jailhouse Strong Cluster Sets (JSCS)',
    shortName: 'JSCS (15RM · 20s)',
    category: 'hypertrophy',
    executionPattern: 'fixed_duration_cluster',
    defaultLoadingBasis: 'rm_load',
    objective: 'Distinct high-effort hypertrophy cluster: 15RM load, 5 reps → 20s rest repeated until technical failure.',
    repStructureSummary: '5 reps → 20s rest until technical failure / termination',
    restStructureSummary: '20s intra-cluster rest',
    expectedDurationSummary: '4–8 min (until termination)',
    schematicFormula: '5 reps (15RM) → 20s → 5 reps → 20s → Technical Failure',
    briefExplanation:
      'Distinct from HSCS: uses a lighter ~15RM starting load and strict 20s rest intervals, repeating 5-rep clusters until technical failure or a chosen max duration.',
    detailedNotes: [
      'Records successful 5-rep clusters, total reps, termination rule, and optional AMRAP rep record.',
      'Explicit high-fatigue warning if manually selected on heavy barbell SBD lifts.',
    ],
    progressionRuleSummary: 'Increase 15RM working weight once you surpass your target cluster count cleanly before technical breakdown.',
    suitability: {
      suitableForSbdPrimary: false,
      suitableForSecondaryCompound: true,
      suitableForHypertrophyAccessory: true,
      requiresSpecialisedEquipment: false,
      advancedHighFatigue: true,
      usesFailureOrAmrap: true,
      usesTimeDensityWindow: true,
      autoRecommendAllowed: false,
      difficulty: 'Advanced',
      equipmentRequired: ['Machine / Dumbbell / Cable / Barbell'],
      cautionNotes: 'High-fatigue failure-oriented protocol. Not recommended for routine maximal barbell SBD lifts.',
    },
    defaultConfig: createBaseConfig('jscs'),
  },

  // ========================= SPECIALISED =========================
  {
    id: 'eccentric_overload',
    name: 'Eccentric Overload Clusters',
    shortName: 'Eccentric Overload',
    category: 'specialised',
    executionPattern: 'eccentric_overload_singles',
    defaultLoadingBasis: 'eccentric_dual',
    objective: 'Supramaximal eccentric tension (100–115%) via weight releasers that detach before the 80–90% concentric phase.',
    repStructureSummary: '8–12 singles · 1 extended cluster · Dual Load',
    restStructureSummary: '90–120s between singles',
    expectedDurationSummary: '18–26 min',
    schematicFormula: '100–115% Eccentric ↓ (Releasers Drop) → 80–90% Concentric ↑ → 90–120s',
    briefExplanation:
      'Equipment-dependent protocol using weight releasers: tracks bar load, releaser load, total eccentric load, and concentric load separately.',
    detailedNotes: [
      'NEVER auto-assigned to SBD cycles or prescribed for standard-barbell-only setups.',
      'Requires explicit confirmations: weight releasers present, rack/safety pins set, trained spotters ready.',
      'Manual logging available even without digital sensor integrations.',
    ],
    progressionRuleSummary: 'Coordinated progression: advance concentric bar load and releaser eccentric overload incrementally only when both phases remain stable.',
    suitability: {
      suitableForSbdPrimary: true,
      suitableForSecondaryCompound: false,
      suitableForHypertrophyAccessory: false,
      requiresSpecialisedEquipment: true,
      advancedHighFatigue: true,
      usesFailureOrAmrap: false,
      usesTimeDensityWindow: false,
      autoRecommendAllowed: false,
      difficulty: 'Equipment-Dependent',
      equipmentRequired: ['Weight Releasers / Eccentric Hooks', 'Power Rack + Safety Pins', 'Trained Spotters'],
      cautionNotes: 'EQUIPMENT-DEPENDENT & HIGH RISK: Do not attempt without certified weight releasers, rack safeties, and spotters.',
    },
    defaultConfig: createBaseConfig('eccentric_overload'),
  },
];

export const FOUR_QUARTER_TEMPLATE_QUARTERS: Array<{
  quarter: 1 | 2 | 3 | 4;
  title: string;
  protocolId: ClusterProtocolId;
  role: string;
  description: string;
}> = [
  {
    quarter: 1,
    title: 'Quarter 1 — Heavy Cluster',
    protocolId: 'poliquin',
    role: 'Maximal Tension & Strength',
    description: 'Primary heavy strength cluster (e.g. Extended Singles, Poliquin, or Miller Clusters).',
  },
  {
    quarter: 2,
    title: 'Quarter 2 — CAT',
    protocolId: 'cat_only',
    role: 'Speed-Strength & Acceleration',
    description: 'Submaximal 60–70% compensatory acceleration sets driving maximal concentric velocity.',
  },
  {
    quarter: 3,
    title: 'Quarter 3 — HSCS',
    protocolId: 'hscs',
    role: 'Time-Efficient Hypertrophy',
    description: 'Optional 5-min 10–15RM hypertrophy-specific cluster on a secondary compound/machine.',
  },
  {
    quarter: 4,
    title: 'Quarter 4 — JSCS',
    protocolId: 'jscs',
    role: 'High-Effort Finisher',
    description: 'Optional 15RM 5-rep × 20s Jailhouse Strong cluster finisher to technical failure.',
  },
];

export function getProtocolCatalogEntry(id: ClusterProtocolId): ProtocolCatalogEntry | undefined {
  return CLUSTER_PROTOCOLS_CATALOG.find((p) => p.id === id);
}

export function getProtocolDisplayName(id: ClusterProtocolId): string {
  const found = getProtocolCatalogEntry(id);
  if (found) return found.name;
  switch (id) {
    case 'hcs':
      return 'Heavy Cluster Sets (HCS)';
    case 'strength_accumulation':
      return 'Strength Accumulation Clusters';
    case 'reload':
      return 'Week 4 Reload Straight Sets';
    case 'custom':
      return 'Custom Configuration';
    default:
      return id;
  }
}

export function getDefaultCommercialBlocksForLift(lift?: SBDLiftKey): CommercialGymExerciseBlock[] {
  if (!lift) return DEFAULT_COMMERCIAL_GYM_BLOCKS.map((b) => ({ ...b }));
  return DEFAULT_COMMERCIAL_GYM_BLOCKS.map((b) => ({ ...b }));
}
