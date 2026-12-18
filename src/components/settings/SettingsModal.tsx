import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  RotateCcw,
  ShieldCheck,
  Check,
  AlertTriangle,
  Download,
  Upload,
  Smartphone,
  Fingerprint,
  LogIn,
  LogOut,
  ChevronDown,
  BookOpen,
  Minus,
  Plus,
  User,
  Cloud,
  HardDrive,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { useAuth } from '../../context/AuthContext';
import { migrateAppData, exportDataAsJson, saveAppData } from '../../utils/storage';
import { migrateAndEnsureSBDData } from '../../utils/sbdEngine';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallModal } from '../modals/PWAInstallModal';
import { PraxisLogo } from '../common/PraxisLogo';
import { ThemeModeSwitcher } from '../common/ThemeModeSwitcher';
import { useBackHandler } from '../../utils/backNavigation';

export const SettingsModal: React.FC = () => {
  const {
    appData,
    restDaysTarget,
    resetAllData,
    resetWalkingData,
    resetPhysiqueAndMacros,
    setActiveTab,
    updateProfile,
    profile,
    activeSplitProgram,
    isDemoMode,
    enterDemoMode,
    exitDemoMode,
    resetDemoData,
  } = useFitness();

  const baseRecoveryDays = profile.defaultRecoveryDays ?? 4;
  const stallBufferDays = profile.extraRestDaysDueToStalls || 0;
  const [selectedRestDays, setSelectedRestDays] = useState(baseRecoveryDays);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setSelectedRestDays(profile.defaultRecoveryDays ?? 4);
  }, [profile.defaultRecoveryDays]);
  const [showPwaModal, setShowPwaModal] = useState(false);
  const [importStatus, setImportStatus] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);
  const [bioStatus, setBioStatus] = useState<string | null>(null);
  const [confirmBioRemove, setConfirmBioRemove] = useState(false);
  const [showPhilosophy, setShowPhilosophy] = useState(false);
  const [showBiometricsSection, setShowBiometricsSection] = useState(false);
  const [showDataManagement, setShowDataManagement] = useState(false);
  const [showCategoryClear, setShowCategoryClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useBackHandler(resetConfirmOpen, () => setResetConfirmOpen(false));

  useEffect(() => {
    if (!resetConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setResetConfirmOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetConfirmOpen]);

  const {
    user,
    accountMode,
    traineeProfile,
    userPrivateAccount,
    isBiometricsSupported,
    hasBiometricCredential,
    biometricAccount,
    registerBiometrics,
    removeBiometrics,
    signInWithGoogle,
    signOutUser,
    updateTraineeProfile,
  } = useAuth();

  // Account Settings Profile Form State
  const [accountDisplayName, setAccountDisplayName] = useState(
    traineeProfile?.displayName || user?.displayName || ''
  );
  const [accountBio, setAccountBio] = useState(traineeProfile?.bio || '');
  const [accountPrimarySplit, setAccountPrimarySplit] = useState(
    traineeProfile?.primarySplit || activeSplitProgram.name
  );
  const [isSavingAccount, setIsSavingAccount] = useState(false);
  const [accountStatus, setAccountStatus] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  useEffect(() => {
    setAccountDisplayName(
      traineeProfile?.displayName || user?.displayName || biometricAccount?.displayName || ''
    );
    setAccountBio(traineeProfile?.bio || '');
    setAccountPrimarySplit(traineeProfile?.primarySplit || activeSplitProgram.name);
  }, [
    traineeProfile?.displayName,
    traineeProfile?.bio,
    traineeProfile?.primarySplit,
    user?.displayName,
    biometricAccount?.displayName,
    activeSplitProgram.name,
  ]);

  const { isInstalled, isInstallable, install } = usePWAInstall();

  const handleSaveAccountProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = accountDisplayName.trim();
    if (!trimmedName) {
      setAccountStatus({
        message: 'Display name is required (1–80 characters).',
        type: 'error',
      });
      return;
    }

    setIsSavingAccount(true);
    setAccountStatus(null);
    try {
      await updateTraineeProfile({
        displayName: trimmedName.slice(0, 80),
        bio: accountBio.trim().slice(0, 280),
        primarySplit: accountPrimarySplit.trim().slice(0, 100),
      });
      setAccountStatus({
        message: user
          ? 'Account profile updated and synced.'
          : 'Local account profile saved on this device.',
        type: 'success',
      });
      setTimeout(() => setAccountStatus(null), 3500);
    } catch (err: any) {
      setAccountStatus({
        message: err?.message || 'Could not update account profile.',
        type: 'error',
      });
    } finally {
      setIsSavingAccount(false);
    }
  };

  const handleRegisterBiometrics = async () => {
    setBioStatus('Scanning device biometrics...');
    const name = accountDisplayName.trim() || user?.displayName || traineeProfile?.displayName || 'Local Trainee';
    const email = user?.email || '';
    const res = await registerBiometrics(name, email);
    if (res.success) {
      setBioStatus('Local device unlock passkey saved.');
    } else {
      setBioStatus(res.error || 'Could not save local device passkey.');
    }
    setTimeout(() => setBioStatus(null), 4000);
  };

  const handleAdjustRestDays = (delta: number) => {
    setSelectedRestDays((prev) => {
      const next = Math.round((prev + delta) * 2) / 2;
      return Math.max(0, Math.min(14, next));
    });
  };

  const handleSaveRecovery = () => {
    updateProfile({ defaultRecoveryDays: selectedRestDays });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleClearStallBuffer = () => {
    updateProfile({ extraRestDaysDueToStalls: 0 });
  };

  const accountScopeId = user?.uid || 'guest';

  const handleExportBackup = () => {
    exportDataAsJson(appData);
  };

  const handleTriggerImport = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result;
        if (typeof text !== 'string') {
          setImportStatus({ message: 'Could not read backup file contents.', type: 'error' });
          return;
        }
        const parsed = JSON.parse(text);
        const isValidPlainObject =
          Boolean(parsed) && typeof parsed === 'object' && !Array.isArray(parsed);
        const hasValidProfile =
          Boolean(parsed?.profile) &&
          typeof parsed.profile === 'object' &&
          !Array.isArray(parsed.profile);
        const hasValidSessions = Array.isArray(parsed?.sessions);

        if (isValidPlainObject && hasValidProfile && hasValidSessions) {
          const migrated = migrateAppData(parsed);
          migrated.sbdState = migrateAndEnsureSBDData(migrated.sbdState, migrated.profile);
          saveAppData(migrated, accountScopeId);
          setImportStatus({ message: 'Backup restored. Reloading app...', type: 'success' });
          setTimeout(() => {
            window.location.reload();
          }, 1000);
        } else {
          setImportStatus({
            message: 'Invalid PRAXIS backup file. Expected profile object and sessions array.',
            type: 'error',
          });
        }
      } catch {
        setImportStatus({
          message: 'Could not parse JSON backup file. Ensure the file is valid JSON.',
          type: 'error',
        });
      } finally {
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmReset = () => {
    resetAllData();
    setResetConfirmOpen(false);
    setActiveTab('home');
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-5 pb-32 max-w-xl mx-auto w-full">
      {/* Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-line mb-5 gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink shadow-sm shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl uppercase tracking-wider font-bold text-ink truncate">
              Settings
            </h1>
            <span className="text-xs font-sans text-muted block truncate">
              Appearance, training targets, account &amp; backups
            </span>
          </div>
        </div>
        <PraxisLogo size="xs" variant="mark" />
      </header>

      <div className="space-y-6 flex-1">
        {/* 1. APPEARANCE */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-mono uppercase tracking-widest text-muted font-bold px-1">
            Appearance
          </h2>
          <div className="bg-surface border border-line rounded-3xl p-5 shadow-sm">
            <h3 className="font-display text-xl uppercase font-bold text-ink mb-1">
              Theme Mode
            </h3>
            <p className="text-xs text-ink-2 font-sans leading-relaxed mb-4">
              Choose Light, Dark, or warm blue-light-softened Easy-Eye mode.
            </p>
            <ThemeModeSwitcher variant="cards" />
          </div>
        </section>

        {/* 2. TRAINING PREFERENCES */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-mono uppercase tracking-widest text-muted font-bold px-1">
            Training Preferences
          </h2>

          {/* Recovery Interval */}
          <div className="bg-surface border border-line rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-xl uppercase font-bold text-ink mb-1">
                  Recovery Window
                </h3>
                <p className="text-xs text-ink-2 font-sans leading-relaxed">
                  Set your target rest days between scheduled training sessions (0–14 days).
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-gold-text bg-canvas border border-ctrl px-2.5 py-1 rounded-lg shrink-0">
                {restDaysTarget}d ({Math.round(restDaysTarget * 24)}h)
              </span>
            </div>

            {/* Stepper */}
            <div className="bg-canvas border border-ctrl rounded-2xl p-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleAdjustRestDays(-0.5)}
                disabled={selectedRestDays <= 0}
                aria-label="Decrease recovery window by 12 hours"
                className="min-w-[46px] min-h-[46px] rounded-xl bg-surface border border-ctrl flex items-center justify-center text-ink hover:border-gold disabled:opacity-35 disabled:pointer-events-none active:scale-95 transition-all"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="text-center">
                <div className="flex items-baseline justify-center gap-1">
                  <strong className="font-display text-3xl font-black text-ink tabular-nums">
                    {selectedRestDays}
                  </strong>
                  <span className="font-mono text-xs uppercase text-ink-2 font-bold">
                    {selectedRestDays === 1 ? 'day' : 'days'}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-muted block">
                  {selectedRestDays === 0
                    ? 'Flexible · No minimum wait'
                    : `${Math.round(selectedRestDays * 24)} hours between sessions`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleAdjustRestDays(0.5)}
                disabled={selectedRestDays >= 14}
                aria-label="Increase recovery window by 12 hours"
                className="min-w-[46px] min-h-[46px] rounded-xl bg-surface border border-ctrl flex items-center justify-center text-ink hover:border-gold disabled:opacity-35 disabled:pointer-events-none active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Presets */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 font-mono text-xs">
              {[1, 2, 3, 4, 5, 7].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setSelectedRestDays(days)}
                  className={`min-h-[48px] py-2 rounded-xl border text-center transition-all ${
                    selectedRestDays === days
                      ? 'bg-cta text-cta-ink font-bold border-cta shadow-md'
                      : 'bg-canvas text-ink-2 border-ctrl hover:border-gold'
                  }`}
                >
                  <strong className="block text-sm">{days}d</strong>
                  <span className="text-[10px] opacity-75">{days * 24}h</span>
                </button>
              ))}
            </div>

            {stallBufferDays > 0 && (
              <div className="p-3 rounded-xl bg-gold/15 border border-gold/40 flex items-center justify-between gap-2">
                <span className="text-xs font-sans text-ink-2">
                  Includes <strong className="text-ink">+{stallBufferDays}d</strong> stall recovery buffer.
                </span>
                <button
                  type="button"
                  onClick={handleClearStallBuffer}
                  className="min-h-[38px] px-3 py-1 rounded-lg bg-surface border border-ctrl text-[11px] font-mono font-bold uppercase text-ink hover:border-gold shrink-0"
                >
                  Clear Buffer
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveRecovery}
              className="w-full min-h-[46px] py-3 rounded-xl bg-linen hover:bg-track text-ink border border-ctrl font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
            >
              {savedSuccess ? (
                <>
                  <Check className="w-4 h-4 text-ok" />
                  <span>Recovery Window Saved</span>
                </>
              ) : (
                <span>Save Recovery Window</span>
              )}
            </button>
          </div>

          {/* 1RM Percentage Toggle & Weight Unit */}
          <div className="bg-surface border border-line rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg uppercase font-bold text-ink">
                  Weight Unit
                </h3>
                <p className="text-xs text-ink-2 font-sans">
                  Used across workouts, 1RM targets, and progress logs.
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-canvas border border-ctrl p-1 shrink-0">
                {(['kg', 'lbs'] as const).map((unitOpt) => (
                  <button
                    key={unitOpt}
                    type="button"
                    onClick={() => updateProfile({ unit: unitOpt })}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-mono font-bold uppercase transition-all ${
                      profile.unit === unitOpt
                        ? 'bg-cta text-cta-ink shadow-sm'
                        : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {unitOpt}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg uppercase font-bold text-ink">
                  Show 1RM Target Percentages
                </h3>
                <p className="text-xs text-ink-2 font-sans leading-relaxed">
                  Display calculated % of estimated max next to target weights in workouts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateProfile({ showPercentages: !profile.showPercentages })}
                role="switch"
                aria-checked={Boolean(profile.showPercentages)}
                aria-label="Toggle 1RM Percentage Display"
                className={`w-12 h-7 rounded-full transition-colors relative p-1 shrink-0 ${
                  profile.showPercentages ? 'bg-gold' : 'bg-ctrl'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                    profile.showPercentages ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* 3. ACCOUNT SETTINGS & SECURITY */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-mono uppercase tracking-widest text-muted font-bold px-1">
            Account Settings &amp; Security
          </h2>
          <div className="bg-surface border border-line rounded-3xl p-5 shadow-sm space-y-5">
            {/* Account Identity Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={accountDisplayName || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-2xl object-cover border border-line shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-gold/15 border border-gold/40 text-gold-text flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-xl uppercase font-bold text-ink truncate">
                      {traineeProfile?.displayName ||
                        user?.displayName ||
                        biometricAccount?.displayName ||
                        'Guest Trainee'}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border ${
                        accountMode === 'cloud'
                          ? 'bg-ok-soft text-ok border-ok-border'
                          : 'bg-canvas text-ink-2 border-ctrl'
                      }`}
                    >
                      {accountMode === 'cloud' ? (
                        <>
                          <Cloud className="w-3 h-3" />
                          <span>GOOGLE CLOUD</span>
                        </>
                      ) : accountMode === 'local_biometric' ? (
                        <>
                          <HardDrive className="w-3 h-3" />
                          <span>LOCAL DEVICE UNLOCK</span>
                        </>
                      ) : (
                        <>
                          <HardDrive className="w-3 h-3" />
                          <span>GUEST (LOCAL ONLY)</span>
                        </>
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-muted font-mono truncate mt-0.5">
                    {user?.email ||
                      (accountMode === 'local_biometric'
                        ? 'On-device profile unlocked via biometrics'
                        : 'Stored locally on this browser')}
                  </p>
                </div>
              </div>

              {user || accountMode === 'local_biometric' ? (
                <button
                  type="button"
                  onClick={signOutUser}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-surface hover:bg-linen text-ink-2 hover:text-ink border border-ctrl flex items-center gap-1.5 transition-all text-xs font-mono shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{user ? 'Sign Out' : 'Lock'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono font-bold flex items-center gap-1.5 transition-all text-xs shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5 text-cta-accent" />
                  <span>Google Sign In</span>
                </button>
              )}
            </div>

            {/* Session Metadata Summary (when available) */}
            {(user || traineeProfile?.joinedAt || userPrivateAccount) && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 rounded-2xl bg-canvas border border-line text-xs font-mono">
                <div>
                  <span className="text-[10px] text-muted uppercase block">Sync Scope</span>
                  <strong className="text-ink">
                    {user ? `UID ${user.uid.slice(0, 8)}…` : 'This Device'}
                  </strong>
                </div>
                {userPrivateAccount?.loginCount ? (
                  <div>
                    <span className="text-[10px] text-muted uppercase block">Sign-Ins</span>
                    <strong className="text-ink tabular-nums">
                      #{userPrivateAccount.loginCount}
                    </strong>
                  </div>
                ) : null}
                {traineeProfile?.joinedAt ? (
                  <div>
                    <span className="text-[10px] text-muted uppercase block">Member Since</span>
                    <strong className="text-ink">
                      {new Date(traineeProfile.joinedAt).toLocaleDateString()}
                    </strong>
                  </div>
                ) : null}
              </div>
            )}

            {/* Editable Account Profile Form */}
            <form onSubmit={handleSaveAccountProfile} className="space-y-3 pt-1 border-t border-line">
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-mono uppercase tracking-wider font-bold text-ink">
                  Profile Details
                </span>
                <span className="text-[11px] font-mono text-muted">
                  {user ? 'Synced to Community profile' : 'Saved on device'}
                </span>
              </div>

              <div>
                <label
                  htmlFor="account-display-name"
                  className="text-[11px] font-mono uppercase text-muted block mb-1"
                >
                  Display Name
                </label>
                <input
                  id="account-display-name"
                  type="text"
                  maxLength={80}
                  required
                  value={accountDisplayName}
                  onChange={(e) => setAccountDisplayName(e.target.value)}
                  placeholder="Enter your display name"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-canvas border border-ctrl text-sm text-ink placeholder-muted focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label
                  htmlFor="account-bio"
                  className="text-[11px] font-mono uppercase text-muted block mb-1"
                >
                  Training Bio / Focus ({accountBio.length}/280)
                </label>
                <textarea
                  id="account-bio"
                  rows={2}
                  maxLength={280}
                  value={accountBio}
                  onChange={(e) => setAccountBio(e.target.value)}
                  placeholder="Share your training style or goal..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-ctrl text-sm text-ink placeholder-muted focus:outline-none focus:border-gold resize-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="account-primary-split"
                    className="text-[11px] font-mono uppercase text-muted"
                  >
                    Primary Split Label
                  </label>
                  <button
                    type="button"
                    onClick={() => setAccountPrimarySplit(activeSplitProgram.name.slice(0, 100))}
                    className="text-[11px] font-mono text-gold-text hover:underline"
                  >
                    Use Active Split ({activeSplitProgram.shortName})
                  </button>
                </div>
                <input
                  id="account-primary-split"
                  type="text"
                  maxLength={100}
                  value={accountPrimarySplit}
                  onChange={(e) => setAccountPrimarySplit(e.target.value)}
                  placeholder="e.g. Mentzer Ideal Routine"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-canvas border border-ctrl text-sm text-ink placeholder-muted focus:outline-none focus:border-gold"
                />
              </div>

              {accountStatus && (
                <div
                  role="status"
                  className={`p-2.5 rounded-xl border text-xs font-mono text-center ${
                    accountStatus.type === 'error'
                      ? 'bg-danger-soft border-danger-border text-danger'
                      : 'bg-ok-soft border-ok-border text-ok'
                  }`}
                >
                  {accountStatus.message}
                </div>
              )}

              <button
                type="submit"
                disabled={isSavingAccount || !accountDisplayName.trim()}
                className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-cta hover:bg-cta-hover disabled:opacity-50 text-cta-ink font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                {isSavingAccount ? (
                  <span>Saving Profile...</span>
                ) : (
                  <>
                    <Check className="w-4 h-4 text-cta-accent" />
                    <span>Save Account Settings</span>
                  </>
                )}
              </button>
            </form>

            {/* Local Device Unlock (Biometrics) */}
            <div className="p-3.5 rounded-2xl bg-canvas border border-line">
              <button
                type="button"
                onClick={() => setShowBiometricsSection((v) => !v)}
                aria-expanded={showBiometricsSection}
                className="w-full flex items-center justify-between text-xs font-mono"
              >
                <div className="flex items-center gap-2 text-left">
                  <ShieldCheck className="w-4 h-4 text-gold-text shrink-0" />
                  <div>
                    <span className="text-ink font-semibold block">
                      Local Device Unlock (Face ID / Touch ID)
                    </span>
                    <span className="text-[10px] text-muted block font-sans">
                      Unlocks local browser data only — separate from Google Cloud Sync
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                      isBiometricsSupported
                        ? hasBiometricCredential
                          ? 'bg-ok-soft text-ok border-ok-border'
                          : 'bg-gold/15 text-gold-text border-gold/40'
                        : 'bg-track text-muted border-ctrl'
                    }`}
                  >
                    {isBiometricsSupported
                      ? hasBiometricCredential
                        ? 'CONFIGURED'
                        : 'AVAILABLE'
                      : 'UNSUPPORTED'}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-muted transition-transform ${showBiometricsSection ? 'rotate-180' : ''}`}
                  />
                </div>
              </button>

              {showBiometricsSection && (
                <div className="pt-3 mt-3 border-t border-line space-y-2.5">
                  {hasBiometricCredential && biometricAccount && (
                    <p className="text-xs text-ink-2 font-mono">
                      Device key for <strong className="text-ink">{biometricAccount.displayName}</strong> ·{' '}
                      {new Date(biometricAccount.createdAt).toLocaleDateString()}
                    </p>
                  )}

                  {bioStatus && (
                    <p className="text-xs font-mono text-gold-text text-center py-1">{bioStatus}</p>
                  )}

                  {isBiometricsSupported ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRegisterBiometrics}
                        className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-gold/20 hover:bg-gold/30 border border-gold/50 text-gold-deep font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                      >
                        <Fingerprint className="w-4 h-4" />
                        <span>
                          {hasBiometricCredential
                            ? 'Update Local Device Key'
                            : 'Enable Local Device Unlock'}
                        </span>
                      </button>

                      {hasBiometricCredential && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirmBioRemove) {
                              setConfirmBioRemove(true);
                              setTimeout(() => setConfirmBioRemove(false), 4000);
                              return;
                            }
                            setConfirmBioRemove(false);
                            removeBiometrics();
                            setBioStatus('Local device passkey removed.');
                            setTimeout(() => setBioStatus(null), 3000);
                          }}
                          className={`min-h-[44px] py-2.5 px-3.5 rounded-xl border font-mono text-xs transition-all ${
                            confirmBioRemove
                              ? 'bg-danger-solid text-white border-danger-solid font-bold'
                              : 'bg-surface hover:bg-danger-soft border-ctrl text-muted hover:text-danger'
                          }`}
                        >
                          {confirmBioRemove ? 'Confirm?' : 'Remove'}
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-muted font-sans">
                      Device biometric unlock is not supported in this browser environment.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 4. DATA MANAGEMENT (Secondary Collapsible) */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-mono uppercase tracking-widest text-muted font-bold px-1">
            Data Management
          </h2>
          <div className="bg-surface border border-line rounded-3xl p-5 shadow-sm space-y-4">
            <button
              type="button"
              onClick={() => setShowDataManagement((v) => !v)}
              aria-expanded={showDataManagement}
              className="w-full flex items-center justify-between gap-3 text-left"
            >
              <div>
                <h3 className="font-display text-lg uppercase font-bold text-ink">
                  Backups &amp; Reset
                </h3>
                <p className="text-xs text-ink-2 font-sans">
                  Export or restore JSON backups, or clear training logs.
                </p>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-muted shrink-0 transition-transform ${
                  showDataManagement ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showDataManagement && (
              <div className="space-y-4 pt-3 border-t border-line animate-in fade-in">

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".json,application/json"
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportBackup}
                className="min-h-[46px] py-3 px-3 rounded-xl bg-linen hover:bg-track text-ink font-mono text-xs font-semibold uppercase flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <Download className="w-4 h-4 text-gold-text" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={handleTriggerImport}
                className="min-h-[46px] py-3 px-3 rounded-xl bg-linen hover:bg-track text-ink font-mono text-xs font-semibold uppercase flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <Upload className="w-4 h-4 text-info" />
                <span>Import JSON</span>
              </button>
            </div>

            {importStatus && (
              <div
                role="status"
                className={`p-2.5 rounded-xl border text-xs font-mono text-center ${
                  importStatus.type === 'error'
                    ? 'bg-danger-soft border-danger-border text-danger'
                    : 'bg-ok-soft border-ok-border text-ok'
                }`}
              >
                {importStatus.message}
              </div>
            )}

            {/* Category Clear Actions (Collapsible) */}
            <div className="pt-3 border-t border-line space-y-2">
              <button
                type="button"
                onClick={() => setShowCategoryClear((v) => !v)}
                aria-expanded={showCategoryClear}
                className="w-full flex items-center justify-between text-[11px] font-mono uppercase text-muted hover:text-ink py-1"
              >
                <span>Clear Specific Logs</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showCategoryClear ? 'rotate-180' : ''}`}
                />
              </button>
              {showCategoryClear && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      resetWalkingData();
                      setImportStatus({ message: 'Walking logs cleared.', type: 'success' });
                      setTimeout(() => setImportStatus(null), 3000);
                    }}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-ink-2 font-mono text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-info" />
                    <span>Clear Walks</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetPhysiqueAndMacros();
                      setImportStatus({
                        message: 'Nutrition & body measurement logs cleared.',
                        type: 'success',
                      });
                      setTimeout(() => setImportStatus(null), 3000);
                    }}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-ink-2 font-mono text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-gold-text" />
                    <span>Clear Nutrition</span>
                  </button>
                </div>
              )}
            </div>

            {/* Isolated Demo Mode Controls */}
            <div className="pt-3 border-t border-line space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-mono font-bold text-ink uppercase block">
                    Interactive Demo Sandbox
                  </span>
                  <span className="text-[11px] font-sans text-muted block">
                    Explore PRAXIS with sample data in an isolated environment without touching personal logs.
                  </span>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                    isDemoMode
                      ? 'bg-gold/20 border-gold text-gold-deep'
                      : 'bg-canvas border-ctrl text-muted'
                  }`}
                >
                  {isDemoMode ? 'DEMO ON' : 'PERSONAL'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {isDemoMode ? (
                  <>
                    <button
                      type="button"
                      onClick={exitDemoMode}
                      className="flex-1 min-h-[42px] py-2 px-3 rounded-xl bg-cta text-cta-ink font-mono text-xs font-bold uppercase"
                    >
                      Exit Demo Mode
                    </button>
                    <button
                      type="button"
                      onClick={resetDemoData}
                      className="min-h-[42px] py-2 px-3 rounded-xl bg-canvas border border-ctrl text-ink-2 hover:text-ink font-mono text-xs font-semibold"
                    >
                      Reset Sample
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={enterDemoMode}
                    className="w-full min-h-[42px] py-2 px-3 rounded-xl bg-canvas hover:bg-linen border border-gold/50 text-gold-text font-mono text-xs font-bold uppercase"
                  >
                    Enter Isolated Demo Mode
                  </button>
                )}
              </div>
            </div>

            {/* Destructive Full Personal Reset */}
            <div className="pt-3 border-t border-line">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(true)}
                className="w-full min-h-[46px] py-3 rounded-xl bg-danger-soft hover:bg-danger-border/40 border border-danger-border text-danger font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                <AlertTriangle className="w-4 h-4 text-danger" />
                <span>{isDemoMode ? 'Reset Demo Data' : 'Reset Recorded Personal Data'}</span>
              </button>
              <span className="text-[11px] font-sans text-muted text-center block mt-1.5">
                {isDemoMode
                  ? 'Restores demo sample dataset while keeping personal logs untouched.'
                  : 'Deletes logged workouts, photos, and nutrition history while keeping splits & exercises intact.'}
              </span>
            </div>
              </div>
            )}
          </div>
        </section>

        {/* 5. APPLICATION */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-mono uppercase tracking-widest text-muted font-bold px-1">
            Application
          </h2>

          <div className="bg-surface border border-line rounded-3xl p-5 shadow-sm space-y-4">
            {/* Guide & Onboarding */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-gold-text" />
                <h3 className="font-display text-lg uppercase font-bold text-ink">
                  App Guide &amp; Onboarding
                </h3>
              </div>
              <p className="text-xs text-ink-2 font-sans leading-relaxed">
                View the 3-step quick overview or browse the full 12-part reference guide.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(
                      new CustomEvent('open-praxis-tutorial', {
                        detail: { reset: false, fullGuide: true },
                      })
                    );
                  }}
                  className="min-h-[44px] py-2.5 px-3 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono text-xs font-bold uppercase flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"
                >
                  <span>Full Guide</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem('praxis_tutorial_completed');
                    localStorage.removeItem('praxis_tutorial_step');
                    window.dispatchEvent(
                      new CustomEvent('open-praxis-tutorial', {
                        detail: { reset: true, fullGuide: false },
                      })
                    );
                  }}
                  className="min-h-[44px] py-2.5 px-3 rounded-xl bg-linen hover:bg-track text-ink font-mono text-xs font-semibold uppercase flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-muted" />
                  <span>Replay Intro</span>
                </button>
              </div>
            </div>

            {/* PWA Install */}
            <div className="pt-4 border-t border-line space-y-2.5">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-gold-text" />
                <h3 className="font-display text-lg uppercase font-bold text-ink">
                  Install Mobile App (PWA)
                </h3>
              </div>
              {isInstalled ? (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-ok-soft border border-ok-border text-ok font-mono text-xs">
                  <Check className="w-4 h-4 text-ok shrink-0" />
                  <span>Installed and running in standalone mode</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (isInstallable) {
                      install();
                    } else {
                      setShowPwaModal(true);
                    }
                  }}
                  className="w-full min-h-[46px] py-3 rounded-xl bg-linen hover:bg-track border border-ctrl text-ink font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  <Smartphone className="w-4 h-4 text-gold-text" />
                  <span>Add to Home Screen</span>
                </button>
              )}
            </div>

            {/* Collapsible App Philosophy */}
            <div className="pt-4 border-t border-line">
              <button
                type="button"
                onClick={() => setShowPhilosophy((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-sans font-semibold text-ink-2 hover:text-ink"
              >
                <span>Heavy Duty Training Principles</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showPhilosophy ? 'rotate-180' : ''}`}
                />
              </button>
              {showPhilosophy && (
                <ul className="text-xs font-sans text-ink-2 space-y-1.5 pt-3 leading-relaxed">
                  <li>
                    <strong className="text-ink">1. Intensity:</strong> Focus on quality, all-out working sets with controlled form.
                  </li>
                  <li>
                    <strong className="text-ink">2. Brevity:</strong> Keep sessions concise (1–2 working sets per exercise) to avoid junk volume.
                  </li>
                  <li>
                    <strong className="text-ink">3. Recovery:</strong> Allow sufficient rest days between sessions so strength keeps climbing.
                  </li>
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Destructive Reset Confirmation Dialog */}
      {resetConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setResetConfirmOpen(false)}
        >
          <div
            className="bg-surface border border-danger-border rounded-3xl p-6 max-w-md w-full shadow-2xl text-ink max-h-[90vh] overflow-y-auto no-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-danger-soft border border-danger-border text-danger flex items-center justify-center mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <h3 className="font-display text-2xl uppercase font-black text-ink tracking-tight mb-2">
              Reset Recorded Personal Data?
            </h3>

            <p className="text-xs text-ink-2 font-sans leading-relaxed mb-4">
              This permanently clears your logged workout activity and nutrition records while keeping your custom splits and exercise library.
            </p>

            <div className="space-y-3 mb-5 font-sans text-xs">
              <div className="p-3 rounded-xl bg-danger-soft border border-danger-border space-y-1">
                <span className="text-[11px] font-mono uppercase font-bold text-danger block">
                  Will Be Deleted:
                </span>
                <ul className="text-xs text-ink-2 list-disc list-inside space-y-0.5">
                  <li>All workout session logs &amp; set records</li>
                  <li>Progress photos &amp; nutrition history</li>
                  <li>Walk logs &amp; custom 1RM overrides</li>
                </ul>
              </div>

              <div className="p-3 rounded-xl bg-ok-soft border border-ok-border space-y-1">
                <span className="text-[11px] font-mono uppercase font-bold text-ok block">
                  Will Be Kept:
                </span>
                <ul className="text-xs text-ink-2 list-disc list-inside space-y-0.5">
                  <li>Exercise library &amp; custom exercises</li>
                  <li>Built-in and custom training splits</li>
                  <li>Theme, unit &amp; recovery settings</li>
                </ul>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportBackup}
              className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-xs font-mono font-semibold text-ink flex items-center justify-center gap-2 mb-4 transition-colors"
            >
              <Download className="w-4 h-4 text-gold-text" />
              <span>Download JSON Backup First</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="min-h-[46px] py-3 rounded-xl bg-linen hover:bg-track text-ink font-mono text-xs font-semibold uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="min-h-[46px] py-3 rounded-xl bg-danger-solid hover:bg-danger-hover text-white font-mono text-xs font-bold uppercase shadow-sm active:scale-95 transition-all"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PWA Install Modal */}
      <PWAInstallModal isOpen={showPwaModal} onClose={() => setShowPwaModal(false)} />
    </div>
  );
};
