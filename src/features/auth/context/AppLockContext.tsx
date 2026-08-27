import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { isAppLockEnabled, verifyPin, getAutoLockTiming, verifyRecoveryKey, disableAppLock } from "@/src/native";

interface AppLockContextType {
  isChecking: boolean;
  isLocked: boolean;
  pinEnabled: boolean;
  failedAttempts: number;
  cooldownUntil: number | null;
  verifyAndUnlock: (pin: string) => Promise<boolean>;
  verifyAndUnlockWithRecoveryKey: (key: string) => Promise<boolean>;
  lock: () => void;
  refreshState: () => Promise<void>;
  incrementFailedAttempt: () => void;
  getCooldownRemaining: () => number;
}

const AppLockContext = createContext<AppLockContextType | undefined>(undefined);

export function AppLockProvider({ children }: { children: React.ReactNode }) {
  const [isChecking, setIsChecking] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);

  const refreshState = useCallback(async () => {
    const enabled = await isAppLockEnabled();
    setPinEnabled(enabled);

    const savedFails = localStorage.getItem("finlens_failed_attempts");
    if (savedFails) setFailedAttempts(parseInt(savedFails, 10));

    const savedCooldown = localStorage.getItem("finlens_cooldown_until");
    if (savedCooldown) {
      const until = parseInt(savedCooldown, 10);
      if (until > Date.now()) {
        setCooldownUntil(until);
      } else {
        localStorage.removeItem("finlens_cooldown_until");
        setCooldownUntil(null);
      }
    }

    if (enabled) {
      const lastBackgroundStr = localStorage.getItem("app_background_time");
      if (lastBackgroundStr) {
        const lastBackground = parseInt(lastBackgroundStr, 10);
        const timingStr = await getAutoLockTiming();
        let timeoutMs = 0;

        if (timingStr === "never") {
          setIsLocked(false);
        } else if (timingStr === "0") {
          setIsLocked(true); // Immediate
        } else {
          timeoutMs = parseInt(timingStr, 10) * 60 * 1000;
          if (Date.now() - lastBackground > timeoutMs) {
            setIsLocked(true);
          }
        }
      } else {
        // Cold start
        setIsLocked(true);
      }
    } else {
      setIsLocked(false);
    }
    
    setIsChecking(false);
  }, []);

  useEffect(() => {
    refreshState();
  }, [refreshState]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        localStorage.setItem("app_background_time", Date.now().toString());
      } else if (document.visibilityState === "visible") {
        if (pinEnabled && !isLocked) {
          refreshState();
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [pinEnabled, isLocked, refreshState]);

  const incrementFailedAttempt = () => {
    const newFails = failedAttempts + 1;
    setFailedAttempts(newFails);
    localStorage.setItem("finlens_failed_attempts", newFails.toString());

    // Cooldown logic: 
    if (newFails >= 3) {
      let cooldownSec = 30;
      if (newFails === 4) cooldownSec = 60;
      else if (newFails === 5) cooldownSec = 300;
      else if (newFails === 6) cooldownSec = 900;
      else if (newFails >= 7) cooldownSec = 3600;

      const until = Date.now() + cooldownSec * 1000;
      setCooldownUntil(until);
      localStorage.setItem("finlens_cooldown_until", until.toString());
    }
  };

  const getCooldownRemaining = () => {
    if (!cooldownUntil) return 0;
    const rem = cooldownUntil - Date.now();
    return rem > 0 ? rem : 0;
  };

  const verifyAndUnlock = async (pin: string) => {
    if (getCooldownRemaining() > 0) return false;

    const isValid = await verifyPin(pin);
    if (isValid) {
      setIsLocked(false);
      localStorage.removeItem("app_background_time");
      setFailedAttempts(0);
      setCooldownUntil(null);
      localStorage.removeItem("finlens_failed_attempts");
      localStorage.removeItem("finlens_cooldown_until");
      return true;
    } else {
      incrementFailedAttempt();
      return false;
    }
  };

  const verifyAndUnlockWithRecoveryKey = async (key: string) => {
    const isValid = await verifyRecoveryKey(key);
    if (isValid) {
      // Unlocks but doesn't reset the PIN. The caller should navigate to Reset Pin.
      // Actually we just unlock.
      setIsLocked(false);
      localStorage.removeItem("app_background_time");
      setFailedAttempts(0);
      setCooldownUntil(null);
      localStorage.removeItem("finlens_failed_attempts");
      localStorage.removeItem("finlens_cooldown_until");
      return true;
    } else {
      incrementFailedAttempt();
      return false;
    }
  };

  const lock = () => {
    if (pinEnabled) {
      setIsLocked(true);
      localStorage.setItem("app_background_time", "0"); // Forces lock on next check
    }
  };

  // We block rendering the app until `isChecking` is false
  // However, we must render the Provider itself.
  
  return (
    <AppLockContext.Provider
      value={{
        isChecking,
        isLocked,
        pinEnabled,
        failedAttempts,
        cooldownUntil,
        verifyAndUnlock,
        verifyAndUnlockWithRecoveryKey,
        lock,
        refreshState,
        incrementFailedAttempt,
        getCooldownRemaining,
      }}
    >
      {children}
    </AppLockContext.Provider>
  );
}

export function useAppLock() {
  const context = useContext(AppLockContext);
  if (context === undefined) {
    throw new Error("useAppLock must be used within an AppLockProvider");
  }
  return context;
}
