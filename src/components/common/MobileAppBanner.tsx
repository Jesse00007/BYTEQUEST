import React, { useState, useEffect } from 'react';
import { Smartphone, Download, X, Sparkles, Share, ArrowRight } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallModal } from '../modals/PWAInstallModal';
import { PraxisLogo } from './PraxisLogo';

export const MobileAppBanner: React.FC = () => {
  const { isInstalled, isIOS, isInstallable, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);
  const [isDismissed, setIsDismissed] = useState(() => {
    return localStorage.getItem('praxis_mobile_banner_dismissed') === 'true';
  });

  // If already installed as a standalone app, never show the banner
  if (isInstalled || isDismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        setIsDismissed(true);
      }
    } else {
      setShowModal(true);
    }
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDismissed(true);
    localStorage.setItem('praxis_mobile_banner_dismissed', 'true');
  };

  return (
    <>
      <div
        onClick={handleInstallClick}
        className="cursor-pointer mb-5 p-3.5 rounded-2xl bg-gradient-to-r from-surface via-surface to-linen border border-gold/50 hover:border-gold shadow-md shadow-black/5 dark:shadow-black/30 transition-all group relative overflow-hidden active:scale-[0.99]"
      >
        {/* Accent Flare */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-gold/15 rounded-full blur-2xl pointer-events-none" />

        <div className="flex items-center justify-between gap-3 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-canvas border border-gold/40 flex items-center justify-center shrink-0">
              <PraxisLogo size="xs" variant="mark" />
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold">
                  DEDICATED MOBILE APP
                </span>
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-gold/20 text-gold-deep font-semibold">
                  STANDALONE
                </span>
              </div>
              <h4 className="text-xs sm:text-sm font-display font-bold uppercase text-ink mt-0.5">
                Install PRAXIS on Your Phone
              </h4>
              <p className="text-[11px] text-muted font-sans mt-0.5 leading-tight">
                Full-screen app with 0s launch time & zero browser URL bar.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleInstallClick}
              className="py-1.5 px-3 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-display font-black text-xs uppercase tracking-wider flex items-center gap-1 shadow-sm active:scale-95 transition-all"
            >
              <Download className="w-3.5 h-3.5 text-cta-accent" />
              <span>Install</span>
            </button>

            <button
              onClick={handleDismiss}
              className="p-1 rounded-lg text-muted hover:text-ink hover:bg-linen transition-colors"
              title="Dismiss"
              aria-label="Dismiss banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <PWAInstallModal isOpen={showModal} onClose={() => setShowModal(false)} />
    </>
  );
};
