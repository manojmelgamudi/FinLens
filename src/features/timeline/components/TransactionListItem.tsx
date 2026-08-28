import React, { useRef } from "react";
import { motion, useMotionValue, useTransform, useAnimation } from "framer-motion";
import { Edit2, Trash2, ChevronRight } from "lucide-react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { getTransactionStyling } from "@/src/features/timeline/utils/iconMapping";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";

export interface TransactionListItemProps {
  id: string;
  primaryLabel: React.ReactNode;
  secondaryLabel: React.ReactNode;
  amount: number;
  type: string;
  category?: string;
  subcategory?: string;
  hideDivider?: boolean;
  isOverdue?: boolean;
  status?: string; // added status
  showOverdueBadge?: boolean;
  dueStatusLabel?: React.ReactNode;
  
  // Custom swipe actions
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onSwipeLeft?: (id: string) => void;
  leftSwipeActionLabel?: string;
  leftSwipeActionIcon?: React.ReactNode;
  
  onClick?: () => void;
  
  // Style overrides
  className?: string;
}

export const TransactionListItem = React.memo<TransactionListItemProps>(({
  id,
  primaryLabel,
  secondaryLabel,
  amount,
  amountOverride,
  type,
  category,
  subcategory,
  hideDivider = false,
  isOverdue = false,
  status,
  showOverdueBadge = false,
  dueStatusLabel,
  onEdit,
  onDelete,
  onSwipeLeft,
  leftSwipeActionLabel,
  leftSwipeActionIcon,
  onClick,
  className = ""
}) => {
  const x = useMotionValue(0);
  const controls = useAnimation();
  const containerRef = useRef<HTMLDivElement>(null);

  const tx = useLiveQuery(() => db.transactions.get(id), [id]);
  const isDebtFeatureTx = useLiveQuery(
    async () => {
      if (!tx || !tx.loanId) return false;
      const loan = await db.loans.get(tx.loanId);
      return !!loan;
    },
    [tx]
  );
  
  // If we have custom left swipe (like Mark Paid), use it, otherwise use Edit if provided
  const hasLeftAction = !!onSwipeLeft || !!onEdit;
  const hasRightAction = !!onDelete;
  
  const background = useTransform(
    x,
    [-100, 0, 100],
    [
      hasRightAction ? "var(--color-danger-main)" : "transparent",
      "transparent", 
      hasLeftAction ? "var(--color-primary-main)" : "transparent"
    ],
  );

  const resolvedStatus = status || (isOverdue ? "overdue" : "completed");
  const { colorClass, sign } = getTransactionStyling(type, resolvedStatus, isDebtFeatureTx);
  
  // Handle swipe snap back
  const handleDragEnd = async (e: any, info: any) => {
    const threshold = 60;
    if (info.offset.x < -threshold && hasRightAction) {
      onDelete?.(id);
    } else if (info.offset.x > threshold && hasLeftAction) {
      if (onSwipeLeft) onSwipeLeft(id);
      else onEdit?.(id);
    }
    
    // Always snap back
    controls.start({ x: 0, transition: { type: "spring", stiffness: 500, damping: 30 } });
  };

  return (
    <div className={`relative overflow-hidden w-full ${className}`} ref={containerRef}>
      {/* Background actions layer */}
      {(hasLeftAction || hasRightAction) && (
        <motion.div
          className="absolute inset-0 flex items-center justify-between px-6 z-0"
          style={{ background }}
        >
          {hasLeftAction ? (
            <div className="flex items-center text-primary-foreground font-medium">
              {leftSwipeActionIcon || <Edit2 size={20} className="mr-2" />}
              <span>{leftSwipeActionLabel || "Edit"}</span>
            </div>
          ) : <div />}
          
          {hasRightAction && (
            <div className="flex items-center text-white font-medium">
              <span>Delete</span>
              <Trash2 size={20} className="ml-2" />
            </div>
          )}
        </motion.div>
      )}

      {/* Foreground List Item */}
      <motion.div
        drag={hasLeftAction || hasRightAction ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.2}
        onDragEnd={handleDragEnd}
        animate={controls}
        style={{ x }}
        onClick={onClick}
        className={`group relative bg-surface z-10 flex items-center px-4 py-3 select-none transition-colors ${onClick ? 'cursor-pointer' : ''}`}
      >
        {/* Touch Highlight Overlay */}
        {onClick && <div className="absolute inset-0 bg-black/5 opacity-0 group-active:opacity-100 transition-opacity pointer-events-none" />}
        {/* Left Icon */}
        <div className="shrink-0 mr-3">
          <TransactionDisplayIcon 
            category={category || ""} 
            subcategory={subcategory} 
            transactionType={type} 
            status={resolvedStatus}
            isDebtFeatureTx={isDebtFeatureTx}
          />
        </div>
        
        {/* Middle Content */}
        <div className="flex-1 min-w-0 mr-3 flex flex-col justify-center py-1 gap-[2px]">
          <div className="flex items-center gap-2">
            <p className="text-[16px] font-semibold text-text-primary leading-tight truncate">
              {primaryLabel}
            </p>
            {showOverdueBadge && (
              <span className="bg-rose-100 text-rose-600 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-widest shrink-0">
                Overdue
              </span>
            )}
          </div>
          {dueStatusLabel && (
            <div className={`text-[14px] truncate ${isOverdue ? "text-rose-500 font-medium" : "text-text-primary font-medium"}`}>
              {dueStatusLabel}
            </div>
          )}
          {secondaryLabel && (
            <p className={`text-[13px] truncate ${isOverdue && !dueStatusLabel ? "text-rose-500 font-medium" : "text-text-secondary"}`}>
              {secondaryLabel}
            </p>
          )}
        </div>
        
        {/* Right Content */}
        <div className="shrink-0 flex items-center gap-2">
          <div className={`text-[16px] font-bold tracking-tight ${colorClass}`}>
            {amountOverride ? amountOverride : (
              <>
                {sign}
                {formatCurrency(amount)}
              </>
            )}
          </div>
          {onClick && <ChevronRight size={16} className="text-text-secondary opacity-70" />}
        </div>
        
      </motion.div>
      
      {/* Bottom Divider */}
      {!hideDivider && (
        <div className="absolute bottom-0 left-[68px] right-0 h-[1px] bg-border z-20 pointer-events-none" />
      )}
    </div>
  );
});
