import React, { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { Investment, SimpleInvestmentType } from "@/src/features/core/types/types";
import {
  ChevronLeft,
  Plus,
  Edit3,
  Trash2,
  Coins,
  Home,
  Percent,
  Briefcase,
  TrendingUp,
  IndianRupee,
  Calendar,
  FileText,
  Landmark,
  Archive,
  XCircle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { useToast } from "@/src/features/core/context/ToastContext";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";
import { EventBus } from "@/src/features/core/services/EventBus";
import {
  InvestmentEngine,
  SIMPLE_INVESTMENT_TYPES,
} from "@/src/features/investments/utils/investments";
import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { AddInvestmentFlow } from "@/src/features/investments/components/forms/AddInvestmentFlow";
import { FilterChip } from "@/src/features/core/components/FilterChip";

const TYPE_ICONS: Record<SimpleInvestmentType, any> = {
  "Real Estate": Home,
  Gold: Coins,
  Silver: Coins,
  "Mutual Funds": IndianRupee,
  Stocks: TrendingUp,
  "Fixed Deposits": Percent,
  "Insurance Policies": Landmark,
  "Business Investments": Briefcase,
  Land: Home,
  Other: Briefcase,
};

export function Investments() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const investments =
    useLiveQuery(() =>
      db.investments
        .filter((i) => !i.isDeleted && !i.isArchived)
        .toArray()
        .then((arr) =>
          arr.sort((a, b) =>
            (b.investmentDate || "").localeCompare(a.investmentDate || "") ||
            (b.createdAt || 0) - (a.createdAt || 0),
          ),
        ),
    ) || [];

  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("All");
  const [isAddingInvestment, setIsAddingInvestment] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<Investment | null>(
    null,
  );
  const [selectedInvestment, setSelectedInvestment] =
    useState<Investment | null>(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  const activeSelectedInvestment = selectedInvestment
    ? investments.find((i) => i.id === selectedInvestment.id) ||
      selectedInvestment
    : null;

  const totalInvestedAll = useMemo(
    () => InvestmentEngine.calculateTotalInvested(investments),
    [investments],
  );

  const filteredInvestments = useMemo(() => {
    if (selectedTypeFilter === "All") return investments;
    return investments.filter(
      (inv) => InvestmentEngine.getDisplayType(inv) === selectedTypeFilter,
    );
  }, [investments, selectedTypeFilter]);

  const filteredTotal = useMemo(
    () => InvestmentEngine.calculateTotalInvested(filteredInvestments),
    [filteredInvestments],
  );

  const handleDeleteInvestment = async (id: string) => {
    await db.investments.update(id, {
      isDeleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });
    EventBus.emit("lifecycle:changed", {
      module: "investments",
      recordId: id,
      action: "edit",
    });
    toast("Investment deleted", "success");
    setSelectedInvestment(null);
    setShowConfirmDelete(false);
  };

  const handleCancelInvestment = async (inv: Investment) => {
    try {
      await TransactionLifecycleService.cancel({
        module: "investments",
        recordId: inv.id,
        recordType: "investment",
      });
      toast("Investment marked cancelled", "success");
    } catch (err: any) {
      toast(err?.message || "Failed to cancel investment", "error");
    }
  };

  const handleArchiveInvestment = async (inv: Investment) => {
    try {
      await TransactionLifecycleService.archive({
        module: "investments",
        recordId: inv.id,
        recordType: "investment",
        allowActiveArchive: true,
      });
      toast("Investment archived", "success");
      setSelectedInvestment(null);
    } catch (err: any) {
      toast(err?.message || "Failed to archive investment", "error");
    }
  };

  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="px-6 pt-safe-top-32 pb-6 flex items-center justify-between">
            <div className="flex items-center min-w-0 flex-1">
              <button
                onClick={() => navigate(-1)}
                className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors shrink-0"
              >
                <ChevronLeft size={24} />
              </button>
              <h1 className="text-[28px] font-bold text-white tracking-wide truncate min-w-0 pr-4">
                Investments
              </h1>
            </div>
            <button
              onClick={() => {
                setEditingInvestment(null);
                setIsAddingInvestment(true);
              }}
              className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors"
            >
              <Plus size={20} />
            </button>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] space-y-6 bg-background">
        {/* Simple Register Summary */}
        <div className="bg-surface rounded-[32px] border border-border p-6 text-center">
          <p className="text-[12px] font-bold text-text-secondary uppercase tracking-wider mb-1.5">
            {selectedTypeFilter === "All"
              ? "Total Amount Invested"
              : `${selectedTypeFilter} Invested`}
          </p>
          <div className="text-3xl font-bold text-text-primary mb-2">
            {formatCurrency(
              selectedTypeFilter === "All" ? totalInvestedAll : filteredTotal,
            )}
          </div>
          <p className="text-xs font-medium text-text-secondary">
            {filteredInvestments.length} investment record
            {filteredInvestments.length === 1 ? "" : "s"} · Simple record keeping
          </p>
        </div>

        {/* Type Filter Chips */}
        {investments.length > 0 && (
          <div className="overflow-x-auto no-scrollbar -mx-5 px-5">
            <div className="flex gap-2 w-max">
              <FilterChip
                label="All"
                isActive={selectedTypeFilter === "All"}
                onClick={() => setSelectedTypeFilter("All")}
              />
              {SIMPLE_INVESTMENT_TYPES.map((typeName) => (
                <FilterChip
                  key={typeName}
                  label={typeName}
                  isActive={selectedTypeFilter === typeName}
                  onClick={() => setSelectedTypeFilter(typeName)}
                />
              ))}
            </div>
          </div>
        )}

        {filteredInvestments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center bg-surface/50 rounded-[32px] border border-border/50">
            <div className="w-16 h-16 bg-background rounded-full flex items-center justify-center mb-4 text-text-secondary border border-border">
              <Briefcase size={28} strokeWidth={1.5} />
            </div>
            <h3 className="text-[17px] font-bold text-text-primary mb-1">
              {selectedTypeFilter === "All"
                ? "No investments recorded yet"
                : `No ${selectedTypeFilter} records`}
            </h3>
            <p className="text-[14px] text-text-secondary max-w-[230px] leading-relaxed mb-6">
              Record real estate, gold, mutual funds, stocks, or deposits
              independently.
            </p>
            <button
              onClick={() => {
                setEditingInvestment(null);
                setIsAddingInvestment(true);
              }}
              className="px-6 py-2.5 bg-brand-gradient text-black font-bold border-0 rounded-2xl shadow-sm hover:opacity-90 active:scale-95 transition-all"
            >
              Add Investment
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredInvestments.map((inv, idx) => {
              const displayType = InvestmentEngine.getDisplayType(inv);
              const Icon = TYPE_ICONS[displayType] || Briefcase;
              const invested = InvestmentEngine.getAmountInvested(inv);
              return (
                <div
                  key={`${inv.id || "inv"}-${idx}`}
                  onClick={() => setSelectedInvestment(inv)}
                  className="bg-surface rounded-[24px] border border-border p-4 flex items-center justify-between cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <div className="flex items-center space-x-3.5 min-w-0 pr-3">
                    <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Icon size={20} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-[16px] font-bold text-text-primary leading-tight truncate">
                          {inv.name}
                        </h3>
                        {inv.status === "cancelled" && (
                          <span className="px-2 py-0.5 rounded-full bg-danger-bg text-danger text-[10px] font-bold uppercase shrink-0">
                            Cancelled
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-text-secondary mt-0.5 truncate">
                        {displayType}
                        {inv.investmentDate
                          ? ` · ${DateUtils.formatDateOnly(inv.investmentDate)}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[16px] font-bold text-text-primary">
                      {formatCurrency(invested)}
                    </p>
                    {inv.category && (
                      <p className="text-[11px] text-text-secondary truncate max-w-[110px]">
                        {inv.category}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {isAddingInvestment && (
          <AddInvestmentFlow
            onClose={() => {
              setIsAddingInvestment(false);
              setEditingInvestment(null);
            }}
            editingInvestment={editingInvestment}
          />
        )}

        {/* Record Detail Sheet */}
        {activeSelectedInvestment && (
          <SafeSheetLayout
            title={activeSelectedInvestment.name}
            onClose={() => {
              setSelectedInvestment(null);
              setShowConfirmDelete(false);
            }}
            footer={
              <div className="space-y-2.5">
                <div className="flex space-x-2.5">
                  {activeSelectedInvestment.status !== "cancelled" && (
                    <button
                      onClick={() => handleCancelInvestment(activeSelectedInvestment)}
                      className="flex-1 bg-surface border border-border text-text-secondary py-3 rounded-[16px] font-semibold text-sm flex items-center justify-center shadow-sm"
                    >
                      <XCircle size={16} className="mr-1.5" /> Cancel
                    </button>
                  )}
                  <button
                    onClick={() => handleArchiveInvestment(activeSelectedInvestment)}
                    className="flex-1 bg-surface border border-border text-text-secondary py-3 rounded-[16px] font-semibold text-sm flex items-center justify-center shadow-sm"
                  >
                    <Archive size={16} className="mr-1.5" /> Archive
                  </button>
                </div>
                <div className="flex space-x-3">
                  <button
                    onClick={() => {
                      const target = activeSelectedInvestment;
                      setSelectedInvestment(null);
                      setEditingInvestment(target);
                      setIsAddingInvestment(true);
                    }}
                    className="flex-1 bg-surface border border-border text-text-primary py-3.5 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                  >
                    <Edit3 size={18} className="mr-2" /> Edit
                  </button>
                  {showConfirmDelete ? (
                    <button
                      onClick={() =>
                        handleDeleteInvestment(activeSelectedInvestment.id)
                      }
                      className="flex-1 bg-danger text-white py-3.5 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      onClick={() => setShowConfirmDelete(true)}
                      className="flex-1 bg-danger-bg text-danger py-3.5 rounded-[20px] font-bold flex items-center justify-center shadow-sm"
                    >
                      <Trash2 size={18} className="mr-2" /> Delete
                    </button>
                  )}
                </div>
              </div>
            }
          >
            <div className="space-y-4 pb-6">
              <div className="bg-surface rounded-[28px] border border-border p-6 text-center">
                <span className="inline-block px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-bold uppercase tracking-wider mb-3">
                  {InvestmentEngine.getDisplayType(activeSelectedInvestment)}
                </span>
                <p className="text-[12px] font-bold text-text-secondary uppercase tracking-wider mb-1">
                  Amount Invested
                </p>
                <div className="text-4xl font-bold text-text-primary">
                  {formatCurrency(
                    InvestmentEngine.getAmountInvested(
                      activeSelectedInvestment,
                    ),
                  )}
                </div>
                {activeSelectedInvestment.investmentDate && (
                  <p className="text-xs text-text-secondary flex items-center justify-center gap-1.5 mt-3">
                    <Calendar size={13} />
                    {DateUtils.formatDateOnly(
                      activeSelectedInvestment.investmentDate,
                      { month: "long", day: "numeric", year: "numeric" },
                    )}
                  </p>
                )}
              </div>

              <div className="bg-surface rounded-[24px] border border-border p-5 space-y-3">
                {activeSelectedInvestment.category && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-text-secondary font-medium">
                      Category
                    </span>
                    <span className="font-semibold text-text-primary">
                      {activeSelectedInvestment.category}
                    </span>
                  </div>
                )}
                {activeSelectedInvestment.description && (
                  <div>
                    <span className="text-[11px] font-bold text-text-secondary uppercase tracking-widest block mb-1">
                      Description
                    </span>
                    <p className="text-sm text-text-primary">
                      {activeSelectedInvestment.description}
                    </p>
                  </div>
                )}
                {activeSelectedInvestment.notes && (
                  <div>
                    <span className="text-[11px] font-bold text-text-secondary uppercase tracking-widest flex items-center gap-1 mb-1">
                      <FileText size={12} /> Notes
                    </span>
                    <p className="text-sm text-text-primary bg-background p-3 rounded-xl border border-border">
                      {activeSelectedInvestment.notes}
                    </p>
                  </div>
                )}
                {activeSelectedInvestment.customFields &&
                  Object.entries(activeSelectedInvestment.customFields).map(
                    ([k, v]) =>
                      v !== undefined &&
                      v !== "" && (
                        <div
                          key={k}
                          className="flex justify-between items-center text-sm"
                        >
                          <span className="text-text-secondary font-medium capitalize">
                            {k.replace(/_/g, " ")}
                          </span>
                          <span className="font-semibold text-text-primary">
                            {Array.isArray(v) ? v.join(", ") : String(v)}
                          </span>
                        </div>
                      ),
                  )}
              </div>

              {(activeSelectedInvestment.attachments?.length ||
                activeSelectedInvestment.receiptUrl) && (
                <div className="bg-surface rounded-[24px] border border-border p-5 space-y-3">
                  <span className="text-[11px] font-bold text-text-secondary uppercase tracking-widest block">
                    Attachments
                  </span>
                  {activeSelectedInvestment.attachments?.length ? (
                    activeSelectedInvestment.attachments.map((att, idx) => (
                      <div key={idx} className="space-y-1">
                        <p className="text-xs text-text-secondary font-medium">
                          {att.fileName}
                        </p>
                        <ReceiptViewer receiptUrl={att.fileUrl} />
                      </div>
                    ))
                  ) : activeSelectedInvestment.receiptUrl ? (
                    <ReceiptViewer
                      receiptUrl={activeSelectedInvestment.receiptUrl}
                    />
                  ) : null}
                </div>
              )}
            </div>
          </SafeSheetLayout>
        )}
      </main>
    </div>
  );
}
