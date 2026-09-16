import React, { createContext, useContext, useLayoutEffect, useState, useRef, useCallback, useEffect } from "react";
import { useLocation, useNavigationType, NavigationType, useNavigate } from "react-router-dom";
import { HardwareBackManager } from "../services/HardwareBackManager";
import { isTopLevelRoute } from "../utils/routeUtils";

export type NavDirection = "PUSH" | "POP" | "POP_SWIPE" | "REPLACE" | "TAB";

interface NavigationContextType {
  direction: NavDirection;
  setDirection: (dir: NavDirection) => void;
  saveScrollPosition: (key: string, scrollY: number) => void;
  getScrollPosition: (key: string) => number;
  savePageState: (key: string, state: Record<string, any>) => void;
  getPageState: <T = Record<string, any>>(key: string) => T | undefined;
  clearPageState: (key: string) => void;
  safeNavigate: (navigateFn: () => void) => void;
}

const NavigationContext = createContext<NavigationContextType | null>(null);

export const useNavigationState = () => {
  const context = useContext(NavigationContext);
  if (!context) throw new Error("useNavigationState must be used within NavigationProvider");
  return context;
};

export const NavigationProvider = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();
  const navType = useNavigationType();
  const [direction, setDirectionState] = useState<NavDirection>("PUSH");
  
  const scrollPositions = useRef<Record<string, number>>({});
  const pageStates = useRef<Record<string, Record<string, any>>>({});
  const historyStack = useRef<string[]>([]);
  const lastNavTime = useRef(0);
  const requestedDirection = useRef<NavDirection | null>(null);

  const setDirection = useCallback((dir: NavDirection) => {
    requestedDirection.current = dir;
    setDirectionState(dir);
  }, []);

  // Direction must be resolved before the next page paints. An ordinary effect
  // lets a newly mounted page read the previous direction for one frame.
  useLayoutEffect(() => {
    if (historyStack.current.length === 0) {
      historyStack.current.push(location.pathname);
      setDirectionState("REPLACE");
      return;
    }

    // Determine the logical direction based on history and navType
    const isTabRoute = isTopLevelRoute(location.pathname);
    
    if (navType === NavigationType.Pop) {
      // An interactive PageTransition explicitly requests POP_SWIPE. Browser
      // back otherwise uses the same POP path without guessing from click time.
      setDirectionState(requestedDirection.current === "POP_SWIPE" ? "POP_SWIPE" : "POP");
      requestedDirection.current = null;
      
      if (historyStack.current.length > 0) {
        historyStack.current.pop();
      }
    } else if (navType === NavigationType.Push) {
      // Check if it's a tab switch
      const prevPath = historyStack.current[historyStack.current.length - 1];
      const prevIsTab = prevPath ? isTopLevelRoute(prevPath) : false;
      
      if (isTabRoute && prevIsTab) {
        setDirectionState("TAB");
      } else {
        setDirectionState("PUSH");
      }
      historyStack.current.push(location.pathname);
    } else if (navType === NavigationType.Replace) {
      setDirectionState("REPLACE");
      if (historyStack.current.length > 0) {
        historyStack.current[historyStack.current.length - 1] = location.pathname;
      } else {
        historyStack.current.push(location.pathname);
      }
    }
  }, [location, navType]);

  const saveScrollPosition = useCallback((key: string, scrollY: number) => {
    scrollPositions.current[key] = scrollY;
  }, []);

  const getScrollPosition = useCallback((key: string) => {
    return scrollPositions.current[key] || 0;
  }, []);

  const savePageState = useCallback((key: string, state: Record<string, any>) => {
    pageStates.current[key] = {
      ...(pageStates.current[key] || {}),
      ...state,
    };
  }, []);

  const getPageState = useCallback(<T = Record<string, any>,>(key: string): T | undefined => {
    return pageStates.current[key] as T | undefined;
  }, []);

  const clearPageState = useCallback((key: string) => {
    delete pageStates.current[key];
  }, []);

  const safeNavigate = useCallback((navigateFn: () => void) => {
    const now = Date.now();
    if (now - lastNavTime.current < 280) {
      return; // Prevent rapid double navigation tap
    }
    lastNavTime.current = now;
    navigateFn();
  }, []);

  const navigate = useNavigate();

  // Hardware Back Button Integration
  useEffect(() => {
    HardwareBackManager.init();
    
    HardwareBackManager.setFallbackHandler(() => {
      safeNavigate(() => {
        const path = window.location.pathname;
        const isRoot = isTopLevelRoute(path);
        
        if (isRoot) {
          import('@capacitor/app').then(({ App }) => {
            App.exitApp();
          }).catch(console.warn);
        } else {
          navigate(-1);
        }
      });
    });
  }, [safeNavigate, navigate]);

  return (
    <NavigationContext.Provider value={{
      direction,
      setDirection,
      saveScrollPosition,
      getScrollPosition,
      savePageState,
      getPageState,
      clearPageState,
      safeNavigate,
    }}>
      {children}
    </NavigationContext.Provider>
  );
};
