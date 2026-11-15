import React, { forwardRef, useRef, useState, useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { cn } from "@/src/features/core/utils/utils";
import { useNavigationState } from "../context/NavigationContext";
import { isNativeApp } from "@/src/native";

interface AppLayoutProps extends React.HTMLAttributes<HTMLDivElement> {
  header?: React.ReactNode;
  children: React.ReactNode;
  hideBottomNav?: boolean;
  disableScrollRestore?: boolean;
}

export const AppLayout = forwardRef<HTMLDivElement, AppLayoutProps>(
  ({ header, children, hideBottomNav, disableScrollRestore, className, ...props }, forwardedRef) => {
    const { saveScrollPosition, getScrollPosition, direction } = useNavigationState();
    const location = useLocation();
    // Keep this in sync with App's BottomNav routes. Detail pages and sheets
    // must not reserve space for navigation that is not rendered.
    const hasBottomNavigation = !hideBottomNav && ["/", "/transactions", "/people", "/analytics", "/settings"].includes(location.pathname);
    
    // Freeze route state on mount so exiting pages don't get confused by global route changes.
    const [pagePathname] = useState(location.pathname);
    const initialDirection = useRef(direction).current;
    
    const internalRef = useRef<HTMLDivElement>(null);
    const setRefs = (node: HTMLDivElement) => {
      internalRef.current = node;
      if (typeof forwardedRef === 'function') {
        forwardedRef(node);
      } else if (forwardedRef) {
        forwardedRef.current = node;
      }
    };
    
    // Throttled scroll listener to save position BEFORE navigation
    const scrollTimeout = useRef<any>(null);
    const handleScroll = (e: React.UIEvent<HTMLElement>) => {
      const currentScrollTop = internalRef.current?.scrollTop || 0;
      window.dispatchEvent(new CustomEvent("finlens-scroll", { detail: { scrollTop: currentScrollTop } }));
      
      if (scrollTimeout.current) return;
      scrollTimeout.current = requestAnimationFrame(() => {
        if (internalRef.current && !disableScrollRestore) {
          saveScrollPosition(pagePathname, currentScrollTop);
        }
        scrollTimeout.current = null;
      });
      if (props.onScroll) {
        props.onScroll(e);
      }
    };

    const hasRestored = useRef(false);
    
    // Create a temporary spacer to ensure the container is immediately scrollable
    // to the restored position, even before asynchronous data loads.
    const [spacerHeight, setSpacerHeight] = useState(() => {
      if (disableScrollRestore) return 0;
      if (initialDirection === "POP" || initialDirection === "POP_SWIPE" || initialDirection === "TAB" || initialDirection === "REPLACE") {
        const saved = getScrollPosition(pagePathname);
        return saved > 0 ? saved + (typeof window !== "undefined" ? window.innerHeight : 800) : 0;
      }
      return 0;
    });

    // Capture the actual inner scroll position even when navigation occurs
    // before the throttled scroll handler's next animation frame.
    useLayoutEffect(() => () => {
      if (internalRef.current && !disableScrollRestore) {
        saveScrollPosition(pagePathname, internalRef.current.scrollTop);
      }
    }, [pagePathname, saveScrollPosition, disableScrollRestore]);

    useLayoutEffect(() => {
      if (hasRestored.current) return;
      hasRestored.current = true;
      
      const el = internalRef.current;
      if (!el) return;
      
      if (disableScrollRestore) {
        el.scrollTop = 0;
        return;
      }
      
      if (initialDirection === "POP" || initialDirection === "POP_SWIPE" || initialDirection === "TAB" || initialDirection === "REPLACE") {
        const savedScroll = getScrollPosition(pagePathname);
        
        if (savedScroll > 0) {
          // Attempt immediate restore
          el.scrollTop = savedScroll;
          
          const attemptRestore = () => {
            if (el && el.scrollTop < savedScroll - 2) {
              el.scrollTop = savedScroll;
            }
          };

          attemptRestore();
          
          const observer = new MutationObserver(() => {
            attemptRestore();
          });

          observer.observe(el, { childList: true, subtree: true, characterData: true });
          
          // Safety cleanup and spacer removal
          const timer = setTimeout(() => {
            observer.disconnect();
            setSpacerHeight(0); // Remove spacer after transition and load
          }, 600);
          return () => {
            observer.disconnect();
            clearTimeout(timer);
          };
        } else {
          el.scrollTop = 0;
        }
      } else if (initialDirection === "PUSH") {
        el.scrollTop = 0;
      }
    }, [pagePathname, initialDirection, getScrollPosition]);

    return (
      <div className="flex min-h-0 flex-col absolute inset-0 w-full bg-background overflow-hidden">
        {header}
        
        {/* Main scrollable content area */}
        <main 
          ref={setRefs}
          data-scroll-container
          onScroll={handleScroll}
          style={{
            ...props.style,
            paddingBottom: hasBottomNavigation 
              ? "calc(72px + env(safe-area-inset-bottom, 0px) / 2)" 
              : "calc(16px + env(safe-area-inset-bottom, 0px))"
          }}
          className={cn(
            "flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar w-full relative",
            className
          )}
          {...props}
        >
          {children}
          {spacerHeight > 0 && <div style={{ height: spacerHeight, width: 1, pointerEvents: "none" }} aria-hidden="true" />}
        </main>
      </div>
    );
  }
);
AppLayout.displayName = "AppLayout";
