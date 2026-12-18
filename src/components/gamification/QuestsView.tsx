import React, { useState } from 'react';
import {
  ArrowLeft,
  Flame,
  Moon,
  Zap,
  Timer,
  ShieldAlert,
  Crown,
  Trophy as TrophyIcon,
  CheckCircle,
  ChevronDown,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';

export const QuestsView: React.FC = () => {
  const { trophies, workoutHistory, sessions, restDisciplinePercent, setActiveTab } = useFitness();
  const [showLocked, setShowLocked] = useState(false);

  const failureSetsCount = workoutHistory.filter((s) => s.trueFailure).length;
  const totalSessions = sessions.length;
  const rank =
    totalSessions === 0
      ? 'Getting Started'
      : failureSetsCount >= 20
      ? 'Senior Practitioner'
      : failureSetsCount >= 10
      ? 'Consistent Lifter'
      : 'Active Trainee';

  const unlockedTrophies = trophies.filter((t) => t.unlocked);
  const lockedTrophies = trophies.filter((t) => !t.unlocked);

  const getTrophyIcon = (name: string, unlocked: boolean) => {
    const cls = unlocked ? 'w-6 h-6 text-gold-text' : 'w-6 h-6 text-faint';
    switch (name) {
      case 'Flame':
        return <Flame className={cls} />;
      case 'Moon':
        return <Moon className={cls} />;
      case 'Zap':
        return <Zap className={cls} />;
      case 'Timer':
        return <Timer className={cls} />;
      case 'ShieldAlert':
        return <ShieldAlert className={cls} />;
      case 'Crown':
        return <Crown className={cls} />;
      default:
        return <TrophyIcon className={cls} />;
    }
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-5 pb-32 max-w-xl mx-auto w-full">
      {/* Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-line mb-5 gap-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink shadow-sm"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-2xl uppercase tracking-wider font-bold text-ink">
              Achievements
            </h1>
            <span className="text-xs font-sans text-muted">
              Milestones, badges &amp; training stats
            </span>
          </div>
        </div>
      </header>

      {/* Summary Banner */}
      <section className="bg-surface border border-gold/45 rounded-3xl p-5 mb-6 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-gold-text font-bold px-2.5 py-0.5 rounded bg-gold/15 border border-gold/40">
            Progress Level
          </span>
          <span className="text-xs font-mono text-muted">
            {unlockedTrophies.length} / {trophies.length} Unlocked
          </span>
        </div>

        <h2 className="font-display text-3xl uppercase font-black text-ink tracking-tight mb-4">
          {rank}
        </h2>

        {/* Real Calculated Metrics */}
        <div className="grid grid-cols-3 gap-2 text-center font-mono">
          <div className="p-2.5 rounded-2xl bg-canvas border border-ctrl">
            <span className="text-[10px] text-muted block uppercase">Workouts</span>
            <strong className="text-ink text-lg tabular-nums">{totalSessions}</strong>
          </div>
          <div className="p-2.5 rounded-2xl bg-canvas border border-ctrl">
            <span className="text-[10px] text-muted block uppercase">Failure Sets</span>
            <strong className="text-gold-text text-lg tabular-nums">{failureSetsCount}</strong>
          </div>
          <div className="p-2.5 rounded-2xl bg-canvas border border-ctrl">
            <span className="text-[10px] text-muted block uppercase">Rest Consistency</span>
            <strong className="text-ok text-lg tabular-nums">{restDisciplinePercent}%</strong>
          </div>
        </div>
      </section>

      {/* Unlocked Milestones */}
      <section className="flex-1 space-y-4">
        <div>
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-line">
            <span className="text-xs font-mono uppercase tracking-wider text-ink-2 font-semibold">
              Unlocked Milestones
            </span>
            <span className="text-xs font-mono text-muted">
              {unlockedTrophies.length} / {trophies.length}
            </span>
          </div>

          {unlockedTrophies.length === 0 ? (
            <div className="p-5 rounded-2xl bg-surface border border-line text-center text-xs font-sans text-muted">
              Complete workouts and rest targets to unlock your first achievement badge.
            </div>
          ) : (
            <div className="space-y-2.5">
              {unlockedTrophies.map((t) => (
                <div
                  key={t.id}
                  className="p-4 rounded-2xl border bg-surface border-line shadow-sm flex items-start gap-3.5"
                >
                  <div className="p-3 rounded-2xl border bg-gold/15 border-gold/40 shrink-0">
                    {getTrophyIcon(t.iconName || t.icon || 'trophy', true)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <h3 className="font-display text-lg uppercase font-bold tracking-tight text-ink">
                        {t.title}
                      </h3>
                      <span className="text-[10px] font-mono text-ok flex items-center gap-1 shrink-0 font-semibold">
                        <CheckCircle className="w-3.5 h-3.5" />
                        {t.dateUnlocked || 'Unlocked'}
                      </span>
                    </div>
                    <p className="text-xs font-sans leading-relaxed text-ink-2">{t.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Locked Milestones (Collapsible) */}
        {lockedTrophies.length > 0 && (
          <div className="bg-surface border border-line rounded-2xl overflow-hidden shadow-sm">
            <button
              type="button"
              onClick={() => setShowLocked((v) => !v)}
              aria-expanded={showLocked}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-mono uppercase tracking-wider text-muted hover:text-ink"
            >
              <span>Locked Milestones ({lockedTrophies.length})</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${showLocked ? 'rotate-180' : ''}`}
              />
            </button>

            {showLocked && (
              <div className="p-3 pt-0 border-t border-line space-y-2.5">
                {lockedTrophies.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-2xl border bg-linen/60 border-line opacity-80 flex items-start gap-3"
                  >
                    <div className="p-2.5 rounded-xl border bg-canvas border-ctrl shrink-0">
                      {getTrophyIcon(t.iconName || t.icon || 'trophy', false)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display text-base uppercase font-bold tracking-tight text-muted">
                        {t.title}
                      </h3>
                      <p className="text-xs font-sans leading-relaxed text-muted">{t.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
