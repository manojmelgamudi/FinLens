import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { isAppLockEnabled, getAutoLockTiming, authenticateBiometric, setAppPrivacyScreen } from "@/src/native";

interface AppLockContextType {
  isChecking: boolean;
  isLocked: boolean;
  appLockEnabled: boolean;
  verifyAndUnlock: () => Promise<boolean>;
  lock: () => void;
  refreshState: () => Promise<void>;
}

const AppLockContext = createContext<AppLockContextType | undefined>(undefined);

export function AppLockProvider({ children }: { children: React.ReactNode }) {
  const [isChecking, setIsChecking] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [appLockEnabled, setAppLockEnabled] = useState(false);

  const refreshState = useCallback(async () => {
    const enabled = await isAppLockEnabled();
    setAppLockEnabled(enabled);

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
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [appLockEnabled, isLocked, refreshState]);

  const verifyAndUnlock = async () => {
    try {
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

