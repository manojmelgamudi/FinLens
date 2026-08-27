import React from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant = "primary" | "secondary" | "destructive" | "ghost";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  className?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = "primary",
      isLoading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      className = "",
      disabled,
      ...props
    },
    ref
  ) => {
    let baseStyles =
      "flex items-center justify-center space-x-2 rounded-2xl transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none";

    let variantStyles = "";
    switch (variant) {
      case "primary":
        variantStyles =
          "bg-brand-gradient text-black font-bold border-0 shadow-sm hover:opacity-90";
        break;
      case "secondary":
        variantStyles =
          "bg-surface dark:bg-[#161E30]/75 border border-border dark:border-white/10 text-text-primary font-semibold hover:bg-black/5 dark:hover:bg-white/5";
        break;
      case "destructive":
        variantStyles =
          "bg-danger text-white font-bold border-0 shadow-sm hover:opacity-90";
        break;
      case "ghost":
        variantStyles =
          "bg-transparent text-text-secondary font-semibold hover:bg-black/5 dark:hover:bg-white/5 hover:text-text-primary";
        break;
    }

    const widthStyle = fullWidth ? "w-full" : "";
    
    // Default standard padding, but allow className to override it
    // Often in FinLens padding is px-5 py-2.5 or py-4 for full-width.
    const paddingStyle = className.includes("p-") || className.includes("px-") || className.includes("py-") ? "" : fullWidth ? "py-4" : "px-5 py-2.5";

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`${baseStyles} ${variantStyles} ${widthStyle} ${paddingStyle} ${className}`}
        {...props}
      >
        {isLoading && <Loader2 size={18} className="animate-spin mr-1" />}
        {!isLoading && leftIcon && leftIcon}
        <span>{children}</span>
        {!isLoading && rightIcon && rightIcon}
      </button>
    );
  }
);
Button.displayName = "Button";
