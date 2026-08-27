import React, { createContext, useContext, useState, useEffect } from "react";
import { getCurrencyConfig, type CurrencyConfig } from "../utils/CurrencyRegistry";

interface CurrencyContextType {
  currencyCode: string;
  currencyConfig: CurrencyConfig;
  setCurrency: (code: string) => void;
  currencyKey: number; // Used to force remounts of components to instantly update formatting
}

const CurrencyContext = createContext<CurrencyContextType | null>(null);

export const CurrencyProvider = ({ children }: { children: React.ReactNode }) => {
  const [currencyCode, setCurrencyCodeState] = useState(() => {
    return typeof localStorage !== "undefined"
      ? localStorage.getItem("finlens_currency") || "INR"
      : "INR";
  });
  
  const [currencyKey, setCurrencyKey] = useState(0);

  const setCurrency = (code: string) => {
    localStorage.setItem("finlens_currency", code);
    setCurrencyCodeState(code);
    setCurrencyKey((k) => k + 1); // Increment key to force remount of route container
  };

  const currencyConfig = getCurrencyConfig();

  return (
    <CurrencyContext.Provider value={{ currencyCode, currencyConfig, setCurrency, currencyKey }}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrencySettings = () => {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error("useCurrencySettings must be used within a CurrencyProvider");
  }
  return context;
};
