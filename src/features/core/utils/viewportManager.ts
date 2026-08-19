export function initViewportManager() {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  function updateFinLensViewport() {
    const root = document.documentElement;
    // Using global visualViewport if available
    const visualViewport = window.visualViewport;

    const viewportHeight = visualViewport?.height || window.innerHeight;
    const screenHeight = window.screen.height;

    root.style.setProperty("--finlens-viewport-height", `${viewportHeight}px`);
    root.style.setProperty("--finlens-screen-height", `${screenHeight}px`);
  }

  updateFinLensViewport();

  window.addEventListener("resize", updateFinLensViewport);
  
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", updateFinLensViewport);
    window.visualViewport.addEventListener("scroll", updateFinLensViewport);
  }
}
