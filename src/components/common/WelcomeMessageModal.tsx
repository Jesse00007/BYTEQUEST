import React, { useEffect } from 'react';
import { X, Sparkles, ArrowRight } from 'lucide-react';
import { WelcomeToastData } from '../../context/AuthContext';
import { PraxisLogo } from './PraxisLogo';
import { useBackHandler } from '../../utils/backNavigation';

interface WelcomeMessageModalProps {
  data: WelcomeToastData | null;
  onClose: () => void;
  onExploreCommunity?: () => void;
}

export const WelcomeMessageModal: React.FC<WelcomeMessageModalProps> = ({
  data,
  onClose,
  onExploreCommunity,
}) => {
  useBackHandler(Boolean(data), onClose);

  useEffect(() => {
    if (!data) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [data, onClose]);

  if (!data) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={data.title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface border border-line rounded-3xl p-6 shadow-2xl relative text-ink overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient Top Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-gold/20 blur-2xl rounded-full pointer-events-none" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-muted hover:text-ink bg-linen hover:bg-track active:scale-95 transition-all"
          aria-label="Close welcome message"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Brand Header */}
        <div className="flex items-center gap-2.5 mb-4">
          <PraxisLogo size="xs" variant="full" />
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-gold/15 border border-gold/40 text-gold-text font-bold uppercase tracking-wider">
            LOGIN #{data.loginCount}
          </span>
        </div>

        {/* Title */}
        <h2 className="font-display text-2xl font-black uppercase tracking-tight text-ink mb-2">
          {data.title}
        </h2>

        {/* Personalized Message Body */}
        <p className="text-sm text-ink-2 font-sans leading-relaxed mb-5">
          {data.body}
        </p>

        {/* Mentzer Doctrine Quote Card */}
        <div className="p-4 rounded-2xl bg-canvas border border-line mb-6">
          <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-gold-text font-semibold mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-gold" />
            <span>Heavy Duty Doctrine</span>
          </div>
          <p className="text-xs text-ink-2 italic font-sans leading-relaxed">
            {data.doctrineQuote}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2">
          {onExploreCommunity && (
            <button
              onClick={() => {
                onClose();
                onExploreCommunity();
              }}
              className="w-full py-3 px-4 rounded-2xl bg-cta hover:bg-cta-hover text-cta-ink font-bold font-mono text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-black/15 dark:shadow-black/40 active:scale-[0.98] transition-all"
            >
              <span>Enter Trainee Collective</span>
              <ArrowRight className="w-4 h-4 text-cta-accent" />
            </button>
          )}

          <button
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-2xl bg-linen hover:bg-track text-ink-2 font-mono text-xs uppercase tracking-wider transition-colors"
          >
            Acknowledge & Continue
          </button>
        </div>
      </div>
    </div>
  );
};
