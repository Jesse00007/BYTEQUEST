import React, { useState } from 'react';
import {
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Flame,
  Fingerprint,
  Lock,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PraxisLogo } from '../common/PraxisLogo';
import { ThemeModeSwitcher } from '../common/ThemeModeSwitcher';
import { useBackHandler } from '../../utils/backNavigation';

interface AuthOpenerScreenProps {
  onSuccess: () => void;
  onContinueAsGuest: () => void;
}

export const AuthOpenerScreen: React.FC<AuthOpenerScreenProps> = ({
  onSuccess,
  onContinueAsGuest,
}) => {
  const {
    signInWithGoogle,
    signInWithBiometrics,
    registerBiometrics,
    isBiometricsSupported,
    hasBiometricCredential,
    biometricAccount,
  } = useAuth();

  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isBioScanning, setIsBioScanning] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [showBioRegisterModal, setShowBioRegisterModal] = useState(false);
  const [bioName, setBioName] = useState('');
  const [isRegisteringBio, setIsRegisteringBio] = useState(false);

  useBackHandler(showBioRegisterModal, () => setShowBioRegisterModal(false));

  const handleGoogleAuth = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const res = await signInWithGoogle();
      if (res.success) {
        onSuccess();
      } else if (!res.cancelled && res.error) {
        setAuthError('Google sign-in could not be completed. Please try again.');
      }
    } catch {
      // Quiet fail on popup cancellation
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleBiometricAuth = async () => {
    setIsBioScanning(true);
    setAuthError(null);
    try {
      if (!hasBiometricCredential) {
        setShowBioRegisterModal(true);
        setIsBioScanning(false);
        return;
      }

      const res = await signInWithBiometrics();
      if (res.success) {
        onSuccess();
      } else if (res.needsRegistration) {
        setShowBioRegisterModal(true);
      } else if (!res.cancelled && res.error) {
        setAuthError(res.error);
      }
    } catch (err: any) {
      if (err?.name !== 'NotAllowedError') {
        setAuthError('Biometric verification failed.');
      }
    } finally {
      setIsBioScanning(false);
    }
  };

  const handleRegisterBioKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bioName.trim()) return;

    setIsRegisteringBio(true);
    setAuthError(null);
    try {
      const res = await registerBiometrics(bioName.trim());
      if (res.success) {
        setShowBioRegisterModal(false);
        onSuccess();
      } else {
        setAuthError(res.error || 'Could not set up biometric passkey.');
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Biometric passkey setup cancelled.');
    } finally {
      setIsRegisteringBio(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-between px-4 py-6 sm:py-8 max-w-lg mx-auto w-full relative selection:bg-gold/30 selection:text-ink">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-44 bg-gold/15 blur-3xl rounded-full pointer-events-none" />

      <div className="flex justify-end z-20 mb-1">
        <ThemeModeSwitcher variant="compact" />
      </div>

      {/* Brand Mark */}
      <div className="flex flex-col items-center text-center pt-1 sm:pt-2 z-10 space-y-2">
        <PraxisLogo size="xl" variant="hero" showTagline={true} />
        <span className="text-[11px] font-mono uppercase tracking-[0.28em] text-gold-text font-bold px-3 py-1 rounded-full bg-gold/15 border border-gold/40 mt-1">
          STRENGTH &amp; HYPERTROPHY TRACKER
        </span>
      </div>

      {/* Clear Value Proposition */}
      <div className="my-auto py-4 space-y-4 z-10 text-center sm:text-left">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight text-ink leading-tight">
            Structured Training. <br />
            <span className="text-gold-text">Every Set Accounted For.</span>
          </h1>
          <p className="text-xs sm:text-sm text-ink-2 font-sans mt-2 leading-relaxed max-w-md mx-auto sm:mx-0">
            Sign in with Google to sync your training history and join the Community wall, or start immediately as a Guest with full local workout, nutrition, and progress tracking.
          </p>
        </div>

        <div className="space-y-2 text-left">
          <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-sm flex items-start gap-3">
            <div className="p-2 rounded-xl bg-gold/15 border border-gold/40 text-gold-text shrink-0 mt-0.5">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <strong className="text-xs font-display uppercase tracking-wider text-ink block">
                Focused Workout Logging
              </strong>
              <p className="text-xs text-muted font-sans mt-0.5 leading-normal">
                Track working sets, reps, rest intervals, and Heavy Duty or SBD progression waves.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-sm flex items-start gap-3">
            <div className="p-2 rounded-xl bg-ok-soft border border-ok-border text-ok shrink-0 mt-0.5">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <strong className="text-xs font-display uppercase tracking-wider text-ink block">
                Recovery &amp; Overload Analytics
              </strong>
              <p className="text-xs text-muted font-sans mt-0.5 leading-normal">
                Compare every set against your prior session and monitor recovery days between workouts.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-sm flex items-start gap-3">
            <div className="p-2 rounded-xl bg-info-soft border border-info-border text-info shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <strong className="text-xs font-display uppercase tracking-wider text-ink block">
                Nutrition, Photo Vault &amp; AI Coach
              </strong>
              <p className="text-xs text-muted font-sans mt-0.5 leading-normal">
                Track macros, steps, hydration, progress photos, and ask training questions in one place.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Auth Actions */}
      <div className="space-y-2.5 pt-2 z-10">
        {authError && (
          <div className="p-3 rounded-xl bg-danger-soft border border-danger-border text-danger text-xs text-center font-mono">
            {authError}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleAuth}
          disabled={isSigningIn || isBioScanning}
          className="w-full min-h-[50px] py-3.5 px-5 rounded-2xl bg-cta hover:bg-cta-hover disabled:opacity-60 text-cta-ink font-display font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-3 shadow-lg shadow-black/15 dark:shadow-black/40 active:scale-[0.98] transition-all cursor-pointer"
        >
          {isSigningIn ? (
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-cta-accent border-t-transparent rounded-full animate-spin" />
              <span>Signing in with Google...</span>
            </div>
          ) : (
            <>
              <svg className="w-5 h-5 shrink-0 bg-white rounded-full p-0.5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Continue with Google</span>
              <ArrowRight className="w-4 h-4 ml-1 text-cta-accent" />
            </>
          )}
        </button>

        {isBiometricsSupported && (
          <button
            type="button"
            onClick={handleBiometricAuth}
            disabled={isSigningIn || isBioScanning}
            className="w-full min-h-[48px] py-3 px-5 rounded-2xl bg-surface hover:bg-linen border border-ctrl hover:border-gold text-ink font-mono text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2.5 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
          >
            {isBioScanning ? (
              <div className="flex items-center gap-2 text-gold-text">
                <div className="w-4 h-4 border-2 border-gold border-t-transparent rounded-full animate-spin" />
                <span>Checking Device Biometrics...</span>
              </div>
            ) : (
              <>
                <Fingerprint className="w-4 h-4 text-gold-text shrink-0" />
                <span>
                  {hasBiometricCredential
                    ? `Local Device Unlock (${biometricAccount?.displayName || 'Passkey'})`
                    : 'Set Up Local Device Unlock (Face ID / Touch ID)'}
                </span>
              </>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onContinueAsGuest}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-linen/80 hover:bg-linen text-ink-2 hover:text-ink text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer"
        >
          Continue as Guest (Local Data)
        </button>

        <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-muted pt-1 text-center">
          <Lock className="w-3 h-3 text-gold-text shrink-0" />
          <span>Google syncs to cloud · Device unlock &amp; Guest stay on this device</span>
        </div>
      </div>

      {/* Register Biometric Passkey Modal */}
      {showBioRegisterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-sm bg-surface border border-line rounded-3xl p-6 shadow-2xl relative space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-gold/15 border border-gold/40 text-gold-text">
                  <Fingerprint className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold uppercase text-ink">
                    Local Device Unlock
                  </h3>
                  <span className="text-[11px] font-mono text-muted">
                    Face ID / Touch ID (On-Device Only)
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBioRegisterModal(false)}
                className="p-1.5 text-muted hover:text-ink"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-ink-2 font-sans leading-relaxed">
              Register this device&apos;s biometric sensor to quickly unlock your local on-device logs. Note: this does not create a cloud account or enable Cloud Sync / AI features.
            </p>

            <form onSubmit={handleRegisterBioKey} className="space-y-4">
              <div>
                <label className="text-[11px] font-mono uppercase tracking-wider text-muted block mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={bioName}
                  onChange={(e) => setBioName(e.target.value)}
                  placeholder="e.g. Alex Mercer"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-canvas border border-ctrl text-sm text-ink placeholder-muted focus:outline-none focus:border-gold"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowBioRegisterModal(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-linen text-ink-2 text-xs font-mono"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isRegisteringBio || !bioName.trim()}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-gold hover:bg-gold-hover disabled:opacity-40 text-gold-ink font-bold font-mono text-xs uppercase tracking-wider"
                >
                  {isRegisteringBio ? 'Scanning...' : 'Save Passkey'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
