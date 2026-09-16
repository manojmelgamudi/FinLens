import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Lock, Clock, Fingerprint, ShieldAlert } from "lucide-react";
import { useAppLock } from "@/src/features/auth/context/AppLockContext";
import { getAutoLockTiming, setAutoLockTiming, disableAppLock, checkBiometricCapabilities, enableBiometricUnlock } from "@/src/native";
import { useToast } from "@/src/features/core/context/ToastContext";

export function SecuritySettings() {
  const navigate = useNavigate();
  const { appLockEnabled, lock, refreshState } = useAppLock();
  const { toast } = useToast();
  
  const [autoLockTiming, setTiming] = useState("5");
  const [bioStatus, setBioStatus] = useState<string>("UNKNOWN");
  const [isLoading, setIsLoading] = useState(false);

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
    if (bioStatus !== "SUCCESS") return;
    
    setIsLoading(true);
    if (appLockEnabled) {
      await disableAppLock();
      await refreshState();
      toast("App Lock disabled.", "success");
    } else {
      const success = await enableBiometricUnlock();
      if (success) {
        await refreshState();
        toast("App Lock enabled.", "success");
      } else {
        toast("Biometric setup failed or was cancelled.", "error");
      }
    }
    setIsLoading(false);
  };

  const getBioSubtitle = () => {
    if (bioStatus === "NO_HARDWARE" || bioStatus === "UNSUPPORTED") return "Unavailable on this device";
    if (bioStatus === "NONE_ENROLLED") return "Set up in device settings first";
    if (bioStatus === "HW_UNAVAILABLE") return "Temporarily unavailable";
    return "Use fingerprint or face to unlock FinLens";
  };

  return (
    <div className="flex flex-col absolute inset-0 w-full bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
          <div className="px-6 pt-safe-top-32 pb-6 flex items-center">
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

      <main className="flex-1 overflow-y-auto p-4 space-y-6">
        
        {bioStatus !== "SUCCESS" && !appLockEnabled ? (
          <div className="bg-surface rounded-2xl p-6 border border-border flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 flex items-center justify-center mb-4">
              <ShieldAlert size={24} />
            </div>
            <h3 className="text-lg font-semibold text-text-primary mb-2">Biometrics Unavailable</h3>
            <p className="text-sm text-text-secondary">
              {getBioSubtitle()}
            </p>
          </div>
        ) : (
          <div className="bg-surface rounded-2xl overflow-hidden border border-border">
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                  <Fingerprint size={18} />
                </div>
                <div>
                  <p className="text-sm font-medium text-text-primary">Enable App Lock</p>
                  <p className="text-xs text-text-secondary">{getBioSubtitle()}</p>
                </div>
              </div>
              <div className="flex items-center">
                <button
                  onClick={handleToggleAppLock}
                  disabled={bioStatus !== "SUCCESS" || isLoading}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    appLockEnabled ? "bg-primary" : "bg-border"
                  } ${(bioStatus !== "SUCCESS" || isLoading) ? "opacity-50 cursor-not-allowed" : ""}`}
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
        )}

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
    </div>
  );
}
