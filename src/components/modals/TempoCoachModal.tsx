import React, { useState, useEffect, useRef } from 'react';
import { X, Play, Pause, RotateCcw, Volume2, VolumeX, ShieldCheck } from 'lucide-react';
import { playConcentricCue, playEccentricTick } from '../../utils/audio';
import { useBackHandler } from '../../utils/backNavigation';

interface TempoCoachModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TempoCoachModal: React.FC<TempoCoachModalProps> = ({ isOpen, onClose }) => {
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [phase, setPhase] = useState<'UP' | 'DOWN'>('UP');
  const [currentSecondInPhase, setCurrentSecondInPhase] = useState(1);
  const [repsCount, setRepsCount] = useState(0);

  const phaseRef = useRef<'UP' | 'DOWN'>('UP');
  const secondRef = useRef<number>(1);
  const repsRef = useRef<number>(0);
  const soundRef = useRef<boolean>(true);

  phaseRef.current = phase;
  secondRef.current = currentSecondInPhase;
  repsRef.current = repsCount;
  soundRef.current = soundEnabled;

  const intervalRef = useRef<number | null>(null);

  useBackHandler(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) {
      setIsRunning(false);
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isRunning) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }

    // Tick every 1 second
    intervalRef.current = window.setInterval(() => {
      const currentPhase = phaseRef.current;
      const currentSec = secondRef.current;

      if (currentPhase === 'UP') {
        // Concentric phase: 2 seconds
        if (currentSec === 1) {
          if (soundRef.current) playConcentricCue();
          setCurrentSecondInPhase(2);
        } else {
          // Switch to DOWN phase
          if (soundRef.current) playEccentricTick(1);
          setPhase('DOWN');
          setCurrentSecondInPhase(1);
        }
      } else {
        // Eccentric phase: 4 seconds
        if (currentSec < 4) {
          const nextSec = currentSec + 1;
          if (soundRef.current) playEccentricTick(nextSec);
          setCurrentSecondInPhase(nextSec);
        } else {
          // Completed 1 full repetition!
          const nextRep = repsRef.current + 1;
          setRepsCount(nextRep);
          // Switch back to UP phase
          if (soundRef.current) playConcentricCue();
          setPhase('UP');
          setCurrentSecondInPhase(1);
        }
      }
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning]);

  if (!isOpen) return null;

  const resetCoach = () => {
    setIsRunning(false);
    setPhase('UP');
    setCurrentSecondInPhase(1);
    setRepsCount(0);
  };

  const handleStartToggle = () => {
    if (!isRunning) {
      if (phase === 'UP' && currentSecondInPhase === 1 && soundEnabled) {
        playConcentricCue();
      }
      setIsRunning(true);
    } else {
      setIsRunning(false);
    }
  };

  // Calculate percentage of phase
  const maxSec = phase === 'UP' ? 2 : 4;
  const phaseProgress = (currentSecondInPhase / maxSec) * 100;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface border border-line w-full max-w-sm rounded-3xl p-6 shadow-2xl relative text-center text-ink"
      >
        {/* Close Button */}
        <button
          type="button"
          aria-label="Close tempo coach"
          onClick={onClose}
          className="absolute top-4 right-4 text-muted hover:text-ink p-2 rounded-lg hover:bg-canvas transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-gold-text uppercase tracking-widest mb-1">
          <ShieldCheck className="w-4 h-4 text-gold" />
          REP TEMPO COACH: 2-UP / 4-DOWN
        </div>

        <p className="text-xs text-ink-2 mb-6 font-sans">
          Eliminate momentum. 2s lifting, 4s resisting gravity to failure.
        </p>

        {/* Reps Count Big Badge */}
        <div className="mb-4 bg-canvas border border-ctrl rounded-xl p-3 inline-block px-6">
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted block">REPS COMPLETED</span>
          <span className="text-4xl font-extrabold font-mono text-gold-text">{repsCount}</span>
        </div>

        {/* Dynamic Phase Indicator */}
        <div
          className={`py-6 px-4 rounded-2xl border-2 transition-all duration-300 ${
            phase === 'UP'
              ? 'bg-gold/15 border-gold text-gold-text'
              : 'bg-info-soft border-info text-info'
          }`}
        >
          <div className="text-xs font-mono font-bold uppercase tracking-widest">
            {phase === 'UP' ? 'CONCENTRIC (LIFTING)' : 'ECCENTRIC (NEGATIVE)'}
          </div>
          <div className="text-5xl font-extrabold font-display uppercase tracking-tight my-2 text-ink">
            {phase === 'UP' ? 'EXPLODE UP' : 'CONTROL DOWN'}
          </div>
          <div className="text-2xl font-mono font-bold">
            Second {currentSecondInPhase} / {phase === 'UP' ? '2' : '4'}
          </div>

          {/* Progress bar inside card */}
          <div className="w-full bg-surface h-2 rounded-full mt-3 overflow-hidden border border-ctrl">
            <div
              className={`h-full transition-all duration-1000 ${
                phase === 'UP' ? 'bg-gold' : 'bg-info-solid'
              }`}
              style={{ width: `${phaseProgress}%` }}
            />
          </div>
        </div>

        {/* Audio Mute & Instructions */}
        <div className="flex items-center justify-between text-xs font-mono text-ink-2 my-4 px-2">
          <span>Audio Cues:</span>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-canvas hover:bg-linen border border-ctrl text-ink transition-colors"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-ok" /> ON
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 text-muted" /> MUTED
              </>
            )}
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={handleStartToggle}
            className={`flex-1 py-3 px-4 rounded-xl font-display uppercase tracking-wider text-base font-bold flex items-center justify-center gap-2 active:scale-95 transition-all ${
              isRunning
                ? 'bg-canvas hover:bg-linen text-ink border border-ctrl'
                : 'bg-cta hover:bg-cta-hover text-cta-ink'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-5 h-5" /> Pause Tempo
              </>
            ) : (
              <>
                <Play className="w-5 h-5 text-cta-accent" /> Start Cadence
              </>
            )}
          </button>

          <button
            onClick={resetCoach}
            className="w-12 h-12 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-ink-2 flex items-center justify-center active:scale-95 transition-all"
            title="Reset Tempo"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[11px] text-muted font-mono mt-4 leading-relaxed">
          "If you lower the weight in 1 second, gravity did the work. 4 seconds negative forces continuous motor unit recruitment."
        </p>
      </div>
    </div>
  );
};
