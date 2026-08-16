import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { X } from "lucide-react";
import { backdropVariants, sheetVariants } from "../motion/motionSystem";

interface SafeSheetLayoutProps {
  title?: string;
  subtitle?: string;
  customHeader?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  isDragEnabled?: boolean;
  zIndex?: number;
}

export function SafeSheetLayout({
  title,
  subtitle,
  customHeader,
  onClose,
  children,
  footer,
  isDragEnabled = true,
  zIndex = 110,
}: SafeSheetLayoutProps) {
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    const originalTouchAction = document.body.style.touchAction;
    document.body.classList.add("sheet-scroll-lock");
    document.body.style.touchAction = "none";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.classList.remove("sheet-scroll-lock");
      document.body.style.overflow = originalOverflow;
      document.body.style.touchAction = originalTouchAction;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const handleDragEnd = (_: any, info: any) => {
    if (info.offset.y > 100 || info.velocity.y > 600) onClose();
  };

  const dragProps = isDragEnabled
    ? {
        drag: "y" as const,
        dragConstraints: { top: 0 },
        dragElastic: 0.08,
        dragMomentum: false,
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
        className="fixed inset-0 cursor-default bg-black/40 backdrop-blur-sm"
      />
      <motion.section
        key="safesheet-content"
        role="dialog"
        aria-modal="true"
        aria-label={title || "Dialog"}
        variants={sheetVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        {...dragProps}
        style={{
          maxHeight: "calc(100% - 0px - 16px)",
          zIndex: zIndex
        }}
        className="fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-md flex-col overflow-hidden rounded-t-[32px] border-t border-border bg-surface shadow-[0_-8px_30px_rgba(0,0,0,0.16)] will-change-transform"
      >
        {/* Drag Handle */}
        {isDragEnabled && (
          <div className="flex w-full shrink-0 touch-none justify-center pb-1 pt-3 cursor-grab active:cursor-grabbing" aria-hidden="true">
            <div className="h-1.5 w-12 rounded-full bg-border" />
          </div>
        )}
        
        {/* Header */}
        {customHeader ? (
           customHeader
        ) : (title || subtitle) ? (
          <div className="flex-none flex items-center justify-between px-4 pt-5 pb-4 border-b border-border/50 bg-surface z-10 sticky top-0">
            <div>
              {title && <h2 className="text-[22px] font-bold text-text-primary">{title}</h2>}
              {subtitle && <p className="text-[14px] text-text-secondary">{subtitle}</p>}
            </div>
            <button
              onClick={onClose}
              className="p-2 bg-border rounded-full text-text-secondary touch-target shrink-0 ml-4"
              type="button"
              aria-label="Close dialog"
            >
              <X size={20} />
            </button>
          </div>
        ) : null}

        {/* Scrollable Content */}
        <div className={`flex-1 overflow-y-auto overflow-x-hidden px-4 pt-5 space-y-5 ${footer ? "pb-4" : "pb-[calc(1rem+env(safe-area-inset-bottom,0px))]"}`}>
          {children}
        </div>

        {/* Sticky Footer */}
        {footer && (
          <div className="flex-none px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] bg-surface border-t border-border">
            {footer}
          </div>
        )}
      </motion.section>
    </>,
    document.body
  );
}
