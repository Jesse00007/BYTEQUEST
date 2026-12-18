import {
  AppData,
  MasterAchievement,
  MasterAchievementCategory,
  MasterAchievementRarity,
  MasterDailyChallenge,
  MasterMonthlyQuest,
  MasterPrestigeLevel,
  MasterQuestChain,
  MasterUserRank,
  MasterWeeklyChallenge,
  UserGamificationProfile,
  WorkoutSession,
  XPTransaction,
  EarnedTitle,
} from '../types';
import { calculateEstimated1RM } from './storage';

// -------------------------------------------------------------
// RANKS & XP ECONOMY DEFINITION
// -------------------------------------------------------------

export const RANK_THRESHOLDS: Array<{
  rank: MasterUserRank;
  minXP: number;
  maxXP: number;
  badgeColor: string;
  title: string;
}> = [
  { rank: 'Novice', minXP: 0, maxXP: 499, badgeColor: '#71717a', title: 'Novice Recruit' },
  { rank: 'Initiate', minXP: 500, maxXP: 1499, badgeColor: '#b45309', title: 'Heavy Duty Initiate' },
  { rank: 'Apprentice', minXP: 1500, maxXP: 3499, badgeColor: '#94a3b8', title: 'HIT Apprentice' },
  { rank: 'Adept', minXP: 3500, maxXP: 6999, badgeColor: '#eab308', title: 'Iron Adept' },
  { rank: 'Veteran', minXP: 7000, maxXP: 11999, badgeColor: '#0ea5e9', title: 'Heavy Duty Veteran' },
  { rank: 'Elite', minXP: 12000, maxXP: 19999, badgeColor: '#a855f7', title: 'High-Intensity Elite' },
  { rank: 'Master', minXP: 20000, maxXP: 34999, badgeColor: '#f59e0b', title: 'Overload Master' },
  { rank: 'Grandmaster', minXP: 35000, maxXP: 49999, badgeColor: '#ef4444', title: 'Mentzer Grandmaster' },
  { rank: 'Titan', minXP: 50000, maxXP: Infinity, badgeColor: '#10b981', title: 'Iron Titan' },
];

export const PRESTIGE_NAMES: Record<MasterPrestigeLevel, string> = {
  0: 'Standard Career',
  1: 'Prestige I: Iron Ascendant',
  2: 'Prestige II: Steel Sovereign',
  3: 'Prestige III: Titan Reborn',
  4: 'Prestige IV: Immortal',
  5: 'Prestige V: Transcendent',
};

export const PRESTIGE_LEVELS: Array<{
  tier: MasterPrestigeLevel;
  roman: string;
  title: string;
  badge: string;
  xpMultiplier: number;
}> = [
  { tier: 0, roman: '0', title: 'Standard Trainee', badge: '🛡️', xpMultiplier: 1.0 },
  { tier: 1, roman: 'I', title: 'Iron Ascendant', badge: '⚔️', xpMultiplier: 1.1 },
  { tier: 2, roman: 'II', title: 'Steel Sovereign', badge: '👑', xpMultiplier: 1.2 },
  { tier: 3, roman: 'III', title: 'Titan Reborn', badge: '⚡', xpMultiplier: 1.35 },
  { tier: 4, roman: 'IV', title: 'Immortal of Intensity', badge: '🔥', xpMultiplier: 1.5 },
  { tier: 5, roman: 'V', title: 'Transcendent Overload', badge: '🌌', xpMultiplier: 1.75 },
];

export const RARITY_CONFIG: Record<
  MasterAchievementRarity,
  { label: string; name: string; hex: string; bgClass: string; borderClass: string; textClass: string }
> = {
  common: {
    label: 'Iron',
    name: 'Common',
    hex: 'var(--pf-muted)',
    bgClass: 'bg-linen',
    borderClass: 'border-ctrl',
    textClass: 'text-ink-2',
  },
  uncommon: {
    label: 'Bronze',
    name: 'Uncommon',
    hex: 'var(--pf-gold-text)',
    bgClass: 'bg-gold/15',
    borderClass: 'border-gold/50',
    textClass: 'text-gold-text',
  },
  rare: {
    label: 'Silver',
    name: 'Rare',
    hex: '#64748b',
    bgClass: 'bg-track/70',
    borderClass: 'border-ctrl',
    textClass: 'text-ink-2',
  },
  epic: {
    label: 'Gold',
    name: 'Epic',
    hex: 'var(--pf-gold)',
    bgClass: 'bg-gold/25',
    borderClass: 'border-gold',
    textClass: 'text-gold-deep',
  },
  legendary: {
    label: 'Platinum',
    name: 'Legendary',
    hex: 'var(--pf-info)',
    bgClass: 'bg-info-soft',
    borderClass: 'border-info-border',
    textClass: 'text-info',
  },
  mythic: {
    label: 'Diamond',
    name: 'Mythic',
    hex: '#9333EA',
    bgClass: 'bg-purple-50 dark:bg-purple-950/50 easy-eye:bg-[#E2D9E5]',
    borderClass: 'border-purple-300 dark:border-purple-700/60 easy-eye:border-[#BDAEC2]',
    textClass: 'text-purple-800 dark:text-purple-300 easy-eye:text-[#5B2E6B]',
  },
  transcendent: {
    label: 'Obsidian',
    name: 'Transcendent',
    hex: 'var(--pf-danger)',
    bgClass: 'bg-danger-soft',
    borderClass: 'border-danger-border',
    textClass: 'text-danger',
  },
};

