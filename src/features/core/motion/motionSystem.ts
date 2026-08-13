import { Transition, Variants } from "motion/react";

// Check reduced motion preference
export const isReducedMotion = (): boolean => {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

// Centralized Easings
export const EASINGS = {
  ios: [0.32, 0.72, 0, 1] as const,
  decelerate: [0.16, 1, 0.3, 1] as const,
  accelerate: [0.7, 0, 0.84, 0] as const,
  bounce: [0.34, 1.56, 0.64, 1] as const,
};

// Centralized Durations (in seconds)
export const DURATIONS = {
  fast: 0.12,
  standard: 0.25,
  slow: 0.35,
  sheet: 0.32,
};

// Centralized Spring Configurations
export const SPRINGS = {
  iosSpring: { type: "spring" as const, stiffness: 380, damping: 32, mass: 0.7 },
  gentle: { type: "spring" as const, stiffness: 280, damping: 28 },
  sheet: { type: "spring" as const, stiffness: 360, damping: 32, mass: 0.72 },
  emphasis: { type: "spring" as const, stiffness: 420, damping: 22 },
};

// Reusable Transitions
export const TRANSITIONS = {
  fast: { duration: DURATIONS.fast, ease: EASINGS.decelerate },
  standard: { duration: DURATIONS.standard, ease: EASINGS.ios },
  slow: { duration: DURATIONS.slow, ease: EASINGS.ios },
  springIOS: SPRINGS.iosSpring,
  sheet: SPRINGS.sheet,
  emphasis: SPRINGS.emphasis,
};

// Navigation Page Variants
export const pageTransitionVariants: Variants = {
  initial: (dir: string) => {
    if (isReducedMotion()) return { opacity: 0 };
    if (dir === "PUSH") return { x: "100%", opacity: 1, zIndex: 20 };
    if (dir === "POP") return { x: "-20%", opacity: 0.6, zIndex: 10 };
    if (dir === "POP_SWIPE") return { x: 0, opacity: 1, zIndex: 10 };
    if (dir === "TAB") return { opacity: 0, scale: 0.985, zIndex: 10 };
    return { x: 0, opacity: 1, zIndex: 10 };
  },
  animate: (dir: string) => ({
    x: 0,
    opacity: 1,
    scale: 1,
    zIndex: dir === "POP" ? 10 : 20,
    pointerEvents: "auto",
    transition: isReducedMotion()
      ? { duration: 0.1 }
      : {
          type: "tween",
          ease: EASINGS.ios,
          duration: dir === "TAB" ? DURATIONS.fast : DURATIONS.slow,
        },
  }),
  exit: (dir: string) => {
    if (isReducedMotion()) return { opacity: 0, transition: { duration: 0.1 } };
    const transition: Transition = { type: "tween", ease: EASINGS.ios, duration: dir === "TAB" ? DURATIONS.fast : DURATIONS.slow };
    if (dir === "POP") return { x: "100%", opacity: 1, zIndex: 30, pointerEvents: "none", transition };
    if (dir === "POP_SWIPE") return { opacity: 0, pointerEvents: "none", transition: { duration: 0.01 } };
    if (dir === "PUSH") return { x: "-20%", opacity: 0.6, zIndex: 10, pointerEvents: "none", transition };
    if (dir === "TAB") return { opacity: 0, scale: 0.985, zIndex: 10, pointerEvents: "none", transition };
    return { opacity: 0, zIndex: 10, pointerEvents: "none", transition };
  },
};

// Bottom Sheet Variants
export const sheetVariants: Variants = {
  initial: { y: "100%", opacity: 1 },
  animate: { y: 0, opacity: 1, transition: SPRINGS.sheet },
  exit: { y: "100%", opacity: 1, transition: { duration: DURATIONS.fast, ease: EASINGS.accelerate } },
};

// Modal Center Variants
export const modalVariants: Variants = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1, transition: TRANSITIONS.fast },
  exit: { opacity: 0, scale: 0.95, transition: { duration: 0.1, ease: EASINGS.accelerate } },
};

// Backdrop Variants
export const backdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATIONS.fast } },
  exit: { opacity: 0, transition: { duration: DURATIONS.fast } },
};

// Button Press Props
export const buttonPressProps = {
  whileTap: isReducedMotion() ? {} : { scale: 0.97 },
  transition: TRANSITIONS.fast,
};

// Card Press Props
export const cardPressProps = {
  whileTap: isReducedMotion() ? {} : { scale: 0.98 },
  transition: TRANSITIONS.fast,
};

// Filter Chip Press Props
export const chipPressProps = {
  whileTap: isReducedMotion() ? {} : { scale: 0.95 },
  transition: TRANSITIONS.fast,
};

// Staggered List Container
export const listContainerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.03,
    },
  },
};

// Staggered List Item
export const listItemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: TRANSITIONS.fast,
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    transition: { duration: 0.1 },
  },
};

// Skeleton Shimmer Pulse
export const skeletonPulseVariants: Variants = {
  initial: { opacity: 0.4 },
  animate: {
    opacity: [0.4, 0.8, 0.4],
    transition: {
      duration: 1.5,
      repeat: Infinity,
      ease: "easeInOut",
    },
  },
};

// Toast Variants
export const toastVariants: Variants = {
  initial: { opacity: 0, y: -20, scale: 0.95 },
  animate: { opacity: 1, y: 0, scale: 1, transition: SPRINGS.emphasis },
  exit: { opacity: 0, y: -15, scale: 0.95, transition: { duration: 0.12 } },
};
