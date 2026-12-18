import {
  ExerciseDefinition,
  ExerciseSessionLog,
  SplitDayDefinition,
  UserProfile,
  WorkoutSession,
} from '../types';
import { calculateEstimated1RM } from './storage';

export type CanonicalMuscleId =
  | 'chest_upper'
  | 'chest_sternal'
  | 'lats'
  | 'traps'
  | 'delts_anterior'
  | 'delts_lateral'
  | 'delts_rear'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core';

export type MuscleGroupKey =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core';

export type MuscleRecoveryStatus =
  | 'NO_DATA'
  | 'FRESH'
  | 'READY'
  | 'RECOVERING'
  | 'FATIGUED'
  | 'UNDERTRAINED';

export interface CanonicalMuscleMeta {
  id: CanonicalMuscleId;
  name: string;
  shortName: string;
  groupKey: MuscleGroupKey;
  groupLabel: string;
  category: 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core';
  view: 'anterior' | 'posterior' | 'both';
  description: string;
}

export const CANONICAL_MUSCLE_METAS: CanonicalMuscleMeta[] = [
  {
    id: 'chest_upper',
    name: 'Upper Chest (Clavicular Head)',
    shortName: 'Upper Chest',
    groupKey: 'chest',
    groupLabel: 'Chest',
    category: 'chest',
    view: 'anterior',
    description:
      'Clavicular fibers responsible for shoulder flexion and upper-torso horizontal adduction.',
  },
  {
    id: 'chest_sternal',
    name: 'Mid & Lower Chest (Sternocostal)',
    shortName: 'Mid/Lower Chest',
    groupKey: 'chest',
    groupLabel: 'Chest',
    category: 'chest',
    view: 'anterior',
    description:
      'Sternal and costal fibers driving horizontal adduction and compound chest presses.',
  },
  {
    id: 'lats',
    name: 'Latissimus Dorsi',
    shortName: 'Lats',
    groupKey: 'back',
    groupLabel: 'Back',
    category: 'back',
    view: 'posterior',
    description:
      'Broadest muscle of the posterior torso; drives shoulder adduction and extension.',
  },
  {
    id: 'traps',
    name: 'Trapezius (Upper, Mid, Lower)',
    shortName: 'Traps',
    groupKey: 'back',
    groupLabel: 'Back',
    category: 'back',
    view: 'posterior',
    description:
      'Scapular elevation, retraction, and upward rotation across deadlifts, shrugs, and rows.',
  },
  {
    id: 'delts_anterior',
    name: 'Anterior Deltoids (Front)',
    shortName: 'Front Delts',
    groupKey: 'shoulders',
    groupLabel: 'Shoulders',
    category: 'shoulders',
    view: 'anterior',
    description:
      'Shoulder flexion and horizontal adduction; heavily loaded during incline and overhead pressing.',
  },
  {
    id: 'delts_lateral',
    name: 'Lateral Deltoids (Side)',
    shortName: 'Side Delts',
    groupKey: 'shoulders',
    groupLabel: 'Shoulders',
    category: 'shoulders',
    view: 'both',
    description:
      'Abducts the arm in the scapular plane; primary driver of shoulder width.',
  },
  {
    id: 'delts_rear',
    name: 'Posterior Deltoids (Rear)',
    shortName: 'Rear Delts',
    groupKey: 'shoulders',
    groupLabel: 'Shoulders',
    category: 'shoulders',
    view: 'posterior',
    description:
      'Horizontal shoulder abduction and external rotation across rows, reverse flyes, and face pulls.',
  },
  {
    id: 'biceps',
    name: 'Biceps Brachii & Brachialis',
    shortName: 'Biceps',
    groupKey: 'biceps',
    groupLabel: 'Biceps',
    category: 'arms',
    view: 'anterior',
    description:
      'Elbow flexors and supinators; direct curls plus secondary exposure during chins and rows.',
  },
  {
    id: 'triceps',
    name: 'Triceps Brachii (All Heads)',
    shortName: 'Triceps',
    groupKey: 'triceps',
    groupLabel: 'Triceps',
    category: 'arms',
    view: 'posterior',
    description:
      'Elbow extensors stimulated directly via extensions/dips and secondarily during chest/shoulder presses.',
  },
  {
    id: 'forearms',
    name: 'Forearm Flexors & Extensors',
    shortName: 'Forearms',
    groupKey: 'forearms',
    groupLabel: 'Forearms',
    category: 'arms',
    view: 'both',
    description:
      'Grip force and wrist stabilization across pulling movements, curls, and direct forearm work.',
  },
  {
    id: 'quads',
    name: 'Quadriceps Femoris',
    shortName: 'Quads',
    groupKey: 'quads',
    groupLabel: 'Quads',
    category: 'legs',
    view: 'anterior',
    description:
      'Four-headed knee extensor group driving squats, hack squats, leg presses, and leg extensions.',
  },
  {
    id: 'hamstrings',
    name: 'Hamstrings (Biceps Femoris & Semis)',
    shortName: 'Hamstrings',
    groupKey: 'hamstrings',
    groupLabel: 'Hamstrings',
    category: 'legs',
    view: 'posterior',
    description:
      'Knee flexors and hip extensors stimulated in leg curls, RDLs, and deadlifts.',
  },
  {
    id: 'glutes',
    name: 'Gluteus Maximus & Medius',
    shortName: 'Glutes',
    groupKey: 'glutes',
    groupLabel: 'Glutes',
    category: 'legs',
    view: 'posterior',
    description:
      'Primary hip extensors activated during squats, presses, hip thrusts, and hinges.',
  },
  {
    id: 'calves',
    name: 'Calves (Gastrocnemius & Soleus)',
    shortName: 'Calves',
    groupKey: 'calves',
    groupLabel: 'Calves',
    category: 'legs',
    view: 'posterior',
    description:
      'Ankle plantarflexors trained in standing and seated calf raise variations.',
  },
  {
    id: 'core',
    name: 'Core & Abdominals',
    shortName: 'Core',
    groupKey: 'core',
    groupLabel: 'Core',
    category: 'core',
    view: 'anterior',
    description:
      'Rectus abdominis, obliques, and spinal stabilizers trained directly and during heavy compounds.',
  },
];