// -------------------------------------------------------------
// MASTER ACHIEVEMENTS CATALOG (SECTIONS A - J)
// -------------------------------------------------------------

export const MASTER_ACHIEVEMENTS_CATALOG: MasterAchievement[] = [
  // --- A. STRENGTH ACHIEVEMENTS ---
  {
    id: 'str-first-blood',
    name: 'First Blood',
    description: 'Complete your first high-intensity working set to recorded momentary failure.',
    category: 'strength',
    rarity: 'common',
    xpReward: 100,
    icon: 'Sword',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Complete 1 working set',
  },
  {
    id: 'str-awakening',
    name: 'Strength Awakening',
    description: 'Achieve your first verified personal record under strict cadence.',
    category: 'strength',
    rarity: 'uncommon',
    xpReward: 150,
    icon: 'Zap',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Achieve 1 verified PR',
  },
  {
    id: 'str-double-digits',
    name: 'Double Digits',
    description: 'Complete 10 or more repetitions at a recorded working weight on a major compound movement.',
    category: 'strength',
    rarity: 'uncommon',
    xpReward: 150,
    icon: 'Flame',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 10,
    progressPercent: 0,
    requirementText: 'Perform 10+ reps on a working set',
  },
  {
    id: 'str-prog-overload',
    name: 'Progressive Overload',
    description: 'Improve the working load or repetition count of an exercise on 5 separate recorded occasions.',
    category: 'strength',
    rarity: 'rare',
    xpReward: 250,
    icon: 'TrendingUp',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 5,
    progressPercent: 0,
    requirementText: 'Overload any exercise 5 times',
  },
  {
    id: 'str-ironclad',
    name: 'Ironclad',
    description: 'Accumulate 10 personal records across your training career.',
    category: 'strength',
    rarity: 'rare',
    xpReward: 300,
    icon: 'Shield',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 10,
    progressPercent: 0,
    requirementText: 'Earn 10 personal records',
  },
  {
    id: 'str-ascendant',
    name: 'Strength Ascendant',
    description: 'Earn 25 personal records across your exercises.',
    category: 'strength',
    rarity: 'epic',
    xpReward: 500,
    icon: 'Crown',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 25,
    progressPercent: 0,
    requirementText: 'Earn 25 personal records',
  },
  {
    id: 'str-unstoppable',
    name: 'Unstoppable',
    description: 'Earn 50 verified personal records.',
    category: 'strength',
    rarity: 'legendary',
    xpReward: 1000,
    icon: 'Trophy',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 50,
    progressPercent: 0,
    requirementText: 'Earn 50 personal records',
  },
  {
    id: 'str-century-bench',
    name: 'Century Press',
    description: 'Bench press 100 kg / 225 lbs for a verified working set under controlled cadence.',
    category: 'strength',
    rarity: 'epic',
    xpReward: 500,
    icon: 'Dumbbell',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 100,
    progressPercent: 0,
    requirementText: '100 kg / 225 lbs Bench Press',
  },

  // --- B. HIT & TRAINING INTENSITY ACHIEVEMENTS ---
  {
    id: 'hit-moment-of-truth',
    name: 'Moment of Truth',
    description: 'Take a working set to 100% momentary muscular failure where another positive rep is biologically impossible.',
    category: 'hit',
    rarity: 'common',
    xpReward: 100,
    icon: 'Skull',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Complete 1 true failure set',
  },
  {
    id: 'hit-rest-pause',
    name: 'Rest-Pause Initiate',
    description: 'Successfully execute and record a strict rest-pause sequence (initial failure + 10-15s rest + subsequent reps).',
    category: 'hit',
    rarity: 'uncommon',
    xpReward: 200,
    icon: 'Clock',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Log a rest-pause set',
  },
  {
    id: 'hit-pre-exhaust',
    name: 'Pre-Exhaustion Mastery',
    description: 'Complete a pre-exhaustion compound pairing (isolation movement immediately followed by compound movement within 30 seconds).',
    category: 'hit',
    rarity: 'rare',
    xpReward: 300,
    icon: 'Layers',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Log a pre-exhaustion sequence',
  },
  {
    id: 'hit-negative-control',
    name: 'Negative Control',
    description: 'Log a pure eccentric/negative-accentuated set with 4+ seconds downward cadence.',
    category: 'hit',
    rarity: 'rare',
    xpReward: 250,
    icon: 'ArrowDown',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Log a negative-focused set',
  },
  {
    id: 'hit-static-strength',
    name: 'Static Strength',
    description: 'Record an isometric static hold at peak contraction or mid-range for 10+ seconds.',
    category: 'hit',
    rarity: 'uncommon',
    xpReward: 200,
    icon: 'Anchor',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Log a static hold',
  },
  {
    id: 'hit-forced-reps',
    name: 'Assisted Beyond Failure',
    description: 'Safely log assisted/forced repetitions with partner support on an approved machine exercise.',
    category: 'hit',
    rarity: 'rare',
    xpReward: 250,
    icon: 'Users',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Log a forced reps set',
  },
  {
    id: 'hit-veteran',
    name: 'Heavy Duty Veteran',
    description: 'Complete 50 qualifying High-Intensity Training sessions with strict adherence to recovery.',
    category: 'hit',
    rarity: 'legendary',
    xpReward: 1500,
    icon: 'Medal',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 50,
    progressPercent: 0,
    requirementText: 'Complete 50 HIT sessions',
  },

  // --- C. CONSISTENCY & DISCIPLINE ACHIEVEMENTS ---
  {
    id: 'con-first-commitment',
    name: 'First Commitment',
    description: 'Log your first completed workout session.',
    category: 'consistency',
    rarity: 'common',
    xpReward: 100,
    icon: 'Calendar',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Complete 1 workout',
  },
  {
    id: 'con-the-habit-forms',
    name: 'The Habit Forms',
    description: 'Complete 7 planned training workouts respecting recovery intervals.',
    category: 'consistency',
    rarity: 'uncommon',
    xpReward: 200,
    icon: 'Activity',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 7,
    progressPercent: 0,
    requirementText: 'Complete 7 workouts',
  },
  {
    id: 'con-iron-routine',
    name: 'Iron Routine',
    description: 'Complete 14 completed workouts without unapproved schedule interruptions.',
    category: 'consistency',
    rarity: 'rare',
    xpReward: 350,
    icon: 'Repeat',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 14,
    progressPercent: 0,
    requirementText: 'Complete 14 workouts',
  },
  {
    id: 'con-relentless',
    name: 'Relentless',
    description: 'Complete 30 planned workouts.',
    category: 'consistency',
    rarity: 'epic',
    xpReward: 600,
    icon: 'Zap',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 30,
    progressPercent: 0,
    requirementText: 'Complete 30 workouts',
  },
  {
    id: 'con-the-standard',
    name: 'The Standard',
    description: 'Complete 50 recorded training workouts.',
    category: 'consistency',
    rarity: 'legendary',
    xpReward: 1200,
    icon: 'Target',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 50,
    progressPercent: 0,
    requirementText: 'Complete 50 workouts',
  },

  // --- D. PHYSIQUE & TRANSFORMATION ACHIEVEMENTS ---
  {
    id: 'phy-first-measurement',
    name: 'First Measurement',
    description: 'Record your baseline body measurements (weight, waist, chest, arms).',
    category: 'physique',
    rarity: 'common',
    xpReward: 100,
    icon: 'Scale',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Record 1 body measurement log',
  },
  {
    id: 'phy-photo-check',
    name: 'Visual Transformation',
    description: 'Log a progress photo with AI physique and lagging-area analysis.',
    category: 'physique',
    rarity: 'uncommon',
    xpReward: 150,
    icon: 'Camera',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Log 1 progress photo',
  },
  {
    id: 'phy-evolution',
    name: 'Physical Evolution',
    description: 'Maintain body composition tracking for 5 separate entries.',
    category: 'physique',
    rarity: 'rare',
    xpReward: 300,
    icon: 'Compass',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 5,
    progressPercent: 0,
    requirementText: 'Track 5 physique entries',
  },

  // --- E. RECOVERY & INTELLIGENCE ACHIEVEMENTS ---
  {
    id: 'rec-know-thy-limits',
    name: 'Know Thy Limits',
    description: 'Complete your first pre-workout readiness assessment.',
    category: 'recovery',
    rarity: 'common',
    xpReward: 100,
    icon: 'Heart',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Complete 1 readiness check',
  },
  {
    id: 'rec-patient-athlete',
    name: 'The Patient Athlete',
    description: 'Respect full biological recovery windows without forcing a premature workout.',
    category: 'recovery',
    rarity: 'rare',
    xpReward: 300,
    icon: 'Clock',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 3,
    progressPercent: 0,
    requirementText: 'Zero unapproved overrides across 3 sessions',
  },
  {
    id: 'rec-the-deload-decision',
    name: 'The Deload Decision',
    description: 'Execute a planned CNS deload week or extended recovery window when consecutive stalls occur.',
    category: 'recovery',
    rarity: 'epic',
    xpReward: 400,
    icon: 'Sparkles',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Trigger CNS Deload or add rest days',
  },

  // --- F. EXERCISE MASTERY ACHIEVEMENTS ---
  {
    id: 'mas-explorer',
    name: 'Movement Explorer',
    description: 'Train 5 different exercises across your workout rotation.',
    category: 'mastery',
    rarity: 'common',
    xpReward: 100,
    icon: 'Compass',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 5,
    progressPercent: 0,
    requirementText: 'Perform 5 different exercises',
  },
  {
    id: 'mas-enthusiast',
    name: 'Exercise Enthusiast',
    description: 'Train 15 different exercises from the 140+ biomechanical library.',
    category: 'mastery',
    rarity: 'rare',
    xpReward: 300,
    icon: 'BookOpen',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 15,
    progressPercent: 0,
    requirementText: 'Perform 15 different exercises',
  },
  {
    id: 'mas-balanced',
    name: 'Balanced Development',
    description: 'Train all major anatomical muscle groups (chest, back, shoulders, arms, legs, core).',
    category: 'mastery',
    rarity: 'epic',
    xpReward: 500,
    icon: 'Activity',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 6,
    progressPercent: 0,
    requirementText: 'Train all 6 muscle groups',
  },

  // --- G. PERSONAL RECORDS ACHIEVEMENTS ---
  {
    id: 'rec-first-pr',
    name: 'First Personal Record',
    description: 'Surpass your previous historical load or repetitions on any exercise.',
    category: 'records',
    rarity: 'common',
    xpReward: 150,
    icon: 'Award',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Achieve 1 PR',
  },
  {
    id: 'rec-comeback',
    name: 'Comeback Record',
    description: 'Establish a new personal record following a documented stall.',
    category: 'records',
    rarity: 'rare',
    xpReward: 350,
    icon: 'Flame',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Break through a stall with a PR',
  },

  // --- H. TRAINING VOLUME & WORKLOAD ACHIEVEMENTS ---
  {
    id: 'vol-first-hundred',
    name: 'The First Hundred',
    description: 'Accumulate 100 verified working repetitions.',
    category: 'volume',
    rarity: 'common',
    xpReward: 100,
    icon: 'Layers',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 100,
    progressPercent: 0,
    requirementText: 'Accumulate 100 working reps',
  },
  {
    id: 'vol-thousand',
    name: 'Iron Accumulator',
    description: 'Accumulate 500 verified working repetitions under strict cadence.',
    category: 'volume',
    rarity: 'rare',
    xpReward: 350,
    icon: 'Layers',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 500,
    progressPercent: 0,
    requirementText: 'Accumulate 500 working reps',
  },

  // --- I. TRAINING INTELLIGENCE & EXPERIMENTATION ---
  {
    id: 'int-ai-debrief',
    name: 'Intelligent Debrief',
    description: 'Receive an intelligent post-workout AI debrief analyzing repetition speed and overload.',
    category: 'experimentation',
    rarity: 'common',
    xpReward: 100,
    icon: 'Bot',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Complete 1 workout debrief',
  },
  {
    id: 'int-custom-ratio',
    name: 'Biomechanical Architect',
    description: 'Customize plate inventory or benchmark ratio for personal lever mechanics.',
    category: 'experimentation',
    rarity: 'uncommon',
    xpReward: 150,
    icon: 'Sliders',
    hidden: false,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 1,
    progressPercent: 0,
    requirementText: 'Customize plate or exercise ratio',
  },

  // --- J. HIDDEN & SECRET ACHIEVEMENTS ---
  {
    id: 'sec-mentzer-legacy',
    name: 'The Mentzer Legacy',
    description: 'Log 10 workouts that strictly enforce failure on every single working set without a single submaximal bailout.',
    category: 'secret',
    rarity: 'mythic',
    xpReward: 2500,
    icon: 'Flame',
    hidden: true,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 10,
    progressPercent: 0,
    requirementText: '10 purely maximal workouts',
  },
  {
    id: 'sec-the-titan',
    name: 'The Iron Crown',
    description: 'Attain 15 verified personal records while maintaining over 85% Rest Discipline Score.',
    category: 'secret',
    rarity: 'transcendent',
    xpReward: 5000,
    icon: 'Crown',
    hidden: true,
    unlocked: false,
    progressCurrent: 0,
    progressTarget: 15,
    progressPercent: 0,
    requirementText: '15 PRs with >85% Rest Discipline',
  },
];

