import React from "react";

interface FilterChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  key?: React.Key;
  label: string;
  isActive: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
  activeClassName?: string;
  className?: string;
}

export function FilterChip({
  label,
  isActive,
  onClick,
  icon,
  activeClassName = "bg-brand-gradient text-text-primary font-bold shadow-sm",
  className = "",
}: FilterChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        relative flex items-center justify-center whitespace-nowrap shrink-0
        h-[36px] px-4 rounded-full text-[13px] font-medium tracking-wide transition-all duration-100 ease-out active:scale-[0.96]
        focus:outline-none
        ${
          isActive
            ? activeClassName
            : "bg-surface text-text-secondary ring-1 ring-inset ring-border hover:text-text-primary hover:bg-background"
        }
        ${className}
      `}
    >
      {icon && (
        <span className="mr-1.5 flex items-center justify-center">{icon}</span>
      )}
      {label}
    </button>
  );
}
