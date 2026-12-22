import { v4 as uuidv4 } from "uuid";
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ChevronLeft,
  Plus,
  Edit,
  Trash2,
  X,
  Archive,
  EyeOff,
  FolderOpen,
  ArrowDownRight,
  ArrowUpRight,
  AlignJustify,
  Utensils,
  Car,
  ShoppingBag,
  Home,
  Briefcase,
  TrendingUp,
  Coffee,
  Music,
  Heart,
  Zap,
  Star,
  Gift,
  Smile,
  Smartphone,
  Monitor,
  Cpu,
  Book,
  Film,
  Camera,
  Plane,
  Map,
  Globe,
  Wifi,
  Battery,
  Folder,
  PieChart,
  Wallet,
  Landmark,
  ArrowLeftRight,
  Repeat,
  CloudDownload,
  IndianRupee,
  Target,
  PiggyBank,
  CreditCard,
  ReceiptIndianRupee,
  Coins,
  Banknote,
  Shield,
  HeartPulse,
  GraduationCap,
  Users,
  ShoppingCart,

  Search,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { SegmentedControl } from "@/src/features/core/components/SegmentedControl";
import { db } from "@/src/features/core/db/db";
import { useToast } from "@/src/features/core/context/ToastContext";
import { Category, TransactionType } from "@/src/features/core/types/types";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { DEFAULT_CATEGORIES } from "@/src/features/core/utils/defaults";

