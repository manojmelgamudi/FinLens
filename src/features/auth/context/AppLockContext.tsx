import React, { createContext, useContext, useState, useEffect, useRef } from "react";

interface AppLockContextType {
  isLocked: boolean;
  pinEnabled: boolean;
  setPin: (pin: string | null) => void;
  verifyPin: (pin: string) => boolean;
  unlock: () => void;
}

const AppLockContext = createContext<AppLockContextType | undefined>(undefined);

export function AppLockProvider({ children }: { children: React.ReactNode }) {
  const [isLocked, setIsLocked] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [savedPin, setSavedPin] = useState<string | null>(null);

  useEffect(() => {
    const storedPin = localStorage.getItem("app_pin");
    
    if (storedPin) {
      setPinEnabled(true);
      setSavedPin(storedPin);
      
      const lastBackground = localStorage.getItem("app_background_time");
      if (lastBackground) {
        setIsLocked(true);
      } else {
        setIsLocked(true); // Lock on fresh load if no background time
      }
    }
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        localStorage.setItem("app_background_time", Date.now().toString());
      } else if (document.visibilityState === "visible") {
        if (pinEnabled) {
          const lastBackground = localStorage.getItem("app_background_time");
          if (lastBackground) {
            setIsLocked(true);
          }
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [pinEnabled]);

  const setPin = (pin: string | null) => {
    if (pin) {
      localStorage.setItem("app_pin", pin);
      setSavedPin(pin);
      setPinEnabled(true);
      setIsLocked(false);
    } else {
      localStorage.removeItem("app_pin");
      setSavedPin(null);
      setPinEnabled(false);
      setIsLocked(false);
    }
  };

  const verifyPin = (pin: string) => {
    return pin === savedPin;
  };

  const unlock = () => {
    setIsLocked(false);
    localStorage.removeItem("app_background_time");
  };

  return (
    <AppLockContext.Provider
      value={{
        isLocked,
        pinEnabled,
        setPin,
        verifyPin,
        unlock,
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
