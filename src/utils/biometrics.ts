/**
 * Web Authentication API (WebAuthn) Local Device Unlock Helper
 * Uses Face ID, Touch ID, Windows Hello, or Android Biometrics to unlock local
 * on-device data only. This is NOT cloud authentication or a Firebase session.
 */

const STORAGE_KEY = 'praxis_biometric_credential_v1';

export interface BiometricAccount {
  id: string; // Base64 credential ID
  userId: string;
  displayName: string;
  email: string;
  createdAt: string;
  lastUsedAt: string;
}

// Convert ArrayBuffer to Base64URL string
function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Convert Base64URL string to Uint8Array
function base64UrlToUint8Array(base64url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Checks if device hardware supports biometric authentication (Face ID, Fingerprint, etc.)
 */
export async function isBiometricsSupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) {
    return false;
  }
  try {
    const isAvailable = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    return Boolean(isAvailable);
  } catch {
    return false;
  }
}

/**
 * Checks if a biometric credential has already been registered on this device
 */
export function getStoredBiometricAccount(): BiometricAccount | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Registers a new biometric credential using device face / fingerprint scanner
 */
export async function registerBiometricPasskey(
  displayName: string,
  email: string = ''
): Promise<{ success: boolean; account?: BiometricAccount; error?: string }> {
  try {
    const supported = await isBiometricsSupported();
    if (!supported) {
      return {
        success: false,
        error: 'Biometric authenticator is not available on this device.',
      };
    }

    const userId = `bio_user_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const userHandle = new TextEncoder().encode(userId);
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'PRAXIS FITNESS',
          id: window.location.hostname === 'localhost' ? 'localhost' : window.location.hostname,
        },
        user: {
          id: userHandle,
          name: email || `${displayName.toLowerCase().replace(/\s+/g, '_')}@praxis.local`,
          displayName: displayName || 'Trainee',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256
          { type: 'public-key', alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform', // Built-in platform biometric sensor
          userVerification: 'required',
          requireResidentKey: false,
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { success: false, error: 'Registration cancelled.' };
    }

    const account: BiometricAccount = {
      id: bufferToBase64Url(credential.rawId),
      userId,
      displayName: displayName || 'Trainee',
      email: email || `${displayName.toLowerCase().replace(/\s+/g, '_')}@praxis.local`,
      createdAt: new Date().toISOString(),
      lastUsedAt: new Date().toISOString(),
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
    return { success: true, account };
  } catch (err: any) {
    if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') {
      return { success: false, error: 'Biometric verification was cancelled.' };
    }
    return {
      success: false,
      error: err?.message || 'Failed to register biometric credentials.',
    };
  }
}

/**
 * Authenticates the user with their device fingerprint or face scan
 */
export async function authenticateWithBiometrics(): Promise<{
  success: boolean;
  account?: BiometricAccount;
  error?: string;
  needsRegistration?: boolean;
}> {
  try {
    const supported = await isBiometricsSupported();
    if (!supported) {
      return {
        success: false,
        error: 'Biometric authenticator is not supported on this device.',
      };
    }

    const savedAccount = getStoredBiometricAccount();
    if (!savedAccount) {
      return {
        success: false,
        needsRegistration: true,
        error: 'No biometric credential registered on this device yet.',
      };
    }

    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);

    const credential = (await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            type: 'public-key',
            id: base64UrlToUint8Array(savedAccount.id).buffer as ArrayBuffer,
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { success: false, error: 'Biometric scan was cancelled.' };
    }

    // Update last used timestamp
    const updatedAccount: BiometricAccount = {
      ...savedAccount,
      lastUsedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedAccount));

    return { success: true, account: updatedAccount };
  } catch (err: any) {
    if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') {
      return { success: false, error: 'Biometric scan was cancelled.' };
    }
    return {
      success: false,
      error: err?.message || 'Biometric authentication failed.',
    };
  }
}

/**
 * Clears stored biometric passkeys from this device
 */
export function removeBiometricAccount(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
