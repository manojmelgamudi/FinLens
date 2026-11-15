import { useEffect, RefObject } from "react";

/**
 * useStrictScrollBoundary
 * Completely eliminates iOS rubber-band bounce and overscroll chaining on WKWebView.
 * When scrolling reaches the top or bottom of the container (e.g. exactly at the Save button),
 * any additional touchmove event is cancelled so the document and viewport cannot shift or reveal underlying pages.
 */
export function useStrictScrollBoundary(
  scrollRef: RefObject<HTMLElement | null>,
  containerRef?: RefObject<HTMLElement | null>
) {
  useEffect(() => {
    const scrollEl = scrollRef.current;
    if (!scrollEl) return;

    let startY = 0;
    let startX = 0;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;

      const currentY = e.touches[0].clientY;
      const currentX = e.touches[0].clientX;
      const deltaY = currentY - startY;
      const deltaX = currentX - startX;

      // Allow native horizontal edge swipes from the left edge (standard iOS navigation)
      if (startX <= 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
        return;
      }

      const maxScroll = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);
      const currentScroll = scrollEl.scrollTop;

      // Dragging upward (trying to scroll further down past the bottom of the Save button)
      if (deltaY < 0 && currentScroll >= maxScroll - 1) {
        if (e.cancelable) {
          e.preventDefault();
        }
        return;
      }

      // Dragging downward (trying to scroll further up past the top)
      if (deltaY > 0 && currentScroll <= 0) {
        if (e.cancelable) {
          e.preventDefault();
        }
        return;
      }
    };

    scrollEl.addEventListener("touchstart", handleTouchStart, { passive: true });
    scrollEl.addEventListener("touchmove", handleTouchMove, { passive: false });

    // Block page drag when touching outside the scrollable body (e.g. on header or amount banner)
    const containerEl = containerRef?.current;
    const handleContainerTouchMove = (e: TouchEvent) => {
      if (!scrollEl.contains(e.target as Node)) {
        if (e.cancelable) {
          e.preventDefault();
        }
      }
    };

    if (containerEl) {
      containerEl.addEventListener("touchmove", handleContainerTouchMove, { passive: false });
    }

    return () => {
      scrollEl.removeEventListener("touchstart", handleTouchStart);
      scrollEl.removeEventListener("touchmove", handleTouchMove);
      if (containerEl) {
        containerEl.removeEventListener("touchmove", handleContainerTouchMove);
      }
    };
  }, [scrollRef, containerRef]);
}
