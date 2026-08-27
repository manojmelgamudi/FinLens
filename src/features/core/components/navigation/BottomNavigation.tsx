import React from "react";
import { useLocation } from "react-router-dom";
import { Home, History, Users, Menu, PieChart } from "lucide-react";
import { cn } from "@/src/features/core/utils/utils";
import { useNavigationScroll } from "./useNavigationScroll";
import { NavigationItem } from "./NavigationItem";
import "./navigation.css";

export function BottomNavigation() {
  const location = useLocation();
  const navState = useNavigationScroll();

  const navItems = [
    { to: "/", icon: Home, label: "Home" },
    { to: "/transactions", icon: History, label: "Timeline" },
    { to: "/people", icon: Users, label: "People" },
    { to: "/analytics", icon: PieChart, label: "Analytics" },
    { to: "/settings", icon: Menu, label: "More" },
  ];

  return (
    <nav
      data-finlens-bottom-nav
      className={cn(
        "finlens-nav-container",
        navState === "compact" && "nav-compact"
      )}
    >
      <NavigationItem 
        to={navItems[0].to} 
        icon={navItems[0].icon} 
        label={navItems[0].label} 
        isActive={location.pathname === navItems[0].to} 
      />
      
      <NavigationItem 
        to={navItems[1].to} 
        icon={navItems[1].icon} 
        label={navItems[1].label} 
        isActive={location.pathname.startsWith(navItems[1].to)} 
      />

      <NavigationItem 
        to={navItems[2].to} 
        icon={navItems[2].icon} 
        label={navItems[2].label} 
        isActive={location.pathname.startsWith(navItems[2].to)} 
      />

      <NavigationItem 
        to={navItems[3].to} 
        icon={navItems[3].icon} 
        label={navItems[3].label} 
        isActive={location.pathname.startsWith(navItems[3].to)} 
      />
      
      <NavigationItem 
        to={navItems[4].to} 
        icon={navItems[4].icon} 
        label={navItems[4].label} 
        isActive={location.pathname.startsWith(navItems[4].to)} 
      />
    </nav>
  );
}
