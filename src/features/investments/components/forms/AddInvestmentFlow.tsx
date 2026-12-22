import React, { useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import {
  Investment,
  InvestmentAttachment,
  SimpleInvestmentType,
} from "@/src/features/core/types/types";
import { db, getDbUserId } from "@/src/features/core/db/db";
import { useToast } from "@/src/features/core/context/ToastContext";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";
import { EventBus } from "@/src/features/core/services/EventBus";
import {
  SIMPLE_INVESTMENT_TYPES,
  InvestmentEngine,
} from "@/src/features/investments/utils/investments";
import { getCurrencyConfig } from "@/src/features/core/utils/utils";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { getLocalTodayDate, isFutureDate } from "@/src/features/core/utils/date-policy";
import { CategorySelect } from "@/src/features/categories/components/CategorySelect";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { Camera, Paperclip, Trash2 } from "lucide-react";

interface AddInvestmentFlowProps {
  onClose: () => void;
  editingInvestment?: Investment | null;
}

export function AddInvestmentFlow({
  onClose,
  editingInvestment,
}: AddInvestmentFlowProps) {
  const { toast } = useToast();

  const [investmentType, setInvestmentType] = useState<SimpleInvestmentType>(
    editingInvestment
      ? InvestmentEngine.getDisplayType(editingInvestment)
      : "Stocks",
  );
  const [name, setName] = useState(editingInvestment?.name || "");
  const [amountInvested, setAmountInvested] = useState(() => {
    if (!editingInvestment) return "";
    return InvestmentEngine.getAmountInvested(editingInvestment).toString();
  });
  const [investmentDate, setInvestmentDate] = useState(() =>
    editingInvestment?.investmentDate
      ? DateUtils.getCalendarDate(editingInvestment.investmentDate)
      : DateUtils.todayCalendarDate(),
  );
  const [category, setCategory] = useState(editingInvestment?.category || "");
  const [description, setDescription] = useState(
    editingInvestment?.description || "",
  );
  const [notes, setNotes] = useState(editingInvestment?.notes || "");
  const [attachments, setAttachments] = useState<InvestmentAttachment[]>(() => {
    if (editingInvestment?.attachments?.length) {
      return editingInvestment.attachments;
    }
    if (editingInvestment?.receiptUrl) {
      return [
        {
          fileName: "Attachment",
          fileType: "image",
          fileUrl: editingInvestment.receiptUrl,
        },
      ];
    }
    return [];
  });
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amountInvested);
    if (!name.trim() || !amt || amt <= 0) {
      toast("Please enter investment name and a valid amount", "error");
      return;
    }
    if (isFutureDate(investmentDate)) {
      toast("Future investment dates are not allowed", "error");
      return;
    }

    const now = Date.now();
    const payload = {
      name: name.trim(),
      investmentType,
      type: InvestmentEngine.toLegacyType(investmentType),
      amountInvested: amt,
      investedAmount: amt,
      investmentDate: investmentDate || DateUtils.todayCalendarDate(),
      category: category || undefined,
      description: description.trim() || undefined,
      notes: notes.trim() || undefined,
      attachments: attachments.length > 0 ? attachments : undefined,
      receiptUrl: attachments[0]?.fileUrl || undefined,
      status: editingInvestment?.status || ("active" as const),
      updatedAt: now,
    };

    if (editingInvestment) {
      await TransactionLifecycleService.edit({
        module: "investments",
        recordId: editingInvestment.id,
        recordType: "investment",
        updates: payload,
      });
      toast("Investment record updated", "success");
    } else {
      const id = uuidv4();
      await db.investments.add({
        id,
        userId: getDbUserId(),
        module: "investments",
        recordType: "investment",
        ...payload,
        createdAt: now,
        isDeleted: false,
      });
      EventBus.emit("lifecycle:changed", {
        module: "investments",
        recordId: id,
        action: "edit",
        newStatus: payload.status,
      });
      toast("Investment recorded (independent from Expenses)", "success");
    }

    onClose();
  };

  return (
    <>
      <SafeSheetLayout
        title={editingInvestment ? "Edit Investment" : "New Investment"}
        onClose={onClose}
        footer={
          <button
            type="submit"
            form="simple-investment-form"
            disabled={!name.trim() || !amountInvested || Number(amountInvested) <= 0}
            className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-sm disabled:opacity-50"
          >
            {editingInvestment ? "Save Changes" : "Save Investment"}
          </button>
        }
      >
        <form
          id="simple-investment-form"
          onSubmit={handleSave}
          className="space-y-4 pb-6"
        >
          <div>
            <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
              Investment Type *
            </label>
            <select
              value={investmentType}
              onChange={(e) =>
                setInvestmentType(e.target.value as SimpleInvestmentType)
              }
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] text-text-primary"
            >
              {SIMPLE_INVESTMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
              Investment Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sovereign Gold Bond, Nifty 50 SIP"
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] text-text-primary"
            />
          </div>

          <div>
            <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
              Amount Invested *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-primary text-[20px] font-bold">
                {getCurrencyConfig().symbol}
              </span>
              <input
                type="number"
                step="0.01"
                required
                value={amountInvested}
                onChange={(e) => setAmountInvested(e.target.value)}
                placeholder="0.00"
                className="w-full pl-10 pr-4 py-3.5 bg-background border border-border rounded-xl text-xl font-bold text-text-primary"
              />
            </div>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
              Investment Date *
            </label>
            <input
              type="date"
              max={getLocalTodayDate()}
              required
              value={investmentDate}
              onChange={(e) => {
                const val = e.target.value;
                if (val && val > getLocalTodayDate()) return;
                setInvestmentDate(val);
              }}
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] text-text-primary"
            />
          </div>

          <div>
            <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
              Category
            </label>
            <CategorySelect
              value={category}
              onChange={(e: any) => setCategory(e.target.value)}
              type="expense"
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] text-text-primary"
            />
          </div>

          <div>
            <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Platform, folio, policy no., or location"
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] text-text-primary"
            />
          </div>

          <div>
            <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional details..."
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px] text-text-primary"
            />
          </div>

          <div>
            <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
              Attachments
            </label>
            <div className="space-y-2">
              {attachments.map((att, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 bg-background border border-border rounded-xl"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Paperclip size={15} className="text-text-secondary shrink-0" />
                    <span className="text-xs font-medium text-text-primary truncate">
                      {att.fileName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="p-1 text-text-secondary hover:text-danger"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setShowReceiptPicker(true)}
                className="flex items-center justify-center gap-2 w-full py-3.5 border-2 border-dashed border-border rounded-xl text-sm font-semibold text-text-secondary hover:bg-background"
              >
                <Camera size={18} />
                <span>Add Document or Receipt</span>
              </button>
            </div>
          </div>
        </form>
      </SafeSheetLayout>

      {showReceiptPicker && (
        <ReceiptSourcePicker
          onClose={() => setShowReceiptPicker(false)}
          onFileSelected={(file) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              setAttachments((prev) => [
                ...prev,
                {
                  fileName: file.name,
                  fileType: file.type,
                  fileUrl: reader.result as string,
                  fileSize: file.size,
                },
              ]);
              setShowReceiptPicker(false);
            };
            reader.readAsDataURL(file);
          }}
        />
      )}
    </>
  );
}
