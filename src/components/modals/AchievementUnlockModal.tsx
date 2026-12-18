import React from 'react';
import { MasterAchievement } from '../../types';
import { RARITY_CONFIG } from '../../utils/gamificationEngine';
import { Trophy, Sparkles, X, Check, Award, Flame } from 'lucide-react';
import { useBackHandler } from '../../utils/backNavigation';

interface AchievementUnlockModalProps {
  achievement: MasterAchievement | null;
  onClose: () => void;
  onViewCabinet?: () => void;
}

export const AchievementUnlockModal: React.FC<AchievementUnlockModalProps> = ({
  achievement,
  onClose,
  onViewCabinet,
}) => {
  useBackHandler(Boolean(achievement), onClose);

  if (!achievement) return null;

  const rarityMeta = RARITY_CONFIG[achievement.rarity];
  const colorHex = rarityMeta.hex;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-md animate-in fade-in duration-200">
      <div
        className={`relative w-full max-w-md bg-surface border-2 ${rarityMeta.borderClass} rounded-3xl p-6 sm:p-8 shadow-2xl text-center overflow-hidden animate-in zoom-in-95 duration-300`}
        style={{
          boxShadow: `0 20px 50px -12px ${colorHex}45`,
        }}
      >
        {/* Ambient Top Glow */}
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-40 rounded-full blur-3xl opacity-25 pointer-events-none"
          style={{ background: colorHex }}
        />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-canvas border border-ctrl text-ink-2 hover:text-ink flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Ribbon */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider mb-5 border bg-gold/15 text-gold-text border-gold/40">
          <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
          <span>ACHIEVEMENT UNLOCKED</span>
        </div>

        {/* Central Trophy / Icon Badge */}
        <div className="relative mx-auto w-24 h-24 mb-5 flex items-center justify-center">
          <div
            className="absolute inset-0 rounded-2xl rotate-45 border-2 transition-transform duration-700 animate-pulse"
            style={{ borderColor: colorHex }}
          />
          <div
            className="relative z-10 w-20 h-20 rounded-xl bg-canvas flex items-center justify-center text-3xl font-display font-black shadow-sm"
            style={{ color: colorHex }}
          >
            {achievement.icon || '🏆'}
          </div>
        </div>

        {/* Rarity Pill */}
        <div className="mb-2">
          <span
            className="text-[11px] font-mono font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full border bg-canvas"
            style={{
              color: colorHex,
              borderColor: colorHex,
            }}
          >
            {rarityMeta.label} Milestone
          </span>
        </div>

        {/* Achievement Title */}
        <h3 className="text-2xl font-display font-black tracking-tight text-ink mb-2">
          {achievement.name || (achievement as any).title}
        </h3>

        {/* Achievement Description */}
        <p className="text-sm text-ink-2 leading-relaxed max-w-sm mx-auto mb-5">
          {achievement.description}
        </p>

        {/* Reward Pill */}
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-canvas border border-ctrl font-mono text-sm mb-6">
          <Flame className="w-4 h-4 text-gold fill-gold" />
          <span className="text-ink-2">XP Awarded:</span>
          <span className="font-extrabold text-gold-text">+{achievement.xpReward} XP</span>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-display font-extrabold uppercase tracking-wider text-xs active:scale-98 transition-all flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Check className="w-4 h-4 text-cta-accent" /> Continue Training
          </button>
          {onViewCabinet && (
            <button
              onClick={() => {
                onClose();
                onViewCabinet();
              }}
              className="w-full py-3 rounded-xl bg-canvas hover:bg-linen text-ink border border-ctrl font-display font-bold uppercase tracking-wider text-xs active:scale-98 transition-all flex items-center justify-center gap-1.5"
            >
              <Award className="w-4 h-4 text-gold-text" /> View Cabinet
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
