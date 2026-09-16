import { Preferences } from '@capacitor/preferences';
import { registerPlugin } from '@capacitor/core';

export interface FinLensBiometricPlugin {
  checkCapabilities(): Promise<{ status: string }>;
  enableBiometric(options: { token: string }): Promise<void>;
  authenticate(): Promise<{ token: string }>;
  disableBiometric(): Promise<void>;
  setPrivacyScreen(options: { enabled: boolean }): Promise<void>;
}

const FinLensBiometric = registerPlugin<FinLensBiometricPlugin>('FinLensBiometric');
const STORE_PREFIX = 'finlens_app_lock_';

// ---------------------------------------------------------------------------
// CRYPTOGRAPHY (Web Crypto API)
// ---------------------------------------------------------------------------

function generateSalt(): string {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function deriveHash(secret: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveBits', 'deriveKey']
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode(salt),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  const exportedKey = await crypto.subtle.exportKey('raw', key);
  const hashBuffer = new Uint8Array(exportedKey);
  return Array.from(hashBuffer, byte => byte.toString(16).padStart(2, '0')).join('');
}

// No recovery key functions needed.

// ---------------------------------------------------------------------------
// STORAGE HELPERS
// ---------------------------------------------------------------------------

async function getPref(key: string): Promise<string | null> {
  const { value } = await Preferences.get({ key: STORE_PREFIX + key });
  return value;
}

async function setPref(key: string, value: string): Promise<void> {
  await Preferences.set({ key: STORE_PREFIX + key, value });
}

async function removePref(key: string): Promise<void> {
  await Preferences.remove({ key: STORE_PREFIX + key });
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export async function isAppLockEnabled(): Promise<boolean> {
  return await isBiometricEnabled();
}

export async function disableAppLock(): Promise<boolean> {
  await disableBiometricUnlock();
  return true;
}

export async function getAutoLockTiming(): Promise<string> {
  return await getPref('auto_lock_timing') || '5'; // default 5 minutes
}

export async function setAutoLockTiming(timing: string): Promise<void> {
  await setPref('auto_lock_timing', timing);
}

// ---------------------------------------------------------------------------
// BIOMETRIC API
// ---------------------------------------------------------------------------

export async function checkBiometricCapabilities(): Promise<{ status: string }> {
  return await FinLensBiometric.checkCapabilities();
}

export async function isBiometricEnabled(): Promise<boolean> {
  const enabled = await getPref('bio_enabled');
  return enabled === 'true';
}

export async function enableBiometricUnlock(): Promise<boolean> {
  const tokenBytes = new Uint8Array(32);
  crypto.getRandomValues(tokenBytes);
  const token = Array.from(tokenBytes, byte => byte.toString(16).padStart(2, '0')).join('');

  try {
    await FinLensBiometric.enableBiometric({ token });
    
    // If native succeeds, store hash
    const bioSalt = generateSalt();
    const bioHash = await deriveHash(token, bioSalt);
    await setPref('bio_salt', bioSalt);
    await setPref('bio_hash', bioHash);
    await setPref('bio_enabled', 'true');
    return true;
  } catch (e) {
    console.error("Biometric setup failed:", e);
    return false;
  }
}

export async function authenticateBiometric(): Promise<boolean> {
  const enabled = await isBiometricEnabled();
  if (!enabled) return false;

  try {
    const { token } = await FinLensBiometric.authenticate();
    const salt = await getPref('bio_salt');
    const storedHash = await getPref('bio_hash');
    if (!salt || !storedHash) return false;

    const hash = await deriveHash(token, salt);
    return hash === storedHash;
  } catch (e: any) {
    if (e.message?.includes("KEY_INVALIDATED")) {
      // Automatic disable if keys are invalidated by new enrollments
      await disableBiometricUnlock();
    }
    throw e;
  }
}

export async function disableBiometricUnlock(): Promise<void> {
  await FinLensBiometric.disableBiometric().catch(() => {});
  await removePref('bio_salt');
  await removePref('bio_hash');
  await removePref('bio_enabled');
}

export async function setAppPrivacyScreen(enabled: boolean): Promise<void> {
  await FinLensBiometric.setPrivacyScreen({ enabled }).catch(() => {});
}
