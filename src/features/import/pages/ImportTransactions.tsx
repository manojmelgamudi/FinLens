import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useToast } from "@/src/features/core/context/ToastContext";
import { ChevronLeft, Save } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { v4 as uuidv4 } from "uuid";

import { ImportLanding } from "../components/ImportLanding";
import { ImportProcessing } from "../components/ImportProcessing";
import { ImportTransactionCard } from "../components/ImportTransactionCard";
import { ImportTransactionEditor } from "../components/ImportTransactionEditor";

import { ImportTransactionCandidate, ImportExtractionResult } from "../types";
import { TransactionImportPipeline } from "../services/TransactionImportPipeline";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { DuplicateDetector } from "@/src/features/import/utils/ai-parser";
import { SharedContentBridge } from "@/src/features/import/utils/SharedContentBridge";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Filesystem } from "@capacitor/filesystem";
import { EventBus } from "@/src/features/core/services/EventBus";

import { ImportDiagnosticError } from "../services/TransactionImportPipeline";
import { ImportDebugData, ImportDebugPanel } from "../components/ImportDebugPanel";

type ViewState = "landing" | "processing" | "review" | "debug";

export function ImportTransactions() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  
  const [viewState, setViewState] = useState<ViewState>("landing");
  const [processingStatus, setProcessingStatus] = useState("Initializing...");
  
  const [candidates, setCandidates] = useState<ImportTransactionCandidate[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  
  const [editingCandidate, setEditingCandidate] = useState<ImportTransactionCandidate | null>(null);
  const [debugData, setDebugData] = useState<ImportDebugData | null>(null);

  const existingTransactions = useLiveQuery(() => db.transactions.where("isDeleted").equals(0).toArray(), []);

  // Handle native share sheet handoff
  useEffect(() => {
    const state = location.state as { fileUrl?: string };
    if (state?.fileUrl && viewState === "landing") {
      const processNativeHandoff = async () => {
        try {
          const result = await Filesystem.readFile({ path: state.fileUrl! });
          const base64Data = result.data as string;
          
          const response = await fetch(`data:image/jpeg;base64,${base64Data}`);
          const blob = await response.blob();
          const file = new File([blob], 'native_handoff.jpg', { type: 'image/jpeg' });
          
          navigate(location.pathname, { replace: true, state: {} });
          handleFileSelect(file);
        } catch (err: any) {
          toast(`Failed to load shared image: ${err.message}`, "error");
        }
      };
      processNativeHandoff();
    }
  }, [location.state, viewState, navigate, location.pathname, toast]);

  // Check for PWA shared content
  useEffect(() => {
    const checkShared = async () => {
      try {
        const pending = await SharedContentBridge.getPendingContent();
        if (pending.length > 0 && viewState === "landing") {
          const item = pending[0];
          if (item.file) {
            handleFileSelect(item.file);
          } else {
            toast("Text imports are not currently supported by local OCR.", "error");
          }
          await SharedContentBridge.clearContent(item.id);
        }
      } catch (err) {
        console.error("Failed to check shared content", err);
      }
    };
    checkShared();
  }, [viewState]);

  const handleFileSelect = async (file: File) => {
    setViewState("processing");
    try {
      const result = await TransactionImportPipeline.processImage(
        file, 
        (status) => {
          setProcessingStatus(status);
        },
        (log) => {
          if (process.env.NODE_ENV === 'development') {
            console.log("[OCR DEBUG]", log);
          }
        }
      );
      
      // Perform duplicate checks against existing database
      const enhancedCandidates = result.candidates.map(c => {
        if (existingTransactions) {
          const dup = DuplicateDetector.findDuplicate({
            amount: c.amount,
            date: c.date,
            merchant: c.name,
            type: c.type,
            referenceNumber: c.referenceId
          } as any, existingTransactions);
          
          if (dup) {
            c.status = "possible-duplicate";
          }
        }
        return c;
      });

      setCandidates(enhancedCandidates);
      
      // Auto-select valid/non-duplicate ones
      const initialSelection = new Set(
        enhancedCandidates.filter(c => c.status === "ready").map(c => c.id)
      );
      setSelectedIds(initialSelection);
      
      setViewState("review");
    } catch (err: any) {
      if (err instanceof ImportDiagnosticError) {
        setDebugData(err.debugData);
        setViewState("debug");
        toast(err.message || "Import failed.", "error");
      } else {
        toast("We couldn't read the details in this image. Try using a clear screenshot or a higher-quality image.", "error");
        setViewState("landing");
      }
    }
  };

  const handleCancelProcess = () => {
    setViewState("landing");
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDelete = (id: string) => {
    setCandidates(prev => prev.filter(c => c.id !== id));
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (candidates.length === 1) {
       setViewState("landing");
    }
  };

  const handleSaveEdited = (updated: ImportTransactionCandidate) => {
    setCandidates(prev => prev.map(c => c.id === updated.id ? updated : c));
    setEditingCandidate(null);
  };

  const handleSaveSelected = async () => {
    const selectedTxs = candidates.filter(c => selectedIds.has(c.id));
    
    // Validate that no selected tx needs review (missing date/amount)
    const invalidTx = selectedTxs.find(c => c.status === "needs-review" || c.status === "invalid");
    if (invalidTx) {
      toast(`Please fix missing details for "${invalidTx.name}" before saving.`, "error");
      return;
    }

    let count = 0;
    for (const tx of selectedTxs) {
      try {
        await TransactionEngine.add({
          type: tx.type === "unknown" ? "expense" : tx.type, // fallback to expense if unknown somehow
          category: tx.category || "Other",
          amount: tx.amount,
          date: tx.date,
          note: tx.referenceId ? `Ref: ${tx.referenceId}` : "",
        });
        count++;
      } catch (err: any) {
        console.error("Batch import item error:", err);
      }
    }
    
    EventBus.emit("ai_import_completed", { count });
    toast(`Saved ${count} transaction${count > 1 ? 's' : ''}`, "success");
    navigate("/");
  };

  const expensesCount = candidates.filter(c => c.type === "expense").length;
  const incomeCount = candidates.filter(c => c.type === "income").length;
  const selectedTotal = candidates.filter(c => selectedIds.has(c.id)).reduce((acc, c) => acc + c.amount, 0);

  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col pb-16 pt-safe-top-32">
          <div className="absolute top-0 left-0 right-0 bottom-0 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] -z-10 pointer-events-none" />
          <div className="px-6 pb-2 flex flex-col w-full">
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center min-w-0 flex-1">
                <button
                  onClick={() => navigate(-1)}
                  className="p-2 -ml-2 mr-2 text-white hover:bg-white/20 rounded-full transition-colors shrink-0"
                >
                  <ChevronLeft size={24} />
                </button>
                <h1 className="text-[28px] font-bold text-white tracking-wide truncate min-w-0 pr-4">
                  {viewState === "review" ? "Review" : "Import"}
                </h1>
              </div>
              {viewState === "review" && (
                <button
                  onClick={() => setViewState("landing")}
                  className="px-3 py-1.5 rounded-full bg-white/20 dark:bg-[#0F1728]/72 border border-transparent dark:border-white/10 text-white font-bold text-[14px] hover:bg-white/30 transition-colors shrink-0"
                >
                  Cancel
                </button>
              )}
            </div>
            
            {viewState === "review" && (
              <div className="flex items-center gap-2 mt-4">
                <span className="bg-white/20 text-white text-[13px] font-bold px-3 py-1 rounded-full">
                  {candidates.length} Found
                </span>
                <span className="text-white/80 text-[13px] font-medium">
                  {expensesCount} Expenses • {incomeCount} Income
                </span>
              </div>
            )}
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto no-scrollbar bg-surface z-40 relative rounded-t-[40px] -mt-12 pt-4 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] flex flex-col">
        {viewState === "landing" && <ImportLanding onFileSelect={handleFileSelect} />}
        
        {viewState === "processing" && (
          <ImportProcessing status={processingStatus} onCancel={handleCancelProcess} />
        )}
        
        {viewState === "debug" && debugData && (
          <ImportDebugPanel 
            data={debugData} 
            onRetry={() => setViewState("landing")}
            onClose={() => setViewState("landing")}
          />
        )}
        
        {viewState === "review" && (
          <div className="flex-1 flex flex-col h-full relative">
            <div className="flex-1 overflow-y-auto px-4 pb-6 pt-4 flex flex-col gap-3">
            {candidates.map(candidate => (
              <ImportTransactionCard 
                key={candidate.id}
                candidate={candidate}
                isSelected={selectedIds.has(candidate.id)}
                onToggleSelect={handleToggleSelect}
                onEdit={setEditingCandidate}
                onDelete={handleDelete}
              />
            ))}
          </div>

          <div className="absolute bottom-0 left-0 right-0 p-4 bg-background border-t border-border-color pb-safe">
            <div className="flex items-center justify-between mb-3 px-2">
              <span className="text-[14px] font-bold text-text-secondary uppercase tracking-wider">Total Selected</span>
              <span className="text-xl font-bold text-text-primary">{formatCurrency(selectedTotal)}</span>
            </div>
            <button 
              onClick={handleSaveSelected}
              disabled={selectedIds.size === 0}
              className="w-full py-4 bg-primary text-white rounded-2xl font-semibold text-[16px] shadow-sm disabled:opacity-50 disabled:active:scale-100 active:scale-[0.98] transition-all flex justify-center items-center gap-2"
            >
              <Save size={20} />
              <span>Save {selectedIds.size} Transaction{selectedIds.size !== 1 ? 's' : ''}</span>
            </button>
          </div>
        </div>
      )}
      </main>
      <AnimatePresence>
        {editingCandidate && (
          <ImportTransactionEditor 
            candidate={editingCandidate} 
            onSave={handleSaveEdited} 
            onCancel={() => setEditingCandidate(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}
