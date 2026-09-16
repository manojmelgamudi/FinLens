import React from "react";
import { ImportTransactionCandidate } from "../types";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Edit2, AlertCircle } from "lucide-react";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

interface ImportTransactionCardProps {
  key?: React.Key;
  candidate: ImportTransactionCandidate;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onEdit: (candidate: ImportTransactionCandidate) => void;
  onDelete: (id: string) => void;
}

export function ImportTransactionCard({ candidate, isSelected, onToggleSelect, onEdit }: ImportTransactionCardProps) {
  
  const isExpense = candidate.type === "expense";
  const isIncome = candidate.type === "income";
  const typeColor = isExpense ? "text-danger" : (isIncome ? "text-success" : "text-text-primary");
  
  const needsReview = candidate.status === "needs-review" || candidate.status === "invalid";
  const isDuplicate = candidate.status === "possible-duplicate";

  const displayDate = candidate.fieldStatus.date.isMissing ? "Date needed" : DateUtils.formatDateOnly(candidate.date);
  const displayType = candidate.fieldStatus.type.isMissing ? "Type needed" : (candidate.type.charAt(0).toUpperCase() + candidate.type.slice(1));
  const displayName = candidate.fieldStatus.name.isMissing ? "Name needed" : candidate.name;
  
  return (
    <div className={`relative bg-card-bg rounded-[20px] transition-colors border ${isSelected ? 'border-primary bg-primary/5' : (needsReview ? 'border-orange-500/30' : 'border-border-color')}`}>
      {isDuplicate && (
        <div className="absolute top-0 right-0 bg-orange-500/10 text-orange-500 text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-bl-[12px] rounded-tr-[19px] flex items-center gap-1">
          <AlertCircle size={10} /> Duplicate
        </div>
      )}
      
      <div className="flex items-center min-h-[72px] p-4 gap-3 w-full">
        <button 
          onClick={() => onToggleSelect(candidate.id)}
          className="flex-shrink-0 w-11 h-11 flex items-center justify-center -ml-2 rounded-full active:scale-95 transition-transform"
        >
          <div className={`h-6 w-6 rounded-full border-[1.5px] flex items-center justify-center transition-colors ${isSelected ? 'bg-primary border-primary' : 'border-border-color/80 bg-background'}`}>
            {isSelected && <div className="h-2.5 w-2.5 rounded-full bg-white" />}
          </div>
        </button>

        <div className="flex-1 min-w-0 flex flex-col justify-center" onClick={() => onEdit(candidate)}>
          <div className="flex items-center justify-between gap-3">
            <h3 className={`text-[16px] font-semibold truncate ${candidate.fieldStatus.name.isMissing ? 'text-orange-500' : 'text-text-primary'}`}>
              {displayName}
            </h3>
            <span className={`text-[16px] font-bold whitespace-nowrap flex-shrink-0 ${candidate.fieldStatus.amount.isMissing ? 'text-orange-500' : typeColor}`}>
              {candidate.fieldStatus.amount.isMissing ? 'Amount needed' : `${isExpense ? '-' : (isIncome ? '+' : '')}${formatCurrency(candidate.amount)}`}
            </span>
          </div>
          
          <div className="flex items-center justify-between mt-1">
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              <span className={`text-[13px] font-medium truncate ${candidate.fieldStatus.type.isMissing ? 'text-orange-500' : 'text-text-secondary'}`}>
                {displayType}
              </span>
              <span className="text-text-secondary/40 flex-shrink-0">•</span>
              <span className={`text-[13px] font-medium flex-shrink-0 ${candidate.fieldStatus.date.isMissing ? 'text-orange-500' : 'text-text-secondary'}`}>
                {displayDate}
              </span>
              {needsReview && (
                 <span className="ml-1 bg-orange-500/10 text-orange-600 text-[10px] font-bold px-1.5 py-0.5 rounded flex-shrink-0">Review</span>
              )}
            </div>
            <button 
              onClick={(e) => { e.stopPropagation(); onEdit(candidate); }} 
              className="flex-shrink-0 w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-text-secondary/60 hover:text-text-primary active:bg-secondary transition-colors"
            >
              <Edit2 size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