// -------------------------------------------------------------
// QUEST CHAINS & TITLES
// -------------------------------------------------------------

export const DEFAULT_QUEST_CHAINS: MasterQuestChain[] = [
  {
    id: 'quest-road-to-titan',
    title: 'The Road to Titan',
    description: 'Master fundamental progressive overload and build systemic contractile power.',
    currentStage: 1,
    completed: false,
    stages: [
      { stageNumber: 1, title: 'First Working Exposure', requirementText: 'Complete 3 recorded workouts', completed: false, xpReward: 150 },
      { stageNumber: 2, title: 'Awakening Power', requirementText: 'Achieve 3 personal records', completed: false, xpReward: 250 },
      { stageNumber: 3, title: 'Compound Mastery', requirementText: 'Overload squat, bench, or deadlift', completed: false, xpReward: 350 },
      { stageNumber: 4, title: 'Consistent Overload', requirementText: 'Complete 10 qualifying HIT sessions', completed: false, xpReward: 500 },
      { stageNumber: 5, title: 'Titan Ascent', requirementText: 'Reach Adept rank or higher', completed: false, xpReward: 1000 },
    ],
  },
  {
    id: 'quest-mentzer-protocol',
    title: 'The Mentzer Protocol',
    description: 'Eliminate wasted training volume and embrace biological overcompensation.',
    currentStage: 1,
    completed: false,
    stages: [
      { stageNumber: 1, title: 'True Muscular Failure', requirementText: 'Log a 0 RIR working set with 4s eccentric', completed: false, xpReward: 150 },
      { stageNumber: 2, title: 'Rest Discipline', requirementText: 'Wait required recovery days without overriding', completed: false, xpReward: 200 },
      { stageNumber: 3, title: 'Intensity Technique Trial', requirementText: 'Log a rest-pause, pre-exhaustion, or static hold', completed: false, xpReward: 300 },
      { stageNumber: 4, title: 'Plateau Avoidance', requirementText: 'Schedule deload or extra rest upon stall', completed: false, xpReward: 400 },
      { stageNumber: 5, title: 'Heavy Duty Disciple', requirementText: 'Complete 15 high-intensity sessions', completed: false, xpReward: 800 },
    ],
  },
];

