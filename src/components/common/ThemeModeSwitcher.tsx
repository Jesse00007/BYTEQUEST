import React, { useState, useRef, useEffect } from 'react';
import { Sun, Moon, Eye, Check } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { ThemeMode } from '../../types';

interface ThemeModeSwitcherProps {
  variant?: 'segmented' | 'compact' | 'cards';
  className?: string;
}

const OPTIONS: {
  id: ThemeMode;
  label: string;
  shortLabel: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
  swatches: [string, string, string];
}[] = [
  {
    id: 'light',
    label: 'Light Mode',
    shortLabel: 'Light',
    desc: 'Crisp alabaster & white daylight clarity',
    icon: Sun,
    swatches: ['#F7F5F0', '#FFFFFF', '#231A16'],
  },
  {
    id: 'dark',
    label: 'Dark Mode',
    shortLabel: 'Dark',
    desc: 'Smoked obsidian & luminous brushed gold',
    icon: Moon,
    swatches: ['#14100E', '#1D1714', '#C5A059'],
  },
  {
    id: 'easy-eye',
    label: 'Easy-Eye Mode',
    shortLabel: 'Easy Eye',
    desc: 'Warm low-glare parchment, blue-light softened',
    icon: Eye,
    swatches: ['#EAE3D2', '#F2ECE0', '#2E2821'],
  },
];

export const ThemeModeSwitcher: React.FC<ThemeModeSwitcherProps> = ({
  variant = 'segmented',
  className = '',
}) => {
  const { theme, setTheme } = useTheme();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [popoverOpen]);

  const activeOption = OPTIONS.find((o) => o.id === theme) || OPTIONS[0];
  const ActiveIcon = activeOption.icon;

  if (variant === 'cards') {
    return (
      <div className={`grid grid-cols-3 gap-2.5 ${className}`}>
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const isActive = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              aria-pressed={isActive}
              className={`p-3 rounded-2xl border text-left transition-all active:scale-[0.98] flex flex-col justify-between gap-2.5 ${
                isActive
                  ? 'bg-linen border-gold shadow-sm ring-1 ring-gold/40'
                  : 'bg-canvas border-ctrl hover:border-gold/60'
              }`}
            >
              {/* Mini Swatch Preview */}
              <div className="flex items-center justify-between">
                <div className="flex items-center -space-x-1">
                  {opt.swatches.map((hex, i) => (
                    <span
                      key={i}
                      className="w-4 h-4 rounded-full border border-ctrl shadow-xs"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                {isActive && (
                  <span className="w-4 h-4 rounded-full bg-gold text-gold-ink flex items-center justify-center">
                    <Check className="w-2.5 h-2.5" />
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-center gap-1.5">
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-gold-text' : 'text-muted'}`} />
                  <span className="font-mono text-xs font-bold text-ink whitespace-nowrap">
                    {opt.shortLabel}
                  </span>
                </div>
                <p className="text-[10px] text-muted font-sans mt-1 leading-snug">
                  {opt.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label="Visual Theme Mode"
        className={`inline-flex items-center gap-1 p-1 rounded-xl bg-linen border border-ctrl ${className}`}
      >
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const isActive = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              aria-pressed={isActive}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-surface text-ink border border-line shadow-xs'
                  : 'text-muted hover:text-ink border border-transparent'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-gold-text' : ''}`} />
              <span>{opt.shortLabel}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // Compact header trigger with 3-option popover
  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setPopoverOpen((prev) => !prev)}
        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-gold-text hover:border-gold shadow-sm active:scale-95 transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0"
        aria-label={`Appearance mode: ${activeOption.label}`}
        aria-expanded={popoverOpen}
        title="Switch Light, Dark, or Easy-Eye Mode"
      >
        <ActiveIcon className="w-4 h-4 text-gold-text shrink-0" />
        <span className="hidden sm:inline text-[11px] font-mono font-bold uppercase tracking-wide">
          {activeOption.shortLabel}
        </span>
      </button>

      {popoverOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-56 rounded-2xl bg-surface border border-line shadow-2xl p-1.5 z-50 animate-in fade-in duration-150"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-widest text-muted font-bold">
            Display Mode
          </div>
          {OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isActive = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={isActive}
                onClick={() => {
                  setTheme(opt.id);
                  setPopoverOpen(false);
                }}
                className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left transition-colors ${
                  isActive
                    ? 'bg-linen text-ink font-semibold'
                    : 'text-ink-2 hover:bg-canvas hover:text-ink'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-canvas border border-ctrl flex items-center justify-center shrink-0">
                    <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-gold-text' : 'text-muted'}`} />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-mono font-bold block truncate">{opt.shortLabel}</span>
                    <span className="text-[10px] text-muted font-sans block truncate">{opt.desc}</span>
                  </div>
                </div>
                {isActive && <Check className="w-3.5 h-3.5 text-gold-text shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
