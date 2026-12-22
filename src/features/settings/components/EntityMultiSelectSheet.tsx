import React, { useState, useMemo } from "react";
import { Search, CheckCircle2, Circle } from "lucide-react";
import { createPortal } from "react-dom";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";

export interface EntityItem {
  id: string;
  name: string;
  subtitle?: string;
}

interface EntityMultiSelectSheetProps {
  isOpen: boolean;
  title: string;
  items: EntityItem[];
  selectedIds: string[];
  searchable?: boolean;
  allowSelectAll?: boolean;
  onApply: (selectedIds: string[]) => void;
  onClose: () => void;
}

export function EntityMultiSelectSheet({
  isOpen,
  title,
  items,
  selectedIds,
  searchable = true,
  allowSelectAll = true,
  onApply,
  onClose,
}: EntityMultiSelectSheetProps) {
  const [search, setSearch] = useState("");
  // Local state so we don't apply until the user clicks Apply
  const [localSelected, setLocalSelected] = useState<Set<string>>(new Set(selectedIds));

  const filteredItems = useMemo(() => {
    if (!search.trim()) return items;
    const lowerSearch = search.toLowerCase();
    return items.filter(
      (i) =>
        i.name.toLowerCase().includes(lowerSearch) ||
        i.subtitle?.toLowerCase().includes(lowerSearch)
    );
  }, [items, search]);

  const isAllSelected = items.length > 0 && localSelected.size === items.length;

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setLocalSelected(new Set());
    } else {
      setLocalSelected(new Set(items.map((i) => i.id)));
    }
  };

  const handleToggleItem = (id: string) => {
    const newSet = new Set(localSelected);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setLocalSelected(newSet);
  };

  const handleApply = () => {
    onApply(Array.from(localSelected));
    onClose();
  };

  if (!isOpen) return null;

  return createPortal(
    <SafeSheetLayout
      title={title}
      onClose={() => {}} // Disable backdrop click closing so they MUST use back/apply
      onBack={onClose}
      isDragEnabled={false}
      zIndex={120}
      footer={
        <div className="w-full">
          <button
            onClick={handleApply}
            className="w-full py-3.5 bg-text-primary text-surface font-bold rounded-2xl active:scale-[0.98] transition-transform flex items-center justify-center space-x-2"
          >
            <span>Apply</span>
            {localSelected.size > 0 && (
              <span className="bg-surface text-text-primary text-[11px] font-bold px-2 py-0.5 rounded-full ml-2">
                {localSelected.size} Selected
              </span>
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {searchable && (
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search size={18} className="text-text-secondary" />
            </div>
            <input
              type="text"
              placeholder={`Search ${title.toLowerCase()}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-background border border-border rounded-xl pl-10 pr-4 py-3 text-text-primary text-[15px] focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </div>
        )}

        <div className="bg-background rounded-2xl border border-border overflow-hidden">
          {allowSelectAll && items.length > 0 && !search.trim() && (
            <button
              onClick={handleToggleSelectAll}
              className="w-full px-4 py-3.5 flex items-center border-b border-border hover:bg-surface/50 transition-colors"
            >
              {isAllSelected ? (
                <CheckCircle2 size={20} className="text-primary mr-3 flex-shrink-0" />
              ) : (
                <Circle size={20} className="text-text-secondary mr-3 flex-shrink-0" />
              )}
              <span className="text-[15px] font-bold text-text-primary">Select All</span>
            </button>
          )}

          <div className="max-h-[50vh] overflow-y-auto">
            {filteredItems.map((item, idx) => {
              const selected = localSelected.has(item.id);
              return (
                <button
                  key={`${item.id || "entity"}-${idx}`}
                  onClick={() => handleToggleItem(item.id)}
                  className="w-full px-4 py-3.5 flex items-center border-b border-border last:border-0 hover:bg-surface/50 transition-colors"
                >
                  {selected ? (
                    <CheckCircle2 size={20} className="text-primary mr-3 flex-shrink-0" />
                  ) : (
                    <Circle size={20} className="text-text-secondary mr-3 flex-shrink-0" />
                  )}
                  <div className="text-left">
                    <div className={`text-[15px] font-bold ${selected ? "text-primary" : "text-text-primary"}`}>
                      {item.name}
                    </div>
                    {item.subtitle && (
                      <div className="text-[13px] text-text-secondary mt-0.5">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}

            {filteredItems.length === 0 && (
              <div className="p-8 text-center text-text-secondary text-[14px]">
                No items found.
              </div>
            )}
          </div>
        </div>
      </div>
    </SafeSheetLayout>,
    document.body
  );
}
