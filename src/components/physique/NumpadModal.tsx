import React, { useState, useEffect } from 'react';
import { Check, Delete, X } from 'lucide-react';
import { useBackHandler } from '../../utils/backNavigation';

interface NumpadModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  unit: string;
  initialValue: number;
  onSave: (val: number) => void;
}

export const NumpadModal: React.FC<NumpadModalProps> = ({
  isOpen,
  onClose,
  title,
  unit,
  initialValue,
  onSave,
}) => {
  const [valueStr, setValueStr] = useState<string>(initialValue ? initialValue.toString() : '0');

  useBackHandler(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      setValueStr(initialValue ? initialValue.toString() : '0');
    }
  }, [isOpen, initialValue]);

  if (!isOpen) return null;

  const handleDigit = (digit: string) => {
    setValueStr((prev) => {
      if (prev === '0' && digit !== '.') return digit;
      if (digit === '.' && prev.includes('.')) return prev;
      return prev + digit;
    });
  };

  const handleBackspace = () => {
    setValueStr((prev) => {
      if (prev.length <= 1) return '0';
      return prev.slice(0, -1);
    });
  };

  const handleClear = () => {
    setValueStr('0');
  };

  const handleConfirm = () => {
    const parsed = parseFloat(valueStr);
    if (!isNaN(parsed) && parsed >= 0) {
      onSave(parsed);
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
    >
      <div className="bg-surface border border-line rounded-3xl p-6 max-w-xs w-full shadow-2xl relative text-ink">
        <div className="flex items-center justify-between pb-3 border-b border-line mb-4">
          <span className="text-xs font-mono uppercase tracking-widest text-gold-text font-bold">
            {title}
          </span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-canvas"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Display */}
        <div className="bg-canvas border border-ctrl rounded-2xl p-4 text-center mb-5">
          <div className="font-display text-5xl font-black text-ink tabular-nums">
            {valueStr}
          </div>
          <span className="text-xs font-mono text-muted block mt-1 uppercase tracking-wider">
            {unit}
          </span>
        </div>

        {/* Tactile Keypad */}
        <div className="grid grid-cols-3 gap-2 mb-4 font-mono">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="min-h-[52px] rounded-xl bg-canvas hover:bg-linen border border-ctrl active:scale-95 text-lg font-bold text-ink flex items-center justify-center transition-all"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={handleBackspace}
            className="min-h-[52px] rounded-xl bg-canvas hover:bg-linen border border-ctrl active:scale-95 text-ink-2 flex items-center justify-center transition-all"
            aria-label="Backspace"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleClear}
            className="py-3 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-xs font-mono font-semibold text-ink-2 uppercase"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="py-3 rounded-xl bg-cta hover:bg-cta-hover active:scale-95 text-cta-ink font-display text-base uppercase font-bold flex items-center justify-center gap-1 shadow-sm"
          >
            <Check className="w-4 h-4 text-cta-accent" />
            Enter
          </button>
        </div>
      </div>
    </div>
  );
};
