const fs = require('fs');

const path = 'src/features/auth/components/LockScreen.tsx';
let content = fs.readFileSync(path, 'utf8');

content = `import React, { useEffect, useState } from "react";
import { useAppLock } from "../context/AppLockContext";
import { Fingerprint, Delete, LogOut } from "lucide-react";
import { APP_LOGO } from "@/src/features/core/constants/branding";
import { useAuth } from "@/src/features/auth/context/AuthContext";

export function LockScreen() {
  const { isLocked, isChecking, appLockEnabled, isPinLock, verifyAndUnlock } = useAppLock();
  const { signOut } = useAuth();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (isLocked && !isChecking && appLockEnabled && !isPinLock) {
      const timer = setTimeout(() => {
        handleBiometricAuth();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isLocked, isChecking, appLockEnabled, isPinLock]);

  const handleBiometricAuth = async () => {
    if (!appLockEnabled || isPinLock) return;
    await verifyAndUnlock();
  };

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
    if (window.confirm("Logging out will clear your PIN. Continue?")) {
      localStorage.removeItem("app_pin");
      await signOut();
    }
  };

  if (isChecking || !isLocked) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-gradient-to-br from-blue-900 via-cyan-900 to-emerald-900 overflow-hidden select-none">
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        <div className="mb-8 flex flex-col items-center">
          <img
            src={APP_LOGO}
            alt="FinLens"
            className="w-20 h-20 object-contain mb-6 drop-shadow-lg"
          />
          <h2 className="text-xl font-bold text-white mb-2">App Locked</h2>
          {isPinLock ? (
            <p className="text-white/80">Enter your 4-digit PIN</p>
          ) : (
            <p className="text-white/80">Use Biometrics to unlock</p>
          )}
        </div>

        {isPinLock ? (
          <div className="flex flex-col items-center w-full max-w-[280px]">
            {/* PIN Dots */}
            <div className="flex gap-4 mb-8 h-4">
              {[0, 1, 2, 3].map(i => (
                <div 
                  key={i} 
                  className={\`w-4 h-4 rounded-full border-2 \${
                    i < pin.length ? 'bg-white border-white' : 'border-white/30'
                  } transition-all\`}
                />
              ))}
            </div>

            {error && (
              <div className="mb-6 flex flex-col items-center gap-3">
                <p className="text-red-300 text-sm font-medium animate-shake">{error}</p>
                <button 
                  onClick={handleLogout}
                  className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-white text-sm transition-colors"
                >
                  <LogOut size={16} />
                  Forgot PIN? Log out
                </button>
              </div>
            )}

            {/* Keypad */}
            <div className="grid grid-cols-3 gap-x-6 gap-y-4 w-full">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                <button
                  key={num}
                  onClick={() => handlePinInput(num.toString())}
                  className="w-16 h-16 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30 text-white text-2xl font-medium flex items-center justify-center transition-colors mx-auto"
                >
                  {num}
                </button>
              ))}
              <div />
              <button
                onClick={() => handlePinInput("0")}
                className="w-16 h-16 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30 text-white text-2xl font-medium flex items-center justify-center transition-colors mx-auto"
              >
                0
              </button>
              <button
                onClick={handleDelete}
                className="w-16 h-16 rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 text-white flex items-center justify-center transition-colors mx-auto"
              >
                <Delete size={24} />
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={handleBiometricAuth}
            className="mt-8 flex items-center gap-3 px-8 py-4 bg-white/10 hover:bg-white/20 active:bg-white/30 rounded-full transition-colors text-white shadow-lg border border-white/10"
          >
            <Fingerprint className="w-6 h-6" />
            <span className="font-semibold text-[16px]">Tap to Unlock</span>
          </button>
        )}
      </div>
    </div>
  );
}
`;

fs.writeFileSync(path, content);
console.log("LockScreen patched.");
