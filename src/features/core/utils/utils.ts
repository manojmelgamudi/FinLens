import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import { getCurrencyConfig } from "./CurrencyRegistry";
export { getCurrencyConfig };

export function formatCurrency(amount: number) {
  const config = getCurrencyConfig();
  
  // Some currencies like JPY don't use decimal digits
  const minDigits = config.decimalDigits;
  
  return new Intl.NumberFormat(config.locale, {
    style: "currency",
    currency: config.code,
    minimumFractionDigits: minDigits,
    maximumFractionDigits: minDigits,
  }).format(amount);
}
