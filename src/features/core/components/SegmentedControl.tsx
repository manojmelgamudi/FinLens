import React, { useId } from "react";
import { motion } from "motion/react";
import { EASINGS } from "../motion/motionSystem";

export interface SegmentedControlOption {
  id: string;
  label: string;
}

export interface SegmentedControlProps {
  options: SegmentedControlOption[];
  value: string;
  onChange: (id: string) => void;
  className?: string; // Optional custom classes for the container
  buttonClassName?: string; // Optional custom classes for the buttons
}

export function SegmentedControl({
  options,
  value,
  onChange,
  className = "",
  buttonClassName = "flex-1",
}: SegmentedControlProps) {
  const layoutGroupId = useId();

  return (
    <div
      className={`relative flex bg-background border border-border rounded-[16px] p-1 ${className}`}
    >
      {options.map((option) => {
        const isActive = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className={`
              relative py-2.5 text-[14px] font-bold rounded-[12px] transition-colors active:scale-[0.98]
              ${
                isActive
                  ? "text-text-primary"
                  : "text-text-secondary hover:text-text-primary"
              }
              ${buttonClassName}
            `}
          >
            {isActive && (
              <motion.div
                layoutId={`segmented-active-${layoutGroupId}`}
                className="absolute inset-0 bg-black/5 dark:bg-white/10 rounded-[12px] shadow-sm border border-border/50 z-0"
                transition={{ type: "tween", ease: EASINGS.ios, duration: 0.2 }}
              />
            )}
            <span className="relative z-10">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

