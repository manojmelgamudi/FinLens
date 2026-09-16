import { useEffect, useRef, RefObject } from 'react';
import { useNavigationState } from '../context/NavigationContext';

/**
 * Automatically restores and saves the scroll position of a given scrollable container.
 * 
 * @param key A unique key for this scroll area (e.g. 'transactions-list')
 * @param ref A React RefObject pointing to the scrollable container
 */
export function useScrollRestoration(key: string, ref: RefObject<HTMLElement>) {
  const { saveScrollPosition, getScrollPosition } = useNavigationState();
  const restored = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Restore scroll position on mount
    if (!restored.current) {
      const savedPosition = getScrollPosition(key);
      if (savedPosition > 0) {
        // Use requestAnimationFrame to ensure DOM is ready
        requestAnimationFrame(() => {
          if (ref.current) {
            ref.current.scrollTop = savedPosition;
          }
        });
      }
      restored.current = true;
    }

    // Save scroll position during scroll (throttled)
    let timeoutId: any;
    const handleScroll = () => {
      if (timeoutId) return;
      
      timeoutId = setTimeout(() => {
        if (ref.current) {
          saveScrollPosition(key, ref.current.scrollTop);
        }
        timeoutId = null;
      }, 150); // 150ms throttle
    };

    el.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      el.removeEventListener('scroll', handleScroll);
      // Save one last time on unmount
      if (ref.current) {
        saveScrollPosition(key, ref.current.scrollTop);
      }
    };
  }, [key, ref, getScrollPosition, saveScrollPosition]);
}