export interface MuscleExposureSummary {
  muscleId: CanonicalMuscleId;
  meta: CanonicalMuscleMeta;
  matchedExercises: ExerciseDefinition[];
  /** Weighted exposure sets inside selected timeframe (primary=1.0, secondary=0.5) */
  weightedSetsInWindow: number;
  primarySetsInWindow: number;
  secondarySetsInWindow: number;
  failureSetsInWindow: number;
  /** Most recent exposure timestamp across recorded sessions / profile recovery timestamps */
  mostRecentTimestamp: number | null;
  daysSinceTrained: number | null;
  hoursSinceTrained: number | null;
  mostRecentWeight: number;
  mostRecentReps: number;
  mostRecentEst1RM: number;
  /** Recovery progress percentage (0-100) toward the configured recovery interval, or null if no history */
  estimatedRecoveryPercent: number | null;
  /** Clear binary availability based on elapsed hours >= configured interval */
  isResting: boolean;
  availabilityStatus: 'Available' | 'Resting';
  hoursUntilAvailable: number;
  configuredRecoveryHours: number;
  status: MuscleRecoveryStatus;
  statusLabel: string;
  basisDescription: string;
}

export interface MuscleGroupRecoverySummary {
  groupKey: MuscleGroupKey;
  label: string;
  isResting: boolean;
  availabilityStatus: 'Available' | 'Resting';
  lastTrainedTimestamp: number | null;
  hoursSinceTrained: number | null;
  hoursUntilAvailable: number;
  configuredRecoveryHours: number;
  progressPercent: number;
  statusLabel: string;
}

export interface DayMuscleReadinessReport {
  targetMuscles: MuscleExposureSummary[];
  /** True only if at least one targeted muscle for the chosen day is still within its configured recovery interval */
  hasLocalFatigue: boolean;
  /** Alias for clarity: at least one targeted muscle is Resting */
  hasRestingTargetMuscles: boolean;
  fatiguedMuscles: MuscleExposureSummary[];
  recoveringMuscles: MuscleExposureSummary[];
  restingMuscles: MuscleExposureSummary[];
  readyMuscles: MuscleExposureSummary[];
  maxHoursUntilAvailable: number;
  summaryText: string;
}

export interface ExerciseMuscleExposureMap {
  primary: Set<CanonicalMuscleId>;
  secondary: Set<CanonicalMuscleId>;
}

const MUSCLE_GROUP_ORDER: Array<{ key: MuscleGroupKey; label: string }> = [
  { key: 'chest', label: 'Chest' },
  { key: 'back', label: 'Back' },
  { key: 'shoulders', label: 'Shoulders' },
  { key: 'biceps', label: 'Biceps' },
  { key: 'triceps', label: 'Triceps' },
  { key: 'forearms', label: 'Forearms' },
  { key: 'quads', label: 'Quads' },
  { key: 'hamstrings', label: 'Hamstrings' },
  { key: 'glutes', label: 'Glutes' },
  { key: 'calves', label: 'Calves' },
  { key: 'core', label: 'Core' },
];