import { FINANCE_ICONS, FINANCE_ICON_GROUPS, getIconComponent } from "../utils/iconRegistry";
const AVAILABLE_COLORS = [
  "#ff3b30",
  "#ff9500",
  "#ffcc00",
  "#4cd964",
  "#34c759",
  "#5ac8fa",
  "#007aff",
  "#5856d6",
  "#ff2d55",
  "#8e8e93",
  "#a2845e",
  "#ff453a",
  "#ff9f0a",
  "#ffd60a",
  "#32d74b",
  "#30d158",
  "#64d2ff",
  "#0a84ff",
  "#5e5ce6",
  "#ff375f",
];
const TYPES = [
  { id: "expense", label: "Expense", icon: ArrowDownRight },
  { id: "income", label: "Income", icon: ArrowUpRight },
  { id: "both", label: "Both", icon: PieChart },
];
export function Categories() {
  const navigate = useNavigate();
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const [activeTab, setActiveTab] = useState<"expense" | "income" | "both">("expense");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  useEffect(() => {
    /* Preload defaults if none exist */ const loadDefaults = async () => {
      const count = await db.categories.count();
      if (count === 0) {
        const now = Date.now();
        const cats = DEFAULT_CATEGORIES.map((c) => ({
          ...c,
          createdAt: now,
          updatedAt: now,
        })) as Category[];
        await db.categories.bulkAdd(cats);
      }
    };
    loadDefaults();
  }, []);
  const filteredCategories = categories
    .filter((c) => !c.isArchived && c.type === activeTab)
    .sort((a, b) => a.name.localeCompare(b.name));
  const handleEdit = (cat: Category) => {
    setEditingCategory(cat);
    setIsAddOpen(true);
  };

  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="px-6 pt-safe-top-32 pb-6 flex flex-col w-full">
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center min-w-0 flex-1">
                <button
                  onClick={() => navigate(-1)}
                  className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors shrink-0"
                >
                  <ChevronLeft size={24} />
                </button>
                <h1 className="text-[28px] font-bold text-white tracking-wide truncate min-w-0 pr-4">
                  Categories
                </h1>
              </div>
              <button
                onClick={() => {
                  setEditingCategory(null);
                  setIsAddOpen(true);
                }}
                className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors shrink-0"
              >
                <Plus size={20} />
              </button>
            </div>
            
            <div className="flex bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 rounded-[20px] p-[4px] backdrop-blur-md mt-6">
              {TYPES.map((type) => (
                <button
                  key={type.id}
                  onClick={() => setActiveTab(type.id as any)}
                  className={`flex-1 py-1.5 text-[15px] font-semibold rounded-[16px] transition-colors ${activeTab === type.id ? "bg-surface text-text-primary shadow-sm" : "text-white/90 hover:text-white"}`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] space-y-4 bg-background">
        {" "}
        {filteredCategories.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-text-secondary">
            {" "}
            <FolderOpen size={40} className="mb-4 opacity-50" />{" "}
            <p className="text-[15px] font-medium">
              No {activeTab} categories found.
            </p>{" "}
          </div>
        ) : (
          filteredCategories.map((cat, idx) => (
            <div
              key={`${cat.id || "cat"}-${idx}`}
              onClick={() => handleEdit(cat)}
              className="bg-surface border border-border rounded-[20px] p-4 flex items-center justify-between cursor-pointer active:scale-[0.98] transition-all shadow-sm group"
            >
              {" "}
              <div className="flex items-center space-x-4">
                {" "}
                <TransactionDisplayIcon 
                  category={cat.name} 
                  subcategory="" 
                  transactionType={cat.type === "both" ? "expense" : cat.type}
                  className="w-12 h-12 rounded-2xl shrink-0"
                />
                <div>
                  {" "}
                  <h3
                    className={`text-[16px] font-bold leading-tight ${cat.isHidden ? "text-text-secondary line-through" : "text-text-primary"}`}
                  >
                    {cat.name}
                  </h3>{" "}
                  <div className="flex items-center mt-1 space-x-2">
                    {" "}
                    <span className="text-[12px] font-medium text-text-secondary capitalize bg-background px-2 py-0.5 rounded border border-border">
                      {cat.type}
                    </span>{" "}
                    {cat.isHidden && (
                      <span className="text-[12px] font-medium text-text-secondary flex items-center">
                        <EyeOff size={12} className="mr-1" /> Hidden
                      </span>
                    )}{" "}
                  </div>{" "}
                </div>{" "}
              </div>{" "}
              <ChevronLeft
                size={20}
                className="text-text-secondary rotate-180 opacity-50 group-hover:opacity-100 transition-opacity"
              />{" "}
            </div>
          ))
        )}{" "}

      </main>

      <AnimatePresence>
        {" "}
        {isAddOpen && (
          <AddCategorySheet
            onClose={() => setIsAddOpen(false)}
            initialCategory={editingCategory}
          />
        )}{" "}
      </AnimatePresence>{" "}
    </div>
  );
}
function AddCategorySheet({
  onClose,
  initialCategory,
}: {
  onClose: () => void;
  initialCategory: Category | null;
}) {
  const { toast } = useToast();
  const [name, setName] = useState(initialCategory?.name || "");
  const [type, setType] = useState<"expense" | "income" | "both">(
    initialCategory?.type || "expense",
  );
  const [icon, setIcon] = useState(initialCategory?.icon && !/^[A-Za-z]+$/.test(initialCategory.icon) ? initialCategory.icon : (initialCategory?.icon || ""));
  const [color, setColor] = useState(initialCategory?.color || "#007aff");
  const [isHidden, setIsHidden] = useState(initialCategory?.isHidden || false);
  const [searchQuery, setSearchQuery] = useState("");
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = Date.now();
    const catData = {
      name: name.trim(),
      type,
      icon,
      color,
      isHidden,
      updatedAt: now,
    };
    if (initialCategory) {
      await db.categories.update(initialCategory.id, catData);
    } else {
      await db.categories.add({
        ...catData,
        id: uuidv4(),
        createdAt: now,
      } as Category);
    }
    toast(initialCategory ? "Category updated" : "Category created", "success");
    onClose();
  };
  const handleArchive = async () => {
    if (
      initialCategory &&
      confirm("Are you sure you want to archive this category?")
    ) {
      await db.categories.update(initialCategory.id, {
        isArchived: true,
        updatedAt: Date.now(),
      });
      toast("Category archived", "success");
      onClose();
    }
  };
  return (
    <>
      {" "}
      <SafeSheetLayout
        title={initialCategory ? "Edit Category" : "New Category"}
        onClose={onClose}
        isDragEnabled={true}
        footer={
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            form="add-category-form"
            className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] font-bold shadow-sm"
          >
            Save Category
          </motion.button>
        }
      >
          {" "}
          <form
            id="add-category-form"
            onSubmit={handleSave}
            className="space-y-6"
          >
            {" "}
            <div className="flex items-center space-x-4">
              {" "}
              <TransactionDisplayIcon 
                category={name || "Category"} 
                subcategory="" 
                overrideEmoji={icon}
                transactionType={type === "both" ? "expense" : type}
                className="w-16 h-16 rounded-[20px] shrink-0"
              />
              <input
                type="text"
                required
                placeholder="Category Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="flex-1 w-full px-5 py-4 bg-background border border-border rounded-2xl text-[17px] font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary placeholder:font-normal"
              />{" "}
            </div>{" "}
            <div>
              {" "}
              <label className="block text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">
                Type
              </label>{" "}
              <SegmentedControl
                options={TYPES}
                value={type}
                onChange={(id) => setType(id as any)}
              />
            </div>{" "}
            <div>
              <label className="block text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">
                Select Icon
              </label>
              <div className="space-y-3">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search size={18} className="text-text-secondary" />
                  </div>
                  <input
                    type="text"
                    placeholder="Search icons (e.g., food, rent, card)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-background border border-border rounded-2xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary placeholder:text-text-secondary"
                  />
                </div>
                
                <div className="bg-background border border-border rounded-2xl max-h-[280px] overflow-y-auto divide-y divide-border/50">
                  {FINANCE_ICON_GROUPS.map((group) => {
                    // Filter icons in this group by search query
                    const iconsInGroup = FINANCE_ICONS.filter(i => i.group === group);
                    const filteredIcons = iconsInGroup.filter(i => {
                      if (!searchQuery.trim()) return true;
                      const q = searchQuery.toLowerCase();
                      return i.name.toLowerCase().includes(q) || i.keywords.some(k => k.toLowerCase().includes(q));
                    });
                    
                    if (filteredIcons.length === 0) return null;
                    
                    return (
                      <div key={group} className="p-4">
                        <h4 className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-3 ml-1">
                          {group}
                        </h4>
                        <div className="grid grid-cols-5 gap-3">
                          {filteredIcons.map((iconDef, idx) => {
                            const IconCmp = getIconComponent(iconDef.id);
                            const isSelected = icon === iconDef.id;
                            return (
                              <button
                                key={`${group}-${iconDef.id}-${idx}`}
                                type="button"
                                onClick={() => setIcon(iconDef.id)}
                                title={iconDef.name}
                                className={`flex items-center justify-center p-3 rounded-full transition-all ${isSelected ? 'bg-primary text-primary-foreground scale-110 shadow-md' : 'bg-surface text-text-secondary hover:bg-surface/80 active:scale-95'}`}
                              >
                                <IconCmp size={24} strokeWidth={isSelected ? 2.5 : 2} />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  {FINANCE_ICONS.filter(i => {
                    const q = searchQuery.toLowerCase();
                    return i.name.toLowerCase().includes(q) || i.keywords.some(k => k.toLowerCase().includes(q));
                  }).length === 0 && (
                    <div className="p-8 text-center text-text-secondary text-[14px]">
                      No icons found matching "{searchQuery}"
                    </div>
                  )}
                </div>
              </div>
            </div>{" "}
            <div className="flex items-center justify-between p-4 bg-background border border-border rounded-2xl">
              {" "}
              <div className="flex items-center space-x-3 text-text-primary">
                {" "}
                <EyeOff size={20} className="text-text-secondary" />{" "}
                <div>
                  {" "}
                  <span className="text-[15px] font-bold block leading-tight">
                    Hide Category
                  </span>{" "}
                  <span className="text-[12px] font-medium text-text-secondary">
                    Hide from dropdowns
                  </span>{" "}
                </div>{" "}
              </div>{" "}
              <button
                type="button"
                onClick={() => setIsHidden(!isHidden)}
                className={`w-12 h-7 rounded-full transition-colors relative flex items-center px-1 ${isHidden ? "bg-brand-gradient border-transparent" : "bg-surface border border-border"}`}
              >
                {" "}
                <motion.div
                  layout
                  className={`w-5 h-5 rounded-full shadow-sm ${isHidden ? "bg-surface" : "bg-text-secondary"}`}
                  animate={{ x: isHidden ? 20 : 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />{" "}
              </button>{" "}
            </div>{" "}
            {initialCategory && (
              <button
                type="button"
                onClick={handleArchive}
                className="w-full flex items-center justify-center p-4 bg-danger-bg text-danger font-bold rounded-2xl border border-danger/20"
              >
                {" "}
                <Archive size={20} className="mr-2" /> Archive Category{" "}
              </button>
            )}{" "}
          </form>{" "}
      </SafeSheetLayout>{" "}
    </>
  );
}
