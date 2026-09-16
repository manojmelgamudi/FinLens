import React, { useState, useEffect } from "react";
import { Download, X, Share } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Capacitor } from "@capacitor/core";

export function PWAInstallPrompt() {
  if (Capacitor.isNativePlatform()) {
    return null;
  }

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  useEffect(() => {
    /* Detect iOS */ const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIosDevice);
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone;
    if (isIosDevice && !isStandalone) {
      /* Show iOS prompt after a short delay */ const timer = setTimeout(() => {
        const hasSeenPrompt = localStorage.getItem("hasSeenIOSInstallPrompt");
        if (!hasSeenPrompt) {
          setShowPrompt(true);
        }
      }, 3000);
      return () => clearTimeout(timer);
    }
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      const hasSeenPrompt = localStorage.getItem("hasSeenInstallPrompt");
      if (!hasSeenPrompt) {
        setTimeout(() => setShowPrompt(true), 3000);
      }
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
    };
  }, []);
  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setShowPrompt(false);
      }
      setDeferredPrompt(null);
    }
  };
  const handleClose = () => {
    setShowPrompt(false);
    if (isIOS) {
      localStorage.setItem("hasSeenIOSInstallPrompt", "true");
    } else {
      localStorage.setItem("hasSeenInstallPrompt", "true");
    }
  };
  return (
    <AnimatePresence>
      {" "}
      {showPrompt && (
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 50 }}
          className="fixed bottom-safe left-4 right-4 z-[100] mb-20 md:mb-4"
        >
          {" "}
          <div className="bg-surface border border-border shadow-2xl rounded-2xl p-4 flex flex-col relative">
            {" "}
            <button
              onClick={handleClose}
              className="absolute top-3 right-3 text-text-secondary hover:text-text-primary bg-background rounded-full p-1"
            >
              {" "}
              <X size={16} />{" "}
            </button>{" "}
            <div className="flex items-start mb-3">
              {" "}
              <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center text-text-primary shrink-0 mr-3">
                {" "}
                <Download size={24} />{" "}
              </div>{" "}
              <div>
                {" "}
                <h3 className="text-[16px] font-bold text-text-primary">
                  Install FinLens
                </h3>{" "}
                <p className="text-[13px] text-text-secondary">
                  Install the app on your device for fast access and offline
                  support.
                </p>{" "}
              </div>{" "}
            </div>{" "}
            {isIOS ? (
              <div className="bg-background rounded-xl p-3 text-[13px] text-text-primary border border-border flex items-center">
                {" "}
                <span>
                  Tap <Share size={16} className="inline mx-1 text-text-primary" />{" "}
                  then <b>"Add to Home Screen"</b>
                </span>{" "}
              </div>
            ) : (
              <button
                onClick={handleInstall}
                className="w-full py-3 bg-brand-gradient text-black font-bold border-0 rounded-xl font-bold shadow-sm"
              >
                {" "}
                Install App{" "}
              </button>
            )}{" "}
          </div>{" "}
        </motion.div>
      )}{" "}
    </AnimatePresence>
  );
}
