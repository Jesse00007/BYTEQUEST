import React, { useState, useEffect } from 'react';
import { WeightUnit, CustomPlateSpec } from '../../types';
import {
  calculateBarbellPlates,
  getStoredPlates,
  saveStoredPlates,
  resetStoredPlates,
} from '../../utils/plateCalculator';
import { X, Dumbbell, Plus, Minus, Info, Settings, RotateCcw, Check, Trash2, Edit3 } from 'lucide-react';
import { useBackHandler } from '../../utils/backNavigation';

interface PlateCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialWeight?: number;
  unit: WeightUnit;
}

export const PlateCalculatorModal: React.FC<PlateCalculatorModalProps> = ({
  isOpen,
  onClose,
  initialWeight = 100,
  unit,
}) => {
  const defaultBar = unit === 'kg' ? 20 : 45;
  const [weight, setWeight] = useState<number>(initialWeight > 0 ? initialWeight : defaultBar);
  const [barWeight, setBarWeight] = useState<number>(defaultBar);
  const [plates, setPlates] = useState<CustomPlateSpec[]>(() => getStoredPlates(unit));
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  useBackHandler(isOpen, onClose);
  useBackHandler(isOpen && isEditorOpen, () => setIsEditorOpen(false));

  // New plate form state
  const [newPlateWeight, setNewPlateWeight] = useState<string>('');
  const [newPlateColor, setNewPlateColor] = useState<string>('#3b82f6');

  // Load plates when unit changes
  useEffect(() => {
    setPlates(getStoredPlates(unit));
    setBarWeight(unit === 'kg' ? 20 : 45);
  }, [unit]);

  // Sync weight to initialWeight when modal opens
  useEffect(() => {
    if (isOpen) {
      setWeight(initialWeight > 0 ? initialWeight : defaultBar);
    }
  }, [isOpen, initialWeight, defaultBar]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const result = calculateBarbellPlates(weight, unit, barWeight, plates);

  const presets =
    unit === 'kg'
      ? [60, 80, 100, 120, 140, 160, 180, 200]
      : [135, 185, 225, 275, 315, 365, 405, 495];

  const step = unit === 'kg' ? 2.5 : 5;

  // Toggle plate enabled/disabled
  const handleTogglePlate = (id: string) => {
    const updated = plates.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p));
    setPlates(updated);
    saveStoredPlates(unit, updated);
  };

  // Change mass of a plate
  const handleUpdatePlateMass = (id: string, newMass: number) => {
    if (isNaN(newMass) || newMass <= 0) return;
    const updated = plates.map((p) =>
      p.id === id ? { ...p, weight: newMass, label: `${newMass}${unit}` } : p
    );
    setPlates(updated);
    saveStoredPlates(unit, updated);
  };

  // Delete plate from inventory
  const handleDeletePlate = (id: string) => {
    const updated = plates.filter((p) => p.id !== id);
    setPlates(updated);
    saveStoredPlates(unit, updated);
  };

  // Add custom plate
  const handleAddCustomPlate = (e: React.FormEvent) => {
    e.preventDefault();
    const mass = parseFloat(newPlateWeight);
    if (isNaN(mass) || mass <= 0) return;

    const newPlate: CustomPlateSpec = {
      id: `custom-p-${Date.now()}`,
      weight: mass,
      color: newPlateColor,
      diameterPercent: Math.min(100, Math.max(30, Math.round((mass / (unit === 'kg' ? 25 : 45)) * 100))),
      label: `${mass}${unit}`,
      enabled: true,
    };

    const updated = [...plates, newPlate].sort((a, b) => b.weight - a.weight);
    setPlates(updated);
    saveStoredPlates(unit, updated);
    setNewPlateWeight('');
  };

  // Reset to default plates
  const handleResetDefaults = () => {
    const defaults = resetStoredPlates(unit);
    setPlates(defaults);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-scrim backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface border border-line rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-line bg-linen">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gold/15 border border-gold/40 flex items-center justify-center text-gold-text font-bold shrink-0">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold font-display uppercase tracking-wider text-ink">
                  Olympic Barbell Plate Calculator
                </h2>
                <span className="text-[10px] font-mono bg-surface text-gold-text px-2 py-0.5 rounded-full border border-ctrl font-bold">
                  Customizable Masses
                </span>
              </div>
              <p className="text-xs text-muted font-mono">
                Visual barbell sleeve loading matrix & customizable plate inventory
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditorOpen(!isEditorOpen)}
              title="Edit Plate Masses & Available Inventory"
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border transition-all ${
                isEditorOpen
                  ? 'bg-gold text-gold-ink border-gold-hover shadow-sm'
                  : 'bg-surface hover:bg-canvas text-ink-2 border-ctrl'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{isEditorOpen ? 'Close Editor' : 'Edit Plate Sizes'}</span>
            </button>
            <button
              type="button"
              aria-label="Close plate calculator"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 space-y-5 flex-1 overflow-y-auto">
          {/* Customizable Plate Mass & Inventory Editor Drawer */}
          {isEditorOpen && (
            <div className="bg-canvas border border-gold/50 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm animate-fadeIn">
              <div className="flex items-center justify-between pb-3 border-b border-line">
                <div>
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-gold-text flex items-center gap-1.5">
                    <Edit3 className="w-4 h-4" />
                    Custom Plate Masses & Inventory Manager
                  </h3>
                  <p className="text-[11px] text-muted mt-0.5">
                    Change plate mass values, enable/disable plates you own, or add micro-plates.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="text-xs font-mono text-muted hover:text-gold-text flex items-center gap-1 underline transition-colors"
                  title="Reset to official IWF/IPF standards"
                >
                  <RotateCcw className="w-3 h-3" /> Reset Defaults
                </button>
              </div>

              {/* Plate List with Editable Mass */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {plates.map((plate) => (
                  <div
                    key={plate.id}
                    className={`p-2.5 rounded-xl border flex flex-col justify-between transition-colors ${
                      plate.enabled
                        ? 'bg-surface border-ctrl'
                        : 'bg-linen/60 border-line opacity-55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm border border-faint/60"
                          style={{ backgroundColor: plate.color }}
                        />
                        <span className="text-[11px] font-mono font-bold text-ink">
                          {plate.color.toUpperCase() === '#DC2626' ? 'Red' :
                           plate.color.toUpperCase() === '#2563EB' ? 'Blue' :
                           plate.color.toUpperCase() === '#EAB308' ? 'Yellow' :
                           plate.color.toUpperCase() === '#16A34A' ? 'Green' :
                           plate.color.toUpperCase() === '#F8FAFC' ? 'White' :
                           plate.color.toUpperCase() === '#F59E0B' ? 'Gold' : 'Plate'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePlate(plate.id)}
                        className="text-faint hover:text-danger p-0.5"
                        title="Delete Plate"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <label className="text-[9px] font-mono uppercase text-muted block mb-0.5">
                          Mass ({unit})
                        </label>
                        <input
                          type="number"
                          step="0.25"
                          min="0.1"
                          value={plate.weight}
                          onChange={(e) => handleUpdatePlateMass(plate.id, parseFloat(e.target.value))}
                          className="w-full bg-canvas border border-ctrl rounded-lg px-2 py-1 text-xs font-bold text-ink font-mono focus:border-gold focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleTogglePlate(plate.id)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border transition-colors mt-3.5 ${
                          plate.enabled
                            ? 'bg-gold/20 text-gold-text border-gold/50'
                            : 'bg-linen text-faint border-ctrl'
                        }`}
                        title={plate.enabled ? 'Available in Gym' : 'Not in Gym'}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Custom Plate Form */}
              <form
                onSubmit={handleAddCustomPlate}
                className="pt-3 border-t border-line flex flex-wrap items-center gap-3"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-ink-2">+ Add Plate:</span>
                  <input
                    type="number"
                    step="0.25"
                    min="0.1"
                    placeholder={`Mass in ${unit}`}
                    value={newPlateWeight}
                    onChange={(e) => setNewPlateWeight(e.target.value)}
                    className="w-28 bg-surface border border-ctrl rounded-xl px-2.5 py-1.5 text-xs text-ink placeholder-faint font-mono focus:outline-none focus:border-gold"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-mono text-ink-2">Color:</span>
                  <div className="flex gap-1.5">
                    {['#dc2626', '#2563eb', '#eab308', '#16a34a', '#f8fafc', '#475569', '#f59e0b', '#8b5cf6'].map(
                      (c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewPlateColor(c)}
                          className={`w-5 h-5 rounded-full border transition-transform ${
                            newPlateColor === c ? 'scale-125 border-ink ring-2 ring-gold' : 'border-faint/60'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      )
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!newPlateWeight}
                  className="px-3.5 py-1.5 rounded-xl bg-cta hover:bg-cta-hover disabled:opacity-40 text-cta-ink text-xs font-mono font-bold transition-all ml-auto"
                >
                  Add Plate to Inventory
                </button>
              </form>
            </div>
          )}

          {/* Weight Control Banner */}
          <div className="flex items-center justify-between gap-3 bg-canvas border border-line p-4 rounded-2xl">
            <button
              onClick={() => setWeight((w) => Math.max(barWeight, Math.round((w - step) * 10) / 10))}
              className="w-11 h-11 rounded-xl bg-surface hover:bg-linen text-ink flex items-center justify-center active:scale-95 transition-all text-lg font-bold border border-ctrl shadow-sm"
            >
              <Minus className="w-4 h-4" />
            </button>

            <div className="text-center">
              <span className="text-[10px] font-mono uppercase text-muted tracking-wider block">
                TARGET TOTAL WEIGHT
              </span>
              <span className="text-3xl sm:text-4xl font-extrabold font-mono text-ink tracking-tight">
                {weight} <span className="text-gold-text text-lg sm:text-xl font-bold">{unit}</span>
              </span>
            </div>

            <button
              onClick={() => setWeight((w) => Math.round((w + step) * 10) / 10)}
              className="w-11 h-11 rounded-xl bg-surface hover:bg-linen text-ink flex items-center justify-center active:scale-95 transition-all text-lg font-bold border border-ctrl shadow-sm"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-select">
            {presets.map((p) => (
              <button
                key={p}
                onClick={() => setWeight(p)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all shrink-0 ${
                  weight === p
                    ? 'bg-cta text-cta-ink shadow-sm font-extrabold'
                    : 'bg-canvas text-muted border border-ctrl hover:text-ink'
                }`}
              >
                {p}
                {unit}
              </button>
            ))}
          </div>

          {/* Barbell Weight Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono text-muted bg-canvas border border-line px-4 py-2.5 rounded-xl">
            <span className="font-semibold text-ink">Barbell Mass:</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setBarWeight(unit === 'kg' ? 20 : 45)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors border ${
                  barWeight === (unit === 'kg' ? 20 : 45)
                    ? 'bg-gold/20 text-gold-deep border-gold'
                    : 'bg-surface text-muted border-ctrl hover:text-ink'
                }`}
              >
                Olympic ({unit === 'kg' ? '20kg' : '45lb'})
              </button>
              <button
                onClick={() => setBarWeight(unit === 'kg' ? 15 : 35)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors border ${
                  barWeight === (unit === 'kg' ? 15 : 35)
                    ? 'bg-gold/20 text-gold-deep border-gold'
                    : 'bg-surface text-muted border-ctrl hover:text-ink'
                }`}
              >
                Women/Technique ({unit === 'kg' ? '15kg' : '35lb'})
              </button>
              <button
                onClick={() => setBarWeight(unit === 'kg' ? 10 : 25)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors border ${
                  barWeight === (unit === 'kg' ? 10 : 25)
                    ? 'bg-gold/20 text-gold-deep border-gold'
                    : 'bg-surface text-muted border-ctrl hover:text-ink'
                }`}
              >
                EZ-Curl ({unit === 'kg' ? '10kg' : '25lb'})
              </button>
            </div>
          </div>

          {/* Visual Barbell Loading Graphic */}
          <div className="bg-canvas border border-line rounded-2xl p-5 overflow-hidden">
            <div className="text-[10px] font-mono uppercase text-muted tracking-widest text-center mb-4">
              BARBELL SLEEVE GRAPHIC (LOAD PER SIDE)
            </div>

            <div className="relative h-32 flex items-center justify-center">
              {/* Barbell Shaft & Collar */}
              <div className="absolute left-4 right-4 h-3.5 bg-faint rounded-full shadow-inner" />
              <div className="absolute left-1/2 -translate-x-1/2 w-4 h-10 bg-ink-2 rounded-sm shadow-md" />

              {/* Loaded Plates Animation */}
              <div className="relative z-10 flex items-center gap-1.5 pl-14">
                {result.platesPerSide.length === 0 ? (
                  <span className="text-xs font-mono text-muted italic bg-surface px-3 py-1 rounded-full border border-ctrl">
                    Empty Barbell ({barWeight}{unit})
                  </span>
                ) : (
                  result.platesPerSide.flatMap(({ plate, count }, pIdx) =>
                    Array.from({ length: count }).map((_, cIdx) => {
                      const isDarkPlate = ['#dc2626', '#2563eb', '#16a34a', '#475569', '#8b5cf6'].includes(
                        plate.color.toLowerCase()
                      );
                      return (
                        <div
                          key={`${plate.id || plate.weight}-${pIdx}-${cIdx}`}
                          className={`rounded flex items-center justify-center text-[10px] font-bold font-mono border border-black/40 shadow-md shrink-0 transition-all hover:scale-105 ${
                            isDarkPlate ? 'text-white' : 'text-[#231A16]'
                          }`}
                          style={{
                            backgroundColor: plate.color,
                            height: `${Math.max(42, (plate.diameterPercent || 80) * 1.05)}px`,
                            width: `${Math.max(16, plate.weight >= 20 ? 24 : 18)}px`,
                          }}
                          title={`${plate.label} Plate`}
                        >
                          <span className="rotate-90 select-none text-[9px] font-black opacity-95">
                            {plate.weight}
                          </span>
                        </div>
                      );
                    })
                  )
                )}
              </div>
            </div>
          </div>

          {/* Detailed Plates Loading Recipe */}
          <div className="bg-canvas border border-line rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-mono font-bold text-gold-text uppercase tracking-wider">
                Loading Recipe (Each Side):
              </div>
              <span className="text-xs font-mono text-muted">
                Sleeve Load: <strong className="text-ink">{Math.max(0, Math.round(((weight - barWeight) / 2) * 100) / 100)} {unit}</strong>
              </span>
            </div>

            {result.platesPerSide.length === 0 ? (
              <p className="text-xs text-muted font-mono">
                No plates required. Lift the bare bar.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {result.platesPerSide.map(({ plate, count }) => (
                  <div
                    key={plate.id || plate.label}
                    className="flex items-center gap-2.5 p-2.5 bg-surface border border-line rounded-xl text-xs font-mono shadow-sm"
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 shadow-sm border border-faint/60"
                      style={{ backgroundColor: plate.color }}
                    />
                    <span className="text-gold-text font-extrabold text-sm">{count}×</span>
                    <span className="text-ink font-semibold">{plate.label}</span>
                  </div>
                ))}
              </div>
            )}

            {result.remainder > 0 && (
              <div className="mt-3.5 flex items-center gap-2 text-xs font-mono text-gold-deep bg-gold/15 border border-gold/40 p-3 rounded-xl">
                <Info className="w-4 h-4 shrink-0 text-gold-text" />
                <span>
                  Remaining difference: {result.remainder} {unit} ({Math.round((result.remainder / 2) * 100) / 100} {unit} per side). Enable or add micro-plates in the editor.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-linen border-t border-line flex items-center justify-between text-xs text-muted font-mono">
          <span>
            Total Mass: <strong className="text-ink">{result.actualTotalWeight} {unit}</strong>
          </span>
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono font-bold text-xs uppercase tracking-wider transition-colors shadow-sm active:scale-95"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
