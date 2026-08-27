import { useState, useEffect, useCallback } from "react";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export type InstallStatus = "idle" | "prompting" | "success" | "dismissed" | "unsupported";

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installStatus, setInstallStatus] = useState<InstallStatus>("idle");
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isIOSSafari, setIsIOSSafari] = useState<boolean>(false);

  useEffect(() => {
    // Detect installed state
    const checkInstalled = () => {
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as any).standalone === true;
      setIsInstalled(isStandalone);
    };

    checkInstalled();
    
    // Listen for changes to display-mode
    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    const handleChange = (e: MediaQueryListEvent) => {
      setIsInstalled(e.matches);
    };
    mediaQuery.addEventListener("change", handleChange);

    // Detect Platform
    const ua = window.navigator.userAgent;
    const isIOSDevice = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);
    
    // Detect Safari on iOS
    // Safari on iOS has 'Safari' but not 'CriOS' (Chrome), 'FxiOS' (Firefox), etc.
    const isSafari = isIOSDevice && /WebKit/.test(ua) && !/CriOS|FxiOS|OPiOS|mercury/.test(ua);
    setIsIOSSafari(isSafari);

    // Listen for beforeinstallprompt (Android / Desktop)
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    
    // Listen for appinstalled
    const handleAppInstalled = () => {
      setInstallStatus("success");
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      mediaQuery.removeEventListener("change", handleChange);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) {
      setInstallStatus("unsupported");
      return;
    }

    setInstallStatus("prompting");
    
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      
      if (outcome === "accepted") {
        setInstallStatus("success");
        setDeferredPrompt(null); // Can't use it again
      } else {
        setInstallStatus("dismissed");
      }
    } catch (err) {
      console.error("Failed to prompt install", err);
      setInstallStatus("unsupported");
    }
  }, [deferredPrompt]);

  const resetStatus = useCallback(() => {
    setInstallStatus("idle");
  }, []);

  return {
    isInstalled,
    isIOS,
    isIOSSafari,
    canPrompt: !!deferredPrompt,
    installStatus,
    promptInstall,
    resetStatus
  };
}
