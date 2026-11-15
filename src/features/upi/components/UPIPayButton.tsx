import React from "react";
import { QrCode } from "lucide-react";
import { motion } from "motion/react";

interface UPIPayButtonProps {
  onClick: () => void;
  className?: string;
}

export function UPIPayButton({ onClick, className = "" }: UPIPayButtonProps) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ scale: 0.85, opacity: 0, y: 10 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      whileTap={{ scale: 0.93 }}
      whileHover={{ scale: 1.04 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      aria-label="Scan UPI QR Code to Pay"
      className={`fixed right-5 bottom-[calc(76px+env(safe-area-inset-bottom,0px))] z-30 flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500 text-white font-bold text-[14px] shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 border border-white/20 backdrop-blur-sm transition-shadow active:shadow-md cursor-pointer select-none ${className}`}
    >
      <QrCode size={19} className="text-white shrink-0 drop-shadow-sm" strokeWidth={2.4} />
      <span className="tracking-wide drop-shadow-sm whitespace-nowrap">UPI Pay</span>
    </motion.button>
  );
}

