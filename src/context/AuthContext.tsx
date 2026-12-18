import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/firestoreErrors';
import { TraineeProfile, UserPrivateAccount } from '../types';
import {
  isBiometricsSupported,
  getStoredBiometricAccount,
  registerBiometricPasskey,
  authenticateWithBiometrics,
  removeBiometricAccount,
  BiometricAccount,
} from '../utils/biometrics';

export interface WelcomeToastData {
  title: string;
  greeting: string;
  body: string;
  doctrineQuote: string;
  loginCount: number;
  timestamp: string;
}

export interface AuthResult {
  success: boolean;
  cancelled?: boolean;
  needsRegistration?: boolean;
  error?: string;
}

export type AccountMode = 'cloud' | 'local_biometric' | 'guest';

const LOCAL_PROFILE_STORAGE_KEY = 'praxis_local_account_profile_v1';

interface LocalProfileOverride {
  displayName?: string;
  bio?: string;
  primarySplit?: string;
  joinedAt?: string;
}

function readLocalProfileOverride(): LocalProfileOverride {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalProfileOverride(next: LocalProfileOverride): void {
  try {
    localStorage.setItem(LOCAL_PROFILE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

interface AuthContextType {
  user: User | null;
  accountMode: AccountMode;
  traineeProfile: TraineeProfile | null;
  userPrivateAccount: UserPrivateAccount | null;
  welcomeToast: WelcomeToastData | null;
  dismissWelcomeToast: () => void;
  signInWithGoogle: () => Promise<AuthResult>;
  signOutUser: () => Promise<void>;
  updateTraineeProfile: (updates: Partial<TraineeProfile>) => Promise<void>;
  loading: boolean;

  // Local Device Unlock (WebAuthn) Layer
  isBiometricsSupported: boolean;
  hasBiometricCredential: boolean;
  biometricAccount: BiometricAccount | null;
  signInWithBiometrics: () => Promise<AuthResult>;
  registerBiometrics: (displayName?: string, email?: string) => Promise<AuthResult>;
  removeBiometrics: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLocalBioUnlocked, setIsLocalBioUnlocked] = useState<boolean>(false);
  const [traineeProfile, setTraineeProfile] = useState<TraineeProfile | null>(null);
  const [userPrivateAccount, setUserPrivateAccount] = useState<UserPrivateAccount | null>(null);
  const [welcomeToast, setWelcomeToast] = useState<WelcomeToastData | null>(null);
  const [loading, setLoading] = useState(true);

  // Biometrics state
  const [hasBiometrics, setHasBiometrics] = useState<boolean>(false);
  const [hasSavedPasskey, setHasSavedPasskey] = useState<boolean>(false);
  const [bioAccount, setBioAccount] = useState<BiometricAccount | null>(null);

  const accountMode: AccountMode = user
    ? 'cloud'
    : isLocalBioUnlocked
    ? 'local_biometric'
    : 'guest';

  // Check WebAuthn platform authenticator support on boot
  useEffect(() => {
    let isMounted = true;
    const checkSupport = async () => {
      const supported = await isBiometricsSupported();
      const stored = getStoredBiometricAccount();
      if (isMounted) {
        setHasBiometrics(supported);
        setHasSavedPasskey(Boolean(stored));
        setBioAccount(stored);
      }
    };
    checkSupport();
    return () => {
      isMounted = false;
    };
  }, []);

  // Generate an intelligent, personalized welcome message tailored to the trainee
  const generatePersonalizedWelcome = (
    displayName: string,
    email: string,
    loginCount: number
  ): WelcomeToastData => {
    const rawName = displayName || email.split('@')[0] || 'Trainee';
    const firstName = rawName.split(' ')[0];
    const capitalizedName = firstName.charAt(0).toUpperCase() + firstName.slice(1);

    const hour = new Date().getHours();
    let timeGreeting = 'Good morning';
    if (hour >= 12 && hour < 17) timeGreeting = 'Good afternoon';
    else if (hour >= 17 && hour < 22) timeGreeting = 'Good evening';
    else if (hour >= 22 || hour < 5) timeGreeting = 'Late night warrior';

    const quotes = [
      '“Intensity stimulates growth; recovery allows it to happen.” — Mike Mentzer',
      '“To produce maximum muscle size in minimum time, every fiber must be exhausted in a single all-out set.”',
      '“Progressive overload is an exact science: always add weight or reps, never sacrifice form.”',
      '“Your muscles grow only during biological rest, not in the gym.”',
      '“The mind must transcend comfort to trigger momentary concentric failure.”',
    ];
    const quote = quotes[Math.floor(Math.random() * quotes.length)];

    let title = '';
    let body = '';

    if (loginCount === 1) {
      title = `Welcome to PRAXIS FITNESS, ${capitalizedName}!`;
      body =
        'Your cloud profile is set up with structured split tracking, configurable recovery intervals, and the Trainee Community.';
    } else if (loginCount < 5) {
      title = `${timeGreeting}, ${capitalizedName}!`;
      body = `Session #${loginCount}. Check your configured recovery window and prior lifts before starting your next workout.`;
    } else {
      title = `Welcome Back, ${capitalizedName} [Session #${loginCount}]`;
      body = `Your consistency drives steady progression. Review your next planned session and focus on clean form on every working set.`;
    }

    return {
      title,
      greeting: timeGreeting,
      body,
      doctrineQuote: quote,
      loginCount,
      timestamp: new Date().toISOString(),
    };
  };

  useEffect(() => {
    let isCancelled = false;

    // Mobile Watchdog: Guaranteed timeout so phones never hang on loading screen
    const watchdogTimer = setTimeout(() => {
      if (!isCancelled) {
        setLoading(false);
      }
    }, 2200);

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (isCancelled) return;
      clearTimeout(watchdogTimer);
      setUser(currentUser);

      try {
        if (currentUser) {
          setIsLocalBioUnlocked(false);
          const userDocRef = doc(db, 'users', currentUser.uid);
          const privateDocRef = doc(db, 'users', currentUser.uid, 'private', 'account');

          let currentLoginCount = 1;
          const nowIso = new Date().toISOString();

          try {
            const userSnap = await getDoc(userDocRef);
            const privateSnap = await getDoc(privateDocRef);

            if (privateSnap.exists()) {
              const privateData = privateSnap.data() as UserPrivateAccount;
              currentLoginCount = (privateData.loginCount || 1) + 1;
            }

            const safeDefaultDisplayName = (
              currentUser.displayName ||
              currentUser.email?.split('@')[0] ||
              'Trainee'
            ).slice(0, 80);
            const safePhotoURL = (currentUser.photoURL || '').slice(0, 1024);

            // Preserve user-customized displayName if already stored in Firestore
            if (!userSnap.exists()) {
              const initialProfile: TraineeProfile = {
                userId: currentUser.uid,
                displayName: safeDefaultDisplayName,
                photoURL: safePhotoURL,
                bio: 'High-Intensity Training Devotee • Mentzer Doctrine',
                streak: 1,
                totalWorkouts: 0,
                primarySplit: 'Mentzer Ideal Routine',
                joinedAt: nowIso,
                lastActive: nowIso,
              };
              await setDoc(userDocRef, initialProfile);
              setTraineeProfile(initialProfile);
            } else {
              const existingProfile = userSnap.data() as TraineeProfile;
              const mergedDisplayName = (
                existingProfile.displayName ||
                safeDefaultDisplayName
              ).slice(0, 80);
              const mergedPhotoURL = (
                currentUser.photoURL ||
                existingProfile.photoURL ||
                ''
              ).slice(0, 1024);

              await updateDoc(userDocRef, {
                lastActive: nowIso,
                displayName: mergedDisplayName,
                photoURL: mergedPhotoURL,
              });
              setTraineeProfile({
                ...existingProfile,
                displayName: mergedDisplayName,
                photoURL: mergedPhotoURL,
                lastActive: nowIso,
              });
            }

            const welcomeData = generatePersonalizedWelcome(
              (userSnap.exists() && (userSnap.data() as TraineeProfile).displayName) ||
                currentUser.displayName ||
                '',
              currentUser.email || '',
              currentLoginCount
            );

            // Update or create private account document
            const privatePayload: UserPrivateAccount = {
              email: currentUser.email || '',
              loginCount: currentLoginCount,
              lastLoginAt: nowIso,
              welcomeMessage: welcomeData.body,
            };

            await setDoc(privateDocRef, privatePayload, { merge: true });
            setUserPrivateAccount(privatePayload);

            // Trigger personalized welcome toast
            setWelcomeToast(welcomeData);
          } catch (firestoreErr) {
            console.warn('Firestore profile sync notice (using offline session):', firestoreErr);
            setTraineeProfile({
              userId: currentUser.uid,
              displayName: (currentUser.displayName || currentUser.email?.split('@')[0] || 'Trainee').slice(0, 80),
              photoURL: (currentUser.photoURL || '').slice(0, 1024),
              bio: 'High-Intensity Training Devotee • Mentzer Doctrine',
              streak: 1,
              totalWorkouts: 0,
              primarySplit: 'Mentzer Ideal Routine',
              joinedAt: nowIso,
              lastActive: nowIso,
            });
          }
        } else {
          // Restore local guest/profile preferences if present without fabricating cloud auth
          const localOverride = readLocalProfileOverride();
          setUserPrivateAccount(null);
          setWelcomeToast(null);
          const storedBio = getStoredBiometricAccount();
          setBioAccount(storedBio);
          setHasSavedPasskey(Boolean(storedBio));

          if (localOverride.displayName || localOverride.bio || localOverride.primarySplit) {
            const nowIso = new Date().toISOString();
            setTraineeProfile({
              userId: 'guest',
              displayName: (localOverride.displayName || 'Local Trainee').slice(0, 80),
              photoURL: '',
              bio: (localOverride.bio || 'Local training profile stored on this device.').slice(0, 280),
              streak: 0,
              totalWorkouts: 0,
              primarySplit: (localOverride.primarySplit || 'Mentzer Ideal Routine').slice(0, 100),
              joinedAt: localOverride.joinedAt || nowIso,
              lastActive: nowIso,
            });
          } else {
            setTraineeProfile(null);
          }
        }
      } catch (err) {
        console.warn('Auth state processing notice:', err);
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    });

    return () => {
      isCancelled = true;
      clearTimeout(watchdogTimer);
      unsubscribe();
    };
  }, []);

  /**
   * Tidy Gmail OAuth Sign-In with quiet cancellation handling
   */
  const signInWithGoogle = async (): Promise<AuthResult> => {
    try {
      await signInWithPopup(auth, googleProvider);
      return { success: true };
    } catch (error: any) {
      if (
        error?.code === 'auth/popup-closed-by-user' ||
        error?.code === 'auth/cancelled-popup-request'
      ) {
        return { success: false, cancelled: true };
      }
      return {
        success: false,
        error: error?.message || 'Authentication could not be completed.',
      };
    }
  };

  /**
   * Local Device Unlock using WebAuthn (Face ID / Fingerprint)
   * Explicitly local-only; does not create a Firebase or cloud server session.
   */
  const signInWithBiometrics = async (): Promise<AuthResult> => {
    try {
      const result = await authenticateWithBiometrics();
      if (!result.success) {
        if (result.needsRegistration) {
          return { success: false, needsRegistration: true, error: result.error };
        }
        return { success: false, error: result.error };
      }

      if (result.account) {
        setBioAccount(result.account);
        setHasSavedPasskey(true);
        setIsLocalBioUnlocked(true);

        const localOverride = readLocalProfileOverride();
        const nowIso = new Date().toISOString();
        const bioProfile: TraineeProfile = {
          userId: result.account.userId,
          displayName: (localOverride.displayName || result.account.displayName || 'Local Trainee').slice(0, 80),
          photoURL: '',
          bio: (
            localOverride.bio ||
            'Local Device Unlock profile · On-device storage only (not cloud-synced)'
          ).slice(0, 280),
          streak: 0,
          totalWorkouts: 0,
          primarySplit: (localOverride.primarySplit || 'Mentzer Ideal Routine').slice(0, 100),
          joinedAt: result.account.createdAt,
          lastActive: nowIso,
        };
        setTraineeProfile(bioProfile);

        const welcome = generatePersonalizedWelcome(
          bioProfile.displayName,
          result.account.email,
          1
        );
        welcome.title = `Local Device Unlocked · ${bioProfile.displayName}`;
        welcome.body =
          'Your device biometric check unlocked local training logs stored on this browser. Sign in with Google anytime for Cloud Sync, Community, and AI features.';
        setWelcomeToast(welcome);

        return { success: true };
      }

      return { success: false, error: 'Could not verify local device passkey.' };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Local biometric verification failed.',
      };
    }
  };

  /**
   * Register a Local Device Unlock Credential on this device
   */
  const registerBiometrics = async (
    customName?: string,
    customEmail?: string
  ): Promise<AuthResult> => {
    const targetName =
      customName ||
      traineeProfile?.displayName ||
      user?.displayName ||
      'Local Trainee';
    const targetEmail = customEmail || user?.email || '';

    const res = await registerBiometricPasskey(targetName, targetEmail);
    if (res.success && res.account) {
      setBioAccount(res.account);
      setHasSavedPasskey(true);
      if (!user) {
        setIsLocalBioUnlocked(true);
      }
      return { success: true };
    }
    return { success: false, error: res.error || 'Failed to register local device passkey.' };
  };

  const removeBiometrics = () => {
    removeBiometricAccount();
    setBioAccount(null);
    setHasSavedPasskey(false);
    setIsLocalBioUnlocked(false);
  };

  const signOutUser = async () => {
    try {
      await signOut(auth);
      setIsLocalBioUnlocked(false);
      setTraineeProfile(null);
      setUserPrivateAccount(null);
      setWelcomeToast(null);
    } catch (error) {
      console.warn('Sign-Out notice:', error);
    }
  };

  const updateTraineeProfile = async (updates: Partial<TraineeProfile>) => {
    const sanitized: Partial<TraineeProfile> = {};
    if (typeof updates.displayName === 'string') {
      const trimmed = updates.displayName.trim().slice(0, 80);
      if (!trimmed) {
        throw new Error('Display name cannot be empty.');
      }
      sanitized.displayName = trimmed;
    }
    if (typeof updates.bio === 'string') {
      sanitized.bio = updates.bio.trim().slice(0, 280);
    }
    if (typeof updates.primarySplit === 'string') {
      sanitized.primarySplit = updates.primarySplit.trim().slice(0, 100);
    }
    if (typeof updates.photoURL === 'string') {
      sanitized.photoURL = updates.photoURL.trim().slice(0, 1024);
    }

    const nowIso = new Date().toISOString();

    if (!user) {
      // Local profile persistence for Guest / Local Device Unlock mode
      const currentOverride = readLocalProfileOverride();
      const nextOverride: LocalProfileOverride = {
        ...currentOverride,
        ...(sanitized.displayName !== undefined ? { displayName: sanitized.displayName } : {}),
        ...(sanitized.bio !== undefined ? { bio: sanitized.bio } : {}),
        ...(sanitized.primarySplit !== undefined ? { primarySplit: sanitized.primarySplit } : {}),
        joinedAt: currentOverride.joinedAt || traineeProfile?.joinedAt || nowIso,
      };
      writeLocalProfileOverride(nextOverride);

      setTraineeProfile((prev) => ({
        userId: prev?.userId || bioAccount?.userId || 'guest',
        displayName:
          sanitized.displayName || prev?.displayName || bioAccount?.displayName || 'Local Trainee',
        photoURL: prev?.photoURL || '',
        bio:
          sanitized.bio ??
          prev?.bio ??
          'Local training profile stored on this device.',
        streak: prev?.streak ?? 0,
        totalWorkouts: prev?.totalWorkouts ?? 0,
        primarySplit:
          sanitized.primarySplit ?? prev?.primarySplit ?? 'Mentzer Ideal Routine',
        joinedAt: prev?.joinedAt || nextOverride.joinedAt || nowIso,
        lastActive: nowIso,
      }));
      return;
    }

    const userDocRef = doc(db, 'users', user.uid);
    try {
      await updateDoc(userDocRef, {
        ...sanitized,
        lastActive: nowIso,
      });
      setTraineeProfile((prev) =>
        prev ? { ...prev, ...sanitized, lastActive: nowIso } : null
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const dismissWelcomeToast = () => {
    setWelcomeToast(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accountMode,
        traineeProfile,
        userPrivateAccount,
        welcomeToast,
        dismissWelcomeToast,
        signInWithGoogle,
        signOutUser,
        updateTraineeProfile,
        loading,
        isBiometricsSupported: hasBiometrics,
        hasBiometricCredential: hasSavedPasskey,
        biometricAccount: bioAccount,
        signInWithBiometrics,
        registerBiometrics,
        removeBiometrics,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
