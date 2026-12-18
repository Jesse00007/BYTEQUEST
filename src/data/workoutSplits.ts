import { SplitDayDefinition, WorkoutSplitProgram } from '../types';

/**
 * PRESET WORKOUT SPLITS CATALOG
 * Researched across sports-science literature, classic bodybuilding eras,
 * and elite High-Intensity Training (HIT) methodologies.
 */

// 1. MIKE MENTZER HEAVY DUTY (4-WAY CONSOLIDATED) - DEFAULT
export const DEFAULT_HEAVY_DUTY_SPLIT: WorkoutSplitProgram = {
  id: 'mentzer-heavy-duty',
  name: 'Mike Mentzer Heavy Duty 4-Way Split',
  shortName: 'Mentzer Heavy Duty',
  category: 'hit',
  authorOrOrigin: 'Mike Mentzer (1978 Mr. Universe, Heavy Duty System)',
  description:
    'The iconic 4-way consolidated split preserving all handwritten exercises. Single working set taken to absolute momentary muscular failure with prolonged systemic recovery.',
  scientificRationale:
    'High-intensity muscular failure sparks the adaptive machinery in minutes, but complete CNS and myofibrillar overcompensation takes 4 to 7 days. Splitting the body into 4 infrequent exposures allows maximum systemic recovery.',
  recommendedFrequency: '1 workout every 4 to 7 days (72h–168h recovery window)',
  days: [
    {
      id: 'legs',
      name: 'Legs',
      shortName: 'Legs',
      order: 1,
      description: 'Quadriceps, Hamstrings, Glutes & Adductors to total failure.',
      focusMuscles: ['legs'],
      recommendedExerciseIds: [
        'hack-squat',
        'leg-press',
        'leg-extension',
        'hammy-curls',
        'rdl',
        'squat',
        'hip-thrust',
        'sm-bulgarian-split-squats',
      ],
    },
    {
      id: 'chest-back',
      name: 'Chest and Back',
      shortName: 'Chest & Back',
      order: 2,
      description: 'Antagonistic torso mass: All 5 Chest & all 6 Back handwritten exercises.',
      focusMuscles: ['chest', 'back'],
      recommendedExerciseIds: [
        'bench-press',
        'sm-incline-bench',
        'db-bench-press',
        'chest-press',
        'pec-deck',
        'db-row',
        'sm-barbell-row',
        'nippard-pulldown',
        't-bar-rows',
        'shrugs',
        'deadlift',
      ],
    },
    {
      id: 'shoulders-arms',
      name: 'Shoulders and Arms',
      shortName: 'Shoulders & Arms',
      order: 3,
      description: 'Deltoid caps + Arms: All 5 Shoulder & all 5 Arm handwritten exercises.',
      focusMuscles: ['shoulders', 'arms'],
      recommendedExerciseIds: [
        'shoulder-press',
        'lateral-raise',
        'front-raise',
        'reverse-flys',
        'face-pulls',
        'preacher-curls',
        'incline-curls',
        'hammer-curls',
        'tricep-pushdowns',
        'overhead-tricep',
      ],
    },
    {
      id: 'legs-back',
      name: 'Legs and Back',
      shortName: 'Legs & Back',
      order: 4,
      description: 'Posterior chain and systemic power: Complete handwritten Legs & Back.',
      focusMuscles: ['legs', 'back'],
      recommendedExerciseIds: [
        'hack-squat',
        'leg-press',
        'leg-extension',
        'hammy-curls',
        'rdl',
        'hip-thrust',
        'squat',
        'sm-bulgarian-split-squats',
        'deadlift',
        'nippard-pulldown',
        't-bar-rows',
        'db-row',
        'sm-barbell-row',
        'shrugs',
      ],
    },
  ],
};

