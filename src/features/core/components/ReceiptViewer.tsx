import React, { useState } from "react";
import { Paperclip, Share, X, Image as ImageIcon } from "lucide-react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { useToast } from "@/src/features/core/context/ToastContext";

export function ReceiptViewer({ receiptUrl, label = "Receipt Attached" }: { receiptUrl?: string, label?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();

  if (!receiptUrl) return null;

  const handleShare = async () => {
    try {
      if (receiptUrl.startsWith("data:")) {
        const response = await fetch(receiptUrl);
        const blob = await response.blob();
        const file = new File([blob], "receipt.png", { type: blob.type });
        
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: "Receipt",
            files: [file],
          });
        } else {
          toast("Sharing not supported on this device", "error");
        }
      }
    } catch (err) {
      console.error("Share failed", err);
      toast("Failed to share receipt", "error");
    }
  };

  return (
    <>
      <button 
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(true);
        }}
        className="flex items-center space-x-2 text-[14px] font-semibold text-primary bg-primary/10 px-3 py-2 rounded-xl hover:bg-primary/20 transition-colors"
      >
        <Paperclip size={16} />
        <span>{label}</span>
      </button>

      {createPortal(
        <AnimatePresence>
          {isOpen && (
            <div className="fixed inset-0 z-[9999] flex flex-col bg-black/95 backdrop-blur-sm">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-none flex items-center justify-between p-4 bg-gradient-to-b from-black/80 to-transparent w-full z-10"
                style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 1rem)' }}
              >
                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-2 text-white/80 hover:text-white bg-surface/10 rounded-full"
                >
                  <X size={24} />
                </button>
                <div className="flex items-center space-x-3">
                  <button 
                    onClick={handleShare}
                    className="p-2 text-white/80 hover:text-white bg-surface/10 rounded-full"
                  >
                    <Share size={20} />
                  </button>
                </div>
              </motion.div>

              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="flex-1 flex items-center justify-center p-4 overflow-hidden"
              >
                <img 
                  src={receiptUrl} 
                  alt="Receipt Full Preview" 
                  className="max-w-full max-h-full object-contain rounded-lg"
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
