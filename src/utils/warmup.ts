import { WeightUnit } from '../types';

export interface WarmupSetSpec {
  setNumber: number;
  percentage: number;
  weight: number;
  reps: number;
  cadence: string;
  purpose: string;
}

export function generateHITWarmupSets(
  targetWorkingWeight: number,
  unit: WeightUnit,
  isDumbbell = false
): WarmupSetSpec[] {
  if (targetWorkingWeight <= (unit === 'kg' ? 20 : 45)) {
    // If target weight is minimal, only 1 light prep set needed
    return [
      {
        setNumber: 1,
        percentage: 50,
        weight: Math.round(targetWorkingWeight * 0.5 * 2) / 2,
        reps: 5,
        cadence: '4-0-2-0',
        purpose: 'Joint lubrication & groove pattern',
      },
    ];
  }

  const roundWeight = (raw: number) => {
    if (isDumbbell) {
      return Math.max(2, Math.round(raw * 2) / 2);
    }
    return Math.max(unit === 'kg' ? 10 : 25, Math.round(raw / 2.5) * 2.5);
  };

  return [
    {
      setNumber: 1,
      percentage: 50,
      weight: roundWeight(targetWorkingWeight * 0.5),
      reps: 5,
      cadence: '4-0-2-0',
      purpose: 'Joint lubrication & groove motor pattern (zero fatigue)',
    },
    {
      setNumber: 2,
      percentage: 70,
      weight: roundWeight(targetWorkingWeight * 0.7),
      reps: 3,
      cadence: '4-0-2-0',
      purpose: 'Motor unit recruitment & stability prep',
    },
    {
      setNumber: 3,
      percentage: 85,
      weight: roundWeight(targetWorkingWeight * 0.85),
      reps: 1,
      cadence: '4-0-2-0',
      purpose: 'Neural potentiation (acclimate hands/CNS to load)',
    },
  ];
}
