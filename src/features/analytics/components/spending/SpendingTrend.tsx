import React from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, Tooltip } from "recharts";
import { formatCurrency } from "@/src/features/core/utils/utils";

interface SpendingTrendProps {
  trendData: { label: string; amount: number; date: Date }[];
}

export function SpendingTrend({ trendData }: SpendingTrendProps) {
  if (trendData.length === 0) return null;

  return (
    <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">Spending Trend</h3>
      <div className="h-[180px] -ml-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={trendData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="colorSpendTrend" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2}/>
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <XAxis 
              dataKey="label" 
              axisLine={false} 
              tickLine={false} 
              tick={{ fontSize: 11, fill: '#9ca3af' }} 
              dy={10} 
              minTickGap={20}
            />
            <Tooltip 
              contentStyle={{ backgroundColor: 'var(--color-surface)', borderRadius: '12px', border: '1px solid var(--color-border)', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', padding: '8px 12px' }}
              itemStyle={{ color: 'var(--color-text-primary)', fontWeight: 'bold', fontSize: '13px' }}
              labelStyle={{ color: 'var(--color-text-secondary)', marginBottom: '4px', fontSize: '11px', fontWeight: '500' }}
              formatter={(value: number) => formatCurrency(value)}
            />
            <Area 
              type="monotone" 
              dataKey="amount" 
              name="Spent"
              stroke="#ef4444" 
              strokeWidth={2}
              fillOpacity={1} 
              fill="url(#colorSpendTrend)" 
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
