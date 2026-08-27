import React, { useState } from "react";
import { useAppLock } from "../context/AppLockContext";
import { useToast } from "@/src/features/core/context/ToastContext";
import { KeyRound, X } from "lucide-react";
import { resetPinWithRecoveryKey } from "@/src/native";
import { motion } from "motion/react";

export function RecoveryResetView({ onClose }: { onClose: () => void }) {
  const { verifyAndUnlockWithRecoveryKey, refreshState } = useAppLock();
  const { toast } = useToast();
  
  const [step, setStep] = useState<"enter_key" | "new_pin" | "confirm_pin">("enter_key");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  const handleVerifyKey = async () => {
    if (!recoveryKey.trim()) return;
    setIsVerifying(true);
    
    // Check if recovery key is valid
    const success = await verifyAndUnlockWithRecoveryKey(recoveryKey);
    setIsVerifying(false);
    
    if (success) {
      setStep("new_pin");
    } else {
      toast("The recovery key you entered is incorrect.", "error");
    }
  };

  const handleSetNewPin = () => {
    if (newPin.length === 4) {
      setStep("confirm_pin");
    }
  };

  const handleConfirmPin = async () => {
    if (confirmPin === newPin) {
      setIsVerifying(true);
      const success = await resetPinWithRecoveryKey(newPin, recoveryKey);
      setIsVerifying(false);

      if (success) {
        toast("Your App Lock PIN has been updated.", "success");
        await refreshState();
        onClose();
      } else {
        toast("Failed to reset PIN.", "error");
      }
    } else {
      toast("The PINs do not match. Try again.", "error");
      setConfirmPin("");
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
        onClick={onClose}
        className="absolute top-[calc(env(safe-area-inset-top)+16px)] right-4 p-2 bg-border/50 rounded-full text-text-secondary active:scale-95 transition-transform"
      >
        <X size={24} />
      </button>

      <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
        <KeyRound size={24} />
      </div>
      
      <h2 className="text-2xl font-bold text-text-primary mb-2">
        {step === "enter_key" ? "Reset PIN" : step === "new_pin" ? "New PIN" : "Confirm PIN"}
      </h2>
      
      {step === "enter_key" && (
        <div className="w-full max-w-sm flex flex-col items-center animate-in fade-in">
          <p className="text-text-secondary text-center mb-8">
            Enter your Recovery Key. This is the only way to recover access.
          </p>
          <div className="w-full mb-8">
            <input
              type="text"
              autoFocus
              placeholder="XXXX-XXXX-XXXX-XXXX"
              value={recoveryKey}
              onChange={(e) => setRecoveryKey(e.target.value.toUpperCase())}
              className="w-full px-4 py-4 rounded-2xl border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary text-center font-mono text-lg tracking-widest uppercase"
            />
          </div>
          <button
            onClick={handleVerifyKey}
            disabled={isVerifying || recoveryKey.length < 16}
            className="w-full py-4 rounded-xl bg-primary text-white font-semibold disabled:opacity-50 active:scale-95 transition-all"
          >
            {isVerifying ? "Verifying..." : "Verify Recovery Key"}
          </button>
        </div>
      )}

      {step === "new_pin" && (
        <div className="w-full max-w-sm flex flex-col items-center animate-in fade-in">
          <p className="text-text-secondary text-center mb-8">Create a new 4-digit PIN.</p>
          <div className="w-full mb-8">
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              autoFocus
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/[^0-9]/g, ''))}
              className="w-full px-4 py-4 rounded-2xl border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary text-center text-3xl tracking-[1em]"
            />
          </div>
          <button
            onClick={handleSetNewPin}
            disabled={newPin.length !== 4}
            className="w-full py-4 rounded-xl bg-primary text-white font-semibold disabled:opacity-50 active:scale-95 transition-all"
          >
            Continue
          </button>
        </div>
      )}

      {step === "confirm_pin" && (
        <div className="w-full max-w-sm flex flex-col items-center animate-in fade-in">
          <p className="text-text-secondary text-center mb-8">Confirm your new 4-digit PIN.</p>
          <div className="w-full mb-8">
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              autoFocus
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/[^0-9]/g, ''))}
              className="w-full px-4 py-4 rounded-2xl border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary text-center text-3xl tracking-[1em]"
            />
          </div>
          <button
            onClick={handleConfirmPin}
            disabled={isVerifying || confirmPin.length !== 4}
            className="w-full py-4 rounded-xl bg-primary text-white font-semibold disabled:opacity-50 active:scale-95 transition-all"
          >
            {isVerifying ? "Resetting..." : "Reset PIN"}
          </button>
        </div>
      )}
    </motion.div>
  );
}