// 2. PUSH / PULL / LEGS (PPL) - 3-DAY SCIENTIFIC HYPERTROPHY
export const PPL_SPLIT: WorkoutSplitProgram = {
  id: 'ppl-hypertrophy',
  name: 'Push / Pull / Legs (PPL) 3-Day',
  shortName: 'Push / Pull / Legs',
  category: 'hypertrophy',
  authorOrOrigin: 'Modern Sports Biomechanics & Hypertrophy Consensus',
  description:
    'The gold-standard anatomical split grouping all pushing muscles, all pulling muscles, and lower body separately to eliminate overlapping joint strain and maximize recovery.',
  scientificRationale:
    'Synergistic muscle grouping prevents tricep or shoulder pre-fatigue from compromising back training, and vice-versa. Provides complete biomechanical recovery for tendons and connective tissue between cycles.',
  recommendedFrequency: '3 sessions per week (or 1 on, 1 off cadence)',
  days: [
    {
      id: 'ppl-push',
      name: 'Push: Chest, Delts & Triceps',
      shortName: 'Push',
      order: 1,
      description: 'Horizontal and incline presses, lateral deltoid isolation, and tricep extension overload.',
      focusMuscles: ['chest', 'shoulders', 'arms'],
      recommendedExerciseIds: [
        'bench-press',
        'sm-incline-bench',
        'pec-deck',
        'shoulder-press',
        'lateral-raise',
        'tricep-pushdowns',
        'overhead-tricep',
        'dips',
      ],
    },
    {
      id: 'ppl-pull',
      name: 'Pull: Back, Rear Delts & Biceps',
      shortName: 'Pull',
      order: 2,
      description: 'Vertical lat pulldowns, horizontal rowing, posterior delt flies, and elbow flexion curls.',
      focusMuscles: ['back', 'shoulders', 'arms'],
      recommendedExerciseIds: [
        'deadlift',
        'nippard-pulldown',
        't-bar-rows',
        'db-row',
        'face-pulls',
        'reverse-flys',
        'preacher-curls',
        'hammer-curls',
        'shrugs',
      ],
    },
    {
      id: 'ppl-legs',
      name: 'Legs: Quads, Hamstrings & Calves',
      shortName: 'Legs & Core',
      order: 3,
      description: 'Heavy knee flexion/extension, hip hinges for hamstrings, adductors, and calf development.',
      focusMuscles: ['legs', 'core'],
      recommendedExerciseIds: [
        'squat',
        'hack-squat',
        'leg-press',
        'leg-extension',
        'hammy-curls',
        'rdl',
        'standing-calf-raise',
        'cable-crunches',
      ],
    },
  ],
};

// 3. UPPER / LOWER SPLIT - 4-DAY BALANCED POWER & MASS
export const UPPER_LOWER_SPLIT: WorkoutSplitProgram = {
  id: 'upper-lower-4day',
  name: 'Upper / Lower 4-Day Strength & Mass',
  shortName: 'Upper / Lower',
  category: 'powerbuilding',
  authorOrOrigin: 'Exercise Physiology Consensus (2x/Week Frequency Model)',
  description:
    'Alternates upper body torso sessions with lower body leg sessions. Delivers twice-per-week frequency per muscle group while allowing 48–72h recovery between exposures.',
  scientificRationale:
    'Meta-analyses indicate training muscle groups 2x per week triggers elevated muscle protein synthesis rates while keeping per-session volume within the productive 6–10 set threshold.',
  recommendedFrequency: '4 days per week (e.g. Upper A, Lower A, Rest, Upper B, Lower B, Rest, Rest)',
  days: [
    {
      id: 'ul-upper-a',
      name: 'Upper A: Horizontal Push & Heavy Row',
      shortName: 'Upper A',
      order: 1,
      description: 'Flat compound bench, heavy rows, lateral raises, triceps, and biceps.',
      focusMuscles: ['chest', 'back', 'shoulders', 'arms'],
      recommendedExerciseIds: [
        'bench-press',
        'db-row',
        'sm-incline-bench',
        't-bar-rows',
        'lateral-raise',
        'tricep-pushdowns',
        'preacher-curls',
      ],
    },
    {
      id: 'ul-lower-a',
      name: 'Lower A: Quad Dominant & Calves',
      shortName: 'Lower A',
      order: 2,
      description: 'Deep barbell squats, leg press, leg extensions, hamstring curls, and standing calves.',
      focusMuscles: ['legs', 'core'],
      recommendedExerciseIds: [
        'squat',
        'leg-press',
        'leg-extension',
        'hammy-curls',
        'standing-calf-raise',
        'cable-crunches',
      ],
    },
    {
      id: 'ul-upper-b',
      name: 'Upper B: Vertical Push/Pull & Delts',
      shortName: 'Upper B',
      order: 3,
      description: 'Overhead pressing, vertical pulldowns, chest press flyes, and isolation curls.',
      focusMuscles: ['chest', 'back', 'shoulders', 'arms'],
      recommendedExerciseIds: [
        'shoulder-press',
        'nippard-pulldown',
        'chest-press',
        'pec-deck',
        'face-pulls',
        'incline-curls',
        'overhead-tricep',
      ],
    },
    {
      id: 'ul-lower-b',
      name: 'Lower B: Posterior Chain & Hinge',
      shortName: 'Lower B',
      order: 4,
      description: 'Conventional/Romanian deadlifts, hack squats, unilateral leg work, and trunk stability.',
      focusMuscles: ['legs', 'core'],
      recommendedExerciseIds: [
        'deadlift',
        'rdl',
        'hack-squat',
        'sm-bulgarian-split-squats',
        'hip-thrust',
        'seated-calf-raise',
        'hanging-leg-raise',
      ],
    },
  ],
};

