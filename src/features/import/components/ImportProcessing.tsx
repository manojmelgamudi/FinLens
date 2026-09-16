import React from "react";
import { motion } from "motion/react";
import { Loader2 } from "lucide-react";

interface ImportProcessingProps {
  status: string;
  onCancel: () => void;
}

export function ImportProcessing({ status, onCancel }: ImportProcessingProps) {
  const steps = [
    { label: "Normalizing image", icon: "🖼️" },
    { label: "Reading text", icon: "🔍" },
    { label: "Identifying source", icon: "🏷️" },
    { label: "Organizing transactions", icon: "📊" },
    { label: "Finalizing details", icon: "✨" },
  ];

  // Map the incoming pipeline status strictly to the clean steps above
  const getActiveIndex = () => {
    const s = status.toLowerCase();
    if (s.includes("normaliz") || s.includes("heic")) return 0;
    if (s.includes("read") || s.includes("ocr")) return 1;
    if (s.includes("source") || s.includes("vision")) return 2;
    if (s.includes("organiz") || s.includes("extract")) return 3;
    if (s.includes("final") || s.includes("success")) return 4;
    return -1;
  };

  const activeIndex = getActiveIndex();
  const displayStatus = status.replace("...", "");

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 h-full text-center relative max-w-sm mx-auto w-full">
      
      {/* Centered Minimal Loader */}
      <div className="relative mb-12">
        <div className="h-24 w-24 rounded-full bg-secondary/50 flex items-center justify-center relative">
          <motion.div 
            animate={{ rotate: 360 }} 
            transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
            className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary opacity-50"
          />
          <Loader2 size={36} className="text-primary animate-spin opacity-80" />
        </div>
      </div>

      {/* Retrying Banner */}
      {status.includes("Retrying") && (
        <div className="text-[12px] font-bold text-orange-500 mb-6 flex items-center justify-center gap-1.5 bg-orange-500/10 px-4 py-1.5 rounded-full">
          <Loader2 size={12} className="animate-spin" />
          {displayStatus}
        </div>
      )}

      {/* Sleek Steps List */}
      <div className="flex flex-col gap-4 w-full items-start px-2 mb-12">
        {steps.map((step, i) => {
          const isActive = activeIndex === i;
          const isPast = activeIndex > i;
          
          return (
            <div key={i} className={`flex items-center gap-4 transition-all duration-500 w-full ${isActive ? 'opacity-100 translate-x-1' : isPast ? 'opacity-30' : 'opacity-10'}`}>
              <div className={`h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 transition-colors duration-500 ${isActive ? 'bg-primary/10 text-primary' : isPast ? 'bg-success/10 text-success' : 'bg-secondary text-text-secondary/50'}`}>
                {isActive ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : isPast ? (
                  <span className="text-[12px] font-bold">✓</span>
                ) : (
                  <span className="text-[12px] font-semibold">{i + 1}</span>
                )}
              </div>
              <span className={`text-[15px] tracking-wide transition-colors duration-500 ${isActive ? 'font-bold text-text-primary' : isPast ? 'font-medium text-text-primary' : 'font-medium text-text-secondary'}`}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
      
      <button 
        onClick={onCancel}
        className="px-6 py-2.5 rounded-full bg-secondary/80 text-[14px] font-bold text-text-secondary hover:text-text-primary active:scale-95 transition-all"
      >
        Cancel Import
      </button>
    </div>
  );
}
