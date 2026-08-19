import { v4 as uuidv4 } from "uuid";
import { getApiUrl } from "@/src/features/core/utils/api";
import { EventBus } from "@/src/features/core/services/EventBus";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ChevronLeft,
  Sparkles,
  FileText,
  Image as ImageIcon,
  Check,
  X,
  Camera,
  Banknote,
  Edit2,
  Table,
  Save,
  AlertCircle,
  AlertTriangle,
  User,
  CreditCard,
  Calendar,
  Tag,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { Transaction, TransactionType } from "@/src/features/core/types/types";
import { ValidationEngine, AiConfidenceScores, DuplicateDetector, AccountMatcher, PersonMatcher } from "../utils/ai-parser";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";

interface ExtractedTransaction extends Partial<Transaction> {
  id: string;
  confidenceScore?: number;
  confidenceScores?: AiConfidenceScores;
  originalMerchant?: string;
  originalCategory?: string;
  status?: string;
  isDuplicate?: boolean;
  duplicateOf?: Transaction;
  suggestedPersonName?: string;
}

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = error => reject(error);
  });
};

const processFileForAI = async (file: File): Promise<{ base64: string, mimeType: string }> => {
  if (file.type.startsWith('image/')) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        
        const MAX_DIMENSION = 1600;
        let width = img.width;
        let height = img.height;
        
        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          if (width > height) {
            height = Math.round((height * MAX_DIMENSION) / width);
            width = MAX_DIMENSION;
          } else {
            width = Math.round((width * MAX_DIMENSION) / height);
            height = MAX_DIMENSION;
          }
        }
        
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        
        if (!ctx) {
           fileToBase64(file).then(base64 => resolve({ base64, mimeType: file.type })).catch(reject);
           return;
        }
        
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve({ base64: dataUrl.split(',')[1], mimeType: 'image/jpeg' });
      };
      
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        fileToBase64(file).then(base64 => resolve({ base64, mimeType: file.type })).catch(reject);
      };
      
      img.src = objectUrl;
    });
  }
  
  const base64 = await fileToBase64(file);
  return { base64, mimeType: file.type };
};