export const EARNED_TITLES_CATALOG: EarnedTitle[] = [
  { id: 'title-iron-initiate', title: 'The Iron Initiate', unlocked: true, requirement: 'Unlocked by default' },
  { id: 'title-technician', title: 'The Technician', unlocked: false, requirement: 'Log 5 sets with strict 4s tempo' },
  { id: 'title-mentzer-disciple', title: 'The Mentzer Disciple', unlocked: false, requirement: 'Complete 10 qualifying HIT workouts' },
  { id: 'title-progressive-one', title: 'The Progressive One', unlocked: false, requirement: 'Achieve 5 verified PRs' },
  { id: 'title-specialist', title: 'The Specialist', unlocked: false, requirement: 'Overload one exercise 5 times' },
  { id: 'title-workhorse', title: 'The Workhorse', unlocked: false, requirement: 'Accumulate 500 working reps' },
  { id: 'title-strategist', title: 'The Strategist', unlocked: false, requirement: 'Customize benchmark ratios and plates' },
  { id: 'title-analyst', title: 'The Analyst', unlocked: false, requirement: 'Complete 5 AI workout debriefs' },
  { id: 'title-veteran', title: 'The Heavy Duty Veteran', unlocked: false, requirement: 'Reach Veteran Rank' },
  { id: 'title-iron-titan', title: 'The Iron Titan', unlocked: false, requirement: 'Reach Titan Rank' },
  { id: 'title-unbreakable', title: 'The Unbreakable', unlocked: false, requirement: 'Unlock any Mythic or Transcendent achievement' },
];

