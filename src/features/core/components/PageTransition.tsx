import React, { useRef, useEffect } from "react";
import { motion, useMotionValue, useTransform, animate } from "motion/react";
import { useNavigate } from "react-router-dom";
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
  const navigate = useNavigate();
  const location = useLocation();
  const containerRef = useRef<HTMLDivElement>(null);
  
  const isTopLevel = isTopLevelRoute(location.pathname);
  const effectiveDisableSwipeBack = disableSwipeBack || isTopLevel;

  const x = useMotionValue(0);
  const boxShadow = useTransform(
    x,
    [0, typeof window !== "undefined" ? window.innerWidth : 400],
    ["-5px 0 25px rgba(0,0,0,0.18)", "-5px 0 25px rgba(0,0,0,0)"]
  );

  useEffect(() => {
    if (isReducedMotion()) return;
    const container = containerRef.current;
    if (!container) return;

    let startX = 0;
    let startY = 0;
    let isSwiping = false;
    let isChecking = false;
    let startTime = 0;
    let active = false;

    const handleTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      
      const width = typeof window !== "undefined" ? window.innerWidth : 400;
      
      // Aggressively capture any touches starting within 100px of the edges
      // This ensures we intercept Safari's native swipe-to-navigate which can
      // be triggered even if the user doesn't start perfectly at the 0px edge.
      const isLeftEdge = touch.clientX <= 100;
      const isRightEdge = touch.clientX >= width - 100;

      // Ignore touches that don't start near the edges
      if (!isLeftEdge && !isRightEdge) return;
      
      startX = touch.clientX;
      startY = touch.clientY;
      isChecking = true;
      isSwiping = false;
      active = true;
      startTime = Date.now();
      
      // Stop any ongoing animation if it's a left edge swipe (and back is enabled)
      if (isLeftEdge && !effectiveDisableSwipeBack) {
        x.stop();
        x.set(0);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!active) return;
      if (!isChecking && !isSwiping) return;
      
      const touch = e.touches[0];
      if (!touch) return;

      const deltaX = touch.clientX - startX;
      const deltaY = touch.clientY - startY;
      const width = typeof window !== "undefined" ? window.innerWidth : 400;
      const startedRightEdge = startX >= width - 100;

      if (isChecking) {
        // Wait for enough movement to lock in direction
        if (Math.abs(deltaX) > 8 || Math.abs(deltaY) > 8) {
          if (Math.abs(deltaX) > Math.abs(deltaY)) {
            if (startedRightEdge && deltaX < 0) {
               // Swipe from right to left -> lock in to block it
               isSwiping = true;
               isChecking = false;
            } else if (!startedRightEdge && deltaX > 0) {
               // Swipe from left to right -> handle back gesture
               isSwiping = true;
               isChecking = false;
            } else {
               isChecking = false;
               isSwiping = false;
               active = false;
            }
          } else {
            // Mostly vertical -> cancel
            isChecking = false;
            isSwiping = false;
            active = false;
          }
        }
      }

      if (isSwiping) {
        if (e.cancelable) {
          e.preventDefault(); // Prevents vertical scrolling and native swipe
        }
        if (!startedRightEdge && !effectiveDisableSwipeBack) {
          x.set(Math.max(0, deltaX));
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!active) return;
      active = false;

      if (!isSwiping) {
        isChecking = false;
        return;
      }

      isSwiping = false;
      isChecking = false;

      const width = container.clientWidth || window.innerWidth;
      const startedRightEdge = startX >= width - 100;

      if (startedRightEdge) return; // Nothing to animate for right edge swipe

      const touch = e.changedTouches[0];
      const deltaX = touch ? touch.clientX - startX : x.get();
      const duration = Date.now() - startTime;
      const velocity = deltaX / Math.max(duration, 1);
      if (effectiveDisableSwipeBack) return;

      // Threshold: drag more than 30% OR fast swipe
      if (deltaX > width * 0.3 || velocity > 0.4) {
        setDirection("POP_SWIPE");
        animate(x, width, {
          type: "spring",
          stiffness: 300,
          damping: 30,
          onComplete: () => {
             navigate(-1);
          }
        });
      } else {
        animate(x, 0, {
          type: "spring",
          stiffness: 400,
          damping: 40,
        });
      }
    };

    container.addEventListener("touchstart", handleTouchStart, { passive: true });
    container.addEventListener("touchmove", handleTouchMove, { passive: false });
    container.addEventListener("touchend", handleTouchEnd, { passive: true });
    container.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      container.removeEventListener("touchstart", handleTouchStart);
      container.removeEventListener("touchmove", handleTouchMove);
      container.removeEventListener("touchend", handleTouchEnd);
      container.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [effectiveDisableSwipeBack, navigate, setDirection, x]);

  // Set z-index dynamically higher during swipe to ensure it overlays any background
  return (
    <motion.div
      ref={containerRef}
      custom={direction}
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={effectiveDisableSwipeBack ? {} : { x, boxShadow }}
      className="absolute inset-0 w-full h-full bg-background will-change-transform z-20"
    >
      {children}
    </motion.div>
  );
}
