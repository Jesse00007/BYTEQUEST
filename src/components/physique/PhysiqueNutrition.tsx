import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Plus,
  Scale,
  Flame,
  Activity,
  Camera,
  Upload,
  Utensils,
  Sparkles,
  CheckCircle2,
  X,
  Trash2,
  Edit3,
  RefreshCw,
  Info,
  Calendar,
  Layers,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { NumpadModal } from './NumpadModal';
import { NutritionEntry } from '../../types';
import { compressImageToDataUrl } from '../../utils/imageCompressor';
import { kgToDisplayWeight, displayWeightToKg } from '../../utils/units';
import { postAuthenticatedAi } from '../../utils/aiAuthFetch';
import { getLocalDateKey } from '../../utils/dateUtils';
import { useBackHandler } from '../../utils/backNavigation';

interface ItemizedFoodItem {
  item: string;
  portion: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

interface FoodAnalysisResult {
  foodName: string;
  mealType: string;
  description: string;
  estimatedWeightGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number;
  sugarG?: number;
  micronutrients?: {
    sodiumMg?: number;
    potassiumMg?: number;
    ironMg?: number;
    calciumMg?: number;
    zincMg?: number;
    vitaminCMg?: number;
  };
  cookingMethodAnalysis?: string;
  nutritionNote?: string;
  uncertaintyNote?: string;
  isEstimate?: boolean;
  /** @deprecated Legacy field retained only for display compatibility */
  mentzerNutritionNote?: string;
  itemizedBreakdown?: ItemizedFoodItem[];
}

export const PhysiqueNutrition: React.FC = () => {
  const {
    nutrition,
    updateNutrition,
    nutritionLogs,
    addNutritionEntry,
    deleteNutritionEntry,
    resetNutritionData,
    resetPhysiqueData,
    resetPhysiqueAndMacros,
    bodyweightHistory,
    latestBodyweightKg,
    logBodyweight,
    setActiveTab,
    profile,
    updateProfile,
  } = useFitness();

  const [showResetModal, setShowResetModal] = useState(false);
  const [activeNumpad, setActiveNumpad] = useState<{
    title: string;
    unit: string;
    initialValue: number;
    onSave: (val: number) => void;
  } | null>(null);

  // AI Food Scanner & Manual Entry Modal State
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<'scan' | 'manual'>('scan');
  const [mealPhotoDataUrl, setMealPhotoDataUrl] = useState<string | null>(null);
  const [mealDescription, setMealDescription] = useState<string>('');
  const [mealType, setMealType] = useState<string>('General Meal');
  const [plateDimensions, setPlateDimensions] = useState<string>('');
  const [portionEstimate, setPortionEstimate] = useState<string>('');
  const [cookingOilOrFats, setCookingOilOrFats] = useState<string>('');
  const [isAnalyzingFood, setIsAnalyzingFood] = useState(false);
  const [foodAnalysisError, setFoodAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<FoodAnalysisResult | null>(null);
  const [editableItems, setEditableItems] = useState<ItemizedFoodItem[]>([]);
  const [showNutritionHistory, setShowNutritionHistory] = useState(false);
  const [showBodyweightSection, setShowBodyweightSection] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useBackHandler(showResetModal, () => setShowResetModal(false));
  useBackHandler(isScannerOpen, () => setIsScannerOpen(false));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isScannerOpen) setIsScannerOpen(false);
      else if (showResetModal) setShowResetModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isScannerOpen, showResetModal]);

  const currentWeight =
    latestBodyweightKg !== null ? kgToDisplayWeight(latestBodyweightKg, profile.unit) : null;

  // Macro Halo Math: 4 concentric circles
  const rings = [
    {
      id: 'calories',
      label: 'Calories',
      current: nutrition.calories,
      target: nutrition.caloriesTarget,
      color: 'var(--pf-gold)',
      radius: 88,
      unit: 'kcal',
    },
    {
      id: 'protein',
      label: 'Protein',
      current: nutrition.proteinG,
      target: nutrition.proteinTarget,
      color: 'var(--pf-ok)',
      radius: 72,
      unit: 'g',
    },
    {
      id: 'carbs',
      label: 'Carbs',
      current: nutrition.carbsG,
      target: nutrition.carbsTarget,
      color: 'var(--pf-info)',
      radius: 56,
      unit: 'g',
    },
    {
      id: 'fats',
      label: 'Fats',
      current: nutrition.fatsG,
      target: nutrition.fatsTarget,
      color: 'var(--pf-danger)',
      radius: 40,
      unit: 'g',
    },
  ];

  // Bodyweight Sparkline data points (chronological left-to-right in active unit)
  const sparklinePoints = useMemo(() => {
    if (bodyweightHistory.length < 2) return [];
    const chronological = [...bodyweightHistory].reverse();
    const displayEntries = chronological.map((b) => ({
      date: b.date,
      displayWeight: kgToDisplayWeight(b.weightKg, profile.unit),
    }));
    const weights = displayEntries.map((b) => b.displayWeight);
    const pad = profile.unit === 'lbs' ? 1 : 0.5;
    const min = Math.min(...weights) - pad;
    const max = Math.max(...weights) + pad;
    const range = max - min || 1;

    return displayEntries.map((b, idx) => {
      const x = (idx / (displayEntries.length - 1)) * 300 + 20;
      const y = 90 - ((b.displayWeight - min) / range) * 70;
      return { x, y, weight: b.displayWeight, date: b.date };
    });
  }, [bodyweightHistory, profile.unit]);

  const handleOpenMacroNumpad = (
    macroKey: 'calories' | 'proteinG' | 'carbsG' | 'fatsG',
    title: string,
    unit: string
  ) => {
    setActiveNumpad({
      title,
      unit,
      initialValue: (nutrition[macroKey] ?? 0) as number,
      onSave: (val) => updateNutrition({ [macroKey]: val }),
    });
  };

  const handleOpenWeightNumpad = () => {
    setActiveNumpad({
      title: 'Log Morning Bodyweight',
      unit: profile.unit.toUpperCase(),
      initialValue: currentWeight ?? 0,
      onSave: (enteredVal) => {
        if (enteredVal <= 0) return;
        const canonicalKg = displayWeightToKg(enteredVal, profile.unit);
        logBodyweight(canonicalKg);
        updateProfile({ bodyweightKg: canonicalKg });
      },
    });
  };

  const openScannerModal = (mode: 'scan' | 'manual') => {
    setScannerMode(mode);
    setFoodAnalysisError(null);
    if (mode === 'manual' && editableItems.length === 0) {
      setEditableItems([
        {
          item: '',
          portion: '1 serving',
          calories: 0,
          proteinG: 0,
          carbsG: 0,
          fatG: 0,
        },
      ]);
    }
    setIsScannerOpen(true);
  };

  // Image upload & camera handling
  const handleFoodImageSelect = async (file: File) => {
    try {
      const compressed = await compressImageToDataUrl(file, 900, 0.82);
      setMealPhotoDataUrl(compressed);
      setFoodAnalysisError(null);
    } catch (err) {
      console.error('Image compression error:', err);
    }
  };

  // Call Gemini multimodal food API with explicit HTTP status handling
  const handleAnalyzeFoodWithAI = async () => {
    if (!mealPhotoDataUrl && !mealDescription.trim()) return;
    setIsAnalyzingFood(true);
    setFoodAnalysisError(null);
    setAnalysisResult(null);

    try {
      const payload: Record<string, unknown> = {
        imageDataUrl: mealPhotoDataUrl,
        description: mealDescription,
        mealType: mealType || 'General Meal',
      };
      if (plateDimensions.trim()) payload.plateDimensions = plateDimensions.trim();
      if (cookingOilOrFats.trim()) payload.cookingOilOrFats = cookingOilOrFats.trim();
      if (portionEstimate.trim()) payload.portionEstimate = portionEstimate.trim();

      const result = await postAuthenticatedAi<{ nutrition?: FoodAnalysisResult }>(
        '/api/ai/analyze-food',
        payload
      );

      if (!result.ok || !result.data?.nutrition) {
        setFoodAnalysisError(
          result.error ||
            'Nutrition analysis is temporarily unavailable. You can retry or enter nutritional values manually.'
        );
        return;
      }

      const parsed: FoodAnalysisResult = result.data.nutrition;
      setAnalysisResult(parsed);

      const items: ItemizedFoodItem[] =
        parsed.itemizedBreakdown && parsed.itemizedBreakdown.length > 0
          ? parsed.itemizedBreakdown
          : [
              {
                item: parsed.foodName || 'Analyzed Meal',
                portion: parsed.estimatedWeightGrams ? `${parsed.estimatedWeightGrams}g` : '1 portion',
                calories: Number(parsed.calories) || 0,
                proteinG: Number(parsed.proteinG) || 0,
                carbsG: Number(parsed.carbsG) || 0,
                fatG: Number(parsed.fatG) || 0,
              },
            ];
      setEditableItems(items);
    } catch {
      setFoodAnalysisError(
        'Nutrition analysis is temporarily unavailable. You can retry or enter nutritional values manually.'
      );
    } finally {
      setIsAnalyzingFood(false);
    }
  };

  // Totals calculated dynamically from editable items
  const currentTotalCalories = useMemo(
    () => editableItems.reduce((acc, it) => acc + (Number(it.calories) || 0), 0),
    [editableItems]
  );
  const currentTotalProtein = useMemo(
    () => editableItems.reduce((acc, it) => acc + (Number(it.proteinG) || 0), 0),
    [editableItems]
  );
  const currentTotalCarbs = useMemo(
    () => editableItems.reduce((acc, it) => acc + (Number(it.carbsG) || 0), 0),
    [editableItems]
  );
  const currentTotalFat = useMemo(
    () => editableItems.reduce((acc, it) => acc + (Number(it.fatG) || 0), 0),
    [editableItems]
  );

  // Edit item in itemized list
  const handleUpdateItemField = (index: number, field: keyof ItemizedFoodItem, val: any) => {
    setEditableItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  const handleRemoveItem = (index: number) => {
    setEditableItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddNewItem = () => {
    setEditableItems((prev) => [
      ...prev,
      {
        item: '',
        portion: '1 serving',
        calories: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
      },
    ]);
  };

  // Confirm meal and save to daily nutrition tracker
  const handleConfirmAndSaveMeal = () => {
    const todayStr = getLocalDateKey();
    const newEntry: NutritionEntry = {
      id: `nut-entry-${Date.now()}`,
      date: todayStr,
      calories: currentTotalCalories,
      proteinGrams: currentTotalProtein,
      carbsGrams: currentTotalCarbs,
      fatsGrams: currentTotalFat,
      waterLiters: 0,
    };

    addNutritionEntry(newEntry);

    setIsScannerOpen(false);
    setScannerMode('scan');
    setFoodAnalysisError(null);
    setAnalysisResult(null);
    setEditableItems([]);
    setMealPhotoDataUrl(null);
    setMealDescription('');
    setMealType('General Meal');
    setPlateDimensions('');
    setPortionEstimate('');
    setCookingOilOrFats('');
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-5 pb-32 max-w-xl mx-auto w-full">
      {/* Hidden file & camera inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFoodImageSelect(file);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFoodImageSelect(file);
          e.target.value = '';
        }}
      />

      {/* Top Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-line mb-4 gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink shadow-sm shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl uppercase tracking-wider font-bold text-ink truncate">
              Nutrition
            </h1>
            <span className="text-xs font-sans text-muted block truncate">
              Calories, macros, meal scanner &amp; weight
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleOpenWeightNumpad}
            className="min-h-[44px] px-3 rounded-xl bg-surface hover:bg-linen border border-ctrl text-ink flex items-center gap-1.5 active:scale-95 transition-all text-xs font-mono font-semibold shadow-sm"
            title="Log Bodyweight"
          >
            <Scale className="w-4 h-4 text-gold-text" />
            <span>{currentWeight !== null ? `${currentWeight} ${profile.unit}` : 'Log BW'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowResetModal(true)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface hover:bg-linen border border-ctrl text-muted hover:text-gold-text active:scale-95 transition-all shadow-sm"
            title="Reset Nutrition Logs"
            aria-label="Reset Nutrition Logs"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Macro Ring Section */}
      <section className="bg-surface border border-line rounded-3xl p-5 mb-6 shadow-sm relative">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-2 font-semibold flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-gold-text" />
            Daily Calories &amp; Macros
          </span>
          <span className="text-[11px] font-mono text-gold-text font-semibold">
            Daily Targets
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
          {/* Concentric Halo SVG */}
          <div className="relative flex items-center justify-center">
            <svg className="w-52 h-52 -rotate-90" viewBox="0 0 200 200">
              {rings.map((ring) => {
                const circ = 2 * Math.PI * ring.radius;
                const ratio = ring.target ? Math.min((ring.current ?? 0) / ring.target, 1) : 0;
                const offset = circ - ratio * circ;
                return (
                  <g key={ring.id}>
                    {/* Track */}
                    <circle
                      cx="100"
                      cy="100"
                      r={ring.radius}
                      stroke="var(--pf-track)"
                      strokeWidth="7"
                      fill="transparent"
                    />
                    {/* Arc */}
                    <circle
                      cx="100"
                      cy="100"
                      r={ring.radius}
                      stroke={ring.color}
                      strokeWidth="7"
                      strokeDasharray={circ}
                      strokeDashoffset={offset}
                      strokeLinecap="round"
                      fill="transparent"
                      className="transition-all duration-700 ease-out"
                    />
                  </g>
                );
              })}
            </svg>

            {/* Central Calorie Metric */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-display text-3xl font-black text-ink tabular-nums">
                {nutrition.calories}
              </span>
              <span className="text-[10px] font-mono text-muted">
                / {nutrition.caloriesTarget} KCAL
              </span>
            </div>
          </div>

          {/* Quick Macro Tapping Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-2 w-full sm:w-48 font-mono text-xs">
            <button
              onClick={() => handleOpenMacroNumpad('calories', 'Calories Logged', 'KCAL')}
              className="p-2.5 rounded-xl bg-canvas border border-ctrl text-left hover:border-gold transition-colors"
            >
              <div className="flex items-center gap-1.5 text-gold-text text-[10px] uppercase font-bold mb-0.5">
                <span className="w-2 h-2 rounded-full bg-gold" />
                <span>Calories</span>
              </div>
              <span className="font-bold text-ink">
                {nutrition.calories} / {nutrition.caloriesTarget}
              </span>
            </button>

            <button
              onClick={() => handleOpenMacroNumpad('proteinG', 'Protein Intake', 'GRAMS')}
              className="p-2.5 rounded-xl bg-canvas border border-ctrl text-left hover:border-ok transition-colors"
            >
              <div className="flex items-center gap-1.5 text-ok text-[10px] uppercase font-bold mb-0.5">
                <span className="w-2 h-2 rounded-full bg-ok" />
                <span>Protein</span>
              </div>
              <span className="font-bold text-ink">
                {nutrition.proteinG} / {nutrition.proteinTarget}g
              </span>
            </button>

            <button
              onClick={() => handleOpenMacroNumpad('carbsG', 'Carbohydrates', 'GRAMS')}
              className="p-2.5 rounded-xl bg-canvas border border-ctrl text-left hover:border-info transition-colors"
            >
              <div className="flex items-center gap-1.5 text-info text-[10px] uppercase font-bold mb-0.5">
                <span className="w-2 h-2 rounded-full bg-info" />
                <span>Carbs</span>
              </div>
              <span className="font-bold text-ink">
                {nutrition.carbsG} / {nutrition.carbsTarget}g
              </span>
            </button>

            <button
              onClick={() => handleOpenMacroNumpad('fatsG', 'Essential Fats', 'GRAMS')}
              className="p-2.5 rounded-xl bg-canvas border border-ctrl text-left hover:border-danger transition-colors"
            >
              <div className="flex items-center gap-1.5 text-danger text-[10px] uppercase font-bold mb-0.5">
                <span className="w-2 h-2 rounded-full bg-danger" />
                <span>Fats</span>
              </div>
              <span className="font-bold text-ink">
                {nutrition.fatsG} / {nutrition.fatsTarget}g
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* PRIMARY LOG FOOD CTA + SUBTLE QUICK ACTIONS */}
      <div className="space-y-2.5 mb-6">
        <button
          type="button"
          onClick={() => openScannerModal('scan')}
          className="w-full py-4 px-5 rounded-2xl bg-cta hover:bg-cta-hover text-cta-ink shadow-md flex items-center justify-between gap-3 active:scale-[0.98] transition-all"
        >
          <div className="flex items-center gap-3 text-left">
            <div className="p-2 rounded-xl bg-white/10 text-cta-accent shrink-0">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display text-lg uppercase font-bold block leading-tight">
                Log Food
              </span>
              <span className="text-[11px] font-mono opacity-80 block">
                Scan a meal with AI or enter macros manually
              </span>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-cta-accent shrink-0" />
        </button>

        <div className="flex items-center justify-between px-1 text-xs font-mono">
          <button
            type="button"
            onClick={() => openScannerModal('manual')}
            className="text-ink-2 hover:text-gold-text underline underline-offset-4 py-1 flex items-center gap-1.5"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Quick Manual Entry</span>
          </button>
          <button
            type="button"
            onClick={handleOpenWeightNumpad}
            className="text-ink-2 hover:text-gold-text underline underline-offset-4 py-1 flex items-center gap-1.5"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>{currentWeight !== null ? `Update Weight (${currentWeight} ${profile.unit})` : 'Log Bodyweight'}</span>
          </button>
        </div>
      </div>

      {/* EXPANDABLE: RECENT MEAL HISTORY */}
      <section className="bg-surface border border-line rounded-3xl p-4 sm:p-5 mb-4 shadow-sm">
        <button
          type="button"
          onClick={() => setShowNutritionHistory((v) => !v)}
          className="w-full flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2">
            <Utensils className="w-4 h-4 text-gold-text shrink-0" />
            <div>
              <h3 className="font-display text-lg uppercase font-bold text-ink leading-tight">
                Recorded Nutrition Entries
              </h3>
              <span className="text-[11px] font-mono text-muted">
                {nutritionLogs.length} {nutritionLogs.length === 1 ? 'entry' : 'entries'} logged
              </span>
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-muted shrink-0 transition-transform ${
              showNutritionHistory ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showNutritionHistory && (
          <div className="pt-3 mt-3 border-t border-line animate-in fade-in">
            {nutritionLogs.length === 0 ? (
              <div className="py-5 text-center text-xs font-mono text-muted space-y-1">
                <p>No nutrition entries recorded yet.</p>
                <p className="text-[11px] text-faint">
                  Tap &quot;Log Food&quot; above to scan a meal or enter values manually.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {nutritionLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3.5 rounded-2xl bg-canvas border border-ctrl flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-ink">
                          {entry.date}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-gold/15 text-gold-text font-bold border border-gold/40">
                          {entry.calories} KCAL
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-ink-2 mt-1 flex gap-3">
                        <span className="text-ok font-medium">P: {entry.proteinGrams}g</span>
                        <span className="text-info font-medium">C: {entry.carbsGrams}g</span>
                        <span className="text-danger font-medium">F: {entry.fatsGrams}g</span>
                      </div>
                    </div>

                    <button
                      onClick={() => deleteNutritionEntry(entry.id)}
                      className="p-2 text-muted hover:text-danger active:scale-95 transition-all"
                      title="Remove Entry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* EXPANDABLE: 30-DAY BODYWEIGHT TRAJECTORY */}
      <section className="bg-surface border border-line rounded-3xl p-4 sm:p-5 mb-4 shadow-sm">
        <button
          type="button"
          onClick={() => setShowBodyweightSection((v) => !v)}
          className="w-full flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-gold-text shrink-0" />
            <div>
              <h3 className="font-display text-lg uppercase font-bold text-ink leading-tight">
                Bodyweight Progression
              </h3>
              <span className="text-[11px] font-mono text-muted">
                {currentWeight !== null
                  ? `Latest: ${currentWeight} ${profile.unit} · ${bodyweightHistory.length} weigh-in${bodyweightHistory.length === 1 ? '' : 's'}`
                  : 'Tap to log morning bodyweight & view 30-day trend'}
              </span>
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-muted shrink-0 transition-transform ${
              showBodyweightSection ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showBodyweightSection && (
          <div className="pt-3 mt-3 border-t border-line space-y-3 animate-in fade-in">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-widest text-muted">
                30-Day Trajectory
              </span>
              <button
                type="button"
                onClick={handleOpenWeightNumpad}
                className="px-3 py-1.5 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-gold-text text-xs font-mono font-bold flex items-center gap-1 active:scale-95 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Weight</span>
              </button>
            </div>

            {sparklinePoints.length < 2 ? (
              <div className="py-6 text-center text-xs font-mono text-muted">
                Log at least 2 weigh-ins to plot trajectory curve.
              </div>
            ) : (
              <div className="w-full">
                <svg viewBox="0 0 340 100" className="w-full h-28">
                  <path
                    d={`M ${sparklinePoints.map((p) => `${p.x},${p.y}`).join(' L ')}`}
                    fill="none"
                    stroke="var(--pf-ok)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {sparklinePoints.map((p, idx) => (
                    <circle
                      key={idx}
                      cx={p.x}
                      cy={p.y}
                      r="4"
                      className="fill-ok stroke-canvas stroke-2"
                    />
                  ))}
                </svg>

                <div className="flex justify-between text-[10px] font-mono text-muted pt-2 border-t border-line">
                  <span>
                    {sparklinePoints[0]?.date} ({sparklinePoints[0]?.weight} {profile.unit})
                  </span>
                  <span className="text-ok font-bold">
                    {sparklinePoints[sparklinePoints.length - 1]?.date} (
                    {sparklinePoints[sparklinePoints.length - 1]?.weight} {profile.unit})
                  </span>
                </div>
              </div>
            )}

            {bodyweightHistory.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-line">
                <span className="text-[11px] font-mono text-muted block">
                  Recent weigh-ins ({bodyweightHistory.length})
                </span>
                {bodyweightHistory.slice(0, 5).map((entry, idx) => (
                  <div
                    key={`${entry.date}-${idx}`}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-canvas border border-ctrl text-xs font-mono"
                  >
                    <span className="text-ink-2">{entry.date}</span>
                    <strong className="text-ink tabular-nums">
                      {kgToDisplayWeight(entry.weightKg, profile.unit)} {profile.unit}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* AI FOOD VISION SCANNER MODAL */}
      {isScannerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex flex-col justify-end transition-opacity duration-200 animate-in fade-in"
          onClick={() => setIsScannerOpen(false)}
        >
          <div
            className="w-full max-w-xl mx-auto bg-canvas border-t border-line rounded-t-3xl p-5 shadow-2xl overflow-y-auto max-h-[92vh] no-scrollbar animate-in slide-in-from-bottom duration-250 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Grab Handle */}
            <div className="w-12 h-1 bg-ctrl rounded-full mx-auto" />

            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-gold/15 border border-gold/40 text-gold-text">
                  <Utensils className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-xl uppercase font-bold text-ink">
                    Log Meal
                  </h3>
                  <p className="text-xs text-muted font-mono">
                    AI estimate or manual macro entry
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsScannerOpen(false)}
                className="p-2 rounded-xl text-ink-2 hover:text-ink bg-surface border border-ctrl active:scale-95 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switcher: AI Scan vs Manual Entry */}
            <div className="flex items-center p-1 bg-linen rounded-2xl border border-ctrl">
              <button
                type="button"
                onClick={() => {
                  setScannerMode('scan');
                  setFoodAnalysisError(null);
                }}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-mono font-semibold transition-all ${
                  scannerMode === 'scan'
                    ? 'bg-surface text-ink border border-gold/50 shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                AI Meal Scan
              </button>
              <button
                type="button"
                onClick={() => openScannerModal('manual')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-mono font-semibold transition-all ${
                  scannerMode === 'manual'
                    ? 'bg-surface text-ink border border-gold/50 shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Manual Entry
              </button>
            </div>

            {scannerMode === 'scan' && (
              <>
                {/* Food Photo Picker Buttons */}
                {!mealPhotoDataUrl ? (
                  <div className="grid grid-cols-2 gap-3 py-1">
                    <button
                      onClick={() => cameraInputRef.current?.click()}
                      className="p-4 rounded-2xl bg-surface border border-line hover:border-gold shadow-sm flex flex-col items-center justify-center gap-2 text-center active:scale-95 transition-all group"
                    >
                      <div className="p-2.5 rounded-full bg-gold/15 border border-gold/40 text-gold-text group-hover:scale-110 transition-transform">
                        <Camera className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="font-display text-sm uppercase font-bold text-ink block">
                          Take Photo
                        </span>
                        <span className="text-[10px] font-mono text-muted">
                          Camera
                        </span>
                      </div>
                    </button>

                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="p-4 rounded-2xl bg-surface border border-line hover:border-info shadow-sm flex flex-col items-center justify-center gap-2 text-center active:scale-95 transition-all group"
                    >
                      <div className="p-2.5 rounded-full bg-info-soft border border-info-border text-info group-hover:scale-110 transition-transform">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="font-display text-sm uppercase font-bold text-ink block">
                          Upload Photo
                        </span>
                        <span className="text-[10px] font-mono text-muted">
                          Photo Library
                        </span>
                      </div>
                    </button>
                  </div>
                ) : (
                  <div className="relative aspect-[16/9] w-full bg-[#14100E] rounded-2xl overflow-hidden border border-gold">
                    <img
                      src={mealPhotoDataUrl}
                      alt="Meal preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      onClick={() => setMealPhotoDataUrl(null)}
                      className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/75 text-white hover:bg-black border border-white/20"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Meal Type Selection */}
                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-ink-2 font-semibold">
                    Meal Category
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {['General Meal', 'Breakfast', 'Lunch', 'Dinner', 'Snack', 'Post-Workout'].map((type) => (
                      <button
                        key={type}
                        onClick={() => setMealType(type)}
                        className={`py-2 px-1 rounded-xl text-[10px] font-mono border transition-all truncate text-center ${
                          mealType === type
                            ? 'bg-cta text-cta-ink border-cta font-bold'
                            : 'bg-surface text-ink-2 border-ctrl hover:border-gold'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Manual Description & Optional Clarifiers */}
                <div className="space-y-2">
                  <div>
                    <label className="text-[11px] font-mono text-ink-2 font-semibold">
                      Meal Description or Ingredients
                    </label>
                    <textarea
                      value={mealDescription}
                      onChange={(e) => setMealDescription(e.target.value)}
                      placeholder="e.g. Grilled ribeye steak with rice and greens (describe only what you had)..."
                      rows={2}
                      className="w-full bg-surface border border-ctrl rounded-xl px-3 py-2 text-xs font-mono text-ink placeholder:text-faint focus:border-gold focus:outline-none"
                    />
                  </div>

                  <details className="rounded-xl bg-surface border border-line px-3 py-2">
                    <summary className="text-[11px] font-mono text-muted cursor-pointer select-none">
                      Optional portion, plate &amp; cooking oil details (only if known)
                    </summary>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs pt-2 mt-2 border-t border-line">
                      <div>
                        <label className="text-[10px] font-mono text-muted">Portion (Optional)</label>
                        <input
                          type="text"
                          value={portionEstimate}
                          onChange={(e) => setPortionEstimate(e.target.value)}
                          placeholder="Leave blank if unsure"
                          className="w-full bg-canvas border border-ctrl rounded-xl px-2.5 py-1.5 text-xs font-mono text-ink placeholder:text-faint focus:border-gold focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono text-muted">Plate Size (Optional)</label>
                        <input
                          type="text"
                          value={plateDimensions}
                          onChange={(e) => setPlateDimensions(e.target.value)}
                          placeholder="Leave blank if unsure"
                          className="w-full bg-canvas border border-ctrl rounded-xl px-2.5 py-1.5 text-xs font-mono text-ink placeholder:text-faint focus:border-gold focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono text-muted">Cooking Fats (Optional)</label>
                        <input
                          type="text"
                          value={cookingOilOrFats}
                          onChange={(e) => setCookingOilOrFats(e.target.value)}
                          placeholder="Leave blank if none/unsure"
                          className="w-full bg-canvas border border-ctrl rounded-xl px-2.5 py-1.5 text-xs font-mono text-ink placeholder:text-faint focus:border-gold focus:outline-none"
                        />
                      </div>
                    </div>
                  </details>
                </div>

                {foodAnalysisError && (
                  <div className="p-3.5 rounded-2xl bg-danger-soft border border-danger-border text-xs font-mono space-y-2.5">
                    <p className="font-bold text-danger">Nutrition Analysis Unavailable</p>
                    <p className="text-ink-2">{foodAnalysisError}</p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleAnalyzeFoodWithAI}
                        disabled={isAnalyzingFood}
                        className="px-3 py-1.5 rounded-xl bg-surface border border-ctrl text-ink font-semibold hover:border-gold"
                      >
                        Retry Analysis
                      </button>
                      <button
                        type="button"
                        onClick={() => openScannerModal('manual')}
                        className="px-3 py-1.5 rounded-xl bg-cta text-cta-ink font-semibold"
                      >
                        Enter Manually
                      </button>
                    </div>
                  </div>
                )}

                {/* Analyze Button */}
                {!analysisResult && (
                  <button
                    onClick={handleAnalyzeFoodWithAI}
                    disabled={isAnalyzingFood || (!mealPhotoDataUrl && !mealDescription.trim())}
                    className="w-full py-3.5 px-4 rounded-2xl bg-cta hover:bg-cta-hover disabled:opacity-40 text-cta-ink font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"
                  >
                    {isAnalyzingFood ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-cta-accent" />
                        Analyzing Meal...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-cta-accent" />
                        Estimate Macros With AI
                      </>
                    )}
                  </button>
                )}
              </>
            )}

            {/* ANALYSIS RESULT OR MANUAL ENTRY TABLE */}
            {(scannerMode === 'manual' || analysisResult) && (
              <div className="space-y-4 pt-2 border-t border-line animate-in fade-in">
                {analysisResult && (
                  <div className="p-2.5 rounded-xl bg-gold/15 border border-gold/40 text-gold-deep text-[11px] font-mono flex items-start gap-2">
                    <Info className="w-4 h-4 shrink-0 text-gold-text mt-0.5" />
                    <span>
                      {analysisResult.uncertaintyNote ||
                        'Visual nutritional estimates are approximate. Edit items or portion sizes below before saving.'}
                    </span>
                  </div>
                )}

                {/* Overall Computed Totals Card */}
                <div className="p-4 rounded-2xl bg-surface border border-line shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted block">
                      Total Meal Energy
                    </span>
                    <span className="font-display text-2xl font-black text-gold-text">
                      {currentTotalCalories} <span className="text-xs font-mono text-muted">KCAL</span>
                    </span>
                  </div>
                  <div className="flex gap-3 text-xs font-mono">
                    <div className="text-right">
                      <span className="text-[10px] text-muted block">Protein</span>
                      <span className="text-ok font-bold">{currentTotalProtein}g</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-muted block">Carbs</span>
                      <span className="text-info font-bold">{currentTotalCarbs}g</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-muted block">Fats</span>
                      <span className="text-danger font-bold">{currentTotalFat}g</span>
                    </div>
                  </div>
                </div>

                {/* Itemized Breakdown Table (Editable) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono uppercase tracking-wider text-ink font-semibold">
                      {scannerMode === 'manual' ? 'Meal Items & Macros' : 'Estimated Items & Portions'}
                    </span>
                    <button
                      onClick={handleAddNewItem}
                      className="text-[11px] font-mono font-bold text-gold-text hover:text-gold-deep flex items-center gap-1 active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Item
                    </button>
                  </div>

                  <div className="space-y-2">
                    {editableItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-surface border border-line space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={item.item}
                            onChange={(e) => handleUpdateItemField(idx, 'item', e.target.value)}
                            placeholder="Food or meal name"
                            className="bg-transparent border-b border-line font-medium text-xs text-ink focus:border-gold focus:outline-none flex-1 pb-0.5"
                          />
                          <input
                            type="text"
                            value={item.portion}
                            onChange={(e) => handleUpdateItemField(idx, 'portion', e.target.value)}
                            placeholder="Portion"
                            className="bg-transparent border-b border-line text-[11px] font-mono text-ink-2 focus:border-gold focus:outline-none w-24 pb-0.5 text-right"
                          />
                          <button
                            onClick={() => handleRemoveItem(idx)}
                            className="text-muted hover:text-danger p-1"
                            title="Remove Item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-4 gap-2 text-xs font-mono">
                          <div>
                            <span className="text-[9px] text-muted block">Calories</span>
                            <input
                              type="number"
                              min="0"
                              value={item.calories}
                              onChange={(e) =>
                                handleUpdateItemField(idx, 'calories', Math.max(0, parseInt(e.target.value, 10) || 0))
                              }
                              className="w-full bg-canvas border border-ctrl rounded px-1.5 py-1 text-gold-text font-bold focus:outline-none"
                            />
                          </div>
                          <div>
                            <span className="text-[9px] text-muted block">Protein (g)</span>
                            <input
                              type="number"
                              min="0"
                              value={item.proteinG}
                              onChange={(e) =>
                                handleUpdateItemField(idx, 'proteinG', Math.max(0, parseInt(e.target.value, 10) || 0))
                              }
                              className="w-full bg-canvas border border-ctrl rounded px-1.5 py-1 text-ok font-bold focus:outline-none"
                            />
                          </div>
                          <div>
                            <span className="text-[9px] text-muted block">Carbs (g)</span>
                            <input
                              type="number"
                              min="0"
                              value={item.carbsG}
                              onChange={(e) =>
                                handleUpdateItemField(idx, 'carbsG', Math.max(0, parseInt(e.target.value, 10) || 0))
                              }
                              className="w-full bg-canvas border border-ctrl rounded px-1.5 py-1 text-info font-bold focus:outline-none"
                            />
                          </div>
                          <div>
                            <span className="text-[9px] text-muted block">Fat (g)</span>
                            <input
                              type="number"
                              min="0"
                              value={item.fatG}
                              onChange={(e) =>
                                handleUpdateItemField(idx, 'fatG', Math.max(0, parseInt(e.target.value, 10) || 0))
                              }
                              className="w-full bg-canvas border border-ctrl rounded px-1.5 py-1 text-danger font-bold focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Optional Micronutrients collapsed by default (legacy compatibility) */}
                {analysisResult?.micronutrients && (
                  <details className="p-3 rounded-2xl bg-surface border border-line">
                    <summary className="text-[10px] font-mono uppercase tracking-wider text-muted font-semibold cursor-pointer">
                      Approximate Micronutrients
                    </summary>
                    <div className="grid grid-cols-3 gap-2 text-[11px] font-mono text-ink mt-2">
                      <div>Sodium: {analysisResult.micronutrients.sodiumMg || 0}mg</div>
                      <div>Potassium: {analysisResult.micronutrients.potassiumMg || 0}mg</div>
                      <div>Iron: {analysisResult.micronutrients.ironMg || 0}mg</div>
                      <div>Calcium: {analysisResult.micronutrients.calciumMg || 0}mg</div>
                      <div>Zinc: {analysisResult.micronutrients.zincMg || 0}mg</div>
                      <div>Vit C: {analysisResult.micronutrients.vitaminCMg || 0}mg</div>
                    </div>
                  </details>
                )}

                {/* Nutrition Note */}
                {(analysisResult?.nutritionNote || analysisResult?.mentzerNutritionNote) && (
                  <div className="p-3.5 rounded-2xl bg-gold/15 border border-gold/40 text-xs text-ink space-y-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-gold-text font-semibold block">
                      Nutrition Note
                    </span>
                    <p className="italic">
                      "{analysisResult.nutritionNote || analysisResult.mentzerNutritionNote}"
                    </p>
                  </div>
                )}

                {/* Confirm and Save Button */}
                <button
                  onClick={handleConfirmAndSaveMeal}
                  disabled={editableItems.length === 0}
                  className="w-full py-3.5 px-4 rounded-2xl bg-cta hover:bg-cta-hover disabled:opacity-40 text-cta-ink font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"
                >
                  <CheckCircle2 className="w-4 h-4 text-cta-accent" />
                  Save Meal to Daily Nutrition
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reset Physique & Macros Modal */}
      {showResetModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowResetModal(false)}
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-line rounded-3xl p-6 max-w-sm w-full shadow-2xl text-ink"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-gold-text uppercase tracking-widest">
                <RotateCcw className="w-4 h-4" />
                <span>Reset Physique & Macros</span>
              </div>
              <button
                type="button"
                aria-label="Close reset modal"
                onClick={() => setShowResetModal(false)}
                className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-canvas"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-ink-2 font-sans mb-5 leading-relaxed">
              Choose which physiological tracking records to reset. Your split programs and exercise catalogue remain completely unaffected.
            </p>

            <div className="space-y-2.5">
              <button
                onClick={() => {
                  resetNutritionData(true);
                  setShowResetModal(false);
                }}
                className="w-full p-3.5 rounded-2xl bg-canvas hover:bg-linen border border-ctrl text-left transition-all text-xs font-mono"
              >
                <strong className="text-ink block font-semibold mb-0.5">
                  Reset Today's Nutrition (0 kcal)
                </strong>
                <span className="text-muted text-[11px] block">
                  Clear today's logged calories, protein, carbs, and fats back to baseline.
                </span>
              </button>

              <button
                onClick={() => {
                  resetNutritionData(false);
                  setShowResetModal(false);
                }}
                className="w-full p-3.5 rounded-2xl bg-canvas hover:bg-linen border border-ctrl text-left transition-all text-xs font-mono"
              >
                <strong className="text-ink block font-semibold mb-0.5">
                  Reset All Nutrition Log History
                </strong>
                <span className="text-muted text-[11px] block">
                  Purge all historical meal scans and daily macro intake logs.
                </span>
              </button>

              <button
                onClick={() => {
                  resetPhysiqueData();
                  setShowResetModal(false);
                }}
                className="w-full p-3.5 rounded-2xl bg-canvas hover:bg-linen border border-ctrl text-left transition-all text-xs font-mono"
              >
                <strong className="text-ink block font-semibold mb-0.5">
                  Reset Bodyweight History
                </strong>
                <span className="text-muted text-[11px] block">
                  Clear all logged morning weigh-in records and sparkline points.
                </span>
              </button>

              <button
                onClick={() => {
                  resetPhysiqueAndMacros();
                  setShowResetModal(false);
                }}
                className="w-full p-3.5 rounded-2xl bg-danger-soft hover:bg-danger-soft/80 border border-danger-border text-left transition-all text-xs font-mono text-danger"
              >
                <strong className="text-danger block font-semibold mb-0.5">
                  Reset Both Physique & Macros
                </strong>
                <span className="text-danger/85 text-[11px] block">
                  Clear all nutrition entries and bodyweight history simultaneously.
                </span>
              </button>
            </div>

            <button
              onClick={() => setShowResetModal(false)}
              className="w-full mt-5 py-3 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-ink font-mono text-xs font-bold transition-all active:scale-95"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Numpad Modal */}
      {activeNumpad && (
        <NumpadModal
          isOpen={true}
          onClose={() => setActiveNumpad(null)}
          title={activeNumpad.title}
          unit={activeNumpad.unit}
          initialValue={activeNumpad.initialValue}
          onSave={activeNumpad.onSave}
        />
      )}
    </div>
  );
};
