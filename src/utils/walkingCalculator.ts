import { DailyStepRecord, WalkLogEntry, WalkPaceType, WalkingData } from '../types';
import { getLocalDateKey } from './dateUtils';

export const BASE_PACE_MET: Record<WalkPaceType, { met: number; speedKmh: number; label: string; minPerKm: number }> = {
  leisurely: { met: 2.5, speedKmh: 3.2, label: 'Leisurely / Stroll (3.2 km/h)', minPerKm: 18.7 },
  moderate: { met: 3.3, speedKmh: 4.8, label: 'Moderate Pace (4.8 km/h)', minPerKm: 12.5 },
  brisk: { met: 3.8, speedKmh: 5.6, label: 'Brisk Walk (5.6 km/h)', minPerKm: 10.7 },
  power: { met: 4.8, speedKmh: 6.4, label: 'Power Walk (6.4 km/h)', minPerKm: 9.4 },
  ruck: { met: 5.5, speedKmh: 5.0, label: 'Ruck / Weighted Pack (5.0 km/h)', minPerKm: 12.0 },
};

/**
 * Calculates calories burned for a structured walk using the scientific MET formula:
 * Calories = MET * Total Weight (kg) * (Duration (minutes) / 60)
 */
export function calculateWalkCalories(params: {
  bodyweightKg: number;
  durationMinutes: number;
  paceType: WalkPaceType;
  inclinePercent?: number;
  weightedVestKg?: number;
}): number {
  const base = BASE_PACE_MET[params.paceType] || BASE_PACE_MET.moderate;
  let effectiveMET = base.met;

  // Incline adds ~0.18 MET per 1% grade (treadmill or hill)
  if (params.inclinePercent && params.inclinePercent > 0) {
    effectiveMET += params.inclinePercent * 0.18;
  }

  // Weighted vest adds metabolic cost
  const totalMass = params.bodyweightKg + (params.weightedVestKg || 0);
  if (params.weightedVestKg && params.weightedVestKg > 0) {
    effectiveMET += (params.weightedVestKg / params.bodyweightKg) * 1.2;
  }

  const durationHours = Math.max(0, params.durationMinutes) / 60;
  const burned = effectiveMET * totalMass * durationHours;
  return Math.max(1, Math.round(burned));
}

/**
 * Estimates active calories burned strictly from step count:
 * Distance (km) = Steps * Stride (m) / 1000
 * Net Caloric Cost = Distance (km) * Bodyweight (kg) * 0.55 kcal/kg/km
 */
export function estimateCaloriesFromSteps(steps: number, bodyweightKg: number, strideLengthMeters = 0.76): number {
  if (steps <= 0) return 0;
  const distanceKm = (steps * strideLengthMeters) / 1000;
  const calories = distanceKm * bodyweightKg * 0.55;
  return Math.max(0, Math.round(calories));
}

/**
 * Estimates distance in kilometers from step count
 */
export function estimateDistanceFromSteps(steps: number, strideLengthMeters = 0.76): number {
  if (steps <= 0) return 0;
  const km = (steps * strideLengthMeters) / 1000;
  return Math.round(km * 100) / 100;
}

/**
 * Estimates step count from distance in kilometers
 */
export function estimateStepsFromDistance(distanceKm: number, strideLengthMeters = 0.76): number {
  if (distanceKm <= 0) return 0;
  return Math.round((distanceKm * 1000) / strideLengthMeters);
}

/**
 * Calculate walking streak: consecutive days with >= dailyStepGoal
 */
export function calculateStepStreak(records: Record<string, DailyStepRecord>, dailyGoal: number): {
  currentStreak: number;
  bestStreak: number;
} {
  const today = new Date();
  let currentStreak = 0;
  let bestStreak = 0;
  let tempStreak = 0;

  // Check last 60 days
  for (let i = 0; i < 60; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = getLocalDateKey(d);
    const rec = records[dateStr];

    if (rec && rec.steps >= dailyGoal) {
      tempStreak++;
      if (i === 0 || i === currentStreak) {
        currentStreak++;
      }
    } else {
      if (i === 0) {
        // If today is not yet reached, check if yesterday was
        continue;
      }
      if (tempStreak > bestStreak) bestStreak = tempStreak;
      tempStreak = 0;
      if (i > 1 && currentStreak > 0) {
        // streak ended
        break;
      }
    }
  }

  if (tempStreak > bestStreak) bestStreak = tempStreak;
  if (currentStreak > bestStreak) bestStreak = currentStreak;

  return { currentStreak, bestStreak };
}

/**
 * Get 7-day trend records ending today
 */
export function getPast7DaysRecords(records: Record<string, DailyStepRecord>, defaultGoal = 10000): Array<{
  dateStr: string;
  dayLabel: string;
  steps: number;
  goal: number;
  calories: number;
  distanceKm: number;
}> {
  const result = [];
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = getLocalDateKey(d);
    const rec = records[dateStr];

    result.push({
      dateStr,
      dayLabel: i === 0 ? 'Today' : days[d.getDay()],
      steps: rec?.steps || 0,
      goal: rec?.goal || defaultGoal,
      calories: rec?.caloriesBurned || 0,
      distanceKm: rec?.distanceKm || 0,
    });
  }

  return result;
}

/**
 * Export walks history to CSV
 */
export function exportWalksToCSV(walks: WalkLogEntry[]): void {
  const headers = ['Date', 'Title', 'Duration (min)', 'Steps', 'Distance (km)', 'Calories Burned', 'Pace Type', 'Incline (%)', 'Vest Load (kg)', 'Notes'];
  const rows = [headers.join(',')];

  walks.forEach((w) => {
    rows.push([
      w.date,
      `"${(w.title || 'Walk').replace(/"/g, '""')}"`,
      w.durationMinutes,
      w.steps,
      w.distanceKm,
      w.caloriesBurned,
      w.paceType || 'moderate',
      w.inclinePercent || 0,
      w.weightedVestKg || 0,
      `"${(w.notes || '').replace(/"/g, '""')}"`,
    ].join(','));
  });

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `praxis-fitness-walks-${getLocalDateKey()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
