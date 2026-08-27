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
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$", country: "Canada", locale: "en-CA", decimalDigits: 2 },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", country: "Australia", locale: "en-AU", decimalDigits: 2 },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", country: "Singapore", locale: "en-SG", decimalDigits: 2 },
  { code: "AED", name: "UAE Dirham", symbol: "د.إ", country: "United Arab Emirates", locale: "ar-AE", decimalDigits: 2 },
  { code: "SAR", name: "Saudi Riyal", symbol: "﷼", country: "Saudi Arabia", locale: "ar-SA", decimalDigits: 2 },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", country: "Japan", locale: "ja-JP", decimalDigits: 0 },
  { code: "CNY", name: "Chinese Yuan", symbol: "¥", country: "China", locale: "zh-CN", decimalDigits: 2 },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF", country: "Switzerland", locale: "de-CH", decimalDigits: 2 },
];

export function getCurrencyConfig(): CurrencyConfig {
  const code = typeof localStorage !== 'undefined' ? localStorage.getItem("finlens_currency") || "INR" : "INR";
  return CURRENCIES.find(c => c.code === code) || CURRENCIES[0];
}
