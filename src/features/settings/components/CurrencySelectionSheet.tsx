import React, { useState } from "react";
import { Check, Search, X } from "lucide-react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { CURRENCIES, type CurrencyConfig } from "@/src/features/core/utils/CurrencyRegistry";
import { useCurrencySettings } from "@/src/features/core/context/CurrencyContext";
import { motion } from "motion/react";

import { useToast } from "@/src/features/core/context/ToastContext";

interface CurrencySelectionSheetProps {
  onClose: () => void;
}

export function CurrencySelectionSheet({ onClose }: CurrencySelectionSheetProps) {
  const { currencyCode, setCurrency } = useCurrencySettings();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCurrencies = CURRENCIES.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.country.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.symbol.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelect = (code: string) => {
    setCurrency(code);
    toast(`Currency changed to ${code}`, "success");
    onClose();
  };

  const customHeader = (
    <div className="px-5 pt-5 pb-3">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-text-primary">Currency</h2>
      </div>

      <div className="relative">
        <Search
          size={18}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary"
        />
        <input
          type="text"
          placeholder="Search currency, code or country..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-surface border border-border rounded-xl pl-10 pr-4 py-3 text-[15px] text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all"
        />
      </div>
    </div>
  );

  return (
    <SafeSheetLayout customHeader={customHeader} onClose={onClose}>
      <div className="px-5 pb-safe-bottom pt-2 space-y-2 max-h-[60vh] overflow-y-auto">
        {filteredCurrencies.length > 0 ? (
          filteredCurrencies.map((currency) => {
            const isSelected = currency.code === currencyCode;
            return (
              <motion.button
                key={currency.code}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleSelect(currency.code)}
                className={`w-full flex items-center justify-between p-4 rounded-xl transition-colors border text-left
                  ${
                    isSelected
                      ? "bg-primary/10 border-primary/20"
                      : "bg-surface border-border hover:bg-surface/80"
                  }`}
              >
                <div className="flex flex-col">
                  <span className="text-[15px] font-bold text-text-primary mb-0.5">
                    {currency.country}
                  </span>
                  <span className="text-[13px] text-text-secondary">
                    {currency.name}
                  </span>
                  <span className="text-[13px] font-medium text-text-tertiary mt-1">
                    {currency.symbol} {currency.code}
                  </span>
                </div>
                {isSelected && (
                  <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center shrink-0 shadow-md">
                    <Check size={14} strokeWidth={3} className="text-white" />
                  </div>
                )}
              </motion.button>
            );
          })
        ) : (
          <div className="py-10 text-center">
            <p className="text-text-secondary text-[15px]">
              No currencies found matching "{searchQuery}"
            </p>
          </div>
        )}
      </div>
    </SafeSheetLayout>
  );
}
