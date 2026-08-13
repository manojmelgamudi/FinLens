import React from "react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";

export interface ExplanationRow {
  label: string;
  value: string;
  color?: string; // e.g. "text-brand-gradient" or "text-red-500"
}

export interface MetricExplanationSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  value: string;
  rows: ExplanationRow[];
  calculation?: string;
}

export function MetricExplanationSheet({
  isOpen,
  onClose,
  title,
  value,
  rows,
  calculation,
}: MetricExplanationSheetProps) {
  if (!isOpen) return null;

  return (
    <SafeSheetLayout title={title} onClose={onClose}>
      <div className="flex flex-col bg-background -mx-4 -mt-5 h-full rounded-t-[32px] overflow-hidden">
        <div className="p-6 space-y-6 flex-1 overflow-y-auto">
          {/* Main Value */}
          <div className="flex flex-col items-center justify-center py-4">
            <h3 className="text-[32px] font-bold text-text-primary tracking-tight">{value}</h3>
          </div>

          {/* Explanation Title */}
          <div>
            <h4 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-4">
              How it's calculated
            </h4>
            
            {/* Rows */}
            <div className="space-y-3">
              {rows.map((row, idx) => (
                <div key={idx} className="flex justify-between items-center text-[15px]">
                  <span className="text-text-secondary">{row.label}</span>
                  <span className={`font-medium ${row.color || "text-text-primary"}`}>{row.value}</span>
                </div>
              ))}
            </div>
            
            <div className="w-full h-px bg-border/50 my-4" />

            {/* Calculation */}
            {calculation && (
              <div className="flex justify-between items-center text-[15px]">
                <span className="text-text-secondary">Calculation</span>
                <span className="font-bold text-text-primary text-right whitespace-pre-line">{calculation}</span>
              </div>
            )}
          </div>
          
          <div className="pt-2 text-[13px] text-text-secondary text-center opacity-80 leading-relaxed">
            Note: Analytics calculations exclude internal transfers, investment transactions, and redundant templates.
          </div>
        </div>
      </div>
    </SafeSheetLayout>
  );
}