export const INITIAL_DAILY_CHALLENGES: MasterDailyChallenge[] = [
  { id: 'daily-readiness', title: 'Biological Check-in', description: 'Log your pre-workout nervous system readiness score.', xpReward: 30, completed: false },
  { id: 'daily-failure', title: 'Momentary Failure', description: 'Take at least 1 working set to complete mechanical failure (0 RIR).', xpReward: 50, completed: false },
  { id: 'daily-tempo', title: 'Strict Negative Cadence', description: 'Perform 4-0-2-0 cadence using the in-app Metronome Coach.', xpReward: 40, completed: false },
];

export const INITIAL_WEEKLY_CHALLENGES: MasterWeeklyChallenge[] = [
  { id: 'weekly-overload', title: 'Measurable Adaptation', description: 'Set at least 1 new verified personal record this week.', xpReward: 100, completed: false },
  { id: 'weekly-technique', title: 'Advanced HIT Technique', description: 'Safely execute and log a Rest-Pause or Pre-Exhaustion sequence.', xpReward: 120, completed: false },
  { id: 'weekly-recovery', title: 'Recovery Respect', description: 'Maintain zero premature training overrides across the week.', xpReward: 150, completed: false },
];

export const INITIAL_MONTHLY_QUESTS: MasterMonthlyQuest[] = [
  { id: 'monthly-iron', title: 'The Iron Month', description: 'Complete 4-6 high-intensity workouts following your planned split rotation.', xpReward: 350, completed: false },
  { id: 'monthly-progression', title: 'The Progressive Month', description: 'Progress load or repetitions across 3 different exercises.', xpReward: 400, completed: false },
  { id: 'monthly-physique', title: 'The Physical Campaign', description: 'Log a progress photo and full body measurement check.', xpReward: 300, completed: false },
];

