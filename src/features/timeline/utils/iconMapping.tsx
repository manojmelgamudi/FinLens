import React from "react";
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
  size = 22,
  strokeWidth = 2.5,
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
  if (cat.includes("bill") || cat.includes("receipt"))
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

export const getTransactionStyling = (type: string) => {
  const t = type?.toLowerCase() || "";
  
  if (t === "income") {
    return {
      colorClass: "text-success",
      bgClass: "bg-success-bg text-success",
      sign: "+",
    };
  }
  
  if (t === "expense") {
    return {
      colorClass: "text-danger",
      bgClass: "bg-danger-bg text-danger",
      sign: "-",
    };
  }
  
  if (t === "transfer") {
    return {
      colorClass: "text-text-secondary",
      bgClass: "bg-surface border border-border text-text-secondary",
      sign: "",
    };
  }

  if (t === "investment_buy" || t === "investment_sell" || t.includes("investment")) {
    return {
      colorClass: "text-blue-500",
      bgClass: "bg-blue-500/10 text-blue-500",
      sign: t.includes("sell") ? "+" : "-",
    };
  }
  
  if (t === "saving") {
    return {
      colorClass: "text-purple-500",
      bgClass: "bg-purple-500/10 text-purple-500",
      sign: "-",
    };
  }

  if (t === "refund") {
    return {
      colorClass: "text-success",
      bgClass: "bg-success-bg text-success",
      sign: "+",
    };
  }
  
  if (t === "loan_given" || t === "lend") {
    return {
      colorClass: "text-orange-500",
      bgClass: "bg-orange-500/10 text-orange-500",
      sign: "-",
    };
  }
  
  if (t === "loan_received" || t === "borrow") {
    return {
      colorClass: "text-yellow-500",
      bgClass: "bg-yellow-500/10 text-yellow-500",
      sign: "+",
    };
  }
  
  if (t === "loan_payment") {
    return {
      colorClass: "text-danger",
      bgClass: "bg-danger-bg text-danger",
      sign: "-",
    };
  }
  
  if (t === "interest") {
    return {
      colorClass: "text-success",
      bgClass: "bg-success-bg text-success",
      sign: "+",
    };
  }
  
  if (t === "adjustment") {
    return {
      colorClass: "text-text-primary",
      bgClass: "bg-surface border border-border text-text-primary",
      sign: "+",
    };
  }

  // Fallback
  const isIncomeLike = ["income", "refund", "adjustment", "loan_received"].includes(t);
  const isTransferLike = ["transfer"].includes(t);
  
  return {
    colorClass: isIncomeLike ? "text-success" : (isTransferLike ? "text-text-secondary" : "text-text-primary"),
    bgClass: isIncomeLike ? "bg-success-bg text-success" : (isTransferLike ? "bg-surface border border-border text-text-secondary" : "bg-surface border border-border text-text-secondary"),
    sign: isTransferLike ? "" : (isIncomeLike ? "+" : "-"),
  };
};
