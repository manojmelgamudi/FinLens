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

const GroupAddIcon = ({ size = 20, strokeWidth = 2, className = "" }: any) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={{ overflow: "visible" }}
  >
    <path d="M14 21v-2a4 4 0 0 0-4-4H4a4 4 0 0 0-4 4v2" />
    <circle cx="7" cy="7" r="4" />
    <path d="M20 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M14 3.13a4 4 0 0 1 0 7.75" />
    <line x1="23" y1="8" x2="23" y2="14" />
    <line x1="26" y1="11" x2="20" y2="11" />
  </svg>
);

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
                <GroupAddIcon size={24} />
              </div>
              <span className="font-semibold text-text-primary text-[15px]">Group</span>
            </button>
          </div>
        </SafeSheetLayout>
      )}
    </AnimatePresence>
  );
}
