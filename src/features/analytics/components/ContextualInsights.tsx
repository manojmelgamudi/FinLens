import React from "react";
import { Insight } from "../utils/insightRules";
import { AlertCircle, CheckCircle, Info, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface ContextualInsightsProps {
  insights: Insight[];
  categories: Array<Insight['category']>;
  title?: string;
  limit?: number;
}

export function ContextualInsights({ insights, categories, title = "Insights", limit = 3 }: ContextualInsightsProps) {
  const navigate = useNavigate();
  
  const filteredInsights = insights.filter(i => categories.includes(i.category)).slice(0, limit);

  if (filteredInsights.length === 0) return null;

  return (
    <section className="space-y-3">
      <h3 className="text-[15px] font-semibold text-text-primary px-1">{title}</h3>
      {filteredInsights.map((insight, idx) => (
        <button 
          key={`${insight.id || "insight"}-${idx}`} 
          onClick={() => insight.action && navigate(insight.action)}
          className="w-full text-left bg-surface rounded-2xl p-4 border border-border shadow-sm flex items-center active:scale-[0.98] transition-transform"
        >
          <div className="flex-1 flex items-start space-x-3">
            <div className="mt-0.5 flex-shrink-0">
              {insight.type === 'positive' && <CheckCircle className="text-success" size={18} />}
              {insight.type === 'negative' && <AlertCircle className="text-danger" size={18} />}
              {insight.type === 'warning' && <AlertCircle className="text-warning" size={18} />}
              {insight.type === 'neutral' && <Info className="text-primary" size={18} />}
            </div>
            <div className="pr-2">
              <h4 className="text-[14px] font-bold text-text-primary">{insight.title}</h4>
              <p className="text-[13px] text-text-secondary mt-0.5 leading-relaxed">{insight.description}</p>
            </div>
          </div>
          <ChevronRight size={18} className="text-text-tertiary flex-shrink-0" />
        </button>
      ))}
    </section>
  );
}
