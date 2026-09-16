import React, { useEffect } from "react";
import { useAppLock } from "../context/AppLockContext";
import { Fingerprint } from "lucide-react";
import { APP_LOGO } from "@/src/features/core/constants/branding";

export function LockScreen() {
  const { isLocked, isChecking, appLockEnabled, verifyAndUnlock } = useAppLock();

  useEffect(() => {
    // Auto-prompt biometric if enabled when lock screen appears
    if (isLocked && !isChecking && appLockEnabled) {
      // Small delay to ensure UI is visible before native prompt steals focus
      const timer = setTimeout(() => {
        handleBiometricAuth();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isLocked, isChecking, appLockEnabled]);

  const handleBiometricAuth = async () => {
    if (!appLockEnabled) return;
    await verifyAndUnlock();
  };

  // Do not render LockScreen if not locked or still checking
  if (isChecking || !isLocked) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-gradient-to-br from-blue-900 via-cyan-900 to-emerald-900 overflow-hidden select-none">
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        <div className="mb-12 flex flex-col items-center">
          <img
            src={APP_LOGO}
            alt="FinLens"
            className="w-24 h-24 object-contain mb-6 drop-shadow-lg"
          />
          <h2 className="text-2xl font-bold text-white mb-2">FinLens</h2>
          <p className="text-white/80">App is Locked</p>
        </div>

        <button
          onClick={handleBiometricAuth}
          className="mt-8 flex items-center gap-3 px-8 py-4 bg-white/10 hover:bg-white/20 active:bg-white/30 rounded-full transition-colors text-white shadow-lg border border-white/10"
        >
          <Fingerprint className="w-6 h-6" />
          <span className="font-semibold text-[16px]">Tap to Unlock</span>
        </button>
      </div>
    </div>
  );
}
