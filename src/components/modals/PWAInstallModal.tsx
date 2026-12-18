import React, { useEffect } from 'react';
import { X, Smartphone, Share, PlusSquare, ArrowDown, CheckCircle2, Download } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PraxisLogo } from '../common/PraxisLogo';
import { useBackHandler } from '../../utils/backNavigation';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();

  useBackHandler(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleNativeInstall = async () => {
    const outcome = await install();
    if (outcome === 'accepted') {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface border border-line w-full max-w-md rounded-3xl p-6 shadow-2xl relative text-ink"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-muted hover:text-ink p-2 rounded-lg hover:bg-linen transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-4">
          <PraxisLogo size="lg" variant="full" showTagline={true} />
        </div>

        <div className="text-xs font-mono font-bold uppercase tracking-widest text-gold-text">
          MOBILE APPLICATION INSTALL
        </div>

        <h3 className="text-xl font-extrabold font-display uppercase tracking-tight text-ink mt-1">
          Install PRAXIS FITNESS on Your Phone
        </h3>

        <p className="text-xs text-ink-2 mt-1 font-sans">
          Runs as a standalone full-screen mobile app with 100% offline persistence, instant load speeds, and zero app store bloat.
        </p>

        {isInstalled ? (
          <div className="my-6 p-4 rounded-xl bg-ok-soft border border-ok-border text-center">
            <CheckCircle2 className="w-8 h-8 text-ok mx-auto mb-2" />
            <div className="text-sm font-bold text-ink uppercase font-display">
              Already Installed & Running!
            </div>
            <p className="text-xs text-ok font-mono mt-1">
              You are running PRAXIS FITNESS as a standalone mobile application.
            </p>
          </div>
        ) : isInstallable ? (
          <div className="my-6 space-y-4">
            <div className="p-4 rounded-xl bg-canvas border border-line text-xs font-mono text-ink-2 space-y-2">
              <div className="text-gold-text font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Ready for Direct Installation
              </div>
              <p>
                Tap the button below to add Praxis Fitness directly to your home screen or app drawer.
              </p>
            </div>

            <button
              onClick={handleNativeInstall}
              className="w-full py-4 px-5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-display uppercase tracking-wider font-extrabold text-sm flex items-center justify-center gap-2 active:scale-98 transition-all shadow-lg shadow-black/15 dark:shadow-black/40"
            >
              <Download className="w-5 h-5 text-cta-accent" />
              Download & Install App Now
            </button>
          </div>
        ) : isIOS ? (
          <div className="my-5 space-y-3.5">
            <div className="text-xs font-mono font-bold text-ink-2 uppercase">
              Apple iOS Safari Instructions:
            </div>

            <div className="space-y-2.5 text-xs font-sans">
              <div className="p-3 rounded-xl bg-canvas border border-line flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-linen text-gold-text mt-0.5">
                  <Share className="w-4 h-4" />
                </div>
                <div>
                  <strong className="text-ink block">Step 1: Tap the Share Button</strong>
                  <span className="text-muted font-mono text-[11px]">
                    Located at the bottom of Safari's toolbar (box with arrow pointing up).
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-canvas border border-line flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-linen text-gold-text mt-0.5">
                  <PlusSquare className="w-4 h-4" />
                </div>
                <div>
                  <strong className="text-ink block">Step 2: Tap "Add to Home Screen"</strong>
                  <span className="text-muted font-mono text-[11px]">
                    Scroll down in the share options sheet and select "Add to Home Screen".
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-canvas border border-line flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-linen text-ok mt-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <strong className="text-ink block">Step 3: Tap "Add" in Top Right</strong>
                  <span className="text-muted font-mono text-[11px]">
                    The PRAXIS FITNESS icon will appear on your phone's home screen.
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="my-5 space-y-3">
            <div className="p-4 rounded-xl bg-canvas border border-line text-xs font-mono text-ink-2 space-y-2">
              <div className="text-gold-text font-bold">Installation Options:</div>
              <ul className="list-disc pl-4 space-y-1 text-muted font-sans">
                <li>
                  <strong className="text-ink">Android Chrome:</strong> Tap the 3 dots menu (⋮) in the top right, then select <strong className="text-ink">"Install app"</strong> or <strong className="text-ink">"Add to Home Screen"</strong>.
                </li>
                <li>
                  <strong className="text-ink">Desktop Chrome / Edge:</strong> Click the install icon in the address bar (top right).
                </li>
              </ul>
            </div>
          </div>
        )}

        <button
          onClick={onClose}
          className="w-full mt-2 py-2.5 rounded-xl bg-linen hover:bg-track text-xs font-mono text-ink-2 hover:text-ink transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  );
};
