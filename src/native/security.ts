import { Preferences } from '@capacitor/preferences';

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

export function generateRecoveryKey(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Exclude ambiguous I, O, 1, 0
  let key = '';
  for (let i = 0; i < 16; i++) {
    if (i > 0 && i % 4 === 0) key += '-';
    const array = new Uint8Array(1);
    crypto.getRandomValues(array);
    key += chars[array[0] % chars.length];
  }
  return key;
}

export function normalizeRecoveryKey(key: string): string {
  return key.replace(/[^A-Z0-9]/gi, '').toUpperCase();
}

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
  const enabled = await getPref('enabled');
  return enabled === 'true';
}

export async function setAppLockPinAndRecoveryKey(pin: string, recoveryKey: string): Promise<void> {
  const pinSalt = generateSalt();
  const pinHash = await deriveHash(pin, pinSalt);
  
  const recSalt = generateSalt();
  const recHash = await deriveHash(normalizeRecoveryKey(recoveryKey), recSalt);

  await setPref('pin_salt', pinSalt);
  await setPref('pin_hash', pinHash);
  await setPref('rec_salt', recSalt);
  await setPref('rec_hash', recHash);
  await setPref('enabled', 'true');
}

export async function verifyPin(pin: string): Promise<boolean> {
  const enabled = await isAppLockEnabled();
  if (!enabled) return true;

  const salt = await getPref('pin_salt');
  const storedHash = await getPref('pin_hash');
  if (!salt || !storedHash) return false;

  const hash = await deriveHash(pin, salt);
  return hash === storedHash;
}

export async function verifyRecoveryKey(key: string): Promise<boolean> {
  const enabled = await isAppLockEnabled();
  if (!enabled) return false;

  const salt = await getPref('rec_salt');
  const storedHash = await getPref('rec_hash');
  if (!salt || !storedHash) return false;

  const hash = await deriveHash(normalizeRecoveryKey(key), salt);
  return hash === storedHash;
}

export async function resetPinWithRecoveryKey(newPin: string, recoveryKey: string): Promise<boolean> {
  const isValid = await verifyRecoveryKey(recoveryKey);
  if (!isValid) return false;

  const pinSalt = generateSalt();
  const pinHash = await deriveHash(newPin, pinSalt);
  await setPref('pin_salt', pinSalt);
  await setPref('pin_hash', pinHash);
  return true;
}

export async function regenerateRecoveryKey(currentPin: string): Promise<string | null> {
  const isValid = await verifyPin(currentPin);
  if (!isValid) return null;

  const newKey = generateRecoveryKey();
  const recSalt = generateSalt();
  const recHash = await deriveHash(normalizeRecoveryKey(newKey), recSalt);
  await setPref('rec_salt', recSalt);
  await setPref('rec_hash', recHash);
  return newKey;
}

export async function changePin(currentPin: string, newPin: string): Promise<boolean> {
  const isValid = await verifyPin(currentPin);
  if (!isValid) return false;

  const pinSalt = generateSalt();
  const pinHash = await deriveHash(newPin, pinSalt);
  await setPref('pin_salt', pinSalt);
  await setPref('pin_hash', pinHash);
  return true;
}

export async function disableAppLock(currentPin: string): Promise<boolean> {
  const isValid = await verifyPin(currentPin);
  if (!isValid) return false;

  await removePref('pin_salt');
  await removePref('pin_hash');
  await removePref('rec_salt');
  await removePref('rec_hash');
  await removePref('enabled');
  return true;
}

export async function getAutoLockTiming(): Promise<string> {
  return await getPref('auto_lock_timing') || '5'; // default 5 minutes
}

export async function setAutoLockTiming(timing: string): Promise<void> {
  await setPref('auto_lock_timing', timing);
}
