import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, KeyRound, CheckCircle2, Copy } from "lucide-react";
import { setAppLockPinAndRecoveryKey, generateRecoveryKey } from "@/src/native";
import { useToast } from "@/src/features/core/context/ToastContext";
import { useAppLock } from "@/src/features/auth/context/AppLockContext";

export function SetupAppLock() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { refreshState } = useAppLock();

  const [step, setStep] = useState<"create_pin" | "confirm_pin" | "recovery_key">("create_pin");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [hasCopied, setHasCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleNextCreate = () => {
    if (pin.length === 4) {
      setStep("confirm_pin");
    }
  };

  const handleNextConfirm = () => {
    if (confirmPin === pin) {
      const newKey = generateRecoveryKey();
      setRecoveryKey(newKey);
      setStep("recovery_key");
    } else {
      toast("The PINs do not match. Try again.", "error");
      setConfirmPin("");
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(recoveryKey);
      setHasCopied(true);
      toast("Recovery key copied to clipboard", "success");
    } catch (err) {
      console.error(err);
      toast("Could not copy to clipboard", "error");
    }
  };

  const handleComplete = async () => {
    setIsSaving(true);
    await setAppLockPinAndRecoveryKey(pin, recoveryKey);
    await refreshState();
    setIsSaving(false);
    toast("Your App Lock is now active.", "success");
    navigate("/settings/security", { replace: true });
  };

  return (
    <div className="flex-1 flex flex-col bg-background relative overflow-hidden">
      <div className="flex-1 overflow-y-auto">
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
              Set Up App Lock
            </h1>
          </div>
        </header>
      </div>

        <div className="p-6 flex flex-col items-center">
          {step !== "recovery_key" && (
            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-6">
              <KeyRound size={24} />
            </div>
          )}

          {step === "create_pin" && (
            <div className="w-full flex flex-col items-center max-w-sm animate-in fade-in slide-in-from-right-4">
              <h2 className="text-2xl font-bold text-text-primary mb-2">Create a PIN</h2>
              <p className="text-text-secondary text-center mb-8">
                Enter a 4-digit PIN to protect your FinLens data.
              </p>
              
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                autoFocus
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full px-4 py-4 rounded-2xl border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary text-center text-3xl tracking-[1em] mb-8"
              />

              <button
                onClick={handleNextCreate}
                disabled={pin.length !== 4}
                className="w-full py-4 rounded-xl bg-primary text-white font-semibold disabled:opacity-50 active:scale-95 transition-all"
              >
                Continue
              </button>
            </div>
          )}

          {step === "confirm_pin" && (
            <div className="w-full flex flex-col items-center max-w-sm animate-in fade-in slide-in-from-right-4">
              <h2 className="text-2xl font-bold text-text-primary mb-2">Confirm PIN</h2>
              <p className="text-text-secondary text-center mb-8">
                Enter your 4-digit PIN again to confirm.
              </p>
              
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                autoFocus
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full px-4 py-4 rounded-2xl border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary text-center text-3xl tracking-[1em] mb-8"
              />

              <button
                onClick={handleNextConfirm}
                disabled={confirmPin.length !== 4}
                className="w-full py-4 rounded-xl bg-primary text-white font-semibold disabled:opacity-50 active:scale-95 transition-all"
              >
                Confirm
              </button>
            </div>
          )}

          {step === "recovery_key" && (
            <div className="w-full flex flex-col items-center max-w-sm animate-in fade-in slide-in-from-right-4">
              <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-6">
                <CheckCircle2 size={32} />
              </div>
              <h2 className="text-2xl font-bold text-text-primary mb-2 text-center">Save Recovery Key</h2>
              
              <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800 rounded-xl p-4 mb-8">
                <p className="text-amber-800 dark:text-amber-300 text-sm font-medium mb-3">
                  This key can reset your App Lock PIN if you forget it. Keep it somewhere safe. 
                  <span className="font-bold underline ml-1">FinLens cannot recover it for you.</span>
                </p>
                <div className="bg-white dark:bg-black/50 p-4 rounded-lg flex items-center justify-between border border-border">
                  <span className="font-mono text-lg font-bold text-text-primary tracking-wider">
                    {recoveryKey}
                  </span>
                  <button 
                    onClick={handleCopy}
                    className="p-2 text-text-secondary hover:text-primary transition-colors"
                  >
                    <Copy size={20} />
                  </button>
                </div>
              </div>

              <div className="w-full flex items-start gap-3 mb-8 px-2">
                <input
                  type="checkbox"
                  id="saved-confirm"
                  className="mt-1 w-5 h-5 rounded border-border text-primary focus:ring-primary"
                  checked={hasCopied}
                  onChange={(e) => setHasCopied(e.target.checked)}
                />
                <label htmlFor="saved-confirm" className="text-sm text-text-secondary">
                  I have saved my Recovery Key. I understand that if I lose it and my PIN, I will permanently lose access to my data.
                </label>
              </div>

              <button
                onClick={handleComplete}
                disabled={!hasCopied || isSaving}
                className="w-full py-4 rounded-xl bg-primary text-white font-semibold disabled:opacity-50 active:scale-95 transition-all"
              >
                {isSaving ? "Saving..." : "Enable App Lock"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
