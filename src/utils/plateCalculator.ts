import { WeightUnit, CustomPlateSpec } from '../types';

export interface PlateSpec {
  id?: string;
  weight: number;
  color: string;
  diameterPercent: number; // For visual rendering height
  label: string;
  enabled?: boolean;
}

export const DEFAULT_METRIC_PLATES: CustomPlateSpec[] = [
  { id: 'm-25', weight: 25, color: '#dc2626', diameterPercent: 100, label: '25kg', enabled: true },
  { id: 'm-20', weight: 20, color: '#2563eb', diameterPercent: 100, label: '20kg', enabled: true },
  { id: 'm-15', weight: 15, color: '#eab308', diameterPercent: 88, label: '15kg', enabled: true },
  { id: 'm-10', weight: 10, color: '#16a34a', diameterPercent: 75, label: '10kg', enabled: true },
  { id: 'm-5', weight: 5, color: '#f8fafc', diameterPercent: 55, label: '5kg', enabled: true },
  { id: 'm-2.5', weight: 2.5, color: '#475569', diameterPercent: 45, label: '2.5kg', enabled: true },
  { id: 'm-1.25', weight: 1.25, color: '#94a3b8', diameterPercent: 35, label: '1.25kg', enabled: true },
  { id: 'm-0.5', weight: 0.5, color: '#f59e0b', diameterPercent: 28, label: '0.5kg', enabled: false }, // micro-plate
];

export const DEFAULT_IMPERIAL_PLATES: CustomPlateSpec[] = [
  { id: 'i-55', weight: 55, color: '#dc2626', diameterPercent: 100, label: '55lb', enabled: false },
  { id: 'i-45', weight: 45, color: '#2563eb', diameterPercent: 100, label: '45lb', enabled: true },
  { id: 'i-35', weight: 35, color: '#eab308', diameterPercent: 88, label: '35lb', enabled: true },
  { id: 'i-25', weight: 25, color: '#16a34a', diameterPercent: 75, label: '25lb', enabled: true },
  { id: 'i-10', weight: 10, color: '#f8fafc', diameterPercent: 55, label: '10lb', enabled: true },
  { id: 'i-5', weight: 5, color: '#475569', diameterPercent: 45, label: '5lb', enabled: true },
  { id: 'i-2.5', weight: 2.5, color: '#94a3b8', diameterPercent: 35, label: '2.5lb', enabled: true },
  { id: 'i-1.25', weight: 1.25, color: '#f59e0b', diameterPercent: 28, label: '1.25lb', enabled: false },
];

export const METRIC_PLATES = DEFAULT_METRIC_PLATES;
export const IMPERIAL_PLATES = DEFAULT_IMPERIAL_PLATES;

const STORAGE_KEY_PLATES_METRIC = 'heavyduty_custom_plates_metric_v2';
const STORAGE_KEY_PLATES_IMPERIAL = 'heavyduty_custom_plates_imperial_v2';

export function getStoredPlates(unit: WeightUnit): CustomPlateSpec[] {
  try {
    const key = unit === 'kg' ? STORAGE_KEY_PLATES_METRIC : STORAGE_KEY_PLATES_IMPERIAL;
    const raw = localStorage.getItem(key);
    if (!raw) {
      return unit === 'kg' ? DEFAULT_METRIC_PLATES : DEFAULT_IMPERIAL_PLATES;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return unit === 'kg' ? DEFAULT_METRIC_PLATES : DEFAULT_IMPERIAL_PLATES;
  } catch {
    return unit === 'kg' ? DEFAULT_METRIC_PLATES : DEFAULT_IMPERIAL_PLATES;
  }
}

export function saveStoredPlates(unit: WeightUnit, plates: CustomPlateSpec[]): void {
  try {
    const key = unit === 'kg' ? STORAGE_KEY_PLATES_METRIC : STORAGE_KEY_PLATES_IMPERIAL;
    localStorage.setItem(key, JSON.stringify(plates));
  } catch (err) {
    console.error('Failed to save custom plates to localStorage', err);
  }
}

export function resetStoredPlates(unit: WeightUnit): CustomPlateSpec[] {
  const defaults = unit === 'kg' ? DEFAULT_METRIC_PLATES : DEFAULT_IMPERIAL_PLATES;
  saveStoredPlates(unit, defaults);
  return defaults;
}

export interface PlateCalculationResult {
  targetWeight: number;
  barWeight: number;
  unit: WeightUnit;
  platesPerSide: Array<{ plate: CustomPlateSpec; count: number }>;
  actualTotalWeight: number;
  remainder: number;
}

/**
 * Calculates optimal plate combinations per side of barbell
 * taking into account custom plate sizes, custom masses, and user inventory.
 */
export function calculateBarbellPlates(
  targetWeight: number,
  unit: WeightUnit,
  barWeight?: number,
  customPlates?: CustomPlateSpec[]
): PlateCalculationResult {
  const defaultBar = unit === 'kg' ? 20 : 45;
  const bar = barWeight ?? defaultBar;

  if (targetWeight <= bar) {
    return {
      targetWeight,
      barWeight: bar,
      unit,
      platesPerSide: [],
      actualTotalWeight: bar,
      remainder: 0,
    };
  }

  let sideWeightNeeded = (targetWeight - bar) / 2;
  const rawPlates = customPlates && customPlates.length > 0
    ? customPlates
    : getStoredPlates(unit);

  // Filter to enabled plates only and sort descending by mass/weight
  const activePlates = rawPlates
    .filter((p) => p.enabled !== false && p.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  const platesPerSide: Array<{ plate: CustomPlateSpec; count: number }> = [];

  for (const plate of activePlates) {
    if (sideWeightNeeded >= plate.weight) {
      const count = Math.floor(sideWeightNeeded / plate.weight);
      if (count > 0) {
        platesPerSide.push({ plate, count });
        sideWeightNeeded -= count * plate.weight;
        // Clean floating point rounding
        sideWeightNeeded = Math.round(sideWeightNeeded * 1000) / 1000;
      }
    }
  }

  const loadedSideWeight = platesPerSide.reduce(
    (sum, item) => sum + item.plate.weight * item.count,
    0
  );
  const actualTotalWeight = Math.round((bar + loadedSideWeight * 2) * 100) / 100;
  const remainder = Math.round((targetWeight - actualTotalWeight) * 100) / 100;

  return {
    targetWeight,
    barWeight: bar,
    unit,
    platesPerSide,
    actualTotalWeight,
    remainder,
  };
}
