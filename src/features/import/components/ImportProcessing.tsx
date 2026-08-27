import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Loader2 } from "lucide-react";

interface ImportProcessingProps {
  status: string;
  onCancel: () => void;
}

export function ImportProcessing({ status, onCancel }: ImportProcessingProps) {
  const steps = [
    { label: "Normalizing image...", icon: "🖼️" },
    { label: "Reading text from image...", icon: "🔍" },
    { label: "Identifying source...", icon: "🏷️" },
    { label: "Organizing transaction details...", icon: "📊" },
    { label: "Finalizing details...", icon: "✨" },
  ];

  const activeIndex = steps.findIndex(s => status.includes(s.label.replace("...", "")));
  
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 h-full text-center relative">
      <div className="bg-card-bg rounded-[32px] border border-border-color p-8 w-full shadow-sm flex flex-col items-center">
        <div className="relative mb-10 mt-4">
          <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center">
            <Loader2 size={32} className="text-primary animate-spin" />
          </div>
          <motion.div 
            animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }} 
            transition={{ repeat: Infinity, duration: 2 }}
            className="absolute -bottom-2 -right-2 h-8 w-8 bg-card-bg rounded-full border border-border-color flex items-center justify-center text-[14px]"
          >
            {activeIndex >= 0 ? steps[activeIndex].icon : "⚙️"}
          </motion.div>
        </div>

        {status.includes("Retrying") && (
          <div className="text-[13px] font-bold text-orange-500 mb-6 flex items-center justify-center gap-1.5 bg-orange-500/10 px-4 py-1.5 rounded-full">
            <Loader2 size={14} className="animate-spin" />
            {status}
          </div>
        )}

        <div className="flex flex-col gap-5 w-full items-start px-4">
          {steps.map((step, i) => {
            const isActive = activeIndex === i;
            const isPast = activeIndex > i;
            
            return (
              <div key={i} className={`flex items-center gap-4 transition-opacity duration-300 ${isActive ? 'opacity-100' : isPast ? 'opacity-40' : 'opacity-20'}`}>
                <div className={`h-8 w-8 rounded-full flex items-center justify-center text-[14px] ${isActive ? 'bg-primary text-white' : isPast ? 'bg-success/20 text-success' : 'bg-secondary text-text-secondary'}`}>
                  {isPast ? "✓" : i + 1}
                </div>
                <span className={`text-[15px] ${isActive ? 'font-bold text-text-primary' : 'font-medium text-text-secondary'}`}>
                  {step.label.replace("...", "")}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      
      <button 
        onClick={onCancel}
        className="mt-12 px-6 py-3 rounded-full border border-border-color text-[15px] font-bold text-text-secondary active:bg-secondary transition-colors"
      >
        Cancel Import
      </button>
    </div>
  );
}
