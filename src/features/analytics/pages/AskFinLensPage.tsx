import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Sparkles, Send, Loader2 } from "lucide-react";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { useAnalyticsEngine } from "../utils/useAnalyticsEngine";
import { AnalyticsPeriod } from "../utils/periodUtils";
import { AskFinLensResponse, askFinLensApi, AiServiceError } from "../../ai/services/askFinLensService";
import { resolveDeterministicAnswer, resolveRequiredDomains } from "../utils/aiIntentResolver";
import { buildAiContext } from "../utils/buildAiContext";
import { generateFallbackResponse } from "../utils/aiFallbackGenerator";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content?: string;
  structured?: AskFinLensResponse;
  isError?: boolean;
}

export function AskFinLensPage() {
  const navigate = useNavigate();
  const [period] = useState<AnalyticsPeriod>(() => {
    return (sessionStorage.getItem("analytics_period") as AnalyticsPeriod) || "This Month";
  });
  
  const analytics = useAnalyticsEngine(period);
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleAction = (action: NonNullable<AskFinLensResponse["suggestedAction"]>) => {
    switch (action.type) {
      case "OPEN_SPENDING":
      case "OPEN_CATEGORY":
      case "OPEN_MERCHANT":
      case "OPEN_TIMELINE":
        navigate("/transactions");
        break;
      case "OPEN_CASH_FLOW":
        navigate("/transactions", { state: { filterType: "Income" } });
        break;
      case "OPEN_UPCOMING":
      case "OPEN_RECURRING":
        navigate("/recurring");
        break;
      case "OPEN_BUDGET":
        navigate("/budgets");
        break;
      case "OPEN_PERSON":
        navigate("/people");
        break;
      case "OPEN_INVESTMENT":
      case "OPEN_WEALTH":
        navigate("/analytics/net-worth");
        break;
      default:
        console.warn("Unknown AI action", action);
    }
  };

  const submitQuestion = async (text: string) => {
    if (!text.trim() || isLoading) return;
    
    const userMsg: ChatMessage = { id: Date.now().toString(), role: "user", content: text };
    setMessages(prev => [...prev, userMsg]);
    setQuery("");
    setIsLoading(true);

    try {
      // 1. Try local deterministic resolution first
      const localAnswer = resolveDeterministicAnswer(text, analytics);
      if (localAnswer) {
        setMessages(prev => [...prev, { id: Date.now().toString(), role: "assistant", structured: localAnswer }]);
        setIsLoading(false);
        return;
      }

      // 2. Build verified AI context
      const domains = resolveRequiredDomains(text);
      const context = await buildAiContext(analytics, domains, text);

      // 3. Call Gemini
      try {
        const response = await askFinLensApi(text, context);
        setMessages(prev => [...prev, { id: Date.now().toString(), role: "assistant", structured: response }]);
      } catch (aiError: any) {
        console.warn("AI Service unavailable, using fallback context.", aiError);
        const fallbackResponse = generateFallbackResponse(context, text);
        
        let errorMessage = "Ask FinLens couldn't generate an explanation right now.";
        if (aiError instanceof AiServiceError) {
          errorMessage = aiError.message;
        } else if (aiError?.status === 401 || aiError?.status === 403) {
          errorMessage = "Configuration Error: Invalid OpenRouter API key.";
        } else if (aiError?.status === 429) {
          errorMessage = "Rate limit exceeded. Please wait a moment.";
        } else if (!navigator.onLine) {
          errorMessage = "You are currently offline. Showing local calculations.";
        }

        setMessages(prev => [...prev, { 
          id: Date.now().toString(), 
          role: "assistant", 
          structured: fallbackResponse,
          content: errorMessage,
          isError: true 
        }]);
      }
    } catch (error) {
      console.error("Critical error in ask flow:", error);
      setMessages(prev => [...prev, { 
        id: Date.now().toString(), 
        role: "assistant", 
        content: "An unexpected error occurred while processing your request.",
        isError: true
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSuggestionClick = (text: string) => {
    submitQuestion(text);
  };

  const header = (
 <header className="px-5 pb-4 pt-safe-top-32 glass-header sticky top-0 z-20 flex items-center space-x-3">
      <button
        onClick={() => navigate(-1)}
        className="p-2 -ml-2 rounded-full hover:bg-surface text-text-secondary transition-colors"
      >
        <ChevronLeft size={24} />
      </button>
      <div>
        <h1 className="text-[20px] font-bold text-text-primary flex items-center">
          Ask FinLens <Sparkles size={16} className="ml-2 text-primary" />
        </h1>
        <span className="text-[12px] text-text-secondary font-medium">Using {period} data</span>
      </div>
    </header>
  );

  return (
    <AppLayout header={header} className="flex flex-col absolute inset-0 w-full min-h-0 bg-background">
      <div className="flex-1 overflow-y-auto px-5 py-6 space-y-6">
        
        {messages.length === 0 && (
          <div className="space-y-6 pt-10">
            <div className="text-center space-y-2">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Sparkles size={32} className="text-primary" />
              </div>
              <h2 className="text-[22px] font-bold text-text-primary">Ask about your finances</h2>
              <p className="text-[14px] text-text-secondary px-6">
                I can explain changes in your spending, cash flow, and wealth based on your verified FinLens records.
              </p>
            </div>

            <div className="space-y-3 pt-6">
              <h3 className="text-[13px] font-semibold text-text-secondary uppercase tracking-wider pl-1">Suggested</h3>
              {[
                "Why did I spend more this month?",
                "What payments are coming next?",
                "Where is my money going?",
                "Summarize my finances"
              ].map(s => (
                <button 
                  key={s}
                  onClick={() => handleSuggestionClick(s)}
                  className="w-full text-left bg-surface rounded-2xl p-4 border border-border text-[14px] font-medium text-text-primary active:scale-[0.98] transition-transform hover:bg-surface/80"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map(msg => (
          <div key={msg.id} className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}>
            {msg.role === "user" ? (
              <div className="bg-text-primary text-background px-4 py-3 rounded-2xl rounded-tr-sm max-w-[85%] text-[15px]">
                {msg.content}
              </div>
            ) : (
              <div className="w-full space-y-4">
                {msg.isError && msg.content && (
                  <div className="bg-red-50 dark:bg-red-500/15 text-red-600 px-4 py-3 rounded-2xl text-[14px] font-medium border border-red-100">
                    {msg.content}
                  </div>
                )}
                
                {msg.structured ? (
                  <div className="bg-surface rounded-3xl p-5 border border-border shadow-sm space-y-4">
                    <p className="text-[15px] font-medium text-text-primary leading-relaxed">
                      {msg.structured.summary}
                    </p>
                    
                    {msg.structured.points && msg.structured.points.length > 0 && (
                      <div className="space-y-4">
                        {msg.structured.points.map((pt, i) => (
                          <div key={i} className="flex flex-col space-y-1 bg-background p-4 rounded-xl border border-border shadow-sm">
                            <span className="text-[13px] font-bold text-text-secondary uppercase tracking-wider">{pt.label}</span>
                            <span className="text-[15px] font-medium text-text-primary leading-relaxed">{pt.explanation}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {msg.structured.suggestedAction && (
                      <button 
                        onClick={() => handleAction(msg.structured!.suggestedAction!)}
                        className="mt-4 w-full py-3 bg-primary/10 text-primary rounded-xl font-bold text-[14px] active:scale-[0.98] transition-transform"
                      >
                        Explore Data
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="bg-surface px-4 py-3 rounded-2xl rounded-tl-sm text-[15px] text-text-primary border border-border">
                    {msg.content}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        
        {isLoading && (
          <div className="flex items-center space-x-2 text-text-secondary text-[14px] font-medium pt-2 pl-2">
            <Loader2 size={16} className="animate-spin text-primary" />
            <span>Analyzing your FinLens data...</span>
          </div>
        )}
        
        <div ref={messagesEndRef} className="h-4" />
      </div>

      <div className="p-4 bg-background border-t border-border pb-4">
        <form 
          onSubmit={e => { e.preventDefault(); submitQuestion(query); }}
          className="relative flex items-center"
        >
          <input 
            type="text" 
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Ask a question..."
            className="w-full bg-surface border border-border rounded-full pl-5 pr-12 py-3.5 text-[15px] text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-primary/20"
            disabled={isLoading}
          />
          <button 
            type="submit"
            disabled={!query.trim() || isLoading}
            className="absolute right-2 p-2 rounded-full bg-primary text-white disabled:opacity-50 disabled:bg-surface disabled:text-text-tertiary transition-colors"
          >
            <Send size={18} className="ml-0.5" />
          </button>
        </form>
      </div>
    </AppLayout>
  );
}
