import React from "react";
import { BillsIcon } from "@/src/features/core/components/icons/BillsIcon";
import {
  Utensils,
  ShoppingBasket,
  ShoppingBag,
  Fuel,
  Plane,
  ReceiptIndianRupee,
  Zap,
  Repeat,
  Wallet,
  Briefcase,
  TrendingUp,
  ArrowLeftRight,
  Landmark,
  CalendarClock,
  House,
  HeartPulse,
  GraduationCap,
  Shield,
  Film,
  Smartphone,
  PiggyBank,
  Banknote,
  Coins,
  RotateCcw,
  Gift,
  HandCoins,
  IndianRupee,
  Car,
  Coffee,
  User
} from "lucide-react";

export const getCategoryIcon = (
  category: string,
  note: string,
  size = 20,
  strokeWidth = 1.5,
  className = ""
) => {
  const cat = category?.toLowerCase() || "";
  const not = note?.toLowerCase() || "";

  // 1. Direct Category Mapping
  if (cat.includes("food") || cat.includes("dining") || cat.includes("restaurant"))
    return <Utensils size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("groceries") || cat.includes("grocery"))
    return <ShoppingBasket size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("shopping"))
    return <ShoppingBag size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("fuel") || cat.includes("gas") || cat.includes("petrol"))
    return <Fuel size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("travel") || cat.includes("flight") || cat.includes("hotel"))
    return <Plane size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("bill"))
    return <BillsIcon size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("receipt"))
    return <ReceiptIndianRupee size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("utilit"))
    return <Zap size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("subscription"))
    return <Repeat size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("salary") || cat.includes("paycheck"))
    return <Briefcase size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("invest"))
    return <TrendingUp size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("transfer"))
    return <ArrowLeftRight size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("bank") || cat.includes("fee"))
    return <Landmark size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("emi") || cat.includes("loan"))
    return <CalendarClock size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("rent") || cat.includes("house") || cat.includes("home"))
    return <House size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("medical") || cat.includes("health") || cat.includes("pharmacy"))
    return <HeartPulse size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("education") || cat.includes("school") || cat.includes("college") || cat.includes("tuition"))
    return <GraduationCap size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("insurance"))
    return <Shield size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("entertainment") || cat.includes("movie") || cat.includes("music"))
    return <Film size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("recharge") || cat.includes("mobile") || cat.includes("phone"))
    return <Smartphone size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("saving"))
    return <PiggyBank size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("cash") || cat.includes("withdrawal"))
    return <Banknote size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("deposit"))
    return <Coins size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("refund"))
    return <RotateCcw size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("gift"))
    return <Gift size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("lend") || cat.includes("borrow"))
    return <HandCoins size={size} strokeWidth={strokeWidth} className={className} />;
  if (cat.includes("person") || cat.includes("user"))
    return <User size={size} strokeWidth={strokeWidth} className={className} />;
  
  // General & Adjustments
  if (cat.includes("general") || cat.includes("adjustment") || cat.includes("balance") || cat.includes("initial"))
    return <IndianRupee size={size} strokeWidth={strokeWidth} className={className} />;

  // 2. Merchant Fallback Logic
  if (not.includes("amazon") || not.includes("apple") || not.includes("flipkart") || not.includes("myntra"))
    return <ShoppingBag size={size} strokeWidth={strokeWidth} className={className} />;
  if (not.includes("starbucks") || not.includes("coffee"))
    return <Coffee size={size} strokeWidth={strokeWidth} className={className} />;
  if (not.includes("uber") || not.includes("ola") || not.includes("lyft") || not.includes("taxi"))
    return <Car size={size} strokeWidth={strokeWidth} className={className} />;
  if (not.includes("mcdonald") || not.includes("kfc") || not.includes("burger") || not.includes("zomato") || not.includes("swiggy") || not.includes("food"))
    return <Utensils size={size} strokeWidth={strokeWidth} className={className} />;
  if (not.includes("shell") || not.includes("petrol") || not.includes("bpcl") || not.includes("ioc"))
    return <Fuel size={size} strokeWidth={strokeWidth} className={className} />;
  if (not.includes("walmart") || not.includes("target") || not.includes("dmart") || not.includes("bigbasket"))
    return <ShoppingBasket size={size} strokeWidth={strokeWidth} className={className} />;
  if (not.includes("netflix") || not.includes("spotify") || not.includes("prime") || not.includes("hulu") || not.includes("youtube"))
    return <Repeat size={size} strokeWidth={strokeWidth} className={className} />;

  // 3. Ultimate Fallback
  return <IndianRupee size={size} strokeWidth={strokeWidth} className={className} />;
};

import { getFinancialMovementColor, FinancialMovementType } from "@/src/features/core/utils/financialColors";

export const getTransactionStyling = (type: string, status: string = "completed", isDebtFeatureTx: boolean = false) => {
  const t = type?.toLowerCase() || "";
  
  let financialType: FinancialMovementType = "neutral";
  let direction: "in" | "out" | "internal" = "internal";
  let sign = "";

  const isDebtLike = ["emi"].includes(t);
  const isIncomeLike = ["income", "refund", "adjustment", "borrow", "interest", "group_settlement_received"].includes(t);
  const isExpenseLike = ["expense", "loan_given", "lend", "group_expense", "group_settlement_paid"].includes(t);
  const isTransferLike = ["transfer"].includes(t);

  if (isDebtFeatureTx && (t === "loan_payment" || t === "loan_received")) {
    financialType = "debt";
    direction = t === "loan_received" ? "in" : "out";
    sign = t === "loan_received" ? "+" : "-";
  } else if (t === "emi") {
    financialType = "debt";
    direction = "out";
    sign = "-";
  } else if (t === "loan_received" || isIncomeLike) {
    financialType = "income";
    direction = "in";
    sign = "+";
  } else if (t === "loan_payment" || isExpenseLike) {
    financialType = "expense";
    direction = "out";
    sign = "-";
  } else if (isTransferLike) {
    financialType = "transfer";
    direction = "internal";
    sign = "";
  } else if (t.includes("investment")) {
    financialType = "investment";
    direction = t.includes("sell") ? "in" : "out";
    sign = t.includes("sell") ? "+" : "-";
  } else if (t === "saving") {
    financialType = "savings";
    direction = "out";
    sign = "-";
  } else {
    // Fallback
    financialType = "neutral";
    direction = "internal";
    sign = "";
  }

  const { textClass, bgClass } = getFinancialMovementColor({
    type: financialType,
    status: status as any,
    direction
  });

  return {
    colorClass: textClass,
    bgClass: bgClass + " " + textClass,
    sign,
  };
};
