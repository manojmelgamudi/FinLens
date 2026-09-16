import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useDragControls } from "motion/react";
import { X, ChevronLeft } from "lucide-react";
import { backdropVariants, sheetVariants, SPRINGS } from "../motion/motionSystem";

interface SafeSheetLayoutProps {
  title?: string;
  subtitle?: string;
  customHeader?: React.ReactNode;
  typeLabel?: string;
  onClose: () => void;
  onBack?: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  isDragEnabled?: boolean;
  zIndex?: number;
}

import { lockScroll, unlockScroll } from "../utils/scrollLock";
import { useHardwareBack } from "../hooks/useHardwareBack";

export function SafeSheetLayout({
  title,
  subtitle,
  customHeader,
  typeLabel,
  onClose,
  onBack,
  children,
  footer,
  isDragEnabled = true,
  zIndex = 110,
}: SafeSheetLayoutProps) {
  const dragControls = useDragControls();
  const sheetRef = useRef<HTMLElement>(null);
  const [snapState, setSnapState] = useState<"full" | "half">("full");
  const [halfOffset, setHalfOffset] = useState(0);

  useHardwareBack(true, onClose);

  useEffect(() => {
    lockScroll();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      unlockScroll();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const handleDragEnd = (_: any, info: any) => {
    const isSwipeDown = info.offset.y > 100 || info.velocity.y > 500;
    const isSwipeUp = info.offset.y < -50 || info.velocity.y < -500;

    const sheetHeight = sheetRef.current?.getBoundingClientRect().height || window.innerHeight;
    const isLargeSheet = sheetHeight > window.innerHeight * 0.65;
    const calcHalfY = sheetHeight * 0.45;

    if (snapState === "full") {
      if (isSwipeDown) {
        if (isLargeSheet) {
          setHalfOffset(calcHalfY);
          setSnapState("half");
        } else {
          onClose();
        }
      }
    } else if (snapState === "half") {
      if (isSwipeDown) {
        onClose();
      } else if (isSwipeUp) {
        setSnapState("full");
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (isDragEnabled) dragControls.start(e);
  };

  const dragProps = isDragEnabled
    ? {
        drag: "y" as const,
        dragConstraints: { top: 0 },
        dragElastic: 0.08,
        dragMomentum: false,
        dragControls,
        dragListener: false, // Prevents body dragging
        onDragEnd: handleDragEnd,
      }
    : {};

  return createPortal(
    <>
      <motion.div
        key="safesheet-backdrop"
        variants={backdropVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        onClick={onClose}
        style={{ zIndex: zIndex - 10 }}
        className="fixed inset-0 cursor-default bg-black/40 dark:bg-black/45"
      />
      <motion.section
        ref={sheetRef as any}
        key="safesheet-content"
        role="dialog"
        aria-modal="true"
        aria-label={title || "Dialog"}
        custom={halfOffset}
        variants={{
          initial: sheetVariants.initial,
          animate: sheetVariants.animate,
          exit: sheetVariants.exit,
          half: (yOffset: number) => ({ y: yOffset, opacity: 1, transition: SPRINGS.sheet })
        }}
        initial="initial"
        animate={snapState === "full" ? "animate" : "half"}
        exit="exit"
        {...dragProps}
        style={{
          maxHeight: "calc(100% - var(--finlens-content-top-inset))",
          zIndex: zIndex
        }}
        className="fixed inset-x-0 bottom-0 flex w-full flex-col overflow-hidden rounded-t-[32px] border-t border-border dark:border-white/10 bg-surface dark:bg-[#141C2E]/96 dark:backdrop-blur-[20px] shadow-[0_-8px_30px_rgba(0,0,0,0.16)] will-change-transform"
      >
        {/* Drag Handle */}
        {isDragEnabled && (
          <div 
            className="flex w-full shrink-0 touch-none justify-center pb-1 pt-3 cursor-grab active:cursor-grabbing" 
            aria-hidden="true"
            onPointerDown={(e) => dragControls.start(e)}
          >
            <div className="h-1.5 w-12 rounded-full bg-border dark:bg-white/20 pointer-events-none" />
          </div>
        )}
        
        {/* Header */}
        {typeLabel ? (
          <div 
            onPointerDown={handlePointerDown}
            className="flex-none pt-6 pb-6 px-5 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] flex flex-col items-center justify-center text-white rounded-b-[32px] relative shadow-sm touch-none"
          >
            <span className="inline-block text-[13px] font-bold text-white uppercase tracking-widest bg-surface/20 dark:bg-[#0F1728]/72 px-4 py-2 rounded-xl border border-white/20 dark:border-white/10 shadow-sm backdrop-blur-sm mb-3">
              {typeLabel}
            </span>
            {title && <h2 className="text-xl font-bold relative z-10 text-white text-center">{title}</h2>}
          </div>
        ) : customHeader ? (
          <div onPointerDown={handlePointerDown} className="w-full flex-none touch-none">
            {customHeader}
          </div>
        ) : (title || subtitle) ? (
          <div 
            onPointerDown={handlePointerDown}
            className="flex-none flex items-center justify-between px-4 pt-5 pb-4 border-b border-border/50 dark:border-white/10 bg-surface dark:bg-transparent z-10 sticky top-0 touch-none"
          >
            <div className="flex items-center space-x-3">
              {onBack && (
                <button 
                  onClick={onBack} 
                  className="p-1 -ml-1 text-text-secondary hover:text-text-primary rounded-full transition-colors active:scale-95"
                >
                  <ChevronLeft size={28} strokeWidth={2.5} />
                </button>
              )}
              <div>
                {title && <h2 className="text-[22px] font-bold text-text-primary">{title}</h2>}
                {subtitle && <p className="text-[14px] text-text-secondary">{subtitle}</p>}
              </div>
            </div>
          </div>
        ) : null}

        {/* Scrollable Content */}
        <div className={`flex-1 overflow-y-auto overflow-x-hidden px-4 pt-5 space-y-5 ${footer ? "pb-4" : "pb-[calc(1rem+env(safe-area-inset-bottom,0px))]"}`}>
          {children}
        </div>

        {/* Sticky Footer */}
        {footer && (
          <div className="flex-none px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] bg-surface dark:bg-transparent border-t border-border dark:border-white/10">
            {footer}
          </div>
        )}
      </motion.section>
    </>,
    document.body
  );
}
