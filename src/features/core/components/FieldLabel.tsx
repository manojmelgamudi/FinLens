import React from 'react';

interface FieldLabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
  children?: React.ReactNode;
  className?: string;
}

export function FieldLabel({ required, children, className = '', ...props }: FieldLabelProps) {
  // Use the most common styling as default, but allow className override.
  const baseClasses = className || "block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1";
  
  return (
    <label className={baseClasses} {...props}>
      {children}
      {required && <span className="text-text-primary ml-1">*</span>}
    </label>
  );
}