// 4. DORIAN YATES "BLOOD & GUTS" (4-DAY HIT)
export const DORIAN_YATES_BLOOD_AND_GUTS: WorkoutSplitProgram = {
  id: 'dorian-yates-hit',
  name: 'Dorian Yates "Blood & Guts" 4-Day HIT',
  shortName: 'Blood & Guts HIT',
  category: 'hit',
  authorOrOrigin: 'Dorian Yates (6x Mr. Olympia, Temple Gym Birmingham)',
  description:
    'The brutal evolution of Mike Mentzer’s Heavy Duty that dominated 1990s bodybuilding. Delts & Triceps on Day 1, Back on Day 2, Chest & Biceps on Day 3, and Legs on Day 4.',
  scientificRationale:
    'Pairing Delts with Triceps and Chest with Biceps prevents arm fatigue from limiting back and chest pulling/pressing compounds. Exactly 1 set beyond failure per exercise with rest-pause.',
  recommendedFrequency: '4 sessions per 7–9 days (e.g. Day 1, Day 2, Rest, Day 3, Day 4, Rest, Rest)',
  days: [
    {
      id: 'dy-delts-triceps',
      name: 'Delts, Traps & Triceps',
      shortName: 'Delts & Triceps',
      order: 1,
      description: 'Heavy shoulder press, lateral raises, rear delts, traps, and tricep pushdowns to failure.',
      focusMuscles: ['shoulders', 'arms'],
      recommendedExerciseIds: [
        'shoulder-press',
        'lateral-raise',
        'reverse-flys',
        'shrugs',
        'tricep-pushdowns',
        'overhead-tricep',
      ],
    },
    {
      id: 'dy-back',
      name: 'Back & Rear Delts (Lat Thickness)',
      shortName: 'Back & Rear Delts',
      order: 2,
      description: 'Nautilus/pulldowns, barbell rows, one-arm DB rows, cable rows, and heavy deadlifts.',
      focusMuscles: ['back', 'shoulders'],
      recommendedExerciseIds: [
        'nippard-pulldown',
        'barbell-pendlay-row',
        'db-row',
        'cable-seated-row',
        'deadlift',
        'face-pulls',
      ],
    },
    {
      id: 'dy-chest-biceps',
      name: 'Chest & Biceps (Torso & Peak)',
      shortName: 'Chest & Biceps',
      order: 3,
      description: 'Incline bench press, flat DB press, pec deck flyes, and strict biceps curls to failure.',
      focusMuscles: ['chest', 'arms'],
      recommendedExerciseIds: [
        'sm-incline-bench',
        'db-bench-press',
        'pec-deck',
        'incline-curls',
        'preacher-curls',
        'hammer-curls',
      ],
    },
    {
      id: 'dy-legs',
      name: 'Legs: Quads, Hams & Calves',
      shortName: 'Legs & Calves',
      order: 4,
      description: 'Leg extensions pre-exhaust, heavy leg press, hack squats, lying curls, and stiff-leg deadlifts.',
      focusMuscles: ['legs'],
      recommendedExerciseIds: [
        'leg-extension',
        'leg-press',
        'hack-squat',
        'hammy-curls',
        'stiff-leg-deadlift',
        'standing-calf-raise',
      ],
    },
  ],
};