function matchSingleLabelToMuscles(rawLabel: string): CanonicalMuscleId[] {
  const s = (rawLabel || '').trim().toLowerCase();
  if (!s) return [];
  const matched: CanonicalMuscleId[] = [];

  if (s.includes('clavicular') || s.includes('upper chest') || s.includes('upper pectoral')) {
    matched.push('chest_upper');
  } else if (
    s.includes('pectoral') ||
    s.includes('sternal') ||
    s.includes('lower chest') ||
    s.includes('mid chest') ||
    s === 'chest' ||
    s.includes('pec')
  ) {
    matched.push('chest_sternal');
  }

  if (s.includes('latissimus') || s === 'lats' || s.includes('teres major')) {
    matched.push('lats');
  }
  if (
    s.includes('trapez') ||
    s.includes('traps') ||
    s.includes('rhomboid') ||
    s.includes('erector')
  ) {
    matched.push('traps');
  }

  if (s.includes('anterior delt') || s.includes('front delt')) {
    matched.push('delts_anterior');
  }
  if (s.includes('lateral delt') || s.includes('side delt') || s.includes('medial delt')) {
    matched.push('delts_lateral');
  }
  if (s.includes('posterior delt') || s.includes('rear delt')) {
    matched.push('delts_rear');
  }
  if (s === 'deltoids' || s === 'shoulders') {
    matched.push('delts_anterior', 'delts_lateral');
  }

  // Prevent "biceps femoris" (hamstrings) from falsely triggering arm biceps
  if (s.includes('biceps femoris') || s.includes('hamstring') || s.includes('semitendinosus') || s.includes('semimembranosus')) {
    matched.push('hamstrings');
  } else if (s.includes('biceps') || s.includes('brachialis')) {
    matched.push('biceps');
  }

  if (s.includes('triceps')) {
    matched.push('triceps');
  }
  if (
    s.includes('forearm') ||
    s.includes('brachioradialis') ||
    s.includes('wrist flexor') ||
    s.includes('wrist extensor') ||
    s.includes('grip')
  ) {
    matched.push('forearms');
  }
  if (s.includes('quadricep') || s.includes('vastus') || s.includes('rectus femoris') || s.includes('quads')) {
    matched.push('quads');
  }
  if (s.includes('glute')) {
    matched.push('glutes');
  }
  if (s.includes('gastrocnemius') || s.includes('soleus') || s.includes('calves') || s.includes('calf')) {
    matched.push('calves');
  }
  if (
    s.includes('abdominis') ||
    s.includes('oblique') ||
    s.includes('transverse') ||
    s === 'core' ||
    s === 'abs' ||
    s.includes('abdominals')
  ) {
    matched.push('core');
  }

  return matched;
}

function matchMuscleIdsFromLabels(labels: string[] | undefined): CanonicalMuscleId[] {
  if (!labels || labels.length === 0) return [];
  const matched = new Set<CanonicalMuscleId>();
  for (const label of labels) {
    for (const id of matchSingleLabelToMuscles(label)) {
      matched.add(id);
    }
  }
  return Array.from(matched);
}

/**
 * Resolves primary (weight 1.0) and secondary (weight 0.5) canonical muscle groups
 * targeted by an exercise definition, honoring explicit primaryMuscles / secondaryMuscles first.
 */
