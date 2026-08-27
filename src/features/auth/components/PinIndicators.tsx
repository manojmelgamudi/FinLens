import React from "react";
import { motion } from "motion/react";

interface PinIndicatorsProps {
  length: number;
  error?: boolean;
}

export function PinIndicators({ length, error }: PinIndicatorsProps) {
  return (
    <div className="flex gap-4 mb-12 justify-center" aria-live="polite">
      {[0, 1, 2, 3].map((i) => (
        <motion.div
          key={i}
          animate={error ? { x: [-10, 10, -10, 10, 0] } : {}}
          transition={{ duration: 0.4 }}
          className={`w-4 h-4 rounded-full transition-colors duration-200 ${
            i < length ? "bg-white" : "bg-white/30"
          }`}
          aria-label={i < length ? "Digit entered" : "Empty digit"}
        />
      ))}
    </div>
  );
}
