import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  ChevronLeft,
  User,
  Wallet,
  Folder,
  Landmark,
  CalendarClock,
  CreditCard,
  Sparkles,
  Loader2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { TransactionDetailSheet } from "@/src/features/timeline/components/TransactionDetailSheet";
import { getTransactionStyling } from "@/src/features/timeline/utils/iconMapping";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Transaction } from "@/src/features/core/types/types";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { useGlobalSearch } from "../utils/useGlobalSearch";
import { detectQueryIntent } from "../utils/intentRouter";
import { useAnalyticsEngine } from "@/src/features/analytics/utils/useAnalyticsEngine";
import { askFinLensApi, AiServiceError } from "@/src/features/ai/services/askFinLensService";
import { buildAiContext } from "@/src/features/analytics/utils/buildAiContext";
import { resolveDeterministicAnswer, resolveRequiredDomains } from "@/src/features/analytics/utils/aiIntentResolver";
import { AskFinLensResponse } from "@/src/features/ai/services/askFinLensService";
import { generateFallbackResponse } from "@/src/features/analytics/utils/aiFallbackGenerator";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content?: string;
  structured?: AskFinLensResponse;
  isError?: boolean;
}

import { usePageState } from "@/src/features/core/hooks/usePageState";
import { FEATURES } from "@/src/config/features";
import { FinLensGlobalSearchFeature } from "./FinLensGlobalSearchFeature";

