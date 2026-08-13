import React, { useRef, useState, useCallback } from "react";
import { motion } from "motion/react";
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
  const [swipeOffset, setSwipeOffset] = useState<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; time: number; active: boolean }>({
    x: 0,
    y: 0,
    time: 0,
    active: false,
  });

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (disableSwipeBack || isReducedMotion()) return;
    const touch = e.touches[0];
    // Only trigger if touch starts near the left edge (within 32px)
    if (touch && touch.clientX <= 32) {
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
        active: true,
      };
    } else {
      touchStartRef.current.active = false;
    }
  }, [disableSwipeBack]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current.active) return;
    const touch = e.touches[0];
    if (!touch) return;

    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;

    // If moving vertically more than horizontally, cancel edge swipe
    if (Math.abs(deltaY) > Math.abs(deltaX) && deltaX < 15) {
      touchStartRef.current.active = false;
      setSwipeOffset(null);
      return;
    }

    if (deltaX > 0) {
      setSwipeOffset(deltaX);
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (!touchStartRef.current.active || swipeOffset === null) {
      touchStartRef.current.active = false;
      setSwipeOffset(null);
      return;
    }

    const duration = Date.now() - touchStartRef.current.time;
    const velocity = swipeOffset / Math.max(duration, 1);
    const width = containerRef.current?.clientWidth || window.innerWidth;

    // Threshold: moved past 30% width OR fast swipe velocity (> 0.35 px/ms)
    if (swipeOffset > width * 0.3 || velocity > 0.35) {
      setDirection("POP_SWIPE");
      setSwipeOffset(null);
      touchStartRef.current.active = false;
      navigate(-1);
    } else {
      // Spring back to position
      setSwipeOffset(0);
      setTimeout(() => {
        setSwipeOffset(null);
        touchStartRef.current.active = false;
      }, 150);
    }
  }, [swipeOffset, setDirection, navigate]);

  return (
    <motion.div
      ref={containerRef}
      custom={direction}
      variants={pageTransitionVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={
        swipeOffset !== null
          ? {
              transform: `translateX(${swipeOffset}px)`,
              transition: swipeOffset === 0 ? "transform 0.18s cubic-bezier(0.32, 0.72, 0, 1)" : "none",
              boxShadow: "-5px 0 25px rgba(0,0,0,0.18)",
            }
          : undefined
      }
      className="absolute inset-0 w-full h-full bg-background will-change-transform shadow-[0_0_15px_rgba(0,0,0,0.12)]"
    >
      {children}
    </motion.div>
  );
}