export function getExerciseMuscleExposure(ex: ExerciseDefinition): ExerciseMuscleExposureMap {
  const primary = new Set<CanonicalMuscleId>();
  const secondary = new Set<CanonicalMuscleId>();

  for (const id of matchMuscleIdsFromLabels(ex.primaryMuscles)) {
    primary.add(id);
  }
  for (const id of matchMuscleIdsFromLabels(ex.secondaryMuscles)) {
    if (!primary.has(id)) secondary.add(id);
  }

  // Only infer by category/movementPattern/name when explicit primaryMuscles metadata is absent
  if (primary.size === 0) {
    const name = ex.name.toLowerCase();
    const cat = (ex.category || '').toLowerCase();
    const pattern = (ex.movementPattern || '').toLowerCase();

    if (cat === 'chest') {
      if (name.includes('incline') || name.includes('reverse grip') || name.includes('low-to-high')) {
        primary.add('chest_upper');
        secondary.add('chest_sternal');
      } else {
        primary.add('chest_sternal');
      }
      if (
        (pattern === 'push' || name.includes('press') || name.includes('dip') || name.includes('push-up')) &&
        !name.includes('fly') &&
        !name.includes('crossover') &&
        !name.includes('pec deck')
      ) {
        secondary.add('delts_anterior');
        secondary.add('triceps');
      }
    } else if (cat === 'back') {
      if (name.includes('shrug') || name.includes('rack pull')) {
        primary.add('traps');
        secondary.add('forearms');
      } else if (name.includes('deadlift')) {
        primary.add('traps');
        primary.add('hamstrings');
        secondary.add('glutes');
        secondary.add('lats');
        secondary.add('forearms');
      } else if (name.includes('hyperextension') || name.includes('back extension')) {
        primary.add('traps');
        secondary.add('hamstrings');
        secondary.add('glutes');
      } else if (name.includes('pullover')) {
        primary.add('lats');
      } else {
        primary.add('lats');
        if (name.includes('row') || name.includes('pull')) {
          secondary.add('traps');
          secondary.add('delts_rear');
          secondary.add('biceps');
          secondary.add('forearms');
        }
      }
    } else if (cat === 'shoulders') {
      if (name.includes('rear') || name.includes('face pull') || name.includes('reverse')) {
        primary.add('delts_rear');
        secondary.add('traps');
      } else if (name.includes('lateral') || name.includes('side raise')) {
        primary.add('delts_lateral');
      } else if (name.includes('shrug')) {
        primary.add('traps');
      } else {
        primary.add('delts_anterior');
        secondary.add('delts_lateral');
        if (name.includes('press')) {
          secondary.add('triceps');
        }
      }
    } else if (cat === 'arms') {
      if (name.includes('wrist') || name.includes('forearm') || name.includes('farmer')) {
        primary.add('forearms');
      } else if (
        name.includes('tricep') ||
        name.includes('pressdown') ||
        name.includes('pushdown') ||
        name.includes('skull') ||
        name.includes('extension') ||
        name.includes('kickback') ||
        name.includes('jm press') ||
        name.includes('tate') ||
        name.includes('close-grip')
      ) {
        primary.add('triceps');
      } else if (name.includes('dip')) {
        primary.add('triceps');
        secondary.add('chest_sternal');
        secondary.add('delts_anterior');
      } else {
        primary.add('biceps');
        if (name.includes('hammer') || name.includes('reverse') || name.includes('pinwheel')) {
          secondary.add('forearms');
        }
      }
    } else if (cat === 'legs') {
      if (name.includes('calf') || name.includes('calves')) {
        primary.add('calves');
      } else if (name.includes('leg curl') || name.includes('nordic')) {
        primary.add('hamstrings');
      } else if (
        name.includes('stiff-leg') ||
        name.includes('rdl') ||
        name.includes('romanian') ||
        name.includes('deadlift') ||
        name.includes('good morning')
      ) {
        primary.add('hamstrings');
        secondary.add('glutes');
        if (name.includes('deadlift')) {
          secondary.add('traps');
          secondary.add('forearms');
        }
      } else if (name.includes('hip thrust') || name.includes('glute') || name.includes('abductor')) {
        primary.add('glutes');
      } else if (name.includes('leg extension') || name.includes('sissy')) {
        primary.add('quads');
      } else {
        primary.add('quads');
        if (
          name.includes('squat') ||
          name.includes('leg press') ||
          name.includes('lunge') ||
          name.includes('hack') ||
          name.includes('step-up')
        ) {
          secondary.add('glutes');
        }
      }
    } else if (cat === 'core') {
      primary.add('core');
    }
  }

  for (const p of primary) {
    secondary.delete(p);
  }

  return { primary, secondary };
}

/**
 * Determines whether an ExerciseSessionLog represents actually performed working sets
 * (warmups alone and unperformed scheduled exercises NEVER trigger muscle recovery timers).
 */
