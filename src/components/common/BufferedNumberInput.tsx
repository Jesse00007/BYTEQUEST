import React, { useEffect, useState } from 'react';

interface BufferedNumberInputProps {
  value: number;
  onCommit: (next: number) => void;
  min?: number;
  max?: number;
  step?: number | string;
  integer?: boolean;
  fallback?: number;
  placeholder?: string;
  className?: string;
  title?: string;
  'aria-label'?: string;
}

export const BufferedNumberInput: React.FC<BufferedNumberInputProps> = ({
  value,
  onCommit,
  min,
  max,
  step = 'any',
  integer = false,
  fallback,
  placeholder,
  className = '',
  title,
  'aria-label': ariaLabel,
}) => {
  const [draft, setDraft] = useState<string>(() =>
    Number.isFinite(value) ? String(value) : ''
  );
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(Number.isFinite(value) ? String(value) : '');
    }
  }, [value, focused]);

  const clampValue = (num: number): number => {
    let next = integer ? Math.round(num) : Math.round(num * 100) / 100;
    if (typeof min === 'number') next = Math.max(min, next);
    if (typeof max === 'number') next = Math.min(max, next);
    return next;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);

    if (raw.trim() === '' || raw === '-' || raw.endsWith('.')) {
      return;
    }

    const parsed = integer ? parseInt(raw, 10) : parseFloat(raw);
    if (!Number.isFinite(parsed)) return;

    const belowMin = typeof min === 'number' && parsed < min;
    const aboveMax = typeof max === 'number' && parsed > max;

    // Live-update parent as soon as the typed number is within valid range;
    // allow out-of-range intermediate typing (e.g. typing "7" before "75") without snapping.
    if (!belowMin && !aboveMax) {
      onCommit(integer ? Math.round(parsed) : parsed);
    }
  };

  const handleBlur = () => {
    setFocused(false);
    const parsed = integer ? parseInt(draft, 10) : parseFloat(draft);
    if (!Number.isFinite(parsed)) {
      const safe = clampValue(fallback ?? value ?? min ?? 0);
      setDraft(String(safe));
      onCommit(safe);
      return;
    }
    const clamped = clampValue(parsed);
    setDraft(String(clamped));
    if (clamped !== value) {
      onCommit(clamped);
    }
  };

  return (
    <input
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={handleChange}
      onBlur={handleBlur}
      placeholder={placeholder}
      title={title}
      aria-label={ariaLabel}
      data-step={step}
      className={className}
    />
  );
};
