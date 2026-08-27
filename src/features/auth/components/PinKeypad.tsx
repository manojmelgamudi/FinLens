import React from "react";
import { Delete } from "lucide-react";

interface PinKeypadProps {
  onKeyPress: (num: string) => void;
  onDelete: () => void;
  disabled?: boolean;
}

export function PinKeypad({ onKeyPress, onDelete, disabled }: PinKeypadProps) {
  return (
    <div className="grid grid-cols-3 gap-6 max-w-[280px] mx-auto" role="group" aria-label="PIN Keypad">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
        <button
          key={num}
          onClick={() => onKeyPress(num.toString())}
          disabled={disabled}
          aria-label={`Digit ${num}`}
          className="w-16 h-16 rounded-full bg-white/10 dark:bg-black/20 border border-white/20 dark:border-white/10 text-2xl font-semibold flex items-center justify-center text-white dark:text-white hover:bg-white/20 dark:hover:bg-white/10 transition-colors active:scale-95 disabled:opacity-50"
        >
          {num}
        </button>
      ))}
      
      <div className="w-16 h-16 flex items-center justify-center" aria-hidden="true" />
      
      <button
        onClick={() => onKeyPress("0")}
        disabled={disabled}
        aria-label="Digit 0"
        className="w-16 h-16 rounded-full bg-white/10 dark:bg-black/20 border border-white/20 dark:border-white/10 text-2xl font-semibold flex items-center justify-center text-white dark:text-white hover:bg-white/20 dark:hover:bg-white/10 transition-colors active:scale-95 disabled:opacity-50"
      >
        0
      </button>
      
      <button
        onClick={onDelete}
        disabled={disabled}
        aria-label="Delete last digit"
        className="w-16 h-16 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors active:scale-95 disabled:opacity-50"
      >
        <Delete size={28} />
      </button>
    </div>
  );
}