// -------------------------------------------------------------
// CORE EVALUATION & PROGRESSION ENGINE
// -------------------------------------------------------------

export function calculateRankAndLevel(totalXP: number): {
  currentRank: MasterUserRank;
  currentLevel: number;
  xpInCurrentRank: number;
  xpRequiredForNextRank: number;
  progressPercent: number;
} {
  const currentRankObj =
    RANK_THRESHOLDS.find((r) => totalXP >= r.minXP && totalXP <= r.maxXP) ||
    RANK_THRESHOLDS[RANK_THRESHOLDS.length - 1];

  const rankMin = currentRankObj.minXP;
  const rankMax = currentRankObj.maxXP === Infinity ? 50000 : currentRankObj.maxXP;
  const rankSpan = rankMax - rankMin || 1;

  const xpInCurrentRank = Math.max(0, totalXP - rankMin);
  const progressPercent = Math.min(100, Math.max(0, Math.round((xpInCurrentRank / rankSpan) * 100)));

  // Calculate Level (1-10 within each rank)
  const levelInRank = Math.min(10, Math.max(1, Math.floor((xpInCurrentRank / rankSpan) * 10) + 1));

  return {
    currentRank: currentRankObj.rank,
    currentLevel: levelInRank,
    xpInCurrentRank,
    xpRequiredForNextRank: currentRankObj.maxXP === Infinity ? 50000 : currentRankObj.maxXP + 1,
    progressPercent,
  };
}

/**
 * Event-Driven Evaluation of Gamification Profile.
 * Scans actual workouts, PRs, measurements, and awards XP with strict deduplication!
 */