export function hasPerformedWorkingWork(
  exLog: ExerciseSessionLog,
  session?: WorkoutSession
): boolean {
  const sets = exLog.sets;
  if (Array.isArray(sets)) {
    if (sets.some((st) => !st.isWarmup && (st.weight > 0 || st.reps > 0))) {
      return true;
    }
    if (sets.length > 0) {
      // Explicit sets exist, check if any non-warmup exists
      if (sets.some((st) => !st.isWarmup)) return true;
    }
  } else if (exLog.workingWeight > 0 && exLog.workingReps > 0) {
    // Legacy record format without sets array
    return true;
  }

  if (session && exLog.sbdBlockId) {
    const matchedBlk = (session.sbdBlocks || []).find((b) => b.id === exLog.sbdBlockId);
    if (
      matchedBlk &&
      (matchedBlk.completedRepsTotal > 0 ||
        (matchedBlk.reloadSets || []).some((r) => r.completed) ||
        (matchedBlk.catRecords || []).some((c) => c.status === 'completed'))
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Extracts per-muscle UTC ISO timestamps strictly from performed working exercises inside a completed session.
 */
export function extractMuscleTimestampsFromSession(
  session: WorkoutSession,
  allExercises: ExerciseDefinition[]
): Partial<Record<CanonicalMuscleId, string>> {
  const completionTs = session.completedAt || session.timestamp;
  const completionMs = completionTs ? new Date(completionTs).getTime() : NaN;
  if (!Number.isFinite(completionMs) || completionMs <= 0) return {};

  const isoStr = new Date(completionMs).toISOString();
  const byId = new Map<string, ExerciseDefinition>();
  for (const ex of allExercises) {
    byId.set(ex.id, ex);
  }

  const updates: Partial<Record<CanonicalMuscleId, string>> = {};
  for (const exLog of session.exercises || []) {
    if (!hasPerformedWorkingWork(exLog, session)) continue;
    const def = byId.get(exLog.exerciseId);
    if (!def) continue;
    const exp = getExerciseMuscleExposure(def);
    for (const pId of exp.primary) {
      updates[pId] = isoStr;
    }
    for (const sId of exp.secondary) {
      updates[sId] = isoStr;
    }
  }

  return updates;
}

/**
 * Reconstructs canonical muscle recovery timestamps purely from historical completed sessions.
 */
export function computeMuscleTimestampsFromSessions(
  sessions: WorkoutSession[],
  allExercises: ExerciseDefinition[]
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const session of sessions) {
    const sessionUpdates = extractMuscleTimestampsFromSession(session, allExercises);
    for (const [mId, iso] of Object.entries(sessionUpdates)) {
      if (!iso) continue;
      const incomingMs = new Date(iso).getTime();
      const existingMs = map[mId] ? new Date(map[mId]).getTime() : 0;
      if (Number.isFinite(incomingMs) && incomingMs > existingMs) {
        map[mId] = iso;
      }
    }
  }
  return map;
}

/**
 * Merges persisted per-muscle recovery timestamps with session-derived timestamps cleanly.
 */
export function mergeMuscleRecoveryTimestamps(
  existing: Record<string, string> | undefined,
  fromSessions: Record<string, string>
): Record<string, string> {
  const merged: Record<string, string> = {};
  const allKeys = new Set([
    ...Object.keys(existing || {}),
    ...Object.keys(fromSessions || {}),
  ]);
  for (const key of allKeys) {
    const aIso = existing?.[key];
    const bIso = fromSessions?.[key];
    const aMs = aIso ? new Date(aIso).getTime() : NaN;
    const bMs = bIso ? new Date(bIso).getTime() : NaN;
    if (Number.isFinite(aMs) && Number.isFinite(bMs)) {
      merged[key] = aMs >= bMs ? aIso! : bIso!;
    } else if (Number.isFinite(aMs)) {
      merged[key] = aIso!;
    } else if (Number.isFinite(bMs)) {
      merged[key] = bIso!;
    }
  }
  return merged;
}

/**
 * Formats hours remaining cleanly for user display (e.g. "3d 14h", "12h", "0.1h").
 */
export function formatHoursUntilAvailable(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return '0h';
  if (hours < 1) {
    return `${Math.max(0.1, Math.round(hours * 10) / 10)}h`;
  }
  const totalRoundedHours = Math.ceil(hours);
  const days = Math.floor(totalRoundedHours / 24);
  const remHours = totalRoundedHours % 24;
  if (days > 0 && remHours > 0) return `${days}d ${remHours}h`;
  if (days > 0) return `${days}d`;
  return `${remHours}h`;
}

/**
 * Computes independent per-muscle exposure and recovery windows.
 * Uses exact configured hours: (defaultRecoveryDays + extraRestDaysDueToStalls) * 24.
 * Muscle is Available when mostRecentTimestamp === null OR elapsedHours >= configuredRecoveryHours.
 */
export function computeAllMuscleExposure(params: {
  sessions: WorkoutSession[];
  allExercises: ExerciseDefinition[];
  profile: UserProfile;
  windowDays?: number;
  nowMs?: number;
}): Record<CanonicalMuscleId, MuscleExposureSummary> {
  const { sessions, allExercises, profile, windowDays = 30, nowMs = Date.now() } = params;

  const exerciseById = new Map<string, ExerciseDefinition>();
  const exposureByExerciseId = new Map<string, ExerciseMuscleExposureMap>();

  for (const ex of allExercises) {
    exerciseById.set(ex.id, ex);
    exposureByExerciseId.set(ex.id, getExerciseMuscleExposure(ex));
  }

  type Accumulator = {
    weightedSetsInWindow: number;
    primarySetsInWindow: number;
    secondarySetsInWindow: number;
    failureSetsInWindow: number;
    mostRecentTimestamp: number | null;
    mostRecentPrimaryTimestamp: number | null;
    mostRecentWeight: number;
    mostRecentReps: number;
    mostRecentEst1RM: number;
  };

  const accMap = new Map<CanonicalMuscleId, Accumulator>();
  for (const meta of CANONICAL_MUSCLE_METAS) {
    const storedIso = profile?.muscleRecoveryTimestamps?.[meta.id];
    const storedMs = storedIso ? new Date(storedIso).getTime() : NaN;
    accMap.set(meta.id, {
      weightedSetsInWindow: 0,
      primarySetsInWindow: 0,
      secondarySetsInWindow: 0,
      failureSetsInWindow: 0,
      mostRecentTimestamp: Number.isFinite(storedMs) && storedMs > 0 ? storedMs : null,
      mostRecentPrimaryTimestamp: null,
      mostRecentWeight: 0,
      mostRecentReps: 0,
      mostRecentEst1RM: 0,
    });
  }

  for (const s of sessions) {
    const rawTs = s.completedAt || s.timestamp;
    const sTime = rawTs ? new Date(rawTs).getTime() : NaN;
    if (!Number.isFinite(sTime) || sTime <= 0) continue;
    const daysAgo = Math.max(0, (nowMs - sTime) / 86400000);
    const inWindow = daysAgo <= windowDays;

    for (const exLog of s.exercises || []) {
      if (!hasPerformedWorkingWork(exLog, s)) continue;
      const exp = exposureByExerciseId.get(exLog.exerciseId);
      if (!exp) continue;

      const workingSets = (exLog.sets || []).filter((st) => !st.isWarmup);
      const setCount = workingSets.length > 0 ? workingSets.length : 1;
      const failureCount = workingSets.filter((st) => st.reachedFailure).length;
      const topSet =
        workingSets.length > 0
          ? workingSets.reduce((best, cur) =>
              cur.weight * cur.reps >= best.weight * best.reps ? cur : best
            )
          : null;
      const topWeight = topSet ? topSet.weight : exLog.workingWeight || 0;
      const topReps = topSet ? topSet.reps : exLog.workingReps || 0;
      const est1RM =
        exLog.estimated1RM && exLog.estimated1RM > 0
          ? exLog.estimated1RM
          : calculateEstimated1RM(topWeight, topReps);

      const applyExposure = (muscleId: CanonicalMuscleId, weightFactor: number, isPrimary: boolean) => {
        const acc = accMap.get(muscleId);
        if (!acc) return;

        if (inWindow) {
          acc.weightedSetsInWindow += setCount * weightFactor;
          if (isPrimary) acc.primarySetsInWindow += setCount;
          else acc.secondarySetsInWindow += setCount;
          acc.failureSetsInWindow += failureCount * weightFactor;
        }

        if (acc.mostRecentTimestamp === null || sTime > acc.mostRecentTimestamp) {
          acc.mostRecentTimestamp = sTime;
          if (isPrimary || acc.mostRecentWeight === 0) {
            acc.mostRecentWeight = topWeight;
            acc.mostRecentReps = topReps;
            acc.mostRecentEst1RM = est1RM;
          }
        }
        if (
          isPrimary &&
          (acc.mostRecentPrimaryTimestamp === null || sTime > acc.mostRecentPrimaryTimestamp)
        ) {
          acc.mostRecentPrimaryTimestamp = sTime;
          acc.mostRecentWeight = topWeight;
          acc.mostRecentReps = topReps;
          acc.mostRecentEst1RM = est1RM;
        }
      };

      for (const pId of exp.primary) {
        applyExposure(pId, 1.0, true);
      }
      for (const sId of exp.secondary) {
        applyExposure(sId, 0.5, false);
      }
    }
  }

  const configuredDays = Math.max(
    0,
    (profile?.defaultRecoveryDays ?? 4) + (profile?.extraRestDaysDueToStalls || 0)
  );
  const configuredRecoveryHours = configuredDays * 24;

  const result = {} as Record<CanonicalMuscleId, MuscleExposureSummary>;

  for (const meta of CANONICAL_MUSCLE_METAS) {
    const acc = accMap.get(meta.id)!;
    const matchedExercises = allExercises.filter((ex) => {
      const exp = exposureByExerciseId.get(ex.id);
      return Boolean(exp && (exp.primary.has(meta.id) || exp.secondary.has(meta.id)));
    });

    const rawHoursSinceTrained =
      acc.mostRecentTimestamp !== null ? Math.max(0, (nowMs - acc.mostRecentTimestamp) / 3600000) : null;
    const hoursSinceTrained =
      rawHoursSinceTrained !== null ? Math.round(rawHoursSinceTrained * 10) / 10 : null;
    const daysSinceTrained =
      rawHoursSinceTrained !== null ? Math.round((rawHoursSinceTrained / 24) * 10) / 10 : null;

    const isResting =
      rawHoursSinceTrained !== null &&
      configuredRecoveryHours > 0 &&
      rawHoursSinceTrained < configuredRecoveryHours;

    const availabilityStatus: 'Available' | 'Resting' = isResting ? 'Resting' : 'Available';
    const hoursUntilAvailable = isResting
      ? Math.max(0.1, Math.round((configuredRecoveryHours - (rawHoursSinceTrained ?? 0)) * 10) / 10)
      : 0;

    let estimatedRecoveryPercent: number | null = null;
    let status: MuscleRecoveryStatus;
    let statusLabel: string;
    let basisDescription: string;

    if (acc.mostRecentTimestamp === null && sessions.length === 0) {
      status = 'NO_DATA';
      estimatedRecoveryPercent = 100;
      statusLabel = 'Available · No prior exposure';
      basisDescription = 'No training exposure has been recorded for this muscle group yet.';
    } else if (acc.mostRecentTimestamp === null) {
      status = 'UNDERTRAINED';
      estimatedRecoveryPercent = 100;
      statusLabel = 'Available · No recent exposure';
      basisDescription = 'This muscle group has no recorded completed working sets.';
    } else if (isResting) {
      const pct = Math.min(
        99,
        Math.max(
          0,
          Math.round(((rawHoursSinceTrained ?? 0) / Math.max(1, configuredRecoveryHours)) * 100)
        )
      );
      estimatedRecoveryPercent = pct;
      const earlyWindow = Math.min(36, configuredRecoveryHours * 0.4);
      status = (rawHoursSinceTrained ?? 0) < earlyWindow ? 'FATIGUED' : 'RECOVERING';
      const remainingStr = formatHoursUntilAvailable(hoursUntilAvailable);
      statusLabel = `Resting · Time until available: ${remainingStr}`;
      basisDescription = `Last trained ${hoursSinceTrained}h ago. Scheduled ${Math.round(
        configuredRecoveryHours
      )}h recovery window (${remainingStr} remaining).`;
    } else {
      estimatedRecoveryPercent = 100;
      status =
        configuredRecoveryHours > 0 && (rawHoursSinceTrained ?? 0) >= configuredRecoveryHours * 1.5
          ? 'FRESH'
          : 'READY';
      statusLabel =
        configuredRecoveryHours === 0
          ? `Available (${daysSinceTrained}d ago)`
          : `Available · Scheduled recovery complete`;
      basisDescription =
        configuredRecoveryHours === 0
          ? `Last trained ${hoursSinceTrained}h ago (flexible 0-day schedule).`
          : `Last trained ${hoursSinceTrained}h ago; ${Math.round(
              configuredRecoveryHours
            )}h recovery window complete.`;
    }

    result[meta.id] = {
      muscleId: meta.id,
      meta,
      matchedExercises,
      weightedSetsInWindow: Math.round(acc.weightedSetsInWindow * 10) / 10,
      primarySetsInWindow: acc.primarySetsInWindow,
      secondarySetsInWindow: acc.secondarySetsInWindow,
      failureSetsInWindow: Math.round(acc.failureSetsInWindow * 10) / 10,
      mostRecentTimestamp: acc.mostRecentTimestamp,
      daysSinceTrained,
      hoursSinceTrained,
      mostRecentWeight: acc.mostRecentWeight,
      mostRecentReps: acc.mostRecentReps,
      mostRecentEst1RM: acc.mostRecentEst1RM,
      estimatedRecoveryPercent,
      isResting,
      availabilityStatus,
      hoursUntilAvailable,
      configuredRecoveryHours,
      status,
      statusLabel,
      basisDescription,
    };
  }

  return result;
}

/**
 * Rolls up the 15 canonical heads into clean, intuitive user-facing muscle groups for Dashboard & Pre-Workout.
 */
export function computeMuscleGroupSummaries(
  exposureMap: Record<CanonicalMuscleId, MuscleExposureSummary>
): MuscleGroupRecoverySummary[] {
  return MUSCLE_GROUP_ORDER.map(({ key, label }) => {
    const members = CANONICAL_MUSCLE_METAS.filter((m) => m.groupKey === key).map(
      (m) => exposureMap[m.id]
    );
    const restingMembers = members.filter((m) => m.isResting);
    const isResting = restingMembers.length > 0;
    const configuredRecoveryHours = members[0]?.configuredRecoveryHours ?? 96;

    const latestTs = members.reduce<number | null>((best, m) => {
      if (m.mostRecentTimestamp === null) return best;
      return best === null || m.mostRecentTimestamp > best ? m.mostRecentTimestamp : best;
    }, null);

    const hoursSinceTrained = members.reduce<number | null>((minH, m) => {
      if (m.hoursSinceTrained === null) return minH;
      return minH === null || m.hoursSinceTrained < minH ? m.hoursSinceTrained : minH;
    }, null);

    const hoursUntilAvailable = isResting
      ? Math.max(...restingMembers.map((m) => m.hoursUntilAvailable))
      : 0;

    const progressPercent = isResting
      ? Math.min(...restingMembers.map((m) => m.estimatedRecoveryPercent ?? 0))
      : 100;

    const statusLabel = isResting
      ? `Resting · ${formatHoursUntilAvailable(hoursUntilAvailable)} left`
      : latestTs === null
      ? 'Available · No prior sets'
      : configuredRecoveryHours === 0
      ? 'Available'
      : 'Scheduled recovery complete';

    return {
      groupKey: key,
      label,
      isResting,
      availabilityStatus: isResting ? 'Resting' : 'Available',
      lastTrainedTimestamp: latestTs,
      hoursSinceTrained,
      hoursUntilAvailable,
      configuredRecoveryHours,
      progressPercent,
      statusLabel,
    };
  });
}

/**
 * Evaluates local muscle readiness specifically for a scheduled or extra SplitDayDefinition.
 * Warns ONLY when muscles targeted by the selected workout day are still within their recovery interval.
 * Unrelated resting muscle groups NEVER block another workout day.
 */
export function assessDayMuscleReadiness(params: {
  day: SplitDayDefinition;
  allExercises: ExerciseDefinition[];
  sessions: WorkoutSession[];
  profile: UserProfile;
  nowMs?: number;
}): DayMuscleReadinessReport {
  const { day, allExercises, sessions, profile, nowMs } = params;
  const exposureMap = computeAllMuscleExposure({
    sessions,
    allExercises,
    profile,
    windowDays: 30,
    nowMs,
  });

  const targetIds = new Set<CanonicalMuscleId>();
  for (const exId of day.recommendedExerciseIds || []) {
    const def = allExercises.find((e) => e.id === exId);
    if (!def) continue;
    const exp = getExerciseMuscleExposure(def);
    for (const p of exp.primary) {
      targetIds.add(p);
    }
  }

  const targetMuscles = Array.from(targetIds).map((id) => exposureMap[id]);
  const restingMuscles = targetMuscles.filter((m) => m.isResting);
  const fatiguedMuscles = restingMuscles.filter((m) => m.status === 'FATIGUED');
  const recoveringMuscles = restingMuscles.filter((m) => m.status === 'RECOVERING');
  const readyMuscles = targetMuscles.filter((m) => !m.isResting);
  const hasRestingTargetMuscles = restingMuscles.length > 0;
  const maxHoursUntilAvailable = hasRestingTargetMuscles
    ? Math.max(...restingMuscles.map((m) => m.hoursUntilAvailable))
    : 0;

  let summaryText =
    'All target muscles for this workout are Available based on your recovery schedule.';
  if (targetMuscles.length === 0) {
    summaryText = 'No scheduled exercises configured for this workout yet.';
  } else if (sessions.length === 0 && Object.keys(profile?.muscleRecoveryTimestamps || {}).length === 0) {
    summaryText = 'No prior workouts logged — all target muscles are Available.';
  } else if (hasRestingTargetMuscles) {
    const names = restingMuscles.map((m) => m.meta.shortName).join(', ');
    summaryText = `Resting: ${names} (Time until available: ${formatHoursUntilAvailable(
      maxHoursUntilAvailable
    )}).`;
  } else if (targetMuscles.some((m) => m.mostRecentTimestamp !== null)) {
    summaryText = 'Scheduled recovery complete for all target muscles in this session.';
  }

  return {
    targetMuscles,
    hasLocalFatigue: hasRestingTargetMuscles,
    hasRestingTargetMuscles,
    fatiguedMuscles,
    recoveringMuscles,
    restingMuscles,
    readyMuscles,
    maxHoursUntilAvailable,
    summaryText,
  };
}
