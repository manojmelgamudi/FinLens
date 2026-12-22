import React from "react";
import { AnimatePresence } from "motion/react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  ArrowDownRight,
  Repeat,
  Users,
  FileText,
} from "lucide-react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { useSheet } from "@/src/features/timeline/context/SheetContext";

const TYPES = [
  { id: "expense", label: "Expense", icon: ArrowUpRight, color: "text-danger", bg: "bg-danger-bg", route: "/add?type=expense" },
  { id: "income", label: "Income", icon: ArrowDownRight, color: "text-success", bg: "bg-success-bg", route: "/add?type=income" },
  { id: "recurring", label: "Recurring", icon: Repeat, color: "text-purple-500", bg: "bg-purple-500/10", route: "/recurring/add" },
  { id: "person_tx", label: "People", icon: Users, color: "text-orange-500", bg: "bg-orange-500/10", isAction: true },
  { id: "import", label: "Import", icon: FileText, color: "text-blue-500", bg: "bg-blue-500/10", route: "/import" },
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
                  if (type.route) navigate(type.route);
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
