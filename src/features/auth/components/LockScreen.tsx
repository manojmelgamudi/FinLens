import React, { useEffect, useState } from "react";
import { useAppLock } from "../context/AppLockContext";
import { Fingerprint, Delete, LogOut } from "lucide-react";
import { APP_LOGO } from "@/src/features/core/constants/branding";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { isNativeApp } from "@/src/native";

export function LockScreen() {
  const { isLocked, isChecking, appLockEnabled, isPinLock, verifyAndUnlock } = useAppLock();
  const { signOut } = useAuth();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState("");

  const handleBiometricAuth = async () => {
    if (!appLockEnabled || isPinLock) return;
    await verifyAndUnlock();
  };

  useEffect(() => {
    if (isLocked) {
      setPin("");
      setError("");
      setRecoveryMode(false);
      setRecoveryInput("");
    }
    
    if (isLocked && !isChecking && appLockEnabled && !isPinLock) {
      const timer = setTimeout(() => {
        handleBiometricAuth();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isLocked, isChecking, appLockEnabled, isPinLock]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && isLocked) {
        setPin("");
        setError("");
        if (appLockEnabled && !isPinLock) {
          setTimeout(() => {
            handleBiometricAuth();
          }, 300);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    let appListenerHandle: any = null;
    if (isNativeApp()) {
      import('@capacitor/app').then(({ App }) => {
        appListenerHandle = App.addListener('appStateChange', ({ isActive }) => {
          if (isActive && isLocked && appLockEnabled && !isPinLock) {
            setTimeout(() => {
              handleBiometricAuth();
            }, 300);
          }
        });
      }).catch(console.error);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (appListenerHandle) {
        appListenerHandle.then((h: any) => h?.remove?.()).catch(() => {});
      }
    };
  }, [isLocked, appLockEnabled, isPinLock]);

  const handlePinInput = async (num: string) => {
    if (pin.length < 4) {
      const newPin = pin + num;
      setPin(newPin);
      setError("");
      
      if (newPin.length === 4) {
        const isValid = await verifyAndUnlock(newPin);
        if (!isValid) {
          setError("Incorrect PIN");
          setPin("");
        }
      }
    }
  };

  const handleDelete = () => {
    setPin(prev => prev.slice(0, -1));
    setError("");
  };

  const handleLogout = async () => {
    if (window.confirm("Logging out will clear your PIN but you must sign in again. Continue?")) {
      localStorage.removeItem("app_pin");
      localStorage.removeItem("app_pin_recovery");
      await signOut();
      window.location.reload();
    }
  };

  const handleRecoverySubmit = async () => {
    const savedKey = localStorage.getItem("app_pin_recovery");
    if (savedKey && recoveryInput.trim().toUpperCase() === savedKey.toUpperCase()) {
      // Success! Clear PIN and unlock
      localStorage.removeItem("app_pin");
      localStorage.removeItem("app_pin_recovery");
      window.location.reload();
    } else {
      setError("Invalid recovery key");
    }
  };

  if (isChecking || !isLocked) return null;

  return (
    <div className="pwa-fullscreen fixed inset-0 z-[9999] flex flex-col bg-gradient-to-br from-blue-900 via-cyan-900 to-emerald-900 overflow-hidden select-none">
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        <div className="mb-8 flex flex-col items-center">
          <img
            src={APP_LOGO}
            alt="FinLens"
            className="w-20 h-20 object-contain mb-6 drop-shadow-lg"
          />
          <h2 className="text-xl font-bold text-white mb-2">FinLens is Locked</h2>
  
        {isPinLock ? (
          !recoveryMode ? (
            <p className="text-white/80">Enter your 4-digit PIN</p>
          ) : null
        ) : (
          <p className="text-white/80">Face ID & Passcode Protected</p>
        )}
        </div>

        {isPinLock && recoveryMode ? (
          <div className="flex flex-col items-center w-full max-w-sm px-6">
            <h3 className="text-xl font-bold text-white mb-4">Reset PIN</h3>
            <p className="text-sm text-white/80 mb-6 text-center">
              Enter the Recovery Key (e.g. FL-XXXX-XXXX) that was given to you when you set up your PIN.
            </p>
            <input
              type="text"
              value={recoveryInput}
              onChange={(e) => setRecoveryInput(e.target.value)}
              placeholder="FL-XXXX-XXXX"
              className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-white/50 text-center font-mono mb-4 uppercase"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck="false"
            />
            {error && <p className="text-red-300 text-sm font-medium mb-4">{error}</p>}
            <button
              onClick={handleRecoverySubmit}
              className="w-full bg-primary hover:bg-primary/90 text-white py-3 rounded-xl font-semibold transition-colors mb-4"
            >
              Verify Key
            </button>
            <div className="w-full h-px bg-white/20 my-4" />
            <button
              onClick={handleLogout}
              className="text-white/80 hover:text-white text-sm underline underline-offset-4"
            >
              Don't have the key? Log out to reset
            </button>
            <button
              onClick={() => { setRecoveryMode(false); setError(""); }}
              className="mt-6 text-white/60 hover:text-white text-sm"
            >
              Cancel
            </button>
          </div>
        ) : isPinLock ? (
          <div className="flex flex-col items-center w-full max-w-[320px]">
            {/* PIN Dots */}
            <div className="flex gap-4 mb-8 h-4">
              {[0, 1, 2, 3].map(i => (
                <div 
                  key={i} 
                  className={`w-4 h-4 rounded-full border-2 ${
                    i < pin.length ? 'bg-white border-white' : 'border-white/30'
                  } transition-all`}
                />
              ))}
            </div>

            {error && (
              <div className="mb-6 flex flex-col items-center gap-3">
                <p className="text-red-300 text-sm font-medium animate-shake">{error}</p>
                <button 
                  onClick={() => { setRecoveryMode(true); setError(""); }}
                  className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-white text-sm transition-colors"
                >
                  <LogOut size={16} />
                  Forgot PIN?
                </button>
              </div>
            )}

            {/* Keypad */}
            <div className="grid grid-cols-3 gap-x-6 gap-y-4 w-full">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                <button
                  key={num}
                  onClick={() => handlePinInput(num.toString())}
                  className="w-20 h-20 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30 text-white text-3xl font-medium flex items-center justify-center transition-colors mx-auto"
                >
                  {num}
                </button>
              ))}
              <div />
              <button
                onClick={() => handlePinInput("0")}
                className="w-20 h-20 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30 text-white text-3xl font-medium flex items-center justify-center transition-colors mx-auto"
              >
                0
              </button>
              <button
                onClick={handleDelete}
                className="w-20 h-20 rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 text-white flex items-center justify-center transition-colors mx-auto"
              >
                <Delete size={28} />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 mt-6">
            <button
              onClick={handleBiometricAuth}
              className="flex items-center gap-3 px-8 py-4 bg-white/10 hover:bg-white/20 active:bg-white/30 rounded-full transition-all text-white shadow-lg border border-white/20 active:scale-95"
            >
              <Fingerprint className="w-6 h-6 text-emerald-400" />
              <span className="font-semibold text-[16px]">Unlock with Face ID / Passcode</span>
            </button>
            <p className="text-xs text-white/60 text-center max-w-[260px]">
              Tap above to authenticate with Face ID or enter your iPhone passcode
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
