import React from "react";

export function NetWorthTrend() {
  // In Phase 6 MVP, we don't have historical snapshots.
  // We just show a placeholder as requested by the prompt.

  return (
    <section className="bg-surface rounded-3xl p-6 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">Net Worth Trend</h3>
      <div className="h-32 flex items-center justify-center bg-background/50 rounded-2xl border border-border/50">
        <span className="text-[13px] text-text-tertiary">Net worth history will build over time</span>
      </div>
    </section>
  );
}
