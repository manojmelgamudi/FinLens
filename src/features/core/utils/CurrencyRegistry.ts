export interface CurrencyConfig {
  code: string;
  name: string;
  symbol: string;
  country: string;
  locale: string;
  decimalDigits: number;
}

export const CURRENCIES: CurrencyConfig[] = [
  { code: "INR", name: "Indian Rupee", symbol: "₹", country: "India", locale: "en-IN", decimalDigits: 2 },
  { code: "USD", name: "US Dollar", symbol: "$", country: "United States", locale: "en-US", decimalDigits: 2 },
  { code: "GBP", name: "British Pound", symbol: "£", country: "United Kingdom", locale: "en-GB", decimalDigits: 2 },
  { code: "EUR", name: "Euro", symbol: "€", country: "European Union", locale: "en-IE", decimalDigits: 2 },
];

export function getCurrencyConfig(): CurrencyConfig {
  const code = typeof localStorage !== 'undefined' ? localStorage.getItem("finlens_currency") || "INR" : "INR";
  return CURRENCIES.find(c => c.code === code) || CURRENCIES[0];
}
