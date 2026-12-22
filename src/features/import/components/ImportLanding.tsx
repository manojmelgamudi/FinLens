import React, { useRef, useState, useEffect } from "react";
import { Image as ImageIcon, Camera, Folder, ShieldCheck, ImagePlus, FileText, Smartphone, Landmark, Receipt, CheckCircle, Plus } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { isNativeApp } from "@/src/native/platform";
import { captureReceiptPhoto, selectReceiptFromGallery } from "@/src/native/receipt";
import toast from "react-hot-toast";

interface ImportLandingProps {
  onFileSelect: (file: File) => void;
  autoTrigger?: boolean;
}

export function ImportLanding({ onFileSelect, autoTrigger }: ImportLandingProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showOptions, setShowOptions] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
      e.target.value = "";
    }
    setShowOptions(false);
  };

  const triggerCamera = async () => {
    setShowOptions(false);
    if (isNativeApp()) {
      try {
        const file = await captureReceiptPhoto();
        onFileSelect(file);
      } catch (err: any) {
        if (err.message !== "USER_CANCELLED") {
          console.error("Camera error:", err);
          toast.error(err.message || "Failed to open camera");
        }
      }
    } else {
      if (cameraInputRef.current) cameraInputRef.current.click();
    }
  };

  const triggerGallery = async () => {
    setShowOptions(false);
    if (isNativeApp()) {
      try {
        const file = await selectReceiptFromGallery();
        onFileSelect(file);
      } catch (err: any) {
        if (err.message !== "USER_CANCELLED") {
          console.error("Gallery error:", err);
          toast.error(err.message || "Failed to open gallery");
        }
      }
    } else {
      if (galleryInputRef.current) galleryInputRef.current.click();
    }
  };

  const triggerFiles = () => {
    if (fileInputRef.current) fileInputRef.current.click();
    setShowOptions(false);
  };

  useEffect(() => {
    if (autoTrigger) {
      // If triggered automatically (e.g. from Widget "Scan"), jump straight to camera
      const timer = setTimeout(() => {
        triggerCamera();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [autoTrigger]);

  const UpiIcon = ({ size = 14, className = "" }) => (
    <svg width={size} height={size} viewBox="0 0 100 30" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <path d="M85 0L100 0L90 30L75 30L85 0Z" fill="currentColor" opacity="0.9" />
      <path d="M60 0L75 0L65 30L50 30L60 0Z" fill="currentColor" opacity="0.6" />
      <text x="10" y="22" fontSize="24" fontWeight="800" fontStyle="italic" fill="currentColor">UPI</text>
    </svg>
  );

  return (
    <div className="flex-1 flex flex-col pt-8 pb-6 px-6 relative h-full">
      {/* Hidden Inputs for different sources */}
      <input
        type="file"
        ref={cameraInputRef}
        className="hidden"
        accept="image/*"
        capture="environment"
        onChange={handleFileUpload}
      />
      <input
        type="file"
        ref={galleryInputRef}
        className="hidden"
        accept="image/*"
        onChange={handleFileUpload}
      />
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="*/*"
        onChange={handleFileUpload}
      />

      <div className="mb-8 text-center">
        <h2 className="text-2xl font-bold text-text-primary mb-3">Extract Data Instantly</h2>
        <p className="text-[15px] text-text-secondary leading-relaxed max-w-[280px] mx-auto">
          Take a photo or upload a document, and FinLens will auto-categorize your transaction.
        </p>
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1, type: "spring", stiffness: 300, damping: 25 }}
        className="bg-surface rounded-3xl border border-border p-8 mb-10 shadow-sm flex flex-col items-center text-center relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400" />
        
        <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mb-6">
          <ImageIcon size={36} className="text-primary" />
        </div>
        
        <button
          onClick={() => setShowOptions(true)}
          className="w-full py-4 bg-primary text-white rounded-2xl font-semibold text-[17px] shadow-md active:scale-95 transition-transform flex justify-center items-center gap-3"
        >
          <Plus size={22} />
          <span>Import Receipt</span>
        </button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="px-2"
      >
        <h3 className="text-[12px] font-bold text-text-secondary uppercase tracking-wider mb-4 text-center">Works seamlessly with</h3>
        <div className="flex flex-wrap justify-center gap-2 max-w-[320px] mx-auto">
          {[
            { label: "UPI Screenshots", icon: <UpiIcon size={18} className="text-blue-500" /> },
            { label: "Bank History", icon: <Landmark size={14} className="text-emerald-500" /> },
            { label: "Paper Receipts", icon: <FileText size={14} className="text-amber-500" /> },
            { label: "Confirmations", icon: <CheckCircle size={14} className="text-purple-500" /> }
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-2 bg-surface px-3 py-1.5 rounded-full border border-border/50 shadow-sm">
              {item.icon}
              <span className="text-[13px] font-medium text-text-secondary">{item.label}</span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Action Sheet */}
      <AnimatePresence>
        {showOptions && [
            <motion.div
              key="import-options-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowOptions(false)}
              className="fixed inset-0 bg-black/40 z-[100]"
            />,
            <motion.div
              key="import-options-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 bg-surface rounded-t-[32px] z-[101] p-6 pb-safe-bottom-6 shadow-2xl"
            >
              <h3 className="text-lg font-bold text-text-primary mb-6 text-center">Choose Source</h3>
              
              <div className="flex flex-col gap-3">
                <button
                  onClick={triggerCamera}
                  className="w-full p-4 flex items-center gap-4 bg-card-bg hover:bg-card-bg-hover active:scale-[0.98] transition-all rounded-2xl border border-border"
                >
                  <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                    <Camera size={24} />
                  </div>
                  <div className="text-left">
                    <div className="font-semibold text-text-primary text-[16px]">Take Photo</div>
                    <div className="text-text-secondary text-[13px]">Use your device camera</div>
                  </div>
                </button>
                
                <button
                  onClick={triggerGallery}
                  className="w-full p-4 flex items-center gap-4 bg-card-bg hover:bg-card-bg-hover active:scale-[0.98] transition-all rounded-2xl border border-border"
                >
                  <div className="w-12 h-12 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center text-purple-600 dark:text-purple-400">
                    <ImagePlus size={24} />
                  </div>
                  <div className="text-left">
                    <div className="font-semibold text-text-primary text-[16px]">Photo Gallery</div>
                    <div className="text-text-secondary text-[13px]">Select from your photos</div>
                  </div>
                </button>

                <button
                  onClick={triggerFiles}
                  className="w-full p-4 flex items-center gap-4 bg-card-bg hover:bg-card-bg-hover active:scale-[0.98] transition-all rounded-2xl border border-border"
                >
                  <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <FileText size={24} />
                  </div>
                  <div className="text-left">
                    <div className="font-semibold text-text-primary text-[16px]">Browse Files</div>
                    <div className="text-text-secondary text-[13px]">Select PDFs or documents</div>
                  </div>
                </button>
              </div>
            </motion.div>,
        ]}
      </AnimatePresence>
    </div>
  );
}
