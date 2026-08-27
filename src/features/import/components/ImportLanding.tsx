import React, { useRef } from "react";
import { Image as ImageIcon, Camera, Folder, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";

interface ImportLandingProps {
  onFileSelect: (file: File) => void;
}

export function ImportLanding({ onFileSelect }: ImportLandingProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
      e.target.value = "";
    }
  };

  const triggerFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  return (
    <div className="flex-1 flex flex-col pt-6 pb-6 px-6 relative h-full">
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/*,.heic"
        onChange={handleFileUpload}
      />

      <div className="mb-10 text-center">
        <p className="text-[16px] text-text-secondary leading-relaxed max-w-[280px] mx-auto">
          Import transactions from a screenshot, receipt, or payment history.
        </p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card-bg rounded-[24px] border border-border-color p-6 mb-8 shadow-sm flex flex-col items-center text-center"
      >
        <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-5">
          <ImageIcon size={28} className="text-primary" />
        </div>
        <h2 className="text-xl font-bold text-text-primary mb-2">Import from an image</h2>
        <p className="text-[14px] text-text-secondary mb-8 max-w-[220px]">
          Choose a screenshot, receipt, or transaction history.
        </p>

        <button
          onClick={triggerFileInput}
          className="w-full py-4 bg-primary text-white rounded-2xl font-semibold text-[16px] shadow-sm active:scale-[0.98] transition-transform flex justify-center items-center gap-2"
        >
          <Folder size={20} />
          <span>Choose Image</span>
        </button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="px-4"
      >
        <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-4 text-center">Works with</h3>
        <div className="flex flex-col gap-3">
          {[
            "UPI payment screenshots",
            "Payment confirmations",
            "Receipts",
            "Bank transaction history",
            "Screenshots with multiple transactions"
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-3">
              <ShieldCheck size={16} className="text-success flex-shrink-0" />
              <span className="text-[15px] font-medium text-text-primary">{item}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
