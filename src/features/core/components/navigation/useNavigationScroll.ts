import { useState, useEffect, useRef, useCallback } from "react";

export type NavigationState = "expanded" | "compact";

interface UseNavigationScrollOptions {
  threshold?: number;
  topThreshold?: number;
}

export function useNavigationScroll(options: UseNavigationScrollOptions = {}) {
  const { threshold = 15, topThreshold = 20 } = options;
  
  const [navState, setNavState] = useState<NavigationState>("expanded");
  const lastScrollY = useRef(0);
  const currentScrollY = useRef(0);
  
  const handleScroll = useCallback((e: CustomEvent<{ scrollTop: number }>) => {
    const { scrollTop } = e.detail;
    currentScrollY.current = scrollTop;
    
    // Always expand at the very top
    if (scrollTop <= topThreshold) {
      setNavState("expanded");
      lastScrollY.current = scrollTop;
      return;
    }
    
    // Calculate the difference between current and last recorded scroll position
    const delta = scrollTop - lastScrollY.current;
    
    // If the difference is greater than the threshold, we've scrolled enough to trigger a state change
    if (Math.abs(delta) >= threshold) {
      if (delta > 0 && navState !== "compact") {
        // Scrolled down
        setNavState("compact");
      } else if (delta < 0 && navState !== "expanded") {
        // Scrolled up
        setNavState("expanded");
      }
      // Only update the reference point when a threshold is crossed
      lastScrollY.current = scrollTop;
    }
  }, [navState, threshold, topThreshold]);

  useEffect(() => {
    const listener = (e: Event) => handleScroll(e as CustomEvent<{ scrollTop: number }>);
    
    // Listen for custom event from AppLayout
    window.addEventListener("finlens-scroll", listener, { passive: true });
    
    return () => {
      window.removeEventListener("finlens-scroll", listener);
    };
  }, [handleScroll]);

  return navState;
}
