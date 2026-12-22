import { v4 as uuidv4 } from "uuid";
import { useToast } from "@/src/features/core/context/ToastContext";
import { getLocalTodayDate, isFutureDate } from "@/src/features/core/utils/date-policy";
import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, useSearchParams, useLocation } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ChevronLeft,
  Camera,
  AlignLeft,
  Calendar,
  Tag as TagIcon,
  Hash,
  Trash2,
  Type as TypeIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { db } from "@/src/features/core/db/db";
import { type TransactionType } from "@/src/features/core/types/types";
import { getCurrencyConfig } from "@/src/features/core/utils/utils";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { Button } from "@/src/features/core/components/Button";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { CategorySelect } from "../../categories/components/CategorySelect";
import { useStrictScrollBoundary } from "@/src/features/core/hooks/useStrictScrollBoundary";

const toLocalDateYmd = (isoString?: string) => {
  if (!isoString) return "";
  if (!isoString.includes("T")) return isoString;
  const d = new Date(isoString);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};

export function AddTransaction() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLElement>(null);
  useStrictScrollBoundary(scrollContainerRef, pageContainerRef);

  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [originalType, setOriginalType] = useState<TransactionType | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [newCategoryPrompt, setNewCategoryPrompt] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => getLocalTodayDate());
  const [tagsInput, setTagsInput] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);

  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const isIncome = type === "income";

  useEffect(() => {
    if (id) {
      db.transactions.get(id).then((t) => {
        if (t) {
          setOriginalType(t.type);
          setAmount(t.amount.toString());
          setType(t.type === "income" ? "income" : "expense");
          setTitle(t.title || "");
          setCategory(t.category || "");
          setNote(t.note || "");
          setDate(toLocalDateYmd(t.date) || getLocalTodayDate());
          setTagsInput(t.tags ? t.tags.join(", ") : "");
          setReceiptUrl(t.receiptUrl || "");
        }
      });
    } else {
      const typeParam = searchParams.get("type");
      if (typeParam === "income") {
        setType("income");
      } else {
        setType("expense");
      }

      // Handle native intent handoffs
      const state = location.state as any;
      if (state?.intent && state?.payload) {
        const payload = state.payload;
        if (state.type === "income") setType("income");
        else if (state.type === "expense") setType("expense");

        if (payload.amount) setAmount(payload.amount.toString());
        if (payload.category) {
          const catExists = categories.some(
            (c) => c.name.toLowerCase() === String(payload.category).toLowerCase(),
          );
          if (catExists) {
            setCategory(payload.category);
          } else {
            const newCat = {
              id: uuidv4(),
              name: payload.category,
              icon: "Tag",
              color: "#6b7280",
              type: "both" as any,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };
            db.categories.add(newCat).then(() => {
              setCategory(payload.category);
            });
          }
        }
        if (payload.title) setTitle(payload.title);
        if (payload.note) setNote(payload.note);
        if (payload.date) {
          const parsedYmd = toLocalDateYmd(payload.date);
          setDate(parsedYmd && !isFutureDate(parsedYmd) ? parsedYmd : getLocalTodayDate());
        }
        navigate(location.pathname, { replace: true, state: {} });
      }
    }
  }, [id, searchParams, location.state, categories, navigate, location.pathname]);

  const handleCategoryChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === "___NEW___") {
      setNewCategoryPrompt(true);
      setNewCategoryName("");
    } else {
      setCategory(val);
    }
  };

  const handleCreateNewCategory = async () => {
    if (newCategoryName && newCategoryName.trim()) {
      const newCat = {
        id: uuidv4(),
        name: newCategoryName.trim(),
        icon: "Tag",
        color: "#6b7280",
        type: (isIncome ? "income" : "expense") as "income" | "expense" | "both",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await db.categories.add(newCat);
      setCategory(newCategoryName.trim());
    } else {
      setCategory("");
    }
    setNewCategoryPrompt(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      toast("Enter a valid amount", "error");
      return;
    }
    if (!category || !date) {
      toast("Category and Date are required", "error");
      return;
    }
    if (isFutureDate(date)) {
      toast("Future dates are not allowed", "error");
      return;
    }

    try {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      const finalType: TransactionType =
        originalType === "group_expense" || originalType?.startsWith("group_settlement")
          ? originalType
          : type;

      const selectedCat = categories.find((c) => c.name === category || c.id === category);

      const transactionData = {
        amount: Number(amount),
        type: finalType,
        title: title.trim() || undefined,
        category: selectedCat ? selectedCat.name : category,
        categoryId: selectedCat?.id,
        date: new Date(`${date}T12:00:00`).toISOString(),
        note: note.trim(),
        tags,
        receiptUrl: receiptUrl || undefined,
        isPending: false,
      };

      if (id) {
        await TransactionEngine.update(id, transactionData);
        toast(`${type === "income" ? "Income" : "Expense"} updated`, "success");
      } else {
        await TransactionEngine.add(transactionData);
        toast(`${type === "income" ? "Income" : "Expense"} added`, "success");
      }
      window.history.state?.idx > 0 ? navigate(-1) : navigate("/", { replace: true });
    } catch (error: any) {
      console.error("Failed to save transaction:", error);
      toast(error.message || "An error occurred", "error");
    }
  };

  const handleDelete = async () => {
    if (id) {
      await TransactionEngine.delete(id);
      toast(`${type === "income" ? "Income" : "Expense"} deleted`, "success");
      window.history.state?.idx > 0 ? navigate(-1) : navigate("/", { replace: true });
    }
  };

  const handleReceiptUpload = (file: File) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      setReceiptUrl(reader.result as string);
      setShowReceiptPicker(false);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      ref={pageContainerRef}
      className="flex flex-col absolute inset-0 w-full h-full bg-surface text-white z-0 overflow-hidden overscroll-none"
    >
      <div className="absolute top-0 left-0 right-0 h-[400px] bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] pointer-events-none -z-10" />

      <header
        className="flex items-center justify-between px-4 pb-4 z-10 w-full"
        style={{ paddingTop: "var(--finlens-content-top-inset)" }}
      >
        <div className="w-[44px] flex-shrink-0">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() =>
              window.history.state?.idx > 0 ? navigate(-1) : navigate("/", { replace: true })
            }
            className="p-2 -ml-2 text-white/90 hover:text-white"
          >
            <ChevronLeft size={28} strokeWidth={2.5} />
          </motion.button>
        </div>

        <div className="flex-1 flex justify-center">
          <div className="inline-flex bg-black/20 backdrop-blur-md p-1 rounded-full border border-white/15">
            {(["expense", "income"] as const).map((tOpt) => (
              <button
                key={tOpt}
                type="button"
                onClick={() => setType(tOpt)}
                className={`px-4 py-1.5 rounded-full text-[12px] font-bold uppercase tracking-wider transition-all ${
                  type === tOpt
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-white/85 hover:text-white"
                }`}
              >
                {tOpt}
              </button>
            ))}
          </div>
        </div>

        <div className="w-[44px] flex items-center justify-end gap-1.5 flex-shrink-0">
          {id && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={handleDelete}
              className="p-2 text-white bg-surface/20 dark:bg-black/20 rounded-full"
            >
              <Trash2 size={18} />
            </motion.button>
          )}
        </div>
      </header>

      <main
        ref={scrollContainerRef}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain overscroll-none z-0 flex flex-col"
      >
        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          {/* Big Amount Area */}
          <div className="pt-2 pb-8 px-6 flex flex-col items-center">
            <div className="mt-2 flex items-center justify-center text-white relative">
              <span className="text-3xl font-medium mr-1 opacity-90">
                {getCurrencyConfig().symbol}
              </span>
              <input
                ref={amountRef}
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                style={{
                  width: `${Math.max(4, (amount?.toString() || "").length + 1.5)}ch`,
                }}
                className="bare-field bg-transparent text-[clamp(2.5rem,10vw,4rem)] font-bold focus:outline-none focus-visible:outline-none focus:ring-0 text-white text-center placeholder:text-white/40 tracking-tight border-none appearance-none shadow-none"
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="flex-1 px-4 pt-6 pb-[max(16px,calc(env(safe-area-inset-bottom,0px)+8px))] space-y-5 bg-surface dark:bg-[#0f1728]/95 dark:backdrop-blur-xl rounded-t-[32px] border-t border-border dark:border-white/10 shadow-[0_-8px_30px_rgba(0,0,0,0.05)] relative">
            <div className="bg-background dark:bg-[#161E30]/75 p-2 rounded-[32px] border border-border dark:border-white/10 shadow-sm flex flex-col divide-y divide-border/50 dark:divide-white/5">
              <div className="flex items-center px-4 py-3">
                <TypeIcon size={20} className="text-text-secondary mr-4 shrink-0" />
                <input
                  type="text"
                  placeholder="Title / Merchant"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="bare-field flex-1 bg-transparent border-none focus:outline-none focus-visible:outline-none focus:ring-0 text-[16px] font-medium text-text-primary placeholder:text-text-secondary/60"
                />
              </div>

              <div className="flex px-4 py-3">
                <AlignLeft size={20} className="text-text-secondary mr-4 mt-0.5 shrink-0" />
                <textarea
                  placeholder="Notes / Description"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="bare-field flex-1 bg-transparent border-none focus:outline-none focus-visible:outline-none focus:ring-0 text-[16px] text-text-primary placeholder:text-text-secondary/60 resize-none"
                />
              </div>

              <div className="flex items-center px-4 py-3">
                <Calendar size={20} className="text-text-secondary mr-4 shrink-0" />
                <input
                  type="date"
                  max={getLocalTodayDate()}
                  required
                  value={date}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val && val > getLocalTodayDate()) return;
                    setDate(val);
                  }}
                  onClick={(e) => {
                    try {
                      if ("showPicker" in HTMLInputElement.prototype) {
                        (e.target as HTMLInputElement).showPicker();
                      }
                    } catch {}
                  }}
                  className={`bare-field flex-1 bg-transparent border-none focus:outline-none focus-visible:outline-none focus:ring-0 text-[17px] font-medium ${!date ? "text-text-secondary/60" : "text-text-primary"}`}
                />
              </div>

              <div className="flex items-center px-4 py-3">
                <Hash size={20} className="text-text-secondary mr-4 shrink-0" />
                <CategorySelect
                  value={category}
                  onChange={handleCategoryChange}
                  type={type}
                  allowNew={true}
                  className={`bare-field flex-1 bg-transparent border-none focus:outline-none focus-visible:outline-none focus:ring-0 text-[17px] font-medium ${!category ? "text-text-secondary/60" : "text-text-primary"}`}
                />
              </div>

              <div className="flex items-center px-4 py-3">
                <TagIcon size={20} className="text-text-secondary mr-4 shrink-0" />
                <input
                  type="text"
                  placeholder="Tags (comma separated)"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  className="bare-field flex-1 bg-transparent border-none focus:outline-none focus-visible:outline-none focus:ring-0 text-[17px] font-medium text-text-primary placeholder:text-text-secondary/50"
                />
              </div>
            </div>

            <div className="bg-background dark:bg-[#161E30]/75 p-4 rounded-[32px] border border-border dark:border-white/10 shadow-sm">
              <button
                type="button"
                onClick={() => setShowReceiptPicker(true)}
                className="flex flex-col items-center justify-center w-full py-7 border-2 border-dashed border-border dark:border-white/20 rounded-2xl bg-surface dark:bg-white/5 hover:bg-black/5 dark:hover:bg-white/10 transition-all cursor-pointer text-text-secondary hover:text-text-primary"
              >
                {receiptUrl ? (
                  <img
                    src={receiptUrl}
                    alt="Receipt"
                    className="max-h-32 rounded-lg object-contain"
                  />
                ) : (
                  <>
                    <Camera size={24} className="mb-2" />
                    <span className="text-[14px] font-semibold">
                      Attach Receipt
                    </span>
                  </>
                )}
              </button>
            </div>

            <div className="pt-2 pb-0">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={!category || !amount || !date}
                className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-[0_8px_16px_rgba(0,0,0,0.1)] active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Save {type === "income" ? "Income" : "Expense"}
              </motion.button>
            </div>
          </div>
        </form>
      </main>

      {newCategoryPrompt && (
        <div className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[120] flex items-center justify-center p-4">
          <div className="bg-surface dark:bg-[#1A2338] w-full max-w-sm rounded-[24px] p-6 shadow-2xl border border-border dark:border-white/10">
            <h3 className="text-xl font-bold text-text-primary mb-4">New Category</h3>
            <input
              type="text"
              placeholder="Category Name"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="w-full px-4 py-3 bg-background dark:bg-[#0F1626] border border-border dark:border-white/10 rounded-xl text-[16px] focus:outline-none focus:ring-2 focus:ring-primary/50 text-text-primary mb-6"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCreateNewCategory();
                }
              }}
            />
            <div className="flex justify-end space-x-3">
              <Button
                variant="secondary"
                type="button"
                onClick={() => {
                  setNewCategoryPrompt(false);
                  setCategory("");
                }}
              >
                Cancel
              </Button>
              <Button type="button" onClick={handleCreateNewCategory}>
                Create
              </Button>
            </div>
          </div>
        </div>
      )}

      {showReceiptPicker && (
        <ReceiptSourcePicker
          onClose={() => setShowReceiptPicker(false)}
          onFileSelected={handleReceiptUpload}
        />
      )}
    </div>
  );
}
