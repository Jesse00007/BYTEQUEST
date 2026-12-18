import { WeightUnit } from '../types';

/**
 * Exact international avoirdupois conversion factor:
 * 1 kg = 2.20462262185 lbs
 */
export const KG_TO_LBS = 2.20462262185;

/**
 * Converts canonical stored kilograms into the user's preferred display unit.
 * - lbs: rounded to 1 decimal place (e.g. 80 kg -> 176.4 lbs)
 * - kg: rounded to 2 decimal places (preserving fractional entries like 81.65 kg)
 */
export function kgToDisplayWeight(weightKg: number, unit: WeightUnit): number {
  if (!Number.isFinite(weightKg)) return 0;
  if (unit === 'lbs') {
    return Math.round(weightKg * KG_TO_LBS * 10) / 10;
  }
  return Math.round(weightKg * 100) / 100;
}

/**
 * Converts an entered bodyweight value in the user's selected unit back to canonical kilograms.
 * - lbs: divided by KG_TO_LBS, rounded to 2 decimal places (e.g. 180 lbs -> 81.65 kg)
 * - kg: rounded to 2 decimal places
 */
export function displayWeightToKg(displayWeight: number, unit: WeightUnit): number {
  if (!Number.isFinite(displayWeight)) return 0;
  if (unit === 'lbs') {
    return Math.round((displayWeight / KG_TO_LBS) * 100) / 100;
  }
  return Math.round(displayWeight * 100) / 100;
}

/**
 * Formats a canonical kilogram bodyweight value in the active unit for UI display.
 */
export function formatDisplayWeight(weightKg: number, unit: WeightUnit): string {
  return `${kgToDisplayWeight(weightKg, unit)} ${unit}`;
}

/**
 * Plausible human bodyweight validation bounds per display unit.
 */
export function getBodyweightBounds(unit: WeightUnit): { min: number; max: number } {
  return unit === 'lbs' ? { min: 45, max: 880 } : { min: 20, max: 400 };
}
