import React from "react";

interface FilterChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  key?: React.Key;
  label: string;
  isActive: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
  activeClassName?: string;
  inactiveClassName?: string;
  className?: string;
}

export function FilterChip({
  label,
  isActive,
  onClick,
  icon,
  activeClassName = "bg-brand-gradient text-black font-bold shadow-sm",
  inactiveClassName = "bg-surface dark:bg-[#0F1728]/72 dark:backdrop-blur-md text-text-secondary dark:text-text-primary ring-1 ring-inset ring-border dark:ring-white/10 hover:text-text-primary hover:bg-background dark:hover:bg-white/10",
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
        ${isActive ? activeClassName : inactiveClassName}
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
