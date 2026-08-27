import React from "react";
import { Link } from "react-router-dom";
import { cn } from "@/src/features/core/utils/utils";

interface NavigationItemProps {
  to: string;
  icon: React.ElementType;
  label: string;
  isActive: boolean;
}

export function NavigationItem({ to, icon: Icon, label, isActive }: NavigationItemProps) {
  return (
    <Link
      to={to}
      replace={true}
      className={cn(
        "finlens-nav-item",
        isActive && "nav-active"
      )}
      aria-current={isActive ? "page" : undefined}
      aria-label={label}
    >
      <div className="finlens-nav-icon">
        <Icon
          size={22}
          strokeWidth={isActive ? 2.5 : 1.75}
          fill="none"
        />
      </div>
      <span className="finlens-nav-label">
        {label}
      </span>
    </Link>
  );
}
