import React from 'react';

export function SparkleSearchIcon({ size = 24, className = '', ...props }: React.SVGProps<SVGSVGElement> & { size?: number | string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/* Circle with Gap */}
      <path d="M 13.07 3.28 A 8 8 0 1 0 18.72 8.93" />
      
      {/* Handle */}
      <path d="m21 21-4.3-4.3" />
      
      {/* Single Large Spark */}
      <path d="M 16.5 1 Q 16.5 5.5 21 5.5 Q 16.5 5.5 16.5 10 Q 16.5 5.5 12 5.5 Q 16.5 5.5 16.5 1 Z" fill="currentColor" stroke="none" />
    </svg>
  );
}
