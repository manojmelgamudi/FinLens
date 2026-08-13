import React from "react";
import { UserPlus, Users } from "lucide-react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { AnimatePresence } from "motion/react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelectPerson: () => void;
  onSelectGroup: () => void;
}

export function PeopleAddMenuSheet({ isOpen, onClose, onSelectPerson, onSelectGroup }: Props) {
  return (
    <AnimatePresence>
      {isOpen && (
        <SafeSheetLayout title="Add New" onClose={onClose}>
          <div className="grid grid-cols-2 gap-4 pb-4">
            <button
              onClick={() => {
                onClose();
                setTimeout(onSelectPerson, 100);
              }}
              className="flex flex-col items-center justify-center p-6 bg-surface border border-border rounded-2xl active:scale-95 transition-transform"
            >
              <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-3">
                <UserPlus size={24} />
              </div>
              <span className="font-semibold text-text-primary text-[15px]">Person</span>
            </button>
            <button
              onClick={() => {
                onClose();
                setTimeout(onSelectGroup, 100);
              }}
              className="flex flex-col items-center justify-center p-6 bg-surface border border-border rounded-2xl active:scale-95 transition-transform"
            >
              <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-3">
                <Users size={24} />
              </div>
              <span className="font-semibold text-text-primary text-[15px]">Group</span>
            </button>
          </div>
        </SafeSheetLayout>
      )}
    </AnimatePresence>
  );
}
