import { motion } from "motion/react";
import { APP_LOGO } from "@/src/features/core/constants/branding";

export function SplashScreen() {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="pwa-fullscreen fixed inset-0 z-[200] flex flex-col items-center justify-center bg-background"
    >
      <motion.img
        src={APP_LOGO}
        alt="FinLens"
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.42, ease: "easeOut" }}
        className="w-32 h-32 object-contain mb-5"
      />
      <motion.h1
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.08, ease: "easeOut" }}
        className="text-[28px] font-bold tracking-tight text-text-primary"
      >
        FinLens
      </motion.h1>
      <motion.p
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.14, ease: "easeOut" }}
        className="mt-1.5 text-[13px] font-semibold uppercase tracking-[0.12em] text-text-secondary"
      >
        Finance, Clearly.
      </motion.p>
    </motion.div>
  );
}
