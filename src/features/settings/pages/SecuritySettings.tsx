import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Lock, KeyRound, Clock, ShieldAlert, X } from "lucide-react";
import { useAppLock } from "@/src/features/auth/context/AppLockContext";
import { getAutoLockTiming, setAutoLockTiming, disableAppLock, verifyPin, regenerateRecoveryKey } from "@/src/native";
import { useToast } from "@/src/features/core/context/ToastContext";
import { motion, AnimatePresence } from "motion/react";

export function SecuritySettings() {
  const navigate = useNavigate();
  const { pinEnabled, lock, refreshState } = useAppLock();
  const { toast } = useToast();
  
  const [autoLockTiming, setTiming] = useState("5");
  const [verifyMode, setVerifyMode] = useState<"disable" | "regenerate" | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);

  useEffect(() => {
    getAutoLockTiming().then(setTiming);
  }, []);

  const handleTimingChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setTiming(val);
    await setAutoLockTiming(val);
    toast("Auto-Lock timing updated.", "success");
  };

  const handleVerifySuccess = async (pin: string) => {
    if (verifyMode === "disable") {
      await disableAppLock(pin);
      await refreshState();
      setVerifyMode(null);
      toast("App Lock has been removed.", "success");
    } else if (verifyMode === "regenerate") {
      const generated = await regenerateRecoveryKey(pin);
      setVerifyMode(null);
      if (generated) {
        setNewKey(generated);
      } else {
        toast("Could not generate key.", "error");
      }
    }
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
        
        {!pinEnabled ? (
          <div className="bg-surface rounded-2xl p-6 border border-border flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-4">
              <ShieldAlert size={24} />
            </div>
            <h3 className="text-lg font-semibold text-text-primary mb-2">App Lock is Disabled</h3>
            <p className="text-sm text-text-secondary mb-6">
              Protect your financial data with a PIN. App Lock works completely offline.
            </p>
            <button
              onClick={() => navigate("/settings/security/setup")}
              className="w-full py-3 rounded-xl bg-primary text-white font-semibold active:scale-95 transition-all"
            >
              Set Up App Lock
            </button>
          </div>
        ) : (
          <>
            <div className="bg-surface rounded-2xl overflow-hidden border border-border">
              <div className="p-4 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                    <Clock size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary">Auto-Lock</p>
                    <p className="text-xs text-text-secondary">Require PIN when inactive</p>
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

            <div className="bg-surface rounded-2xl overflow-hidden border border-border">
              <button
                onClick={() => navigate("/settings/security/setup")}
                className="w-full p-4 border-b border-border flex items-center justify-between hover:bg-border/50 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                    <KeyRound size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary">Change PIN</p>
                    <p className="text-xs text-text-secondary">Update your 4-digit PIN</p>
                  </div>
                </div>
              </button>
              
              <button
                onClick={() => setVerifyMode("regenerate")}
                className="w-full p-4 flex items-center justify-between hover:bg-border/50 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <ShieldAlert size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary">Regenerate Recovery Key</p>
                    <p className="text-xs text-text-secondary">Invalidates your old key</p>
                  </div>
                </div>
              </button>
            </div>

            <div className="pt-6">
              <button
                onClick={() => setVerifyMode("disable")}
                className="w-full py-4 rounded-xl bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 font-semibold active:scale-95 transition-all"
              >
                Disable App Lock
              </button>
            </div>
          </>
        )}
      </main>

      <AnimatePresence>
        {verifyMode && (
          <VerifyPinOverlay 
            title={verifyMode === "disable" ? "Disable App Lock" : "Regenerate Key"} 
            onSuccess={handleVerifySuccess}
            onCancel={() => setVerifyMode(null)}
          />
        )}
        {newKey && (
          <NewRecoveryKeyOverlay 
            recoveryKey={newKey}
            onClose={() => setNewKey(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// -------------------------------------------------------------
// HELPER OVERLAYS
// -------------------------------------------------------------

function VerifyPinOverlay({ title, onSuccess, onCancel }: { title: string; onSuccess: (pin: string) => void; onCancel: () => void }) {
  const [pin, setPin] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const { toast } = useToast();

  const handleVerify = async () => {
    if (pin.length !== 4) return;
    setIsVerifying(true);
    const isValid = await verifyPin(pin);
    setIsVerifying(false);

    if (isValid) {
      onSuccess(pin);
    } else {
      toast("Incorrect PIN", "error");
      setPin("");
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 100 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 100 }}
      className="absolute inset-0 z-50 bg-background flex flex-col items-center justify-center p-6"
    >
      <button 
        onClick={onCancel}
        className="absolute top-safe-top-4 right-4 p-2 bg-border/50 rounded-full text-text-secondary active:scale-95 transition-transform"
      >
        <X size={24} />
      </button>

      <h2 className="text-2xl font-bold text-text-primary mb-2">{title}</h2>
      <p className="text-text-secondary text-center mb-8">Enter your current PIN to continue.</p>
      
      <input
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={4}
        autoFocus
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
        className="w-full max-w-sm px-4 py-4 rounded-2xl border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary text-center text-3xl tracking-[1em] mb-8"
      />

      <button
        onClick={handleVerify}
        disabled={pin.length !== 4 || isVerifying}
        className="w-full max-w-sm py-4 rounded-xl bg-primary text-white font-semibold disabled:opacity-50 active:scale-95 transition-all"
      >
        {isVerifying ? "Verifying..." : "Verify"}
      </button>
    </motion.div>
  );
}

function NewRecoveryKeyOverlay({ recoveryKey, onClose }: { recoveryKey: string; onClose: () => void }) {
  const [hasCopied, setHasCopied] = useState(false);
  const { toast } = useToast();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(recoveryKey);
      setHasCopied(true);
      toast("Recovery key copied to clipboard", "success");
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 100 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 100 }}
      className="absolute inset-0 z-50 bg-background flex flex-col items-center justify-center p-6"
    >
      <h2 className="text-2xl font-bold text-text-primary mb-2">New Recovery Key</h2>
      <p className="text-text-secondary text-center mb-8 text-sm max-w-sm">
        Your old recovery key is now invalid. Please save this new key.
      </p>
      
      <div className="w-full max-w-sm bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800 rounded-xl p-6 mb-8 text-center">
        <span className="font-mono text-2xl font-bold text-text-primary tracking-wider">
          {recoveryKey}
        </span>
      </div>

      <button
        onClick={handleCopy}
        className="w-full max-w-sm py-4 rounded-xl bg-surface border border-border text-text-primary font-semibold mb-4 active:scale-95 transition-all"
      >
        Copy Recovery Key
      </button>

      <button
        onClick={onClose}
        disabled={!hasCopied}
        className="w-full max-w-sm py-4 rounded-xl bg-primary text-white font-semibold disabled:opacity-50 active:scale-95 transition-all"
      >
        I have saved it
      </button>
    </motion.div>
  );
}
