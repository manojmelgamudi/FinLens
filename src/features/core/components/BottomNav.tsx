import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, History, Users, Menu, PieChart } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/src/features/core/utils/utils";

export function BottomNav() {
  const location = useLocation();

  const [isHidden, setIsHidden] = useState(false);
  const lastScrollYRef = useRef(0);
  const upScrollAccumulator = useRef(0);
  const downScrollAccumulator = useRef(0);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    return () => {
    };
  }, []);

  useEffect(() => {
    setIsHidden(false);
    lastScrollYRef.current = 0;
    upScrollAccumulator.current = 0;
    downScrollAccumulator.current = 0;
  }, [location.pathname]);

  useEffect(() => {
    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target || !target.classList) return;
      if (
        target.tagName !== "MAIN" &&
        !target.classList.contains("overflow-y-auto")
      ) {
        return;
      }

      const currentScrollY = target.scrollTop;
      const diff = currentScrollY - lastScrollYRef.current;
      
      if (currentScrollY < 20) {
        setIsHidden(false);
        upScrollAccumulator.current = 0;
        downScrollAccumulator.current = 0;
      } else {
        if (diff > 0) {
          downScrollAccumulator.current += diff;
          upScrollAccumulator.current = 0;
          if (downScrollAccumulator.current > 40) {
            setIsHidden(true);
          }
        } else if (diff < 0) {
          upScrollAccumulator.current += Math.abs(diff);
          downScrollAccumulator.current = 0;
          if (upScrollAccumulator.current > 20) {
            setIsHidden(false);
          }
        }
      }
      lastScrollYRef.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, true);
    return () => {
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, []);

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
        className={cn(
          "relative flex items-center justify-center transition-all duration-200 active:scale-95 h-[48px]",
          isActive ? "bg-black/5 rounded-full px-4" : "w-[48px] rounded-full"
        )}
      >
        <div className="flex items-center justify-center">
          <item.icon
            size={22}
            strokeWidth={isActive ? 2 : 1.5}
            fill="none"
            className={isActive ? "text-black" : "text-black/40"}
          />
          <div 
             className={cn(
                "overflow-hidden transition-all duration-300 ease-in-out flex items-center",
                isActive ? "max-w-[100px] opacity-100 ml-2" : "max-w-0 opacity-0 ml-0"
             )}
          >
             <span className="text-black text-[14px] font-medium whitespace-nowrap">
               {item.label}
             </span>
          </div>
        </div>
      </Link>
    );
  };

  return (
    <motion.nav 
      ref={navRef}
      data-finlens-bottom-nav
      initial={false}
      animate={{ 
        y: isHidden ? "100%" : "0%",
        opacity: isHidden ? 0 : 1
      }}
      transition={{ duration: 0.22, ease: "easeInOut" }}
      className="relative z-50 flex-none w-full max-w-md mx-auto pointer-events-auto bg-white border-t border-gray-200/90 shadow-[0_-4px_16px_rgba(0,0,0,0.04)] pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div 
        data-finlens-bottom-nav-control 
        className="flex w-full items-center justify-between px-3 bg-white h-[68px]"
      >
        {navItems.map(renderItem)}
      </div>

    </motion.nav>
  );
}


