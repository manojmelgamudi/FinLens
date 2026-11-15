import React from "react";
import { BillsIcon } from "@/src/features/core/components/icons/BillsIcon";
import { AnimatePresence } from "motion/react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  ArrowDownRight,
  CalendarClock,
  Sparkles,
  X,
  Users,
  FileText,
} from "lucide-react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { useSheet } from "@/src/features/timeline/context/SheetContext";

const TYPES = [
  { id: "expense", label: "Expense", icon: ArrowUpRight, color: "text-danger", bg: "bg-danger-bg" },
  { id: "income", label: "Income", icon: ArrowDownRight, color: "text-success", bg: "bg-success-bg" },
  { id: "bill_payment", label: "Bill", icon: BillsIcon, color: "text-purple-500", bg: "bg-purple-500/10" },
  { id: "subscription", label: "Subscription", icon: CalendarClock, color: "text-pink-500", bg: "bg-pink-500/10" },
  { id: "person_tx", label: "People", icon: Users, color: "text-orange-500", bg: "bg-orange-500/10", isAction: true },
  { id: "import", label: "Import", icon: FileText, color: "text-blue-500", bg: "bg-blue-500/10" },
];

export function AddSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { openPeopleAddMenu } = useSheet();

  return (
    <AnimatePresence>
      {isOpen && (
        <SafeSheetLayout title="What to add?" onClose={onClose} isDragEnabled={true}>
            <div className="grid grid-cols-3 gap-x-2 gap-y-6">
              {TYPES.map((type) => (
                <button
                  key={type.id}
                  onClick={() => {
                    if (type.isAction && type.id === "person_tx") {
                      openPeopleAddMenu();
                      return;
                    }
                    onClose();
                    navigate(type.id === "import" ? "/import" : `/add?type=${type.id}`);
                  }}
                  className="flex flex-col items-center rounded-2xl py-1"
                >
                  <div className={`mb-2.5 flex h-[60px] w-[60px] items-center justify-center rounded-2xl ${type.bg} ${type.color}`}>
                    <type.icon size={26} strokeWidth={2.5} />
                  </div>
                  <span className="text-[12px] font-semibold text-text-secondary">{type.label}</span>
                </button>
              ))}
            </div>
        </SafeSheetLayout>
      )}
    </AnimatePresence>
  );
}
