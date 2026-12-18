// Scientific 1RM Estimation Models & Powerlifting Strength Standards

export interface OneRepMaxFormulas {
  epley: number;
  brzycki: number;
  lander: number;
  lombardi: number;
  mayhew: number;
  oconner: number;
  wathan: number;
  average: number;
}

export function calculateAll1RMFormulas(weight: number, reps: number): OneRepMaxFormulas {
  if (reps <= 1) {
    return {
      epley: weight,
      brzycki: weight,
      lander: weight,
      lombardi: weight,
      mayhew: weight,
      oconner: weight,
      wathan: weight,
      average: weight,
    };
  }

  // 1. Epley: W * (1 + R / 30)
  const epley = weight * (1 + reps / 30);

  // 2. Brzycki: W * (36 / (37 - R))  (capped at 36 reps)
  const brzycki = reps < 37 ? weight * (36 / (37 - reps)) : epley;

  // 3. Lander: (100 * W) / (101.3 - 2.67123 * R)
  const lander = (100 * weight) / (101.3 - 2.67123 * reps);

  // 4. Lombardi: W * R^0.10
  const lombardi = weight * Math.pow(reps, 0.1);

  // 5. Mayhew et al.: (100 * W) / (52.2 + 41.9 * e^(-0.055 * R))
  const mayhew = (100 * weight) / (52.2 + 41.9 * Math.exp(-0.055 * reps));

  // 6. O'Conner et al.: W * (1 + 0.025 * R)
  const oconner = weight * (1 + 0.025 * reps);

  // 7. Wathan: (100 * W) / (48.8 + 53.8 * e^(-0.075 * R))
  const wathan = (100 * weight) / (48.8 + 53.8 * Math.exp(-0.075 * reps));

  const valid = [epley, brzycki, lander, lombardi, mayhew, oconner, wathan].filter(
    (v) => !isNaN(v) && isFinite(v) && v > 0
  );
  const average = valid.reduce((a, b) => a + b, 0) / (valid.length || 1);

  const round = (val: number) => Math.round(val * 10) / 10;

  return {
    epley: round(epley),
    brzycki: round(brzycki),
    lander: round(lander),
    lombardi: round(lombardi),
    mayhew: round(mayhew),
    oconner: round(oconner),
    wathan: round(wathan),
    average: round(average),
  };
}

export type StrengthTier = 'Untrained' | 'Novice' | 'Intermediate' | 'Advanced' | 'Elite';

export interface StrengthStandardTier {
  tier: StrengthTier;
  benchRatio: number;
  squatRatio: number;
  deadliftRatio: number;
  description: string;
  badgeColor: string;
}

export const STRENGTH_TIERS: StrengthStandardTier[] = [
  {
    tier: 'Untrained',
    benchRatio: 0.6,
    squatRatio: 0.8,
    deadliftRatio: 1.0,
    description: 'Expected strength level for an untrained healthy adult without regular resistance training.',
    badgeColor: '#71717a',
  },
  {
    tier: 'Novice',
    benchRatio: 1.0,
    squatRatio: 1.25,
    deadliftRatio: 1.5,
    description: 'Consistent training for several months with linear progression.',
    badgeColor: '#3b82f6',
  },
  {
    tier: 'Intermediate',
    benchRatio: 1.25,
    squatRatio: 1.6,
    deadliftRatio: 2.0,
    description: 'Several years of dedicated training; typical strong gym-goer threshold.',
    badgeColor: '#10b981',
  },
  {
    tier: 'Advanced',
    benchRatio: 1.6,
    squatRatio: 2.1,
    deadliftRatio: 2.5,
    description: 'Exceptional strength built through multi-year progressive overload discipline.',
    badgeColor: '#f59e0b',
  },
  {
    tier: 'Elite',
    benchRatio: 2.0,
    squatRatio: 2.6,
    deadliftRatio: 3.1,
    description: 'Competitive powerlifter caliber; top 1% of all resistance trainees.',
    badgeColor: '#ef4444',
  },
];

export function evaluateStrengthTier(
  lift1RM: number,
  bodyweight: number,
  liftType: 'bench' | 'squat' | 'deadlift'
): { tier: StrengthTier; ratio: number; nextTarget: number; isConfigured: boolean } {
  if (!lift1RM || lift1RM <= 0 || !bodyweight || bodyweight <= 0) {
    return {
      tier: 'Untrained',
      ratio: 0,
      nextTarget: 0,
      isConfigured: false,
    };
  }

  const bw = Math.max(30, bodyweight);
  const ratio = Math.round((lift1RM / bw) * 100) / 100;

  for (let i = STRENGTH_TIERS.length - 1; i >= 0; i--) {
    const st = STRENGTH_TIERS[i];
    const threshold =
      liftType === 'bench'
        ? st.benchRatio
        : liftType === 'squat'
        ? st.squatRatio
        : st.deadliftRatio;

    if (ratio >= threshold) {
      const nextTier = STRENGTH_TIERS[Math.min(STRENGTH_TIERS.length - 1, i + 1)];
      const nextThreshold =
        liftType === 'bench'
          ? nextTier.benchRatio
          : liftType === 'squat'
          ? nextTier.squatRatio
          : nextTier.deadliftRatio;

      return {
        tier: st.tier,
        ratio,
        nextTarget: Math.round(nextThreshold * bw),
        isConfigured: true,
      };
    }
  }

  return {
    tier: 'Untrained',
    ratio,
    nextTarget: Math.round(STRENGTH_TIERS[1][`${liftType}Ratio`] * bw),
    isConfigured: true,
  };
}