// 5. ARNOLD SCHWARZENEGGER GOLDEN ERA ANTAGONISTIC SPLIT (3-DAY)
export const ARNOLD_GOLDEN_ERA: WorkoutSplitProgram = {
  id: 'arnold-golden-era',
  name: 'Arnold Schwarzenegger Golden Era Split',
  shortName: 'Arnold Antagonistic',
  category: 'bodybuilding',
  authorOrOrigin: 'Arnold Schwarzenegger (7x Mr. Olympia, Gold\'s Gym Venice 1970s)',
  description:
    'The iconic Golden Era split pairing antagonistic muscle groups (Chest & Back, Shoulders & Arms, Legs). Maximizes continuous muscular pump and upper-body density.',
  scientificRationale:
    'Antagonistic pairing (agonist-antagonist) enhances reciprocal muscle inhibition, increasing prime mover neural drive and recruitment while creating high vascular hyperemia.',
  recommendedFrequency: '3 to 6 days per week based on trainee recovery capacity',
  days: [
    {
      id: 'arnold-chest-back',
      name: 'Chest & Back (Antagonistic Mass)',
      shortName: 'Chest & Back',
      order: 1,
      description: 'Alternating chest presses and wide back rows/pulldowns for maximum torso fullness.',
      focusMuscles: ['chest', 'back'],
      recommendedExerciseIds: [
        'bench-press',
        'incline-db-bench',
        'pec-deck',
        'nippard-pulldown',
        't-bar-rows',
        'db-row',
        'pull-ups',
      ],
    },
    {
      id: 'arnold-shoulders-arms',
      name: 'Shoulders & Arms (The Golden Guns)',
      shortName: 'Shoulders & Arms',
      order: 2,
      description: 'Heavy overhead pressing, side delts, and alternating bicep curls with tricep extensions.',
      focusMuscles: ['shoulders', 'arms'],
      recommendedExerciseIds: [
        'shoulder-press',
        'lateral-raise',
        'rear-delt-cable-fly',
        'preacher-curls',
        'incline-curls',
        'tricep-pushdowns',
        'close-grip-bench',
        'hammer-curls',
      ],
    },
    {
      id: 'arnold-legs-abs',
      name: 'Legs & Core (Power & Calves)',
      shortName: 'Legs & Abs',
      order: 3,
      description: 'Full squats, hack squats, leg extensions, hamstring curls, calf raises, and hanging leg raises.',
      focusMuscles: ['legs', 'core'],
      recommendedExerciseIds: [
        'squat',
        'hack-squat',
        'leg-extension',
        'hammy-curls',
        'rdl',
        'standing-calf-raise',
        'hanging-leg-raise',
      ],
    },
  ],
};

// 6. ARTHUR JONES / REG PARK FULL BODY HIT (3-DAY)
export const FULL_BODY_HIT: WorkoutSplitProgram = {
  id: 'full-body-3day',
  name: 'Arthur Jones / Reg Park Full Body HIT',
  shortName: 'Full Body HIT',
  category: 'fullbody',
  authorOrOrigin: 'Arthur Jones (Nautilus Inventor) & Reg Park (3x Mr. Universe)',
  description:
    'High-efficiency total-body training. Each session stimulates the entire musculoskeletal system with compound movements. Perfect for busy lifestyles and high hormonal output.',
  scientificRationale:
    'Systemic multi-joint full body training stimulates maximum systemic IGF-1 and testosterone release while ensuring no individual bodypart sits dormant for more than 72–96 hours.',
  recommendedFrequency: 'Train every 3rd or 4th day (minimum 48–72h between sessions)',
  days: [
    {
      id: 'fb-day-a',
      name: 'Full Body A: Squat & Horizontal Torso',
      shortName: 'Full Body A',
      order: 1,
      description: 'Squat focus, flat bench press, lat pulldown, overhead press, and direct arm work.',
      focusMuscles: ['legs', 'chest', 'back', 'shoulders', 'arms'],
      recommendedExerciseIds: [
        'squat',
        'bench-press',
        'nippard-pulldown',
        'shoulder-press',
        'preacher-curls',
        'tricep-pushdowns',
        'standing-calf-raise',
      ],
    },
    {
      id: 'fb-day-b',
      name: 'Full Body B: Deadlift & Incline Torso',
      shortName: 'Full Body B',
      order: 2,
      description: 'Deadlift posterior chain, DB bench, T-bar rowing, lateral raises, and core stabilization.',
      focusMuscles: ['legs', 'back', 'chest', 'shoulders', 'core'],
      recommendedExerciseIds: [
        'deadlift',
        'db-bench-press',
        't-bar-rows',
        'lateral-raise',
        'incline-curls',
        'overhead-tricep',
        'cable-crunches',
      ],
    },
    {
      id: 'fb-day-c',
      name: 'Full Body C: Leg Press & Antagonistic Density',
      shortName: 'Full Body C',
      order: 3,
      description: 'Leg press, hack squats, chest press, dumbbell rows, face pulls, and forearm/grip work.',
      focusMuscles: ['legs', 'chest', 'back', 'shoulders', 'arms'],
      recommendedExerciseIds: [
        'leg-press',
        'hack-squat',
        'chest-press',
        'db-row',
        'pec-deck',
        'face-pulls',
        'hammer-curls',
        'ab-wheel-rollout',
      ],
    },
  ],
};

