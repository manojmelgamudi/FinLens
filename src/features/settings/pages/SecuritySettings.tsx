import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Lock, Clock, Fingerprint, ShieldAlert, KeyRound, X, SquareAsterisk } from "lucide-react";
import { useAppLock } from "@/src/features/auth/context/AppLockContext";
import { getAutoLockTiming, setAutoLockTiming, disableAppLock, checkBiometricCapabilities, enableBiometricUnlock } from "@/src/native";
import { useToast } from "@/src/features/core/context/ToastContext";

export function SecuritySettings() {
  const navigate = useNavigate();
  const { appLockEnabled, lock, refreshState, isPinLock } = useAppLock();
  const { toast } = useToast();
  
  const [autoLockTiming, setTiming] = useState("5");
  const [bioStatus, setBioStatus] = useState<string>("UNKNOWN");
  const [isLoading, setIsLoading] = useState(false);

  const [showPinModal, setShowPinModal] = useState(false);
  const [pinMode, setPinMode] = useState<"create"|"confirm"|"recovery"|"authenticate"|"recovery_key_input">("create");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [tempPin, setTempPin] = useState("");
  const [currentInput, setCurrentInput] = useState("");

  useEffect(() => {
    getAutoLockTiming().then(setTiming);
    checkBiometricCapabilities().then(res => setBioStatus(res.status));
  }, []);

  const handleTimingChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setTiming(val);
    await setAutoLockTiming(val);
    toast("Auto-Lock timing updated.", "success");
  };

  const handleToggleAppLock = async () => {
    if (appLockEnabled) {
      setIsLoading(true);
      await disableAppLock();
      localStorage.removeItem("app_pin");
      await refreshState();
      toast("App Lock disabled.", "success");
      setIsLoading(false);
    } else {
      if (bioStatus === "SUCCESS") {
        setIsLoading(true);
        const success = await enableBiometricUnlock();
        if (success) {
          await refreshState();
          toast("App Lock enabled.", "success");
        } else {
          toast("Biometric setup failed.", "error");
        }
        setIsLoading(false);
      } else {
        // Fallback or Web -> setup PIN
        setShowPinModal(true);
        setPinMode("create");
        setTempPin("");
        setCurrentInput("");
      }
    }
  };

  const handlePinInput = async (num: string) => {
    const newVal = currentInput + num;
    if (newVal.length <= 4) {
      setCurrentInput(newVal);
      
      if (newVal.length === 4) {
        if (pinMode === "create") {
          setTimeout(() => {
            setTempPin(newVal);
            setPinMode("confirm");
            setCurrentInput("");
          }, 200);
        } else if (pinMode === "authenticate") {
          const currentPin = localStorage.getItem("app_pin");
          if (newVal === currentPin) {
            setTimeout(() => {
              setPinMode("create");
              setCurrentInput("");
            }, 200);
          } else {
            toast("Incorrect PIN. Try again.", "error");
            setCurrentInput("");
          }
        } else {
          if (newVal === tempPin) {
            localStorage.setItem("app_pin", newVal);
            
            // Generate recovery key
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
            let rKey = '';
            for(let i=0; i<8; i++) {
              rKey += chars.charAt(Math.floor(Math.random() * chars.length));
            }
            const formattedKey = `FL-${rKey.substring(0,4)}-${rKey.substring(4)}`;
            localStorage.setItem("app_pin_recovery", formattedKey);
            
            // Only set the recovery key state and show recovery modal if we are creating for the first time or if the user explicitly needs it.
            // Actually, showing it every time it's changed is safe.
            setRecoveryKey(formattedKey);
            
            refreshState().then(() => {
              toast("PIN updated successfully.", "success");
              setPinMode("recovery");
            });
          } else {
            toast("PINs do not match. Try again.", "error");
            setPinMode("create");
            setTempPin("");
            setCurrentInput("");
          }
        }
      }
    }
  };

  const handleRecoveryKeyVerify = () => {
    const savedKey = localStorage.getItem("app_pin_recovery");
    if (recoveryKey === savedKey) {
      setPinMode("create");
      setCurrentInput("");
      setRecoveryKey("");
      toast("Recovery key verified. Enter new PIN.", "success");
    } else {
      toast("Incorrect recovery key.", "error");
    }
  };

  return (
    <div className="flex flex-col absolute inset-0 w-full bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
          <div className="px-6 pt-safe-top-8 pb-6 flex items-center">
            <button
              onClick={() => navigate(-1)}
              className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
            >
              <ChevronLeft size={24} />
            </button>
            <h1 className="text-[28px] font-bold text-white tracking-wide">
              App Lock
            </h1>
          </div>
        </header>
      </div>

      {showPinModal ? (
        <main className="flex-1 overflow-y-auto p-4 flex flex-col items-center justify-center bg-background">
          <div className="bg-surface w-full max-w-sm rounded-3xl p-6 shadow-sm border border-border relative">
            <button 
              onClick={() => setShowPinModal(false)}
              className="absolute top-4 right-4 text-text-secondary hover:text-text-primary bg-background rounded-full p-2"
            >
              <X size={20} />
            </button>
            
            {pinMode === "recovery" ? (
              <div className="text-center mt-2">
                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4 text-green-600 dark:text-green-400">
                  <ShieldAlert size={32} />
                </div>
                <h3 className="text-xl font-bold text-text-primary mb-4">
                  Save Your Recovery Key
                </h3>
                <p className="text-sm text-text-secondary mb-6 leading-relaxed">
                  If you forget your PIN, you can use this key to reset it. Write it down and keep it safe.
                </p>
                <div className="bg-background rounded-xl p-4 border border-border mb-8 select-all cursor-text font-mono text-lg tracking-wider text-primary font-bold">
                  {recoveryKey}
                </div>
                <button
                  onClick={() => setShowPinModal(false)}
                  className="w-full h-14 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold transition-colors"
                >
                  I've saved it securely
                </button>
              </div>
            ) : pinMode === "recovery_key_input" ? (
              <div className="w-full flex flex-col items-center">
                 <div className="text-center mt-2 mb-6">
                   <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 text-primary">
                     <ShieldAlert size={32} />
                   </div>
                   <h3 className="text-xl font-bold text-text-primary mb-2">
                     Enter Recovery Key
                   </h3>
                   <p className="text-sm text-text-secondary">
                     Enter your saved recovery key (e.g. FL-XXXX-XXXX)
                   </p>
                 </div>
                 <input 
                    type="text"
                    value={recoveryKey}
                    onChange={(e) => setRecoveryKey(e.target.value.toUpperCase())}
                    placeholder="FL-XXXX-XXXX"
                    className="w-full bg-background border border-border rounded-xl p-4 text-center text-lg font-mono mb-6 focus:outline-none focus:border-primary text-text-primary uppercase"
                 />
                 <button 
                    onClick={handleRecoveryKeyVerify}
                    className="w-full h-14 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold transition-colors mb-4"
                 >
                    Verify Key
                 </button>
                 <button
                    onClick={() => {
                      setPinMode("authenticate");
                      setRecoveryKey("");
                    }}
                    className="w-full h-14 rounded-xl bg-transparent hover:bg-border/50 text-text-primary font-semibold transition-colors border border-border"
                 >
                    Back to PIN
                 </button>
              </div>
            ) : (
              <>
                <div className="text-center mb-8 mt-2">
                  <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 text-primary">
                    <KeyRound size={32} />
                  </div>
                  <h3 className="text-xl font-bold text-text-primary mb-2">
                    {pinMode === "create" ? "Create PIN" 
                     : pinMode === "confirm" ? "Confirm PIN" 
                     : "Enter Current PIN"}
                  </h3>
                  <p className="text-sm text-text-secondary">
                    {pinMode === "create" ? "Enter a 4-digit PIN for App Lock" 
                     : pinMode === "confirm" ? "Re-enter to confirm" 
                     : "Enter your current 4-digit PIN to change it"}
                  </p>
                </div>

                <div className="flex justify-center gap-4 mb-8">
                  {[0, 1, 2, 3].map((i) => (
                    <div 
                      key={i}
                      className={`w-4 h-4 rounded-full border-2 transition-all ${
                        i < currentInput.length 
                          ? 'bg-primary border-primary' 
                          : 'border-border'
                      }`}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-4">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                    <button
                      key={num}
                      onClick={() => handlePinInput(num.toString())}
                      className="h-14 rounded-xl bg-background hover:bg-border/50 text-text-primary text-xl font-medium transition-colors border border-border shadow-sm"
                    >
                      {num}
                    </button>
                  ))}
                  <div />
                  <button
                    onClick={() => handlePinInput("0")}
                    className="h-14 rounded-xl bg-background hover:bg-border/50 text-text-primary text-xl font-medium transition-colors border border-border shadow-sm"
                  >
                    0
                  </button>
                  <button
                    onClick={() => setCurrentInput(prev => prev.slice(0, -1))}
                    className="h-14 rounded-xl bg-transparent hover:bg-border/50 text-text-secondary flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft size={24} />
                  </button>
                </div>

                {pinMode === "authenticate" && (
                  <button
                    onClick={() => {
                      setPinMode("recovery_key_input");
                      setCurrentInput("");
                    }}
                    className="mt-6 text-sm text-primary font-medium hover:underline w-full text-center"
                  >
                    Use Recovery Key
                  </button>
                )}
              </>
            )}
          </div>
        </main>
      ) : (
      <main className="flex-1 overflow-y-auto p-4 space-y-6">
        <div className="bg-surface rounded-2xl overflow-hidden border border-border">
          <div className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                {appLockEnabled && isPinLock ? <KeyRound size={18} /> : <Fingerprint size={18} />}
              </div>
              <div>
                <p className="text-sm font-medium text-text-primary">Enable App Lock</p>
                <p className="text-xs text-text-secondary">
                  {appLockEnabled 
                    ? (isPinLock ? "PIN Lock active" : "Face ID / Passcode active") 
                    : (bioStatus === "SUCCESS" ? "Use Face ID / Passcode" : "Use PIN code")}
                </p>
              </div>
            </div>
            <div className="flex items-center">
              <button
                onClick={handleToggleAppLock}
                disabled={isLoading}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  appLockEnabled ? "bg-primary" : "bg-border"
                } ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    appLockEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {appLockEnabled && (
          <div className="bg-surface rounded-2xl overflow-hidden border border-border mt-6">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                  <Clock size={18} />
                </div>
                <div>
                  <p className="text-sm font-medium text-text-primary">Auto-Lock</p>
                  <p className="text-xs text-text-secondary">Require unlock when inactive</p>
                </div>
              </div>
              <select 
                value={autoLockTiming} 
                onChange={handleTimingChange}
                className="bg-background border border-border rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="0">Immediately</option>
                <option value="1">After 1 minute</option>
                <option value="5">After 5 minutes</option>
                <option value="15">After 15 minutes</option>
                <option value="never">Never</option>
              </select>
            </div>

            {isPinLock && (
              <button
                onClick={() => {
                  setPinMode("authenticate");
                  setShowPinModal(true);
                  setCurrentInput("");
                  setRecoveryKey("");
                }}
                className="w-full p-4 border-b border-border flex items-center justify-between hover:bg-border/50 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                    <SquareAsterisk size={18} />
                  </div>
                  <p className="text-sm font-medium text-text-primary">Change PIN</p>
                </div>
              </button>
            )}

            <button
              onClick={lock}
              className="w-full p-4 flex items-center justify-between hover:bg-border/50 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                  <Lock size={18} />
                </div>
                <p className="text-sm font-medium text-text-primary">Lock Now</p>
              </div>
            </button>
          </div>
        )}
      </main>
      )}
    </div>
  );
}
