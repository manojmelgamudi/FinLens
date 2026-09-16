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
import { WidgetBridge } from "@/src/features/widgets/services/WidgetBridge";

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
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Cleanup object URLs when component unmounts or previewUrl changes
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const existingTransactions = useLiveQuery(() => db.transactions.where("isDeleted").equals(0).toArray(), []);

  // Handle native share sheet handoff
  useEffect(() => {
    const state = location.state as { fileUrl?: string; fileUrls?: string[] };
    if ((state?.fileUrl || state?.fileUrls) && viewState === "landing") {
      const processNativeHandoff = async () => {
        try {
          const paths = state.fileUrls || (state.fileUrl ? [state.fileUrl] : []);
          const files: File[] = [];
          
          for (let i = 0; i < paths.length; i++) {
            const result = await Filesystem.readFile({ path: paths[i] });
            const base64Data = result.data as string;
            
            const response = await fetch(`data:image/jpeg;base64,${base64Data}`);
            const blob = await response.blob();
            files.push(new File([blob], `native_handoff_${i}.jpg`, { type: 'image/jpeg' }));
          }
          
          navigate(location.pathname, { replace: true, state: {} });
          handleMultipleFilesSelect(files);
        } catch (err: any) {
          toast(`Failed to load shared images: ${err.message}`, "error");
        }
      };
      processNativeHandoff();
    }
  }, [location.state, viewState, navigate, location.pathname, toast]);

  // Handle external share extension handoff
  useEffect(() => {
    const checkExternalShare = async () => {
      if (viewState !== "landing") return;
      
      try {
        const { data } = await WidgetBridge.getPendingShare();
        if (data) {
          const response = await fetch(`data:image/jpeg;base64,${data}`);
          const blob = await response.blob();
          const file = new File([blob], `shared_handoff.jpg`, { type: 'image/jpeg' });
          handleMultipleFilesSelect([file]);
          
          // Clear routing state so it doesn't trigger again on re-mount
          navigate(location.pathname, { replace: true, state: {} });
        }
      } catch (err) {
        // No pending share or not supported
      }
    };
    
    // Always check on mount, and specifically if location.state.isExternalShare is true
    checkExternalShare();
  }, [viewState, location.state, navigate, location.pathname]);

  // Check for PWA shared content
  useEffect(() => {
    const checkShared = async () => {
      try {
        const pending = await SharedContentBridge.getPendingContent();
        if (pending.length > 0 && viewState === "landing") {
          const item = pending[0];
          if (item.file) {
            handleMultipleFilesSelect([item.file]);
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

  const handleMultipleFilesSelect = async (files: File[]) => {
    setViewState("processing");
    setPreviewUrl(null); // Clear previous preview
    let allCandidates: ImportTransactionCandidate[] = [];
    let lastPreviewUrl: string | null = null;
    
    for (const file of files) {
      try {
        const result = await TransactionImportPipeline.processImage(
          file, 
          (status) => {
            const prefix = files.length > 1 ? `Image ${files.indexOf(file) + 1}/${files.length}: ` : "";
            setProcessingStatus(`${prefix}${status}`);
          },
          (log) => {
            if (process.env.NODE_ENV === 'development') {
              console.log("[OCR DEBUG]", log);
            }
          }
        );
        
        if (result.previewUrl) {
          lastPreviewUrl = result.previewUrl;
        }
        allCandidates = [...allCandidates, ...result.candidates];
      } catch (err: any) {
        if (files.length === 1) {
          if (err instanceof ImportDiagnosticError) {
            setDebugData(err.debugData);
            setViewState("debug");
            toast(err.message || "Import failed.", "error");
          } else {
            toast("We couldn't read the details in this image. Try using a clear screenshot.", "error");
            setViewState("landing");
          }
          return;
        } else {
          toast(`Failed to process ${file.name}. Skipping...`, "error");
        }
      }
    }
    
    if (lastPreviewUrl) {
      setPreviewUrl(lastPreviewUrl);
    }

    // Perform duplicate checks against existing database
    const enhancedCandidates = allCandidates.map(c => {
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
    
    if (enhancedCandidates.length > 0) {
      setViewState("review");
    } else {
      toast("No valid transactions found in the provided image(s).", "error");
      setViewState("landing");
    }
  };

  const handleFileSelect = (file: File) => handleMultipleFilesSelect([file]);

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

  const [isSaving, setIsSaving] = useState(false);

  const handleSaveEdited = (updated: ImportTransactionCandidate) => {
    setCandidates(prev => prev.map(c => c.id === updated.id ? updated : c));
    setEditingCandidate(null);
  };

  const handleSaveSelected = async () => {
    if (isSaving) return;
    
    const selectedTxs = candidates.filter(c => selectedIds.has(c.id));
    if (selectedTxs.length === 0) return;
    
    // Validate that no selected tx has literally missing fields
    const invalidTxs = selectedTxs.filter(c => 
      c.fieldStatus.amount.isMissing || 
      c.fieldStatus.date.isMissing || 
      c.fieldStatus.name.isMissing || 
      c.fieldStatus.type.isMissing
    );
    
    if (invalidTxs.length > 0) {
      toast(`${invalidTxs.length} transaction${invalidTxs.length > 1 ? 's' : ''} need${invalidTxs.length === 1 ? 's' : ''} review before saving (missing required fields).`, "error");
      return;
    }

    setIsSaving(true);
    let successCount = 0;
    
    try {
      const allPeople = await db.people.toArray();

      for (const tx of selectedTxs) {
        try {
          // Attempt to match person by name
          const matchedPerson = allPeople.find(p => p.name.toLowerCase() === tx.name.trim().toLowerCase());

          const transactionData: any = {
            type: tx.type === "unknown" ? "expense" : tx.type, // fallback to expense if unknown
            category: tx.category || "Other",
            amount: tx.amount,
            date: tx.date,
            note: tx.name.trim(), // The extracted name becomes the primary FinLens note/title
            ...(matchedPerson ? { personId: matchedPerson.id } : {}),
            ...(tx.referenceId ? { referenceId: tx.referenceId.trim() } : {})
          };

          await TransactionEngine.add(transactionData);
          successCount++;
        } catch (err: any) {
          console.error("Batch import item error:", err);
        }
      }
      
      if (successCount > 0) {
        EventBus.emit("ai_import_completed", { count: successCount });
      }
      
      if (successCount === selectedTxs.length) {
        toast(`✓ ${successCount} transaction${successCount > 1 ? 's' : ''} saved`, "success");
        navigate("/");
      } else if (successCount > 0) {
        toast(`${successCount} saved, ${selectedTxs.length - successCount} failed.`, "error");
        setIsSaving(false);
      } else {
        toast("Unable to save transactions. Please try again.", "error");
        setIsSaving(false);
      }
    } catch (e) {
      toast("An unexpected error occurred during save.", "error");
      setIsSaving(false);
    }
  };

  const expensesCount = candidates.filter(c => c.type === "expense").length;
  const incomeCount = candidates.filter(c => c.type === "income").length;
  const selectedTotal = candidates.filter(c => selectedIds.has(c.id)).reduce((acc, c) => acc + c.amount, 0);

  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col pt-safe-top-16 pb-16">
          <div className="absolute top-0 left-0 right-0 bottom-0 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] -z-10 pointer-events-none" />
          <div className="px-5 flex flex-col w-full">
            <div className="flex items-center justify-between w-full h-12">
              <div className="flex items-center min-w-0 flex-1">
                <button
                  onClick={() => window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true })}
                  className="w-11 h-11 -ml-3 mr-1 text-white hover:bg-white/20 rounded-full flex items-center justify-center transition-colors shrink-0 active:scale-95"
                >
                  <ChevronLeft size={28} />
                </button>
                <h1 className="text-[22px] font-bold text-white tracking-wide truncate min-w-0 pr-4">
                  {viewState === "review" ? "Review" : "Import"}
                </h1>
              </div>
              {viewState === "review" && (
                <button
                  onClick={() => setViewState("landing")}
                  className="px-4 py-2 rounded-full bg-white/20 border border-transparent dark:border-white/10 text-white font-semibold text-[15px] active:bg-white/30 transition-colors shrink-0"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto no-scrollbar bg-surface z-40 relative rounded-t-[32px] -mt-6 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] flex flex-col">
        {viewState === "landing" && <ImportLanding onFileSelect={handleFileSelect} autoTrigger={(location.state as any)?.openCamera} />}
        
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
          <div className="flex-1 flex flex-col relative w-full h-full max-w-2xl mx-auto">
            {/* Header Area with Preview and Summary */}
            <div className="px-6 pt-6 pb-2 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-[24px] font-bold text-text-primary mb-1">
                  {candidates.length} Transaction{candidates.length !== 1 ? 's' : ''}
                </h2>
                <p className="text-[15px] font-medium text-text-secondary">
                  {expensesCount} Expense{expensesCount !== 1 ? 's' : ''} · {incomeCount} Income
                </p>
              </div>
              
              {previewUrl && (
                <div className="flex-shrink-0">
                  <img 
                    src={previewUrl} 
                    alt="Import preview" 
                    className="w-16 h-16 object-cover rounded-xl border border-border shadow-sm" 
                  />
                </div>
              )}
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto px-5 pb-[140px] pt-2 flex flex-col gap-3">
              {candidates.length === 0 ? (
                <div className="text-center py-10">
                  <p className="text-text-secondary font-medium">No transactions found.</p>
                </div>
              ) : (
                candidates.map(candidate => (
                  <ImportTransactionCard 
                    key={candidate.id}
                    candidate={candidate}
                    isSelected={selectedIds.has(candidate.id)}
                    onToggleSelect={handleToggleSelect}
                    onEdit={setEditingCandidate}
                    onDelete={handleDelete}
                  />
                ))
              )}
            </div>

            {/* Bottom Action Area */}
            <div className="absolute bottom-0 left-0 right-0 p-5 bg-surface/90 backdrop-blur-md border-t border-border-color/50 pb-safe z-50">
              <div className="flex items-center justify-between mb-3 px-2">
                <span className="text-[14px] font-semibold text-text-secondary uppercase tracking-wider">Selected Total</span>
                <span className="text-[20px] font-bold text-text-primary">{formatCurrency(selectedTotal)}</span>
              </div>
              <button 
                onClick={handleSaveSelected}
                disabled={selectedIds.size === 0 || isSaving}
                className="w-full h-[52px] bg-primary text-white rounded-[16px] font-semibold text-[16px] shadow-sm disabled:opacity-40 disabled:active:scale-100 active:scale-[0.98] transition-all flex justify-center items-center gap-2"
              >
                <Save size={18} />
                <span>{isSaving ? `Saving ${selectedIds.size} Transaction${selectedIds.size !== 1 ? 's' : ''}...` : `Save ${selectedIds.size} Transaction${selectedIds.size !== 1 ? 's' : ''}`}</span>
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
