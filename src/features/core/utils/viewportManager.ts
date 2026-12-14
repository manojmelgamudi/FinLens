import { isNativeApp, isPWA } from "@/src/native/platform";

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

    const standalonePWA = !isNativeApp() && isPWA();
    root.classList.toggle("pwa-standalone", standalonePWA);

    if (standalonePWA) {
      const ua = navigator.userAgent || "";
      const isIOSDevice =
        /iPhone|iPad|iPod/i.test(ua) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const minScreenDim = Math.min(window.screen.width, window.screen.height);
      const maxScreenDim = Math.max(window.screen.width, window.screen.height);
      const isPortrait = window.innerHeight >= window.innerWidth;
      const isFullWidthIOS = isIOSDevice && window.innerWidth >= (isPortrait ? minScreenDim : maxScreenDim) - 4;

      if (isFullWidthIOS) {
        const physicalHeight = isPortrait
          ? Math.max(maxScreenDim, window.innerHeight)
          : Math.max(minScreenDim, window.innerHeight);
        root.style.setProperty("--finlens-pwa-height", `${physicalHeight}px`);
      } else {
        root.style.removeProperty("--finlens-pwa-height");
      }
    } else {
      root.style.removeProperty("--finlens-pwa-height");
    }
  }

  updateFinLensViewport();

  window.addEventListener("resize", updateFinLensViewport);
  window.addEventListener("orientationchange", updateFinLensViewport);

  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", updateFinLensViewport);
    window.visualViewport.addEventListener("scroll", updateFinLensViewport);
  }
}
