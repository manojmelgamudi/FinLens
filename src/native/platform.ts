import { Capacitor } from '@capacitor/core';

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export function isPWA(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && (navigator as any).standalone === true);
}

export function isBrowser(): boolean {
  return !isNativeApp() && !isPWA();
}

export function getPlatform(): string {
  if (isNativeApp()) return Capacitor.getPlatform(); // 'ios' or 'android'
  if (isPWA()) return 'pwa';
  return 'browser';
}
