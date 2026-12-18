import React, { useState, useEffect, useRef } from 'react';
import { X, Play, Pause, RotateCcw, Plus, BellRing, CheckCircle2 } from 'lucide-react';
import { playTimerWarning, playTimerFinish } from '../../utils/audio';
import { useBackHandler } from '../../utils/backNavigation';

interface RestTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultSeconds?: number;
}

export const RestTimerModal: React.FC<RestTimerModalProps> = ({
  isOpen,
  onClose,
  defaultSeconds = 180,
}) => {
  const [totalSeconds, setTotalSeconds] = useState(defaultSeconds);
  const [secondsRemaining, setSecondsRemaining] = useState(defaultSeconds);
  const [isRunning, setIsRunning] = useState(true);
  const intervalRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setTotalSeconds(defaultSeconds);
      setSecondsRemaining(defaultSeconds);
      setIsRunning(true);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, defaultSeconds]);

  useBackHandler(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isRunning || !isOpen) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          playTimerFinish();
          setIsRunning(false);
          return 0;
        }
        if (prev <= 4) {
          playTimerWarning();
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, isOpen]);

  if (!isOpen) return null;

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const progressPercent = Math.max(
    0,
    Math.min(100, ((totalSeconds - secondsRemaining) / Math.max(1, totalSeconds)) * 100)
  );
  const isComplete = secondsRemaining === 0;

  const addTime = (secs: number) => {
    setTotalSeconds((prev) => Math.max(1, prev + secs));
    setSecondsRemaining((prev) => Math.max(0, prev + secs));
  };

  const resetTimer = (secs = defaultSeconds) => {
    setTotalSeconds(secs);
    setSecondsRemaining(secs);
    setIsRunning(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rest Timer"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-surface border border-line w-full max-w-sm rounded-3xl p-6 shadow-2xl relative text-center text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close rest timer"
          className="absolute top-4 right-4 min-w-[40px] min-h-[40px] flex items-center justify-center text-muted hover:text-ink rounded-xl hover:bg-canvas transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-gold-text uppercase tracking-widest mb-1">
          {isComplete ? (
            <CheckCircle2 className="w-4 h-4 text-ok" />
          ) : (
            <BellRing className="w-4 h-4 text-gold" />
          )}
          <span>Rest Timer</span>
        </div>

        <h3 className="text-xs text-ink-2 font-sans">
          {isComplete ? 'Rest interval complete' : 'Recover before your next exercise'}
        </h3>

        {/* Countdown Display */}
        <div className="my-7 flex flex-col items-center justify-center">
          <div className="text-6xl font-extrabold font-mono text-ink tracking-tight tabular-nums">
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </div>

          <div className="w-full bg-track h-2.5 rounded-full mt-4 overflow-hidden border border-ctrl">
            <div
              className={`h-full transition-all duration-1000 ${
                isComplete ? 'bg-ok-solid' : secondsRemaining <= 10 ? 'bg-gold' : 'bg-cta'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <p className="text-xs font-mono text-muted mt-2.5">
            {isComplete ? 'Ready for your next working set.' : 'Take adequate rest to keep set quality high.'}
          </p>
        </div>

        {/* Preset Duration Buttons */}
        <div className="grid grid-cols-4 gap-1.5 mb-5">
          {[90, 120, 180, 240].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => resetTimer(sec)}
              className={`min-h-[40px] py-2 text-xs font-mono font-bold rounded-xl border transition-colors ${
                totalSeconds === sec
                  ? 'bg-cta text-cta-ink border-cta'
                  : 'bg-canvas text-ink-2 border-ctrl hover:border-gold'
              }`}
            >
              {sec % 60 === 0 ? `${sec / 60}m` : `${sec}s`}
            </button>
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => addTime(30)}
            className="flex-1 min-h-[46px] py-2.5 px-3 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-xs font-mono font-semibold text-ink flex items-center justify-center gap-1 active:scale-95 transition-all"
          >
            <Plus className="w-4 h-4 text-gold-text" />
            <span>+30s</span>
          </button>

          <button
            type="button"
            onClick={() => setIsRunning(!isRunning)}
            className={`flex-1 min-h-[46px] py-2.5 px-4 rounded-xl font-display uppercase tracking-wider text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition-all ${
              isRunning
                ? 'bg-canvas hover:bg-linen text-ink border border-ctrl'
                : 'bg-cta hover:bg-cta-hover text-cta-ink'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4" /> <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 text-cta-accent" /> <span>Resume</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => resetTimer(totalSeconds)}
            className="min-w-[46px] min-h-[46px] rounded-xl bg-canvas hover:bg-linen border border-ctrl text-ink-2 flex items-center justify-center active:scale-95 transition-all"
            title="Reset Timer"
            aria-label="Reset Timer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] mt-4 py-2.5 rounded-xl bg-linen hover:bg-track text-xs font-mono font-semibold text-ink-2 hover:text-ink transition-colors"
        >
          {isComplete ? 'Continue Workout' : 'Skip & Continue Workout'}
        </button>
      </div>
    </div>
  );
};