// 7. CLASSIC 5-DAY BODYBUILDER "BRO SPLIT" (SINGLE MUSCLE FOCUS)
export const BRO_SPLIT_5DAY: WorkoutSplitProgram = {
  id: 'bro-split-5day',
  name: 'Classic 5-Day Bodybuilder Bodypart Split',
  shortName: 'Classic 5-Day',
  category: 'bodybuilding',
  authorOrOrigin: 'Traditional Competitive Bodybuilding Split',
  description:
    'Dedicated single-muscle focus per training day. Allows exhaustive localized volume and complete muscle exhaustion per bodypart with an entire week of recovery before returning.',
  scientificRationale:
    'High per-session density maximizes localized muscle pump, cellular swelling, and metabolic stress for trainees seeking specific muscle group specialization.',
  recommendedFrequency: '5 days per week (e.g. Mon–Fri training, Sat/Sun rest)',
  days: [
    {
      id: 'bro-chest',
      name: 'Day 1: Chest Day',
      shortName: 'Chest',
      order: 1,
      description: 'All angles of pectoral fiber recruitment: Flat, incline, machines, and flyes.',
      focusMuscles: ['chest'],
      recommendedExerciseIds: [
        'bench-press',
        'sm-incline-bench',
        'db-bench-press',
        'chest-press',
        'pec-deck',
        'dips',
      ],
    },
    {
      id: 'bro-back',
      name: 'Day 2: Back Day',
      shortName: 'Back',
      order: 2,
      description: 'V-taper width and erector spinae thickness with pulldowns, rows, and deadlifts.',
      focusMuscles: ['back'],
      recommendedExerciseIds: [
        'deadlift',
        'nippard-pulldown',
        't-bar-rows',
        'db-row',
        'sm-barbell-row',
        'shrugs',
      ],
    },
    {
      id: 'bro-shoulders',
      name: 'Day 3: Shoulder Day',
      shortName: 'Shoulders',
      order: 3,
      description: 'Anterior, lateral, and posterior deltoid 3D capping.',
      focusMuscles: ['shoulders'],
      recommendedExerciseIds: [
        'shoulder-press',
        'lateral-raise',
        'front-raise',
        'reverse-flys',
        'face-pulls',
      ],
    },
    {
      id: 'bro-legs',
      name: 'Day 4: Leg Day',
      shortName: 'Legs',
      order: 4,
      description: 'Squats, hack squats, quad extensions, hamstring curls, and calf raises.',
      focusMuscles: ['legs'],
      recommendedExerciseIds: [
        'squat',
        'hack-squat',
        'leg-press',
        'leg-extension',
        'hammy-curls',
        'rdl',
        'standing-calf-raise',
      ],
    },
    {
      id: 'bro-arms',
      name: 'Day 5: Arms & Core Day',
      shortName: 'Arms & Core',
      order: 5,
      description: 'Bicep peaks, long/lateral tricep heads, and abdominal core stability.',
      focusMuscles: ['arms', 'core'],
      recommendedExerciseIds: [
        'preacher-curls',
        'incline-curls',
        'hammer-curls',
        'tricep-pushdowns',
        'overhead-tricep',
        'cable-crunches',
        'hanging-leg-raise',
      ],
    },
  ],
};

