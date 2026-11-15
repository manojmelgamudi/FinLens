import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { isAppLockEnabled, getAutoLockTiming, authenticateBiometric, setAppPrivacyScreen, isNativeApp } from "@/src/native";

interface AppLockContextType {
  isChecking: boolean;
  isLocked: boolean;
  appLockEnabled: boolean;
  isPinLock: boolean;
  verifyAndUnlock: (pin?: string) => Promise<boolean>;
  lock: () => void;
  refreshState: () => Promise<void>;
}

const AppLockContext = createContext<AppLockContextType | undefined>(undefined);

export function AppLockProvider({ children }: { children: React.ReactNode }) {
  const [isChecking, setIsChecking] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [appLockEnabled, setAppLockEnabled] = useState(false);
  const [isPinLock, setIsPinLock] = useState(false);

  const refreshState = useCallback(async () => {
    const nativeEnabled = await isAppLockEnabled();
    
    // On native apps (iOS/Android), always use device biometric/passcode lock instead of in-built PIN
    if (isNativeApp()) {
      localStorage.removeItem("app_pin");
      localStorage.removeItem("app_pin_recovery");
    }

    const pinEnabled = isNativeApp() ? false : !!localStorage.getItem("app_pin");
    const enabled = nativeEnabled || pinEnabled;
    setAppLockEnabled(enabled);
    setIsPinLock(pinEnabled);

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
    setAppPrivacyScreen(isLocked);
  }, [isLocked]);

  useEffect(() => {
    refreshState();
  }, [refreshState]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        localStorage.setItem("app_background_time", Date.now().toString());
      } else if (document.visibilityState === "visible") {
        if (appLockEnabled && !isLocked) {
          refreshState();
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    let appListenerHandle: any = null;
    if (isNativeApp()) {
      import('@capacitor/app').then(({ App }) => {
        appListenerHandle = App.addListener('appStateChange', ({ isActive }) => {
          if (!isActive) {
            localStorage.setItem("app_background_time", Date.now().toString());
          } else {
            if (appLockEnabled && !isLocked) {
              refreshState();
            }
          }
        });
      }).catch(console.error);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (appListenerHandle) {
        appListenerHandle.then((h: any) => h?.remove?.()).catch(() => {});
      }
    };
  }, [appLockEnabled, isLocked, refreshState]);

  const verifyAndUnlock = async (pin?: string) => {
    try {
      if (!isNativeApp()) {
        const storedPin = localStorage.getItem("app_pin");
        if (storedPin) {
          if (pin === storedPin) {
            setIsLocked(false);
            localStorage.removeItem("app_background_time");
            return true;
          }
          return false;
        }
      }
      
      const isValid = await authenticateBiometric();
      if (isValid) {
        setIsLocked(false);
        localStorage.removeItem("app_background_time");
      }
      return isValid;
    } catch (e: any) {
      return false;
    }
  };

  const lock = () => {
    if (appLockEnabled) {
      setIsLocked(true);
      localStorage.setItem("app_background_time", "0"); // Forces lock on next check
    }
  };
  
  return (
      <AppLockContext.Provider
      value={{
        isChecking,
        isLocked,
        appLockEnabled,
        isPinLock,
        verifyAndUnlock,
        lock,
        refreshState,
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

