import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, History, Users, Menu, PieChart } from "lucide-react";
import { cn } from "@/src/features/core/utils/utils";

export function BottomNav() {
  const location = useLocation();

  const navItems = [
    { to: "/", icon: Home, label: "Home" },
    { to: "/transactions", icon: History, label: "Timeline" },
    { to: "/people", icon: Users, label: "People" },
    { to: "/analytics", icon: PieChart, label: "Analytics" },
    { to: "/settings", icon: Menu, label: "More" },
  ];

  const renderItem = (item: { to: string; icon: any; label: string }) => {
    const isActive = location.pathname === item.to || (item.to !== "/" && location.pathname.startsWith(item.to));
    return (
      <Link
        key={item.to}
        to={item.to}
        replace={true}
        className={cn(
          "relative flex items-center justify-center transition-all duration-200 active:scale-95 h-[48px]",
          isActive ? "bg-black/5 dark:bg-white/10 rounded-full px-4" : "w-[48px] rounded-full"
        )}
      >
        <div className="flex items-center justify-center">
          <item.icon
            size={22}
            strokeWidth={isActive ? 2 : 1.5}
            fill="none"
            className={isActive ? "text-text-primary" : "text-text-primary/40"}
          />
          <div 
             className={cn(
                "overflow-hidden transition-all duration-300 ease-in-out flex items-center",
                isActive ? "max-w-[100px] opacity-100 ml-2" : "max-w-0 opacity-0 ml-0"
             )}
          >
             <span className="text-text-primary text-[14px] font-medium whitespace-nowrap">
               {item.label}
             </span>
          </div>
        </div>
      </Link>
    );
  };

  return (
    <nav 
      data-finlens-bottom-nav
      className="relative z-50 flex-none w-full max-w-md mx-auto pointer-events-auto bg-surface border-t border-border/90 shadow-[0_-4px_16px_rgba(0,0,0,0.04)] pb-[env(safe-area-inset-bottom,20px)]"
    >
      <div 
        data-finlens-bottom-nav-control 
        className="flex w-full items-center justify-between px-3 bg-surface h-[68px]"
      >
        {navItems.map(renderItem)}
      </div>

    </nav>
  );
}


