import React, { useState, useMemo } from "react";
import { Search, X, Check, FolderOpen } from "lucide-react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { Category } from "@/src/features/core/types/types";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { useRecentCategories } from "../utils/useRecentCategories";

interface CategorySelectorSheetProps {
  onClose: () => void;
  categories: Category[];
  selectedCategoryName: string;
  onSelect: (categoryName: string) => void;
  type?: string;
  allowNew?: boolean;
}

export function CategorySelectorSheet({
  onClose,
  categories,
  selectedCategoryName,
  onSelect,
  type,
  allowNew = false,
}: CategorySelectorSheetProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const recentCategories = useRecentCategories(categories, type, 5);

  const filteredRecent = useMemo(() => {
    if (!searchQuery) return recentCategories;
    return recentCategories.filter((c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [recentCategories, searchQuery]);

  const allCategories = useMemo(() => {
    const recentIds = new Set(recentCategories.map((c) => c.id));
    let base = categories.filter((c) => !recentIds.has(c.id));
    if (searchQuery) {
      base = base.filter((c) =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    return base;
  }, [categories, recentCategories, searchQuery]);

  const handleSelect = (categoryName: string) => {
    onSelect(categoryName);
    onClose();
  };

  const renderCategory = (cat: Category, idx: number, section: string) => {
    const isSelected = selectedCategoryName === cat.name;
    return (
      <button
        key={`${section}-${cat.id || "cat"}-${idx}`}
        onClick={() => handleSelect(cat.name)}
        className="w-full text-left bg-surface border border-border rounded-[20px] p-4 flex items-center justify-between active:scale-[0.98] transition-all group"
      >
        <div className="flex items-center space-x-4">
          <TransactionDisplayIcon
            category={cat.name}
            subcategory=""
            transactionType={cat.type === "both" ? "expense" : cat.type}
            className="w-12 h-12 rounded-2xl shrink-0"
          />
          <div>
            <h3 className="text-[16px] font-bold text-text-primary leading-tight">
              {cat.name}
            </h3>
            <span className="text-[12px] font-medium text-text-secondary capitalize">
              {cat.type}
            </span>
          </div>
        </div>
        {isSelected && (
          <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
            <Check size={14} className="text-white" />
          </div>
        )}
      </button>
    );
  };

  return (
    <SafeSheetLayout
      onClose={onClose}
    >
      <div className="flex flex-col h-full h-[85vh]">
        <div className="flex items-center justify-between p-5 border-b border-border shrink-0">
          <h2 className="text-[20px] font-bold text-text-primary">
            Select Category
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-surface text-text-secondary hover:text-text-primary"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 shrink-0">
          <div className="relative">
            <Search
              size={20}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary"
            />
            <input
              type="text"
              placeholder="Search categories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-background border border-border rounded-2xl text-[16px] text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-text-secondary/60"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)] space-y-2">
          {filteredRecent.length === 0 && allCategories.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-text-secondary">
              <FolderOpen size={40} className="mb-4 opacity-50" />
              <p className="text-[15px] font-medium">No categories found.</p>
            </div>
          ) : (
            <>
              {filteredRecent.length > 0 && (
                <div className="mb-6">
                  <div className="text-[12px] font-bold text-text-secondary mb-3 uppercase px-1 tracking-wider">
                    RECENTLY USED
                  </div>
                  <div className="space-y-2">
                    {filteredRecent.map((cat, idx) => renderCategory(cat, idx, "recent"))}
                  </div>
                </div>
              )}

              {allCategories.length > 0 && (
                <div>
                  <div className="text-[12px] font-bold text-text-secondary mb-3 uppercase px-1 tracking-wider">
                    ALL CATEGORIES
                  </div>
                  <div className="space-y-2">
                    {allCategories.map((cat, idx) => renderCategory(cat, idx, "all"))}
                  </div>
                </div>
              )}
            </>
          )}

          {allowNew && (
            <button
              onClick={() => handleSelect("___NEW___")}
              className="w-full text-left bg-primary/10 border border-primary/20 rounded-[20px] p-4 flex items-center mt-4 active:scale-[0.98] transition-all group"
            >
              <div className="w-12 h-12 rounded-2xl shrink-0 bg-primary/20 flex items-center justify-center text-primary">
                <span className="text-xl font-bold">+</span>
              </div>
              <div className="ml-4">
                <h3 className="text-[16px] font-bold text-primary leading-tight">
                  Create New Category
                </h3>
              </div>
            </button>
          )}
        </div>
      </div>
    </SafeSheetLayout>
  );
}
