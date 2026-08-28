import React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { getCategoryIcon } from "../utils/iconMapping";
import { getFinancialMovementColor } from "@/src/features/core/utils/financialColors";
import * as LucideIcons from "lucide-react";

interface TransactionDisplayIconProps {
  category?: string;
  subcategory?: string; // or note/merchant
  transactionType?: string;
  eventType?: string;
  status?: string; // e.g. pending, completed
  overrideEmoji?: string;
  size?: number; // approx pixel size of the icon
  containerSize?: number; // approx pixel size of the container
  noBackground?: boolean; // remove the circular background
  className?: string; // Custom classes for the container
  isDebtFeatureTx?: boolean;
}

export function TransactionDisplayIcon({
  category,
  subcategory,
  transactionType,
  eventType,
  status = "completed",
  overrideEmoji,
  size = 20,
  containerSize = 40,
  noBackground = false,
  className = "",
  isDebtFeatureTx = false,
}: TransactionDisplayIconProps) {
  const typeLower = (transactionType || "").trim().toLowerCase();
  const evtLower = (eventType || "").trim().toLowerCase();
  const catLower = (category || "").trim().toLowerCase();
  const subLower = (subcategory || "").trim().toLowerCase();

  const catObj = useLiveQuery(
    () => category && !overrideEmoji ? db.categories.where('name').equals(category).first() : undefined,
    [category, overrideEmoji]
  );

  let IconContent;
  let customColor = "";

  const isPeopleTx = catLower.includes("person") || subLower.includes("person") || ["loan_given", "loan_received", "loan_payment", "refund"].includes(typeLower);
  
  let financialType: any = "neutral";
  let direction: any = "internal";

  if (typeLower === "group_expense") {
    IconContent = <LucideIcons.Users size={size} strokeWidth={1.5} />;
    financialType = "expense"; direction = "out";
  } else if (typeLower === "group_settlement_paid") {
    IconContent = <LucideIcons.Handshake size={size} strokeWidth={1.5} />;
    financialType = "expense"; direction = "out";
  } else if (typeLower === "group_settlement_received") {
    IconContent = <LucideIcons.Handshake size={size} strokeWidth={1.5} />;
    financialType = "income"; direction = "in";
  } else if (isDebtFeatureTx && (typeLower === "loan_received" || typeLower === "loan_payment" || typeLower === "loan_given" || typeLower === "refund")) {
    IconContent = <LucideIcons.HandCoins size={size} strokeWidth={1.5} />;
    financialType = "debt"; 
    direction = (typeLower === "loan_received" || typeLower === "refund") ? "in" : "out";
  } else if (isPeopleTx) {
    if (typeLower === "loan_given") {
      IconContent = <LucideIcons.ArrowUpRight size={size} strokeWidth={1.5} />;
      financialType = "expense"; direction = "out";
    } else if (typeLower === "loan_received") {
      IconContent = <LucideIcons.ArrowDownLeft size={size} strokeWidth={1.5} />;
      financialType = "income"; direction = "in";
    } else if (typeLower === "loan_payment" || typeLower === "refund") {
      IconContent = <LucideIcons.Check size={size} strokeWidth={1.5} />;
      financialType = "income"; direction = "in";
    } else if (typeLower === "income" || evtLower === "income") {
      IconContent = <LucideIcons.ArrowDownLeft size={size} strokeWidth={1.5} />;
      financialType = "income"; direction = "in";
    } else if (typeLower === "expense" || evtLower === "expense") {
      IconContent = <LucideIcons.ArrowUpRight size={size} strokeWidth={1.5} />;
      financialType = "expense"; direction = "out";
    } else {
      IconContent = <LucideIcons.User size={size} strokeWidth={1.5} />;
      financialType = "neutral"; direction = "internal";
    }
  } else if (overrideEmoji && (LucideIcons as any)[overrideEmoji]) {
    const IconCmp = (LucideIcons as any)[overrideEmoji];
    IconContent = <IconCmp size={size} strokeWidth={1.5} />;
    if (overrideEmoji === 'Repeat') {
      financialType = 'savings';
    }
  } else if (catObj?.icon && (LucideIcons as any)[catObj.icon]) {
    const IconCmp = (LucideIcons as any)[catObj.icon];
    IconContent = <IconCmp size={size} strokeWidth={1.5} />;
  } else {
    IconContent = getCategoryIcon(category || "", subcategory || "", size, 1.5);
  }

  if (!customColor && financialType !== "neutral") {
    const { textClass } = getFinancialMovementColor({
      type: financialType,
      status: status as any,
      direction: direction,
    });
    customColor = textClass;
  }


  return (
    <div 
      className={`flex items-center justify-center shrink-0 ${!noBackground ? 'rounded-full bg-border' : ''} ${customColor || 'text-text-secondary'} ${className}`}
      style={{
        width: containerSize,
        height: containerSize,
      }}
      aria-hidden="true"
    >
      {IconContent}
    </div>
  );
}
