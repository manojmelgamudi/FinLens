import React, { forwardRef, useRef, useState, useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { cn } from "@/src/features/core/utils/utils";
import { useNavigationState } from "../context/NavigationContext";

interface AppLayoutProps extends React.HTMLAttributes<HTMLDivElement> {
  header?: React.ReactNode;
  children: React.ReactNode;
  hideBottomNav?: boolean;
}

export const AppLayout = forwardRef<HTMLDivElement, AppLayoutProps>(
  ({ header, children, hideBottomNav, className, ...props }, forwardedRef) => {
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
      if (scrollTimeout.current) return;
      scrollTimeout.current = requestAnimationFrame(() => {
        if (internalRef.current) {
          saveScrollPosition(pagePathname, internalRef.current.scrollTop);
        }
        scrollTimeout.current = null;
      });
      if (props.onScroll) {
        props.onScroll(e);
      }
    };

    const hasRestored = useRef(false);

    // Capture the actual inner scroll position even when navigation occurs
    // before the throttled scroll handler's next animation frame.
    useLayoutEffect(() => () => {
      if (internalRef.current) {
        saveScrollPosition(pagePathname, internalRef.current.scrollTop);
      }
    }, [pagePathname, saveScrollPosition]);

    useLayoutEffect(() => {
      if (hasRestored.current) return;
      hasRestored.current = true;
      
      const el = internalRef.current;
      if (!el) return;
      
      if (initialDirection === "POP" || initialDirection === "POP_SWIPE" || initialDirection === "TAB" || initialDirection === "REPLACE") {
        const savedScroll = getScrollPosition(pagePathname);
        
        if (savedScroll > 0) {
          // Attempt immediate restore
          el.scrollTop = savedScroll;
          
          // Continuous restore guard for async data rendering (Dexie query resolution)
          const attemptRestore = () => {
            if (el && el.scrollTop < savedScroll - 2) {
              el.scrollTop = savedScroll;
            }
          };

          attemptRestore();
          
          const observer = new MutationObserver(() => {
            attemptRestore();
            if (el.scrollTop >= savedScroll - 5) {
              observer.disconnect();
            }
          });

          observer.observe(el, { childList: true, subtree: true, characterData: true });
          
          // Safety cleanup
          const timer = setTimeout(() => observer.disconnect(), 1200);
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
      <div className="flex min-h-0 flex-col absolute inset-0 w-full max-w-md mx-auto bg-background overflow-hidden sm:border-x sm:border-border shadow-2xl">
        {header}
        
        {/* Main scrollable content area */}
        <main 
          ref={setRefs}
          data-scroll-container
          onScroll={handleScroll}
          className={cn(
            "flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar w-full relative z-0",
            className
          )}
          {...props}
        >
          {children}
        </main>
      </div>
    );
  }
);
AppLayout.displayName = "AppLayout";