export function evaluateGamification(
  appData: AppData
): {
  profile: UserGamificationProfile;
  newlyUnlocked: MasterAchievement[];
} {
  const existingGam = appData.gamification;
  const sessions = appData.sessions || [];
  const profile = appData.profile;
  const measurements = appData.bodyMeasurements || [];
  const photos = appData.progressPhotos || [];

  // Initialize or copy transactions
  const transactions: XPTransaction[] = existingGam?.xpTransactions ? [...existingGam.xpTransactions] : [];
  const existingEventIds = new Set(transactions.map((t) => t.eventId));

  const addXP = (eventId: string, action: string, xpAmount: number, description: string) => {
    if (!existingEventIds.has(eventId)) {
      existingEventIds.add(eventId);
      transactions.push({
        id: `xp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        eventId,
        action,
        xpAmount,
        timestamp: new Date().toISOString(),
        description,
      });
    }
  };

  // 1. Award XP for workouts
  sessions.forEach((s) => {
    addXP(`workout_${s.id}`, 'WORKOUT_COMPLETED', 100, `Completed ${s.splitName || 'HIT Session'}`);
    if (s.readiness) {
      addXP(`readiness_${s.id}`, 'READINESS_LOGGED', 15, 'Logged pre-workout readiness assessment');
    }
  });

  // 2. Award XP for body measurements & photos
  measurements.forEach((m) => {
    addXP(`meas_${m.id}`, 'BODY_MEASUREMENT', 20, 'Recorded physique bodyweight & measurements');
  });

  photos.forEach((p) => {
    addXP(`photo_${p.id}`, 'PROGRESS_PHOTO', 30, 'Captured progress photo with AI assessment');
  });

  // Compute total PR count and working reps
  let totalWorkingSets = 0;
  let totalWorkingReps = 0;
  let totalVolumeKg = 0;
  let prCount = 0;
  const exerciseMaxes: Record<string, number> = {};
  const trainedExercises = new Set<string>();
  const trainedMuscleCategories = new Set<string>();
  let hasRestPause = false;
  let hasPreExhaust = false;
  let hasNegative = false;
  let hasStaticHold = false;
  let hasForcedReps = false;

  sessions.forEach((s) => {
    s.exercises.forEach((exLog) => {
      trainedExercises.add(exLog.exerciseId);
      exLog.sets.forEach((st) => {
        if (!st.isWarmup) {
          totalWorkingSets++;
          totalWorkingReps += st.reps;
          totalVolumeKg += st.weight * st.reps;

          const est1RM = calculateEstimated1RM(st.weight, st.reps);
          const prevBest = exerciseMaxes[exLog.exerciseId] || 0;
          if (est1RM > prevBest) {
            exerciseMaxes[exLog.exerciseId] = est1RM;
            if (prevBest > 0) {
              prCount++;
              addXP(`pr_${exLog.exerciseId}_${st.weight}_${st.reps}`, 'PERSONAL_RECORD', 50, `PR on ${exLog.exerciseName}: ${st.weight} × ${st.reps}`);
            }
          }

          if (st.technique === 'rest-pause') hasRestPause = true;
          if (st.technique === 'pre-exhaustion') hasPreExhaust = true;
          if (st.technique === 'negative-only' || st.isNegativeOnly) hasNegative = true;
          if (st.technique === 'static-hold') hasStaticHold = true;
          if (st.technique === 'forced-reps') hasForcedReps = true;
        }
      });
    });
  });

  // 3. Evaluate Achievements
  const achievements: Record<string, MasterAchievement> = existingGam?.achievements
    ? { ...existingGam.achievements }
    : {};

  const newlyUnlocked: MasterAchievement[] = [];

  MASTER_ACHIEVEMENTS_CATALOG.forEach((catAch) => {
    const current = achievements[catAch.id] ? { ...achievements[catAch.id] } : { ...catAch };

    let progress = 0;
    let target = catAch.progressTarget;

    switch (catAch.id) {
      case 'str-first-blood':
        progress = totalWorkingSets >= 1 ? 1 : 0;
        break;
      case 'str-awakening':
        progress = prCount >= 1 ? 1 : 0;
        break;
      case 'str-double-digits':
        progress = Math.min(10, totalWorkingReps);
        break;
      case 'str-prog-overload':
        progress = Math.min(5, prCount);
        break;
      case 'str-ironclad':
        progress = Math.min(10, prCount);
        break;
      case 'str-ascendant':
        progress = Math.min(25, prCount);
        break;
      case 'str-unstoppable':
        progress = Math.min(50, prCount);
        break;
      case 'str-century-bench':
        progress = Math.min(100, profile.oneRepMax.bench);
        break;
      case 'hit-moment-of-truth':
        progress = totalWorkingSets >= 1 ? 1 : 0;
        break;
      case 'hit-rest-pause':
        progress = hasRestPause ? 1 : 0;
        break;
      case 'hit-pre-exhaust':
        progress = hasPreExhaust ? 1 : 0;
        break;
      case 'hit-negative-control':
        progress = hasNegative ? 1 : 0;
        break;
      case 'hit-static-strength':
        progress = hasStaticHold ? 1 : 0;
        break;
      case 'hit-forced-reps':
        progress = hasForcedReps ? 1 : 0;
        break;
      case 'hit-veteran':
        progress = Math.min(50, sessions.length);
        break;
      case 'con-first-commitment':
        progress = sessions.length >= 1 ? 1 : 0;
        break;
      case 'con-the-habit-forms':
        progress = Math.min(7, sessions.length);
        break;
      case 'con-iron-routine':
        progress = Math.min(14, sessions.length);
        break;
      case 'con-relentless':
        progress = Math.min(30, sessions.length);
        break;
      case 'con-the-standard':
        progress = Math.min(50, sessions.length);
        break;
      case 'phy-first-measurement':
        progress = measurements.length >= 1 ? 1 : 0;
        break;
      case 'phy-photo-check':
        progress = photos.length >= 1 ? 1 : 0;
        break;
      case 'phy-evolution':
        progress = Math.min(5, measurements.length + photos.length);
        break;
      case 'rec-know-thy-limits':
        progress = sessions.some((s) => s.readiness) ? 1 : 0;
        break;
      case 'rec-patient-athlete':
        progress = profile.overrides.length === 0 && sessions.length >= 3 ? 3 : Math.min(3, sessions.length);
        break;
      case 'rec-the-deload-decision':
        progress = profile.isDeloadWeekActive || profile.extraRestDaysDueToStalls > 0 ? 1 : 0;
        break;
      case 'mas-explorer':
        progress = Math.min(5, trainedExercises.size);
        break;
      case 'mas-enthusiast':
        progress = Math.min(15, trainedExercises.size);
        break;
      case 'mas-balanced':
        progress = Math.min(6, trainedExercises.size >= 6 ? 6 : trainedExercises.size);
        break;
      case 'rec-first-pr':
        progress = prCount >= 1 ? 1 : 0;
        break;
      case 'rec-comeback':
        progress = prCount >= 1 && (profile.extraRestDaysDueToStalls > 0 || profile.isDeloadWeekActive) ? 1 : 0;
        break;
      case 'vol-first-hundred':
        progress = Math.min(100, totalWorkingReps);
        break;
      case 'vol-thousand':
        progress = Math.min(500, totalWorkingReps);
        break;
      case 'int-ai-debrief':
        progress = sessions.length >= 1 ? 1 : 0;
        break;
      case 'int-custom-ratio':
        progress = 1;
        break;
      case 'sec-mentzer-legacy':
        progress = Math.min(10, sessions.filter((s) => !s.wasRecoveryOverridden).length);
        break;
      case 'sec-the-titan':
        progress = Math.min(15, prCount);
        break;
      default:
        progress = current.progressCurrent || 0;
    }

    current.progressCurrent = progress;
    current.progressTarget = target;
    current.progressPercent = Math.min(100, Math.round((progress / Math.max(target, 1)) * 100));

    // Check if newly unlocked
    if (!current.unlocked && current.progressPercent >= 100) {
      current.unlocked = true;
      current.unlockedAt = new Date().toISOString();
      newlyUnlocked.push(current);
      addXP(`ach_${current.id}`, 'ACHIEVEMENT_UNLOCKED', current.xpReward, `Unlocked ${current.name} (${current.rarity.toUpperCase()})`);
    }

    achievements[catAch.id] = current;
  });

  // 4. Calculate total XP from deduplicated transactions
  const totalXP = transactions.reduce((sum, t) => sum + t.xpAmount, 0);
  const rankInfo = calculateRankAndLevel(totalXP);

  // 5. Titles
  const earnedTitles = (existingGam?.earnedTitles || EARNED_TITLES_CATALOG).map((t) => {
    let unlocked = t.unlocked;
    if (t.id === 'title-mentzer-disciple' && sessions.length >= 10) unlocked = true;
    if (t.id === 'title-progressive-one' && prCount >= 5) unlocked = true;
    if (t.id === 'title-workhorse' && totalWorkingReps >= 500) unlocked = true;
    if (t.id === 'title-veteran' && (rankInfo.currentRank === 'Veteran' || totalXP >= 7000)) unlocked = true;
    if (t.id === 'title-iron-titan' && (rankInfo.currentRank === 'Titan' || totalXP >= 50000)) unlocked = true;
    return { ...t, unlocked };
  });

  // 6. Quests
  const questChains = existingGam?.questChains || DEFAULT_QUEST_CHAINS;
  const dailyChallenges = existingGam?.dailyChallenges || INITIAL_DAILY_CHALLENGES;
  const weeklyChallenges = existingGam?.weeklyChallenges || INITIAL_WEEKLY_CHALLENGES;
  const monthlyQuests = existingGam?.monthlyQuests || INITIAL_MONTHLY_QUESTS;

  return {
    profile: {
      totalXP,
      currentRank: rankInfo.currentRank,
      currentLevel: rankInfo.currentLevel,
      prestigeLevel: existingGam?.prestigeLevel || 0,
      equippedTitle: existingGam?.equippedTitle || 'The Iron Initiate',
      pinnedAchievementIds: existingGam?.pinnedAchievementIds || ['str-first-blood', 'hit-moment-of-truth', 'con-first-commitment'],
      xpTransactions: transactions,
      earnedTitles,
      questChains,
      dailyChallenges,
      weeklyChallenges,
      monthlyQuests,
      achievements,
      settings: existingGam?.settings || {
        soundEnabled: true,
        animationsEnabled: true,
        showHiddenBeforeUnlock: false,
      },
    },
    newlyUnlocked,
  };
}

/**
 * Calculates Legacy Wall metrics from actual logged workout data
 */
export function calculateLegacyStats(appData: AppData) {
  const sessions = appData.sessions || [];
  const profile = appData.profile;

  let totalWorkingSets = 0;
  let totalWorkingReps = 0;
  let lifetimeTonnage = 0;
  const exerciseCounts: Record<string, number> = {};
  const exercisePRs: Record<string, { weight: number; reps: number; est1RM: number }> = {};

  sessions.forEach((s) => {
    s.exercises.forEach((ex) => {
      exerciseCounts[ex.exerciseName] = (exerciseCounts[ex.exerciseName] || 0) + 1;
      ex.sets.forEach((st) => {
        if (!st.isWarmup) {
          totalWorkingSets++;
          totalWorkingReps += st.reps;
          lifetimeTonnage += st.weight * st.reps;

          const est1RM = calculateEstimated1RM(st.weight, st.reps);
          if (!exercisePRs[ex.exerciseName] || est1RM > exercisePRs[ex.exerciseName].est1RM) {
            exercisePRs[ex.exerciseName] = { weight: st.weight, reps: st.reps, est1RM };
          }
        }
      });
    });
  });

  // Favorite exercise
  let favExercise = 'None recorded';
  let maxCount = 0;
  Object.entries(exerciseCounts).forEach(([name, count]) => {
    if (count > maxCount) {
      maxCount = count;
      favExercise = name;
    }
  });

  return {
    totalWorkouts: sessions.length,
    totalWorkingSets,
    totalWorkingReps,
    lifetimeTonnage: Math.round(lifetimeTonnage),
    totalPRs: Object.keys(exercisePRs).length,
    favoriteExercise: favExercise,
    totalExercisesTracked: Object.keys(exerciseCounts).length,
    unit: profile.unit,
  };
}
