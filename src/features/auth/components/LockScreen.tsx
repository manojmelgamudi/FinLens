import React, { useState, useEffect } from "react";
import { useAppLock } from "../context/AppLockContext";
import { Lock,  Delete } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { APP_LOGO } from "@/src/features/core/constants/branding";

export function LockScreen() {
  const { isLocked, unlock, verifyPin } = useAppLock();
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    if (pin.length === 4) {
      if (verifyPin(pin)) {
        unlock();
      } else {
        setError(true);
        setTimeout(() => {
          setPin("");
          setError(false);
        }, 500);
      }
    }
  }, [pin, verifyPin, unlock]);

  const handleKeyPress = (num: string) => {
    if (pin.length < 4) {
      setPin((p) => p + num);
    }
  };

  const handleDelete = () => {
    setPin((p) => p.slice(0, -1));
  };

  

  if (!isLocked) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background"
      >
        <img
          src={APP_LOGO}
          alt="FinLens"
          className="w-24 h-24 object-contain mb-6"
        />
        <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-6">
          <Lock size={32} />
        </div>
        <h2 className="text-2xl font-bold text-text-primary mb-2">App Locked</h2>
        <p className="text-text-secondary mb-8">Enter your PIN to continue</p>

        <div className="flex gap-4 mb-12">
          {[0, 1, 2, 3].map((i) => (
            <motion.div
              key={i}
              animate={error ? { x: [-10, 10, -10, 10, 0] } : {}}
              transition={{ duration: 0.4 }}
              className={`w-4 h-4 rounded-full ${
                i < pin.length ? "bg-primary" : "bg-border"
              }`}
            />
          ))}
        </div>

        <div className="grid grid-cols-3 gap-6 max-w-[280px] mx-auto">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <button
              key={num}
              onClick={() => handleKeyPress(num.toString())}
              className="w-16 h-16 rounded-full bg-surface border border-border text-2xl font-semibold flex items-center justify-center text-text-primary hover:bg-border/50 transition-colors active:scale-95"
            >
              {num}
            </button>
          ))}
          
          <div className="w-16 h-16 flex items-center justify-center">
            
          </div>
          
          <button
            onClick={() => handleKeyPress("0")}
            className="w-16 h-16 rounded-full bg-surface border border-border text-2xl font-semibold flex items-center justify-center text-text-primary hover:bg-border/50 transition-colors active:scale-95"
          >
            0
          </button>
          
          <button
            onClick={handleDelete}
            disabled={pin.length === 0}
            className="w-16 h-16 rounded-full flex items-center justify-center text-text-secondary hover:bg-border/50 transition-colors active:scale-95 disabled:opacity-50"
          >
            <Delete size={28} />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
