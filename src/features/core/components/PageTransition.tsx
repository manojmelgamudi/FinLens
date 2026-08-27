import React, { useRef, useEffect } from "react";
import { motion } from "motion/react";
import { useNavigationState } from "../context/NavigationContext";
import { pageTransitionVariants, isReducedMotion } from "../motion/motionSystem";
import { useLocation } from "react-router-dom";
import { isTopLevelRoute } from "../utils/routeUtils";

export interface PageTransitionProps {
  children: React.ReactNode;
  disableSwipeBack?: boolean;
}

export function PageTransition({ children, disableSwipeBack = false }: PageTransitionProps) {
  const { direction, setDirection } = useNavigationState();
  const location = useLocation();
  const containerRef = useRef<HTMLDivElement>(null);
  
  const isTopLevel = isTopLevelRoute(location.pathname);
  const effectiveDisableSwipeBack = disableSwipeBack || isTopLevel;



  useEffect(() => {
    if (isReducedMotion()) return;
    const container = containerRef.current;
    if (!container) return;

    let startX = 0;
    let isEdgeSwipe = false;

    const handleTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      
      startX = touch.clientX;
      // Detect if touch starts at the left edge (standard iOS native swipe back area)
      isEdgeSwipe = startX <= 40;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isEdgeSwipe || effectiveDisableSwipeBack) return;
      const touch = e.touches[0];
      if (!touch) return;
      
      const deltaX = touch.clientX - startX;
      if (deltaX > 15) {
        // Confirmed native edge swipe is happening.
        // Set POP_SWIPE so that when popstate fires, framer-motion doesn't double-animate it.
        setDirection("POP_SWIPE");
      }
    };

    const handleTouchEnd = () => {
      isEdgeSwipe = false;
    };

    container.addEventListener("touchstart", handleTouchStart, { passive: true });
    container.addEventListener("touchmove", handleTouchMove, { passive: true });
    container.addEventListener("touchend", handleTouchEnd, { passive: true });
    container.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      container.removeEventListener("touchstart", handleTouchStart);
      container.removeEventListener("touchmove", handleTouchMove);
      container.removeEventListener("touchend", handleTouchEnd);
      container.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [effectiveDisableSwipeBack, setDirection]);

  // Set z-index dynamically higher during swipe to ensure it overlays any background
  return (
    <motion.div
      ref={containerRef}
      custom={direction}
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="absolute inset-0 w-full h-full bg-background will-change-transform z-20"
    >
      {children}
    </motion.div>
  );
}
