import { HITTechniqueType } from '../types';

export interface HITTechniqueMeta {
  id: HITTechniqueType;
  name: string;
  subtitle: string;
  mentzerPrinciple: string;
  scientificMechanism: string;
  protocolGuide: string[];
  safeExerciseCategories: string[];
  hazardousMovements: string[];
  safetyWarning: string;
  parametersToTrack: string[];
}

export const HIT_TECHNIQUES_LIBRARY: HITTechniqueMeta[] = [
  {
    id: 'rest-pause',
    name: 'Rest-Pause Protocol',
    subtitle: 'Intra-Set Phosphocreatine Resynthesis',
    mentzerPrinciple: 'Allows maximum load execution beyond initial momentary failure by utilizing the body\'s 10-15 second ATP/CP replenishment window without systemic cardiovascular exhaustion.',
    scientificMechanism: 'Muscular momentary failure is primarily driven by local metabolic fatigue and calcium ion dissociation. Pausing for 10-15 seconds permits partial phosphocreatine (PCr) re-synthesis, allowing additional 1-3 maximal high-threshold motor unit recruitment reps.',
    protocolGuide: [
      'Perform working set to absolute momentary positive failure (usually 6-8 reps).',
      'Rerack or set down weight immediately and rest for exactly 10 to 15 seconds with deep diaphragmatic breaths.',
      'Re-engage the identical load and perform as many strict repetitions as possible (typically 1 to 3 reps) to secondary failure.',
      'Optional: Single second rest of 15 seconds for a final 1-rep push. Never exceed 2 rest-pause micro-intervals.',
    ],
    safeExerciseCategories: [
      'Machine Chest Press',
      'Smith Incline Press',
      'Leg Press',
      'Hack Squat',
      'Seated Cable Rows',
      'Machine Shoulder Press',
      'Pec Deck / Chest Fly',
      'Preacher Curls',
    ],
    hazardousMovements: [
      'Heavy Barbell Back Squat (extreme spinal fatigue during re-racks)',
      'Conventional Barbell Deadlift (lumbar shear upon rapid re-engagement)',
    ],
    safetyWarning: 'Best executed on machines and Smith machines with built-in safety catches. Avoid on free-weight squats where fatigue could collapse lower back posture.',
    parametersToTrack: ['Initial Reps', 'Rest Interval (seconds)', 'Subsequent Reps', 'Total Repetitions Accumulation'],
  },
  {
    id: 'pre-exhaustion',
    name: 'Pre-Exhaustion Compound Pairing',
    subtitle: 'Isolation Prime-Mover Fatigue Before Compound Overload',
    mentzerPrinciple: 'In standard compound exercises, smaller synergistic muscles (e.g. triceps in bench press, or forearms in pulldowns) fail before the prime mover is fully taxed. Isolating the target muscle first eliminates the weak synergistic link.',
    scientificMechanism: 'By fatiguing the target muscle (e.g. pectoralis major on Pec Deck) to failure immediately prior to a compound movement (e.g. Machine Chest Press), the prime mover becomes the true failure bottleneck rather than the smaller synergistic assisting muscles.',
    protocolGuide: [
      'Step 1: Take an isolation exercise (e.g. Pec Deck, Dumbbell Fly, Leg Extension, Cable Pullover) to 100% momentary muscular failure.',
      'Step 2: Transition within 5 to 30 seconds maximum with zero lingering delay to the paired compound exercise (e.g. Machine Press, Hack Squat, Pulldown).',
      'Step 3: Drive the compound movement to complete momentary failure.',
    ],
    safeExerciseCategories: [
      'Chest: Pec Deck Fly → Machine Chest Press or Incline Press',
      'Quads: Leg Extension → Leg Press or Hack Squat',
      'Lats: Cable Straight-Arm Pullover → Lat Pulldown or Row',
      'Delts: Dumbbell / Cable Lateral Raise → Overhead Machine Press',
      'Hamstrings: Lying Leg Curl → Stiff-Leg Deadlift or Leg Press',
    ],
    hazardousMovements: [
      'Leg Extension → Heavy Free Barbell Squats (causes dangerous knee collapse if quadriceps are pre-exhausted without safety bars)',
    ],
    safetyWarning: 'Transition time must be brisk (under 30s) before cellular recovery occurs. Always use machines or Smith tracks for the second compound exercise to ensure safety.',
    parametersToTrack: ['Isolation Exercise & Load', 'Compound Exercise & Load', 'Transition Latency (seconds)'],
  },
  {
    id: 'negative-only',
    name: 'Negative Repetitions (Eccentric Overload)',
    subtitle: 'Supramaximal Titin Filament Overload',
    mentzerPrinciple: 'The human muscular system is roughly 30% to 40% stronger eccentrically than concentrically. When you can no longer lift a weight, you still retain substantial lowering reserve to induce maximum muscular hypertrophy.',
    scientificMechanism: 'Eccentric muscle actions produce high mechanical strain per active cross-bridge and engage passive elastic titin filaments, inducing pronounced micro-trauma, mechanical tension, and stretch-mediated signaling pathways.',
    protocolGuide: [
      'Option A (Partner-Assisted): Partner provides substantial assistance on the upward concentric stroke; trainee lowers the load completely unassisted over 4-6 seconds.',
      'Option B (Unilateral Self-Assisted Machine): Use two limbs to lift concentric weight, lower unassisted with a single limb over a 5-second negative.',
      'Option C (Post-Failure Negatives): Upon positive failure at rep 8, utilize a partner for 2 additional negative-only descents.',
    ],
    safeExerciseCategories: [
      'Machine Leg Extension (lift with 2 legs, lower with 1)',
      'Preacher Machine Curl',
      'Tricep Pushdown / Dip Machine',
      'Smith Machine Bench Press (with trusted spotter / hooks)',
      'Leg Press (unilateral eccentric)',
      'Chest-Supported Row Machine',
    ],
    hazardousMovements: [
      'Free Barbell Flat Bench Press without spotter (Lethal guillotine risk)',
      'Free Barbell Back Squat (Catastrophic spine/knee collapse risk without safety pins)',
      'Overhead Barbell Military Press',
    ],
    safetyWarning: 'CRITICAL WARNING: Unsupervised negatives on free barbells are strictly prohibited. Heavy negatives generate intense delayed onset muscle soreness (DOMS) and require extended CNS recovery (6-8 days).',
    parametersToTrack: ['Eccentric Duration (seconds)', 'Assistance Type (Machine / Partner)', 'Number of Negative Reps'],
  },
  {
    id: 'static-hold',
    name: 'Static Holds & Infimetric Contraction',
    subtitle: 'Isometric Mechanical Tension at Momentary Fatigue',
    mentzerPrinciple: 'Holding a weight immovably at the point of maximum contraction locks all available motor units into continuous firing until absolute mechanical depletion is achieved.',
    scientificMechanism: 'Sustained isometric contraction at the contracted or mid-range position elevates intramuscular pressure, creates local hypoxia, and exhausts slow- and fast-twitch motor units without joint shearing from movement oscillation.',
    protocolGuide: [
      'Upon reaching the final repetition of a working set, hold the load completely motionless for 10 to 20 seconds.',
      'Selected Position: Contracted peak (e.g. top of leg extension) or strongest mid-range leverage point.',
      'Resist downward movement until the weight inevitably overcomes your hold, then fight the descending negative.',
    ],
    safeExerciseCategories: [
      'Leg Extension (at 10° shy of full lockout)',
      'Hamstring Curl (at 90° knee angle)',
      'Pec Deck (at touch convergence in front of chest)',
      'Cable Lateral Raise (at horizontal shoulder level)',
      'Machine Calf Raise (at peak plantarflexion)',
      'Preacher Curl (at 90° elbow flexion)',
    ],
    hazardousMovements: [
      'Free Barbell Bench Press at bottom chest contact (severe anterior shoulder capsule impingement)',
      'Heavy Conventional Deadlift lock at knees (lumbar disc shear under prolonged isometric hold)',
    ],
    safetyWarning: 'Hold with steady breathing (do not hold breath for 15+ seconds to avoid dangerous blood pressure spikes or lightheadedness).',
    parametersToTrack: ['Hold Duration (seconds)', 'Hold Position (Contracted / Mid-Range / Lengthened)'],
  },
  {
    id: 'forced-reps',
    name: 'Forced Repetitions',
    subtitle: 'Partner-Assisted Extension Beyond Failure',
    mentzerPrinciple: 'Forced repetitions should not be a joint wrestling match. A partner should supply only the fractional assistance necessary to allow the bar to continue moving through the sticking point.',
    scientificMechanism: 'Extends mechanical tension exposure across high-threshold type IIx muscle fibers when voluntary positive motor unit output drops below the threshold required to overcome gravitational load alone.',
    protocolGuide: [
      'Trainee reaches true momentary muscular failure unassisted (the bar completely stops moving upward).',
      'The spotter/partner applies only minimal upward assistance (1-2 fingertips) just enough to maintain the cadence through the sticking point.',
      'Limit forced repetitions to 1 or 2 reps maximum per exercise. Doing 4-5 forced reps severely damages the central nervous system without corresponding hypertrophy benefit.',
    ],
    safeExerciseCategories: [
      'Machine Chest Press with spotter handle',
      'Smith Incline Press with partner',
      'Preacher EZ-Bar Curl with partner',
      'Dumbbell Shoulder Press with partner assisting at elbows',
      'Lat Pulldown with partner pulling down on bar',
    ],
    hazardousMovements: [
      'Heavy Barbell Squat without commercial power rack safety pins',
      'Barbell Deadlift (partner cannot safely assist deadlifts)',
      'Free Barbell Bench Press with inexperienced spotters',
    ],
    safetyWarning: 'Never attempt forced repetitions alone or without a qualified spotter. Forced reps should be reserved for machine presses and curls where balance cannot be compromised.',
    parametersToTrack: ['Unassisted Reps', 'Forced Reps Count (1-2 max)', 'Partner Involvement Level'],
  },
];