// 8. HOME WORKOUT: BODYWEIGHT & CALISTHENIC HIT (NO EQUIPMENT)
export const HOME_BODYWEIGHT_CIRCUIT: WorkoutSplitProgram = {
  id: 'home-bodyweight-hit',
  name: 'Home Workout: Zero-Equipment Calisthenic HIT',
  shortName: 'Home: No Equipment',
  category: 'hit',
  authorOrOrigin: 'Famous Minimalist HIT Calisthenics Routine',
  description:
    'High-tension calisthenic routine leveraging mechanical drop sets, strict 4-second eccentrics, and deep biomechanical angles to trigger failure with zero weights.',
  scientificRationale:
    'Motor unit recruitment is governed by Henneman size principle: slow tempo and mechanical leverage changes recruit high-threshold Type IIx fibers equally without requiring gym machinery.',
  recommendedFrequency: '2–3 sessions per week (minimum 48h–72h recovery between full sessions)',
  days: [
    {
      id: 'home-calisthenics-full',
      name: 'Full Body High-Tension Calisthenics',
      shortName: 'Full Calisthenics',
      order: 1,
      description: 'Push-up variations, inverted/pull-up progressions, sissy squats, and high-tension core.',
      focusMuscles: ['chest', 'back', 'legs', 'arms', 'core'],
      recommendedExerciseIds: [
        'weighted-push-ups',
        'dips',
        'pull-ups',
        'chin-ups',
        'sissy-squat',
        'nordic-curl',
        'hanging-leg-raise',
        'dragon-flags',
      ],
    },
  ],
};

// 9. HOME WORKOUT: SINGLE DUMBBELL TITAN (MINIMAL EQUIPMENT)
export const HOME_SINGLE_DUMBBELL_CIRCUIT: WorkoutSplitProgram = {
  id: 'home-single-dumbbell-titan',
  name: 'Home Workout: Single-Dumbbell Titan',
  shortName: 'Home: 1 Dumbbell Only',
  category: 'hypertrophy',
  authorOrOrigin: 'Unilateral Mechanical Overload Protocol',
  description:
    'Designed for trainees with exactly one dumbbell at home. Combines unilateral biomechanics, goblet positioning, and deficit single-leg loading to achieve maximal stimulus.',
  scientificRationale:
    'Unilateral single-dumbbell training increases neural drive via bilateral deficit circumvention, engages deep core stabilizers, and delivers full-range mechanical tension.',
  recommendedFrequency: '2–3 sessions per week with 72h recovery between sessions',
  days: [
    {
      id: 'home-single-db-full',
      name: 'Single Dumbbell Full-Body Overload',
      shortName: '1-DB Full Body',
      order: 1,
      description: 'Unilateral floor press, single-arm DB rows, goblet squats, single-leg RDLs, and overhead extensions.',
      focusMuscles: ['legs', 'chest', 'back', 'shoulders', 'arms'],
      recommendedExerciseIds: [
        'goblet-squat',
        'sm-bulgarian-split-squats',
        'deficit-rdl',
        'db-row',
        'floor-press',
        'seated-db-shoulder-press',
        'arnold-press',
        'hammer-curls',
        'overhead-tricep',
      ],
    },
  ],
};

/**
 * Array of all built-in preset splits
 */
export const PRESET_WORKOUT_SPLITS: WorkoutSplitProgram[] = [
  DEFAULT_HEAVY_DUTY_SPLIT,
  PPL_SPLIT,
  UPPER_LOWER_SPLIT,
  DORIAN_YATES_BLOOD_AND_GUTS,
  ARNOLD_GOLDEN_ERA,
  FULL_BODY_HIT,
  BRO_SPLIT_5DAY,
  HOME_BODYWEIGHT_CIRCUIT,
  HOME_SINGLE_DUMBBELL_CIRCUIT,
];

/**
 * Retrieve all splits including user-created custom splits
 */
export function getAllSplitPrograms(customSplits: WorkoutSplitProgram[] = []): WorkoutSplitProgram[] {
  return [...PRESET_WORKOUT_SPLITS, ...customSplits];
}

/**
 * Find a split program by its ID (falls back to DEFAULT_HEAVY_DUTY_SPLIT)
 */
export function getSplitProgramById(
  splitId?: string,
  customSplits: WorkoutSplitProgram[] = []
): WorkoutSplitProgram {
  if (!splitId) return DEFAULT_HEAVY_DUTY_SPLIT;
  const all = getAllSplitPrograms(customSplits);
  return all.find((s) => s.id === splitId) || DEFAULT_HEAVY_DUTY_SPLIT;
}

/**
 * Get active split day for a given cycle index
 */
export function getActiveSplitDay(
  program: WorkoutSplitProgram,
  cycleIndex: number
): SplitDayDefinition {
  if (!program.days || program.days.length === 0) {
    return DEFAULT_HEAVY_DUTY_SPLIT.days[0];
  }
  const safeIndex = Math.abs(cycleIndex) % program.days.length;
  return program.days[safeIndex];
}
