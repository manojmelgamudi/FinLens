import React, { useRef, useEffect } from "react";
import { motion, useMotionValue, useTransform, animate } from "motion/react";
import { useNavigate } from "react-router-dom";
import { useNavigationState } from "../context/NavigationContext";
import { pageTransitionVariants, isReducedMotion } from "../motion/motionSystem";

export interface PageTransitionProps {
  children: React.ReactNode;
  disableSwipeBack?: boolean;
}

export function PageTransition({ children, disableSwipeBack = false }: PageTransitionProps) {
  const { direction, setDirection } = useNavigationState();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);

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
      // Must start near the left edge (<= 30px)
      const touch = e.touches[0];
      if (!touch || touch.clientX > 30) return;
      
      startX = touch.clientX;
      startY = touch.clientY;
      isChecking = true;
      isSwiping = false;
      active = true;
      startTime = Date.now();
      
      // Stop any ongoing animation
      if (!disableSwipeBack) {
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

      if (isChecking) {
        // Wait for enough movement to lock in direction
        if (Math.abs(deltaX) > 8 || Math.abs(deltaY) > 8) {
          if (Math.abs(deltaX) > Math.abs(deltaY) && deltaX > 0) {
            isSwiping = true;
            isChecking = false;
          } else {
            // Mostly vertical or swiping left -> cancel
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
        if (!disableSwipeBack) {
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

      const touch = e.changedTouches[0];
      const deltaX = touch ? touch.clientX - startX : x.get();
      const duration = Date.now() - startTime;
      const velocity = deltaX / Math.max(duration, 1);
      if (disableSwipeBack) return;
      const width = container.clientWidth || window.innerWidth;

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
  }, [disableSwipeBack, navigate, setDirection, x]);

  // Set z-index dynamically higher during swipe to ensure it overlays any background
  return (
    <motion.div
      ref={containerRef}
      custom={direction}
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={disableSwipeBack ? {} : { x, boxShadow }}
      className="absolute inset-0 w-full h-full bg-background will-change-transform z-20"
    >
      {children}
    </motion.div>
  );
}
