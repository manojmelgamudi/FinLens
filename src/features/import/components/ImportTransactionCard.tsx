import React from "react";
import { ImportTransactionCandidate } from "../types";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { ArrowUpRight, ArrowDownRight, Edit2, AlertCircle, Trash2 } from "lucide-react";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

interface ImportTransactionCardProps {
  key?: React.Key;
  candidate: ImportTransactionCandidate;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onEdit: (candidate: ImportTransactionCandidate) => void;
  onDelete: (id: string) => void;
}

export function ImportTransactionCard({ candidate, isSelected, onToggleSelect, onEdit, onDelete }: ImportTransactionCardProps) {
  
  const isExpense = candidate.type === "expense";
  const typeColor = isExpense ? "text-danger" : (candidate.type === "income" ? "text-success" : "text-text-secondary");
  const TypeIcon = isExpense ? ArrowUpRight : (candidate.type === "income" ? ArrowDownRight : AlertCircle);
  
  const needsReview = candidate.status === "needs-review" || candidate.status === "invalid";
  const isDuplicate = candidate.status === "possible-duplicate";

  return (
    <div className={`relative bg-card-bg rounded-[24px] border transition-colors overflow-hidden ${isSelected ? 'border-primary' : (needsReview ? 'border-orange-500/50' : 'border-border-color')}`}>
      {isDuplicate && (
        <div className="bg-orange-500/10 text-orange-500 text-[11px] font-bold uppercase tracking-wider px-4 py-1.5 flex items-center gap-2">
          <AlertCircle size={12} />
          Possible Duplicate
        </div>
      )}
      
      <div className="p-4 flex items-center gap-3">
        <button 
          onClick={() => onToggleSelect(candidate.id)}
          className={`h-6 w-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${isSelected ? 'bg-primary border-primary' : 'border-border-color bg-secondary'}`}
        >
          {isSelected && <div className="h-2 w-2 rounded-full bg-white" />}
        </button>

        <div className="flex-1 min-w-0 pr-2" onClick={() => onEdit(candidate)}>
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-bold text-[16px] text-text-primary truncate flex items-center gap-1.5">
              {candidate.fieldStatus.name.isMissing ? (
                <span className="text-orange-500 flex items-center gap-1"><AlertCircle size={14}/> Name required</span>
              ) : (
                <>
                  {candidate.name}
                  {(candidate.fieldStatus.name.confidence ?? 1) < 0.8 && !candidate.fieldStatus.name.isMissing && (
                    <AlertCircle size={14} className="text-orange-500" />
                  )}
                </>
              )}
            </h3>
            <span className={`font-bold text-[16px] whitespace-nowrap flex items-center gap-1.5 ${candidate.fieldStatus.amount.isMissing ? 'text-orange-500' : typeColor}`}>
              {candidate.fieldStatus.amount.isMissing ? <><AlertCircle size={14}/> Amount required</> : `${isExpense ? '-' : ''}${formatCurrency(candidate.amount)}`}
              {(candidate.fieldStatus.amount.confidence ?? 1) < 0.8 && !candidate.fieldStatus.amount.isMissing && (
                <AlertCircle size={14} className="text-orange-500" />
              )}
            </span>
          </div>
          
          <div className="flex items-center justify-between mt-1">
            <div className="flex items-center gap-1.5">
              <TypeIcon size={14} className={typeColor} />
              <span className="text-[13px] font-semibold text-text-secondary capitalize flex items-center gap-1">
                {candidate.fieldStatus.type.isMissing ? (
                   <span className="text-orange-500">Select type</span>
                ) : candidate.type}
                {(candidate.fieldStatus.type.confidence ?? 1) < 0.8 && !candidate.fieldStatus.type.isMissing && (
                  <AlertCircle size={12} className="text-orange-500" />
                )}
              </span>
              <span className="text-text-secondary/50 mx-1">•</span>
              <span className="text-[13px] font-semibold text-text-secondary truncate max-w-[100px]">
                {candidate.category}
              </span>
            </div>
            
            <div className="text-[13px] font-semibold text-text-secondary whitespace-nowrap flex items-center gap-1.5">
              {candidate.fieldStatus.date.isMissing ? (
                <span className="text-orange-500 flex items-center gap-1"><AlertCircle size={12}/> Date required</span>
              ) : DateUtils.formatDateOnly(candidate.date)}
              {(candidate.fieldStatus.date.confidence ?? 1) < 0.8 && !candidate.fieldStatus.date.isMissing && (
                <AlertCircle size={12} className="text-orange-500" />
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 pl-2 border-l border-border-color">
          <button onClick={() => onEdit(candidate)} className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-text-secondary active:scale-95">
            <Edit2 size={14} />
          </button>
          <button onClick={() => onDelete(candidate.id)} className="h-8 w-8 rounded-full bg-danger-bg flex items-center justify-center text-danger active:scale-95">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