export function AskFinLensFeature() {
  const navigate = useNavigate();
  const [{ query: savedQuery, mode: savedMode, messages: savedMessages }, setPageState] = usePageState({
    query: "",
    mode: "IDLE" as "IDLE" | "SEARCH" | "ASK",
    messages: [] as ChatMessage[],
  });

  const { query, setQuery, results, allPeople } = useGlobalSearch(savedQuery);
  const analytics = useAnalyticsEngine("This Month");
  const displayContext = useTransactionDisplayContext();
  
  const [mode, setModeInternal] = useState<"IDLE" | "SEARCH" | "ASK">(savedMode);
  const [messages, setMessagesInternal] = useState<ChatMessage[]>(savedMessages);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const setMode = (m: "IDLE" | "SEARCH" | "ASK") => {
    setModeInternal(m);
    setPageState({ mode: m });
  };

  const setMessages = (msgs: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => {
    setMessagesInternal((prev) => {
      const next = typeof msgs === "function" ? msgs(prev) : msgs;
      setPageState({ messages: next });
      return next;
    });
  };

  const handleSetQuery = (q: string) => {
    setQuery(q);
    setPageState({ query: q });
  };
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (mode === "ASK") scrollToBottom();
  }, [messages, isLoading, mode]);

  // Update mode based on query
  useEffect(() => {
    if (!query.trim() && messages.length === 0) {
      setMode("IDLE");
    } else if (query.trim() && mode !== "ASK") {
      setMode("SEARCH");
    }
  }, [query, messages.length, mode]);

  const submitQuestion = async (text: string) => {
    if (!text.trim() || isLoading) return;
    
    setMode("ASK");
    const userMsg: ChatMessage = { id: Date.now().toString(), role: "user", content: text };
    setMessages(prev => [...prev, userMsg]);
    setQuery("");
    setIsLoading(true);

    try {
      const localAnswer = resolveDeterministicAnswer(text, analytics);
      if (localAnswer) {
        setMessages(prev => [...prev, { id: Date.now().toString(), role: "assistant", structured: localAnswer }]);
        setIsLoading(false);
        return;
      }

      const domains = resolveRequiredDomains(text);
      const context = await buildAiContext(analytics, domains, text);
      
      try {
        const response = await askFinLensApi(text, context);
        setMessages(prev => [...prev, { id: Date.now().toString(), role: "assistant", structured: response }]);
      } catch (aiError: any) {
        console.warn("AI Service unavailable, using fallback context.", aiError);
        const fallbackResponse = generateFallbackResponse(context, text);
        
        let errorMessage = "FinLens couldn't generate an explanation right now.";
        if (aiError instanceof AiServiceError) {
          errorMessage = aiError.message;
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

  const handleQuerySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    
    const intent = detectQueryIntent(query);
    if (intent === "ASK" || messages.length > 0) {
      submitQuestion(query);
    }
  };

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

  const handleDeleteTx = async (id: string) => {
    const { TransactionEngine } = await import("@/src/features/timeline/utils/transactions");
    await TransactionEngine.delete(id);
    setSelectedTx(null);
  };

  const header = (
    <header className="relative w-full z-20 shadow-sm pt-safe-top-16 pb-6 px-5 flex flex-col space-y-4 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-500 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)] rounded-b-[40px]">
      <div className="relative z-10 flex items-center space-x-3 text-white">
        <button
          onClick={() => navigate(-1)}
          className="p-2 -ml-2 rounded-full hover:bg-surface/10 transition-colors"
        >
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-[20px] font-bold tracking-tight flex items-center">
          Search & Ask FinLens
        </h1>
      </div>
    </header>
  );

  const searchForm = (() => {
    const showActionButton = mode === "ASK" || detectQueryIntent(query) === "ASK" || (Boolean(query.trim()) && mode === "SEARCH");
    return (
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur-md border-t border-border z-30 pb-[calc(env(safe-area-inset-bottom)+16px)]">
        <form onSubmit={handleQuerySubmit} className="relative flex items-center z-10">
          <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary z-10 pointer-events-none" />
          <input
            type="text"
            placeholder="Search or ask FinLens..."
            value={query}
            onChange={(e) => handleSetQuery(e.target.value)}
            className={`w-full pl-11 ${showActionButton ? "pr-[130px]" : "pr-4"} py-3 bg-surface border border-border rounded-full text-[16px] focus:outline-none focus:ring-1 focus:ring-primary transition-all text-text-primary placeholder:text-text-secondary shadow-sm`}
          />
          {showActionButton && (
            <button 
              type={mode === "ASK" || detectQueryIntent(query) === "ASK" ? "submit" : "button"}
              onClick={mode === "ASK" || detectQueryIntent(query) === "ASK" ? undefined : () => submitQuestion(query)}
              className="absolute right-1.5 top-1.5 bottom-1.5 flex items-center justify-center space-x-1.5 px-3 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-xl active:scale-95 transition-transform shadow-sm shrink-0"
            >
              <Sparkles size={14} className="animate-pulse shrink-0" />
              <span className="text-[13px] font-bold tracking-wide whitespace-nowrap">Ask FinLens</span>
            </button>
          )}
        </form>
      </div>
    );
  })();

  const renderIdle = () => (
    <div className="pt-8 pb-32 space-y-8">
      <section>
        <div className="flex items-center space-x-2 mb-4 text-primary">
          <Sparkles size={16} />
          <h3 className="text-[14px] font-bold uppercase tracking-wider">Ask FinLens</h3>
        </div>
        <div className="flex flex-col space-y-3">
          {[
            "How am I doing this month?",
            "Where am I spending the most?",
            "What's due this week?",
            "How much can I save?"
          ].map(suggestion => (
            <button
              key={suggestion}
              onClick={() => submitQuestion(suggestion)}
              className="text-left px-5 py-4 bg-surface border border-border rounded-2xl text-[15px] font-medium text-text-primary active:scale-[0.98] transition-transform flex items-center justify-between group hover:border-primary/30 shadow-sm"
            >
              {suggestion}
              <ChevronLeft size={16} className="text-text-secondary rotate-180 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );

  const renderSearch = () => {
    if (!results) return null;
    
    const isEmpty = Object.values(results).every((arr: any) => arr.length === 0);
    
    if (isEmpty) {
      return (
        <div className="flex flex-col items-center justify-center pt-20 pb-32 text-text-secondary space-y-4">
          <Search size={40} className="opacity-30 text-text-primary" />
          <p className="text-[15px]">No results found</p>
          
          {detectQueryIntent(query) !== "ASK" && query.length > 2 && (
            <button
              onClick={() => submitQuestion(query)}
              className="mt-6 flex items-center space-x-2 px-6 py-3 bg-brand-gradient text-black font-bold rounded-2xl active:scale-95 transition-transform shadow-sm"
            >
              <Sparkles size={18} />
              <span>Ask FinLens about "{query}"</span>
            </button>
          )}
        </div>
      );
    }
    
    return (
      <div className="space-y-6 pt-4 pb-32">
        {results.transactions.length > 0 && (
          <section>
            <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">Transactions</h3>
            <div className="space-y-2">
              {results.transactions.map((tx) => {
                const { colorClass, sign } = getTransactionStyling(tx.type);
                return (
                  <div key={tx.id} onClick={() => {
                    if (tx.personId) navigate(`/person/${tx.personId}`);
                    else setSelectedTx(tx);
                  }} className="bg-surface border border-border p-3 rounded-[20px] flex justify-between items-center cursor-pointer">
                    <div className="flex items-center space-x-3 overflow-hidden">
                      <TransactionDisplayIcon 
                        category={tx.category} 
                        subcategory={tx.note} 
                        transactionType={tx.type} 
                        className="w-10 h-10 rounded-full"
                      />
                      <div className="overflow-hidden">
                        <h4 className="text-[15px] font-bold text-text-primary truncate">
                          {resolveTransactionDisplay(tx, displayContext).primaryLabel}
                        </h4>
                        <p className="text-[12px] text-text-secondary truncate">
                          {resolveTransactionDisplay(tx, displayContext).secondaryLabel || new Date(tx.date).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <span className={`text-[15px] font-bold shrink-0 pl-2 ${colorClass}`}>{sign}{formatCurrency(tx.amount)}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {results.recurring.length > 0 && (
          <section>
            <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">Bills & Subscriptions</h3>
            <div className="space-y-2">
              {results.recurring.map(item => (
                <div key={item.id} onClick={() => navigate("/recurring")} className="bg-surface border border-border p-3 rounded-[20px] flex items-center justify-between cursor-pointer">
                  <div className="flex items-center space-x-3 overflow-hidden">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${item.type === "recurring_income" ? "bg-success-bg text-success" : "bg-brand-gradient/10 text-text-primary"}`}>
                      {item.type === "bill" ? <Folder size={18} /> : item.type === "subscription" ? <CreditCard size={18} /> : <CalendarClock size={18} />}
                    </div>
                    <div className="overflow-hidden">
                      <h4 className="text-[15px] font-bold text-text-primary truncate">{item.name}</h4>
                      <p className="text-[12px] text-text-secondary capitalize">{item.frequency}</p>
                    </div>
                  </div>
                  <span className={`text-[14px] font-bold pl-2 ${item.type === "recurring_income" ? "text-success" : "text-text-primary"}`}>{formatCurrency(item.amount)}</span>
                </div>
              ))}
            </div>
          </section>
        )}
        
        {results.people.length > 0 && (
          <section>
            <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">People</h3>
            <div className="space-y-2">
              {results.people.map(person => (
                <div key={person.id} onClick={() => navigate(`/person/${person.id}`)} className="bg-surface border border-border p-3 rounded-[20px] flex items-center space-x-3 cursor-pointer">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0"><User size={18} /></div>
                  <h4 className="text-[15px] font-bold text-text-primary truncate">{person.name}</h4>
                </div>
              ))}
            </div>
          </section>
        )}
        
        {results.accounts.length > 0 && (
          <section>
            <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">Accounts</h3>
            <div className="space-y-2">
              {results.accounts.map(acc => (
                <div key={acc.id} onClick={() => navigate("/accounts")} className="bg-surface border border-border p-3 rounded-[20px] flex items-center space-x-3 cursor-pointer">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0"><Wallet size={18} /></div>
                  <h4 className="text-[15px] font-bold text-text-primary truncate">{acc.name}</h4>
                </div>
              ))}
            </div>
          </section>
        )}

        {results.categories.length > 0 && (
          <section>
            <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">Categories</h3>
            <div className="flex flex-wrap gap-2">
              {results.categories.map((cat) => (
                <div
                  key={cat.id}
                  onClick={() => navigate("/categories")}
                  className="bg-surface border border-border px-4 py-2 rounded-xl text-[14px] font-bold text-text-primary cursor-pointer"
                >
                  {cat.name}
                </div>
              ))}
            </div>
          </section>
        )}
        
        {results.loans.length > 0 && (
          <section>
            <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">Loans</h3>
            <div className="space-y-2">
              {results.loans.map(loan => (
                <div key={loan.id} onClick={() => navigate("/loans")} className="bg-surface border border-border p-3 rounded-[20px] flex items-center justify-between cursor-pointer">
                  <div className="flex items-center space-x-3 overflow-hidden">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0"><Landmark size={18} /></div>
                    <div className="overflow-hidden">
                      <h4 className="text-[15px] font-bold text-text-primary truncate">{loan.name}</h4>
                      <p className="text-[12px] text-text-secondary capitalize">{loan.template.replace("_", " ")}</p>
                    </div>
                  </div>
                  <span className="text-[14px] font-bold text-text-primary pl-2">{formatCurrency(loan.principalAmount)}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  };

  const renderConversation = () => (
    <div className="space-y-6 pt-4 pb-32">
      {messages.map((msg) => (
        <motion.div
          key={msg.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
        >
          {msg.role === "user" ? (
            <div className="bg-brand-gradient text-black px-5 py-3 rounded-2xl rounded-tr-sm max-w-[85%] font-bold text-[15px] shadow-sm">
              {msg.content}
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-3xl rounded-tl-sm w-full p-5 space-y-4 shadow-sm">
              <div className="flex items-center space-x-2 mb-2">
                <Sparkles size={16} className="text-primary" />
                <span className="text-[12px] font-bold uppercase tracking-wider text-text-secondary">FinLens</span>
              </div>
              
              {msg.isError && msg.content && (
                <div className="bg-red-50 text-red-600 p-3 rounded-xl border border-red-100 text-[14px] font-medium mb-3">
                  {msg.content}
                </div>
              )}
              
              {msg.structured ? (
                <div className="space-y-5">
                  <p className="text-[16px] text-text-primary font-medium leading-relaxed">
                    {msg.structured.summary}
                  </p>
                  
                  {msg.structured.points.length > 0 && (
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
                      className="w-full mt-2 py-3 bg-primary/10 text-primary font-bold rounded-xl text-[14px] active:scale-95 transition-transform"
                    >
                      {msg.structured.suggestedAction.label || "View Details"}
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          )}
        </motion.div>
      ))}

      {isLoading && (
        <div className="flex justify-start">
          <div className="bg-surface border border-border rounded-3xl rounded-tl-sm p-5 flex items-center space-x-3">
            <Loader2 size={18} className="text-primary animate-spin" />
            <span className="text-[14px] text-text-secondary font-medium">FinLens is analyzing...</span>
          </div>
        </div>
      )}
      <div ref={messagesEndRef} />
    </div>
  );

  return (
    <AppLayout header={header} hideBottomNav className="px-5">
      {mode === "IDLE" && renderIdle()}
      {mode === "SEARCH" && renderSearch()}
      {mode === "ASK" && renderConversation()}

      {searchForm}

      <AnimatePresence>
        {selectedTx && (
          <TransactionDetailSheet
            transaction={selectedTx}
            onClose={() => setSelectedTx(null)}
            onEdit={() => {
              setSelectedTx(null);
              navigate(`/edit/${selectedTx.id}`);
            }}
            onDelete={() => selectedTx.id && handleDeleteTx(selectedTx.id)}
          />
        )}
      </AnimatePresence>
    </AppLayout>
  );
}

export function GlobalSearch() {
  if (FEATURES.ASK_FINLENS) {
    return <AskFinLensFeature />;
  }
  return <FinLensGlobalSearchFeature />;
}
