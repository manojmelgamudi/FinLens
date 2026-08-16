import React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { getCategoryIcon } from "../utils/iconMapping";
import * as LucideIcons from "lucide-react";

interface TransactionDisplayIconProps {
  category?: string;
  subcategory?: string; // or note/merchant
  transactionType?: string;
  eventType?: string;
  overrideEmoji?: string;
  size?: number; // approx pixel size of the icon
  className?: string; // Custom classes for the container
}

export function TransactionDisplayIcon({
  category,
  subcategory,
  transactionType,
  eventType,
  overrideEmoji,
  size = 20,
  className = ""
}: TransactionDisplayIconProps) {
  const catObj = useLiveQuery(
    () => category && !overrideEmoji ? db.categories.where('name').equals(category).first() : undefined,
    [category, overrideEmoji]
  );

  const subLower = subcategory?.trim().toLowerCase() || "";
  const catLower = category?.trim().toLowerCase() || "";
  const typeLower = transactionType?.trim().toLowerCase() || "";
  const evtLower = eventType?.trim().toLowerCase() || "";

  let IconContent;
  let customColor = "";

  if (typeLower === "group_expense") {
    IconContent = <LucideIcons.Users size={size} strokeWidth={2.5} />;
    customColor = "text-indigo-500 dark:text-indigo-400";
  } else if (typeLower === "group_settlement_paid") {
    IconContent = <LucideIcons.Handshake size={size} strokeWidth={2.5} />;
    customColor = "text-rose-500 dark:text-rose-400";
  } else if (typeLower === "group_settlement_received") {
    IconContent = <LucideIcons.Handshake size={size} strokeWidth={2.5} />;
    customColor = "text-emerald-500 dark:text-emerald-400";
  } else if (catLower.includes("person") || subLower.includes("person") || ["loan_given", "loan_received", "loan_payment", "refund"].includes(typeLower)) {
    if (typeLower === "loan_given") {
      IconContent = <LucideIcons.ArrowUpRight size={size + 2} strokeWidth={2.5} />;
      customColor = "text-emerald-500 dark:text-emerald-400";
    } else if (typeLower === "loan_received") {
      IconContent = <LucideIcons.ArrowDownLeft size={size + 2} strokeWidth={2.5} />;
      customColor = "text-rose-500 dark:text-rose-400";
    } else if (typeLower === "loan_payment" || typeLower === "refund") {
      IconContent = <LucideIcons.Check size={size + 2} strokeWidth={2.5} />;
      customColor = "text-emerald-500 dark:text-emerald-400";
    } else if (typeLower === "income" || evtLower === "income") {
      IconContent = <LucideIcons.ArrowDownLeft size={size + 2} strokeWidth={2.5} />;
      customColor = "text-emerald-500 dark:text-emerald-400";
    } else if (typeLower === "expense" || evtLower === "expense") {
      IconContent = <LucideIcons.ArrowUpRight size={size + 2} strokeWidth={2.5} />;
      customColor = "text-rose-500 dark:text-rose-400";
    } else {
      IconContent = <LucideIcons.User size={size} strokeWidth={2} />;
    }
  } else if (overrideEmoji && (LucideIcons as any)[overrideEmoji]) {
    const IconCmp = (LucideIcons as any)[overrideEmoji];
    IconContent = <IconCmp size={size} strokeWidth={2} />;
  } else if (catObj?.icon && (LucideIcons as any)[catObj.icon]) {
    const IconCmp = (LucideIcons as any)[catObj.icon];
    IconContent = <IconCmp size={size} strokeWidth={2} />;
  } else {
    IconContent = getCategoryIcon(category || "", subcategory || "", size, 2);
  }

  return (
    <div 
      className={`flex items-center justify-center rounded-full bg-border shrink-0 ${customColor || 'text-text-secondary'} ${className}`}
      style={{
        width: 44,
        height: 44,
      }}
      aria-hidden="true"
    >
      {IconContent}
    </div>
  );
}
