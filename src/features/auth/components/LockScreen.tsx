import React, { useState, useEffect } from "react";
import { useAppLock } from "../context/AppLockContext";
import { Lock } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { APP_LOGO } from "@/src/features/core/constants/branding";
import { PinKeypad } from "./PinKeypad";
import { PinIndicators } from "./PinIndicators";
import { RecoveryResetView } from "./RecoveryResetView";
import { useToast } from "@/src/features/core/context/ToastContext";

export function LockScreen() {
  const { isLocked, isChecking, verifyAndUnlock, failedAttempts, getCooldownRemaining } = useAppLock();
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const { toast } = useToast();
  const [cooldown, setCooldown] = useState(getCooldownRemaining());
  const [showRecovery, setShowRecovery] = useState(false);

  useEffect(() => {
    // Timer for cooldown
    if (cooldown > 0) {
      const interval = setInterval(() => {
        const remaining = getCooldownRemaining();
        setCooldown(remaining);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [cooldown, getCooldownRemaining]);

  useEffect(() => {
    // Update cooldown state when it changes from context
    setCooldown(getCooldownRemaining());
  }, [getCooldownRemaining, isLocked]);

  useEffect(() => {
    if (pin.length === 4) {
      const verify = async () => {
        if (cooldown > 0) {
          toast("Please wait before trying again.", "error");
          setPin("");
          return;
        }

        const success = await verifyAndUnlock(pin);
        if (!success) {
          setError(true);
          setTimeout(() => {
            setPin("");
            setError(false);
          }, 500);
        }
      };
      verify();
    }
  }, [pin, verifyAndUnlock, cooldown, toast]);

  const handleKeyPress = (num: string) => {
    if (pin.length < 4 && cooldown === 0) {
      setPin((p) => p + num);
    }
  };

  const handleDelete = () => {
    if (cooldown === 0) {
      setPin((p) => p.slice(0, -1));
    }
  };

  const handleForgotPin = () => {
    setShowRecovery(true);
  };

  // Do not render LockScreen if not locked or still checking
  if (isChecking || !isLocked) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-gradient-to-br from-blue-900 via-cyan-900 to-emerald-900 overflow-hidden select-none">
      <AnimatePresence>
        {showRecovery && <RecoveryResetView onClose={() => setShowRecovery(false)} />}
      </AnimatePresence>
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        <div className="mb-12 flex flex-col items-center">
          <img
            src={APP_LOGO}
            alt="FinLens"
            className="w-24 h-24 object-contain mb-6 drop-shadow-lg"
          />
          <h2 className="text-2xl font-bold text-white mb-2">FinLens</h2>
          {cooldown > 0 ? (
            <p className="text-white/80 font-medium">Try again in {Math.ceil(cooldown / 1000)}s</p>
          ) : (
            <p className="text-white/80">Enter your PIN</p>
          )}
        </div>

        <PinIndicators length={pin.length} error={error} />
        
        <PinKeypad 
          onKeyPress={handleKeyPress} 
          onDelete={handleDelete} 
          disabled={cooldown > 0} 
        />

        <AnimatePresence>
          {failedAttempts >= 3 && (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              onClick={handleForgotPin}
              className="mt-8 text-white/70 hover:text-white text-sm font-medium transition-colors"
            >
              Forgot PIN?
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