export function AiImport() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [prompt, setPrompt] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [extractedData, setExtractedData] = useState<
    ExtractedTransaction[] | null
  >(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingTx, setEditingTx] = useState<ExtractedTransaction | null>(null);
  const [lastActionNotice, setLastActionNotice] = useState<{ message: string; type: "success" | "info" } | null>(null);
  const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const people = useLiveQuery(() => db.people.toArray()) || [];
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const existingTransactions = useLiveQuery(() => db.transactions.toArray()) || [];

  const processWithAI = async (source: string, content: string | File) => {
    setIsProcessing(true);
    try {
      const payload: any = { sourceType: source };
      if (typeof content === 'string') {
        payload.prompt = content;
      } else {
        const processedFile = await processFileForAI(content);
        payload.fileBase64 = processedFile.base64;
        payload.mimeType = processedFile.mimeType;
        payload.fileName = content.name;
      }
      
      const learningContext = await db.learningCorrections.orderBy('updatedAt').reverse().limit(50).toArray();
      payload.learningContext = learningContext;

      const response = await fetch(getApiUrl('/api/ai/import'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const resData = await response.json();

      if (!response.ok || resData.error) {
        const errMsg = resData.message || "AI extraction failed. Please try again.";
        toast.error(errMsg);
        return;
      }

      const validatedData = ValidationEngine.validate(resData);
      if (!validatedData.transactions || validatedData.transactions.length === 0) {
        toast.error("No valid transactions found in the input. Please check the file or prompt.");
        return;
      }
      
      const mapped: ExtractedTransaction[] = [];
      for (const tx of validatedData.transactions) {
        const duplicate = DuplicateDetector.findDuplicate(tx, existingTransactions);
        const matchedAccountId = AccountMatcher.match(tx.accountDetails, accounts);
        const matchedPersonId = PersonMatcher.match(tx.personName, tx.merchant, tx.notes, people);
        
        mapped.push({
          id: uuidv4(),
          type: tx.type as TransactionType,
          category: tx.category || "Other",
          amount: tx.amount,
          date: tx.date || DateUtils.getNow(),
          note: tx.notes || (tx.referenceNumber ? `Ref: ${tx.referenceNumber}` : ""),
          confidenceScore: tx.confidenceScores?.overall || 80,
          confidenceScores: tx.confidenceScores,
          originalMerchant: tx.merchant,
          originalCategory: tx.category,
          status: tx.status,
          accountId: matchedAccountId,
          personId: matchedPersonId,
          suggestedPersonName: tx.personName,
          isDuplicate: !!duplicate,
          duplicateOf: duplicate,
        });
      }
      
      setExtractedData(mapped);
      setSelectedIds(new Set(mapped.map(tx => tx.id)));
      toast.success(`Successfully extracted ${mapped.length} transaction${mapped.length > 1 ? 's' : ''}`);
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "An unexpected error occurred during processing.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProcessNL = () => {
    if (!prompt.trim()) return;
    processWithAI("nl", prompt);
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    source: string,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      processWithAI(source, file);
      // Reset input value so re-selecting same file triggers onChange
      e.target.value = "";
    }
  };

  const triggerFileInput = (source: string) => {
    if (fileInputRef.current) {
      fileInputRef.current.onchange = (e) => handleFileUpload(e as any, source);
      fileInputRef.current.click();
    }
  };

  const saveEditedTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingTx && extractedData) {
      if (editingTx.originalMerchant && editingTx.category !== editingTx.originalCategory) {
         await db.learningCorrections.add({
            id: uuidv4(),
            originalMerchant: editingTx.originalMerchant,
            correctedCategory: editingTx.category,
            createdAt: Date.now(),
            updatedAt: Date.now()
         });
      }
      setExtractedData(
        extractedData.map((tx) => (tx.id === editingTx.id ? editingTx : tx)),
      );
      setEditingTx(null);
      toast.success("Transaction updated");
    }
  };

  const handleApprove = async (tx: ExtractedTransaction) => {
    try {
      await TransactionEngine.add({
        type: (tx.type as TransactionType) || "expense",
        category: tx.category || "Other",
        amount: Number(tx.amount) || 0,
        date: tx.date || DateUtils.getNow(),
        note: tx.note,
        accountId: tx.accountId,
        personId: tx.personId,
        tags: tx.tags,
      });

      const message = `Added ${tx.originalMerchant || tx.category} (${formatCurrency(tx.amount)}) to app successfully!`;
      toast.success(message);
      setLastActionNotice({ message, type: "success" });

      setExtractedData((prev) =>
        prev ? prev.filter((item) => item.id !== tx.id) : null,
      );
      if (extractedData?.length === 1) {
        setExtractedData(null);
      }
    } catch (err: any) {
      toast.error(`Failed to import transaction: ${err.message}`);
    }
  };

  const handleApproveSelected = async () => {
    if (!extractedData) return;
    const selectedTxs = extractedData.filter(tx => selectedIds.has(tx.id));
    let count = 0;
    for (const tx of selectedTxs) {
      try {
        await TransactionEngine.add({
          type: (tx.type as TransactionType) || "expense",
          category: tx.category || "Other",
          amount: Number(tx.amount) || 0,
          date: tx.date || DateUtils.getNow(),
          note: tx.note,
          accountId: tx.accountId,
          personId: tx.personId,
          tags: tx.tags,
        });
        count++;
      } catch (err: any) {
        console.error("Batch import item error:", err);
      }
    }
    EventBus.emit("ai_import_completed", { count });
    const message = `Successfully imported ${count} transaction${count > 1 ? 's' : ''} to app!`;
    toast.success(message);
    setLastActionNotice({ message, type: "success" });
    setExtractedData(null);
    setSelectedIds(new Set());
  };

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleReject = (txId: string) => {
    const tx = extractedData?.find(item => item.id === txId);
    const message = tx ? `Discarded ${tx.originalMerchant || tx.category} (${formatCurrency(tx.amount)})` : "Transaction discarded";
    toast.success(message);
    setLastActionNotice({ message, type: "info" });

    setExtractedData((prev) =>
      prev ? prev.filter((item) => item.id !== txId) : null,
    );
    if (extractedData?.length === 1) {
      setExtractedData(null);
    }
  };

  return (
    <div className="flex flex-col absolute inset-0 w-full bg-background overflow-hidden">
      <header className="sticky top-0 z-30 flex flex-col pb-16 pt-safe-top-16">
        <div className="absolute top-0 left-0 right-0 bottom-0 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 -z-10 pointer-events-none" />
        <div className="px-5 flex items-center">
          <button
            onClick={() => navigate(-1)}
            className="p-2 -ml-2 mr-2 text-white/90 rounded-full active:bg-surface/10 transition-colors"
          >
            <ChevronLeft size={24} />
          </button>
          <div className="flex items-center">
            <div className="w-8 h-8 rounded-full bg-surface/20 flex items-center justify-center text-white mr-3 backdrop-blur-sm border border-white/20 shadow-sm">
              <Sparkles size={16} />
            </div>
            <h1 className="text-[24px] font-bold text-white tracking-tight drop-shadow-sm">
              Smart Import Hub
            </h1>
          </div>
        </div>
      </header>
      <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar bg-background z-40 relative rounded-t-[40px] -mt-12 pt-6 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] px-4 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] flex flex-col">
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/*,.pdf,.csv,.xlsx,.xls"
        />
        <AnimatePresence>
          {lastActionNotice && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              className={`p-4 rounded-2xl border flex items-center justify-between shadow-md mb-4 ${
                lastActionNotice.type === "success"
                  ? "bg-indigo-600 dark:bg-indigo-700 text-white border-indigo-400/40"
                  : "bg-surface border-border text-text-primary"
              }`}
            >
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-surface/20 text-white flex items-center justify-center shrink-0 backdrop-blur-xs">
                  <Check size={18} className="stroke-[3]" />
                </div>
                <div>
                  <p className="text-[14px] font-bold text-white">Action Completed</p>
                  <p className="text-[12px] text-indigo-100 font-medium">{lastActionNotice.message}</p>
                </div>
              </div>
              <button
                onClick={() => setLastActionNotice(null)}
                className="p-1.5 hover:bg-surface/15 text-white/80 hover:text-white rounded-lg transition-colors"
              >
                <X size={16} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {!extractedData ? (
          <div className="flex flex-col space-y-6">
            {/* Natural Language & Voice */}
            <div className="bg-surface rounded-[24px] p-6 border border-border">
              <h2 className="text-[15px] font-bold text-text-primary mb-2 flex items-center">
                <Sparkles size={16} className="mr-2 text-primary" /> AI Assistant
              </h2>
              <p className="text-[13px] text-text-secondary mb-4 leading-relaxed">
                Describe a transaction naturally or paste raw details.
              </p>
              <div className="relative mb-3">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g., Paid Raj 500 for dinner yesterday or Lent 2000 to Amit"
                  className="w-full h-24 bg-background border border-border rounded-[16px] p-4 text-[14px] focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none text-text-primary"
                />
                <button
                  onClick={handleProcessNL}
                  disabled={!prompt.trim() || isProcessing}
                  className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-brand-gradient text-black font-bold border-0 flex items-center justify-center disabled:opacity-50 transition-colors shadow-sm"
                >
                  <Check size={16} />
                </button>
              </div>
            </div>

            {/* Quick Images */}
            <div>
              <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">
                Images & Receipts
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => triggerFileInput("upi")}
                  className="flex flex-col items-center justify-center p-4 bg-surface rounded-[20px] border border-border active:scale-95 transition-transform shadow-sm"
                >
                  <div className="w-10 h-10 rounded-full bg-background flex items-center justify-center mb-2 text-primary">
                    <Camera size={20} />
                  </div>
                  <span className="text-[13px] font-bold text-text-primary">
                    UPI Screenshot
                  </span>
                </button>
                <button
                  onClick={() => triggerFileInput("receipt")}
                  className="flex flex-col items-center justify-center p-4 bg-surface rounded-[20px] border border-border active:scale-95 transition-transform shadow-sm"
                >
                  <div className="w-10 h-10 rounded-full bg-background flex items-center justify-center mb-2 text-text-secondary">
                    <ImageIcon size={20} />
                  </div>
                  <span className="text-[13px] font-bold text-text-primary">
                    Receipt/Bill
                  </span>
                </button>
              </div>
            </div>

            {/* Documents */}
            <div>
              <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">
                Documents & Bulk
              </h2>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => triggerFileInput("bank_statement")}
                  className="flex flex-col items-center justify-center p-3 bg-surface rounded-[16px] border border-border active:scale-95 transition-transform shadow-sm"
                >
                  <Banknote size={18} className="text-primary mb-2" />
                  <span className="text-[11px] font-bold text-text-primary text-center">
                    Bank
                    <br />
                    Statement
                  </span>
                </button>
                <button
                  onClick={() => triggerFileInput("invoice")}
                  className="flex flex-col items-center justify-center p-3 bg-surface rounded-[16px] border border-border active:scale-95 transition-transform shadow-sm"
                >
                  <FileText
                    size={18}
                    className="text-text-secondary mb-2"
                  />
                  <span className="text-[11px] font-bold text-text-primary text-center">
                    PDF
                    <br />
                    Invoice
                  </span>
                </button>
                <button
                  onClick={() => triggerFileInput("csv")}
                  className="flex flex-col items-center justify-center p-3 bg-surface rounded-[16px] border border-border active:scale-95 transition-transform shadow-sm"
                >
                  <Table size={18} className="text-text-secondary mb-2" />
                  <span className="text-[11px] font-bold text-text-primary text-center">
                    CSV / Excel
                    <br />
                    Export
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col space-y-4 pt-2">
            {/* Clean Review Action Bar */}
            <div className="bg-surface border border-border p-4 rounded-2xl mb-1 shadow-sm flex items-center justify-between">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <h2 className="text-[15px] font-extrabold text-text-primary tracking-tight">
                    Extracted ({extractedData.length})
                  </h2>
                </div>
                <p className="text-[12px] text-text-secondary mt-0.5">
                  {selectedIds.size} of {extractedData.length} ready to import
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    if (selectedIds.size === extractedData.length) {
                      setSelectedIds(new Set());
                    } else {
                      setSelectedIds(new Set(extractedData.map((t) => t.id)));
                    }
                  }}
                  className="text-[12px] font-semibold text-text-secondary hover:text-text-primary px-3 py-1.5 bg-background rounded-xl border border-border transition-colors active:scale-95"
                >
                  {selectedIds.size === extractedData.length ? "Deselect All" : "Select All"}
                </button>
                <button
                  onClick={handleApproveSelected}
                  disabled={selectedIds.size === 0}
                  className="text-[13px] font-extrabold text-black bg-brand-gradient hover:opacity-95 disabled:opacity-40 px-3.5 py-1.5 rounded-xl shadow-sm flex items-center space-x-1.5 transition-all active:scale-95"
                >
                  <Check size={15} className="stroke-[3]" />
                  <span>Import ({selectedIds.size})</span>
                </button>
              </div>
            </div>

            {/* Extracted Cards List */}
            {extractedData.map((tx) => {
              const accountName = accounts.find((a) => a.id === tx.accountId)?.name || (tx.accountId ? "Account" : null);
              const personName = tx.personId ? (people.find((p) => p.id === tx.personId)?.name || tx.suggestedPersonName) : (tx.suggestedPersonName || null);
              const isIncome = ["income", "loan_received", "refund", "investment_sell"].includes(tx.type || "");
              const displayTitle = tx.originalMerchant || tx.suggestedPersonName || tx.category || "Extracted Transaction";

              return (
                <div
                  key={tx.id}
                  className={`bg-surface border transition-all rounded-[24px] p-4.5 shadow-sm relative cursor-pointer ${
                    selectedIds.has(tx.id)
                      ? "border-emerald-500/60 ring-2 ring-emerald-500/20"
                      : "border-border hover:border-border/80"
                  }`}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest(".edit-btn") || (e.target as HTMLElement).closest(".card-action-btn")) return;
                    toggleSelection(tx.id);
                  }}
                >
                  {/* Top Header: Checkbox + Icon + Title + Edit */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-3 min-w-0 flex-1">
                      {/* Custom Checkbox */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelection(tx.id);
                        }}
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                          selectedIds.has(tx.id)
                            ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                            : "border-border bg-background hover:border-emerald-500/50"
                        }`}
                      >
                        {selectedIds.has(tx.id) && <Check size={13} className="text-white stroke-[3]" />}
                      </button>

                      {/* Transaction Icon */}
                      <div className="w-10 h-10 rounded-2xl bg-background border border-border/80 flex items-center justify-center shrink-0 shadow-2xs">
                        <TransactionDisplayIcon
                          category={tx.category}
                          transactionType={tx.type}
                          size={20}
                        />
                      </div>

                      {/* Title */}
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[15px] font-extrabold text-text-primary truncate leading-snug">
                          {displayTitle}
                        </h3>
                      </div>
                    </div>

                    {/* Edit Button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingTx(tx);
                      }}
                      className="edit-btn p-2 rounded-xl text-text-secondary hover:text-text-primary bg-background border border-border/80 hover:border-border active:scale-95 transition-all shrink-0"
                      title="Edit details"
                    >
                      <Edit2 size={15} />
                    </button>
                  </div>

                  {/* Middle Row: Category & Type Tags on Left, Amount on Right */}
                  <div className="flex items-center justify-between gap-3 mt-3 pt-2.5 border-t border-border/50">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="text-[12px] font-bold text-text-primary bg-background px-2.5 py-1 rounded-xl border border-border/80 truncate">
                        {tx.category || "Uncategorized"}
                      </span>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-lg">
                        {tx.type?.replace("_", " ")}
                      </span>
                    </div>

                    <div className="text-right shrink-0">
                      <span className={`text-[18px] font-black tracking-tight ${isIncome ? "text-emerald-600 dark:text-emerald-400" : "text-text-primary"}`}>
                        {isIncome ? "+" : ""}{formatCurrency(tx.amount || 0)}
                      </span>
                    </div>
                  </div>

                  {/* Metadata Badges / Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                    {/* Date Pill */}
                    <span className="inline-flex items-center text-[11px] font-semibold text-text-secondary bg-background border border-border/80 px-2.5 py-1 rounded-xl">
                      <Calendar size={12} className="mr-1.5 text-blue-500" />
                      {tx.date ? DateUtils.formatRelativeDate(tx.date) : "Needs Review"}
                    </span>

                    {/* Account Pill */}
                    {accountName && (
                      <span className="inline-flex items-center text-[11px] font-semibold text-text-secondary bg-background border border-border/80 px-2.5 py-1 rounded-xl">
                        <CreditCard size={12} className="mr-1.5 text-primary" />
                        {accountName}
                      </span>
                    )}

                    {/* Person Pill */}
                    {personName && (
                      <span className="inline-flex items-center text-[11px] font-semibold text-text-secondary bg-background border border-border/80 px-2.5 py-1 rounded-xl">
                        <User size={12} className="mr-1.5 text-emerald-500" />
                        {personName}
                      </span>
                    )}

                    {/* Confidence Match Badge */}
                    {tx.confidenceScore && (
                      <span className={`inline-flex items-center text-[11px] font-bold px-2.5 py-1 rounded-xl border ${
                        tx.confidenceScore >= 85
                          ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                          : "text-orange-700 dark:text-orange-300 bg-orange-500/15 border-orange-500/30"
                      }`}>
                        <Sparkles size={11} className="mr-1" />
                        {tx.confidenceScore}% Match
                      </span>
                    )}
                  </div>

                  {/* Duplicate / Warning Callouts (High contrast Orange & Crimson) */}
                  {tx.isDuplicate && (
                    <div className="mt-3 p-3 rounded-xl bg-orange-500/15 dark:bg-orange-950/40 border border-orange-500/40 text-orange-950 dark:text-orange-200 text-[12px] font-bold flex items-center space-x-2.5 shadow-2xs">
                      <AlertTriangle size={16} className="text-orange-600 dark:text-orange-400 shrink-0 stroke-[2.5]" />
                      <span>Possible duplicate detected in your records</span>
                    </div>
                  )}

                  {tx.status && tx.status.toUpperCase() !== "SUCCESS" && (
                    <div className="mt-3 p-3 rounded-xl bg-rose-500/15 dark:bg-rose-950/40 border border-rose-500/30 text-rose-950 dark:text-rose-200 text-[12px] font-bold flex items-center space-x-2.5 shadow-2xs">
                      <AlertCircle size={16} className="text-rose-600 dark:text-rose-400 shrink-0 stroke-[2.5]" />
                      <span>Extraction Status: {tx.status}</span>
                    </div>
                  )}

                  {/* Note / Ref Line */}
                  {tx.note && (
                    <div className="mt-2.5 px-3 py-2 rounded-xl bg-background/80 border border-border/60 text-[12px] text-text-secondary flex items-start space-x-2">
                      <Tag size={12} className="mt-0.5 text-text-secondary/70 shrink-0" />
                      <span className="line-clamp-2">{tx.note}</span>
                    </div>
                  )}

                  {/* Individual Item Action Bar */}
                  <div className="flex items-center space-x-2 mt-3.5 pt-3 border-t border-border/40">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleReject(tx.id);
                      }}
                      className="card-action-btn flex-1 py-2 px-3 text-[12px] font-bold text-text-secondary hover:text-text-primary bg-background border border-border rounded-xl flex items-center justify-center space-x-1.5 transition-colors active:scale-95"
                    >
                      <X size={14} />
                      <span>{tx.isDuplicate ? "Skip Duplicate" : "Discard"}</span>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleApprove(tx);
                      }}
                      className={`card-action-btn flex-1 py-2 px-3 text-[12px] font-extrabold rounded-xl flex items-center justify-center space-x-1.5 shadow-xs transition-all active:scale-95 ${
                        tx.isDuplicate
                          ? "bg-orange-500/20 dark:bg-orange-500/30 text-orange-900 dark:text-orange-100 border border-orange-500/40"
                          : "bg-brand-gradient text-black"
                      }`}
                    >
                      <Check size={14} className="stroke-[3]" />
                      <span>{tx.isDuplicate ? "Import Duplicate" : "Import"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Editing Modal */}
      <AnimatePresence>
        {editingTx && (
          <SafeSheetLayout
            title="Edit Transaction"
            onClose={() => setEditingTx(null)}
            isDragEnabled={true}
            footer={
              <button
                type="submit"
                form="edit-tx-form"
                className="w-full py-4 mt-2 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[16px] shadow-sm flex items-center justify-center"
              >
                <Save size={20} className="mr-2" /> Save Changes
              </button>
            }
          >
            <form
              id="edit-tx-form"
              onSubmit={saveEditedTx}
              className="space-y-4 px-1"
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-text-secondary ml-1">
                    Type
                  </label>
                  <select
                    value={editingTx.type}
                    onChange={(e) =>
                      setEditingTx({
                        ...editingTx,
                        type: e.target.value as TransactionType,
                      })
                    }
                    className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                    <option value="transfer">Transfer</option>
                    <option value="loan_given">Loan Given (Lent)</option>
                    <option value="loan_received">Loan Received (Borrowed)</option>
                    <option value="loan_payment">Loan/EMI Payment</option>
                    <option value="bill_payment">Bill Payment</option>
                    <option value="subscription">Subscription</option>
                    <option value="refund">Refund</option>
                    <option value="investment_buy">Investment</option>
                    <option value="saving">Saving</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-text-secondary ml-1">
                    Amount
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingTx.amount || ""}
                    onChange={(e) =>
                      setEditingTx({
                        ...editingTx,
                        amount: Number(e.target.value),
                      })
                    }
                    className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-text-secondary ml-1">
                    Date
                  </label>
                  <input
                    type="datetime-local"
                    value={
                      editingTx.date ? DateUtils.getLocalDatetimeInput(editingTx.date) : ""
                    }
                    onChange={(e) =>
                      setEditingTx({
                        ...editingTx,
                        date: DateUtils.serializeLocalTimestamp(e.target.value) || new Date().toISOString(),
                      })
                    }
                    onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                    className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-text-secondary ml-1">
                    Category
                  </label>
                  <select
                    value={editingTx.category || ""}
                    onChange={(e) =>
                      setEditingTx({ ...editingTx, category: e.target.value })
                    }
                    className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-semibold text-text-secondary ml-1">
                  Merchant / Title
                </label>
                <input
                  type="text"
                  value={editingTx.originalMerchant || ""}
                  onChange={(e) =>
                    setEditingTx({ ...editingTx, originalMerchant: e.target.value })
                  }
                  className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
                  placeholder="e.g. Starbucks, Swiggy, Amazon"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-semibold text-text-secondary ml-1">
                  Account
                </label>
                <select
                  value={editingTx.accountId || ""}
                  onChange={(e) =>
                    setEditingTx({ ...editingTx, accountId: e.target.value })
                  }
                  className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">Default Cash Account</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-semibold text-text-secondary ml-1">
                  Person
                </label>
                <select
                  value={editingTx.personId || ""}
                  onChange={(e) =>
                    setEditingTx({ ...editingTx, personId: e.target.value })
                  }
                  className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">No Person Linked</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-semibold text-text-secondary ml-1">
                  Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={editingTx.tags?.join(", ") || ""}
                  onChange={(e) =>
                    setEditingTx({
                      ...editingTx,
                      tags: e.target.value
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20"
                  placeholder="e.g. vacation, family"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-semibold text-text-secondary ml-1">
                  Note / Reference
                </label>
                <textarea
                  value={editingTx.note || ""}
                  onChange={(e) =>
                    setEditingTx({ ...editingTx, note: e.target.value })
                  }
                  className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:ring-2 focus:ring-primary/20 resize-none h-20"
                />
              </div>
            </form>
          </SafeSheetLayout>
        )}
      </AnimatePresence>

      {isProcessing && (
        <div className="fixed inset-0 z-50 bg-background/80 flex flex-col items-center justify-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
            className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary mb-4"
          />
          <p className="text-[16px] font-bold text-text-primary">
            Analyzing and extracting financial details...
          </p>
        </div>
      )}
    </div>
  );
}

