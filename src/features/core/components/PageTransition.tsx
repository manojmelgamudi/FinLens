import React, { useRef } from "react";
import { motion } from "motion/react";
import { useNavigationState } from "../context/NavigationContext";
import { pageTransitionVariants } from "../motion/motionSystem";

export interface PageTransitionProps {
  children: React.ReactNode;
  disableSwipeBack?: boolean;
}

export function PageTransition({ children, disableSwipeBack = false }: PageTransitionProps) {
  const { direction } = useNavigationState();
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <motion.div
      ref={containerRef}
      custom={direction}
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="absolute inset-0 w-full h-full bg-background will-change-transform shadow-[0_0_15px_rgba(0,0,0,0.12)]"
    >
      {children}
    </motion.div>
  );
}
