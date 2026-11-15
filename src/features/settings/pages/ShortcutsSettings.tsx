import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { 
  ChevronLeft, Sparkles, Smartphone, MessageSquare, ShieldCheck, 
  ArrowRight, CheckCircle2, Copy, Play, ArrowDownLeft, ArrowUpRight,
  TrendingDown, Calendar, Users, HelpCircle
} from "lucide-react";
import { FinancialMessageParser } from "@/src/features/import/utils/parsers/FinancialMessageParser";
import { useCurrencySettings } from "@/src/features/core/context/CurrencyContext";

export function ShortcutsSettings() {
  const navigate = useNavigate();
  const { currencyConfig } = useCurrencySettings();
  const [activeTab, setActiveTab] = useState<"shortcuts" | "backtap" | "sms" | "tester">("shortcuts");
  
  // Interactive parser playground state
  const [testInput, setTestInput] = useState("Rs 450.00 debited from A/c XX1234 on 18-Oct-26 via UPI to SWIGGY Ref 429182749102");
  const [parseResult, setParseResult] = useState<any>(() => FinancialMessageParser.parse(testInput));
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const handleTestParse = (text: string) => {
    setTestInput(text);
    const res = FinancialMessageParser.parse(text);
    setParseResult(res);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  return (
    <div className="flex flex-col absolute inset-0 w-full bg-background overflow-hidden">
      {/* Header */}
      <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
        <div className="px-6 pt-safe-top-8 pb-6 flex items-center justify-between">
          <div className="flex items-center">
            <button
              onClick={() => navigate(-1)}
              className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
            >
              <ChevronLeft size={24} />
            </button>
            <h1 className="text-[26px] font-bold text-white tracking-wide">
              Shortcuts & Siri
            </h1>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-white/20 text-white rounded-full backdrop-blur-sm">
            iOS Native
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto no-scrollbar p-5 pb-32 bg-background space-y-6">
        
        {/* Hero Banner */}
        <div className="p-4 rounded-3xl bg-gradient-to-br from-blue-500/10 via-cyan-500/10 to-emerald-500/10 border border-blue-500/20">
          <div className="flex items-start space-x-3">
            <div className="p-2.5 bg-primary/10 rounded-2xl text-primary shrink-0">
              <Sparkles size={24} />
            </div>
            <div>
              <h2 className="text-[17px] font-bold text-text-primary">
                Apple Shortcuts & Automations
              </h2>
              <p className="text-[13px] text-text-secondary mt-1 leading-relaxed">
                Log expenses hands-free with Siri, double-tap the back of your iPhone for Quick Log, and automatically parse bank SMS without opening the app.
              </p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex bg-surface rounded-2xl p-1 border border-border">
          <button
            onClick={() => setActiveTab("shortcuts")}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              activeTab === "shortcuts"
                ? "bg-primary text-white shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Siri & App
          </button>
          <button
            onClick={() => setActiveTab("backtap")}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              activeTab === "backtap"
                ? "bg-primary text-white shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Back Tap
          </button>
          <button
            onClick={() => setActiveTab("sms")}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              activeTab === "sms"
                ? "bg-primary text-white shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            SMS Auto
          </button>
          <button
            onClick={() => setActiveTab("tester")}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              activeTab === "tester"
                ? "bg-primary text-white shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Test Parser
          </button>
        </div>

        {/* TAB 1: Built-in App Shortcuts */}
        {activeTab === "shortcuts" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                5 Built-in Siri Shortcuts
              </h3>
              <span className="text-[11px] font-semibold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                Zero Setup Needed
              </span>
            </div>

            <p className="text-xs text-text-secondary leading-relaxed">
              These shortcuts are automatically discovered by iOS. You can use them directly in the Apple <strong>Shortcuts</strong> app or trigger them with <strong>Siri</strong>.
            </p>

            <div className="space-y-3">
              {/* Shortcut 1 */}
              <div className="p-4 rounded-2xl bg-surface border border-border flex items-start space-x-3.5">
                <div className="p-2.5 rounded-xl bg-red-500/10 text-red-500 shrink-0">
                  <TrendingDown size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-text-primary">Log Expense</span>
                    <span className="text-[10px] bg-border px-2 py-0.5 rounded-md text-text-secondary font-mono">AppIntent</span>
                  </div>
                  <p className="text-xs text-primary font-medium mt-1">
                    "Hey Siri, log an expense with FinLens"
                  </p>
                  <p className="text-[11px] text-text-secondary mt-1">
                    Accepts amount, category, merchant, and note. Directly updates your records.
                  </p>
                </div>
              </div>

              {/* Shortcut 2 */}
              <div className="p-4 rounded-2xl bg-surface border border-border flex items-start space-x-3.5">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500 shrink-0">
                  <ArrowDownLeft size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-text-primary">Log Income</span>
                    <span className="text-[10px] bg-border px-2 py-0.5 rounded-md text-text-secondary font-mono">AppIntent</span>
                  </div>
                  <p className="text-xs text-primary font-medium mt-1">
                    "Hey Siri, log income with FinLens"
                  </p>
                  <p className="text-[11px] text-text-secondary mt-1">
                    Accepts amount, category, source, and note to log incoming money.
                  </p>
                </div>
              </div>

              {/* Shortcut 3 */}
              <div className="p-4 rounded-2xl bg-surface border border-border flex items-start space-x-3.5">
                <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-500 shrink-0">
                  <ArrowUpRight size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-text-primary">This Month's Spending</span>
                    <span className="text-[10px] bg-border px-2 py-0.5 rounded-md text-text-secondary font-mono">Query</span>
                  </div>
                  <p className="text-xs text-primary font-medium mt-1">
                    "Hey Siri, check this month's spending with FinLens"
                  </p>
                  <p className="text-[11px] text-text-secondary mt-1">
                    Siri answers with your total spent and expense count for the current month.
                  </p>
                </div>
              </div>

              {/* Shortcut 4 */}
              <div className="p-4 rounded-2xl bg-surface border border-border flex items-start space-x-3.5">
                <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500 shrink-0">
                  <Calendar size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-text-primary">Upcoming Payments</span>
                    <span className="text-[10px] bg-border px-2 py-0.5 rounded-md text-text-secondary font-mono">Query</span>
                  </div>
                  <p className="text-xs text-primary font-medium mt-1">
                    "Hey Siri, check upcoming payments with FinLens"
                  </p>
                  <p className="text-[11px] text-text-secondary mt-1">
                    Summarizes your next scheduled bill and remaining payments for the cycle.
                  </p>
                </div>
              </div>

              {/* Shortcut 5 */}
              <div className="p-4 rounded-2xl bg-surface border border-border flex items-start space-x-3.5">
                <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-500 shrink-0">
                  <Users size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-text-primary">Outstanding Money</span>
                    <span className="text-[10px] bg-border px-2 py-0.5 rounded-md text-text-secondary font-mono">Query</span>
                  </div>
                  <p className="text-xs text-primary font-medium mt-1">
                    "Hey Siri, check outstanding money with FinLens"
                  </p>
                  <p className="text-[11px] text-text-secondary mt-1">
                    Tells you total money you're owed versus money you owe to others.
                  </p>
                </div>
              </div>
            </div>

            {/* Privacy Note */}
            <div className="p-3.5 rounded-2xl bg-surface border border-border flex items-center space-x-3">
              <ShieldCheck size={20} className="text-emerald-500 shrink-0" />
              <p className="text-xs text-text-secondary">
                <strong>App Lock Protected:</strong> If Face ID / PIN lock is enabled in FinLens, Siri will never speak your balances aloud until you unlock the app.
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: iPhone Back Tap */}
        {activeTab === "backtap" && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
              Double-Tap Back of iPhone
            </h3>

            <div className="p-4 rounded-2xl bg-surface border border-border space-y-3">
              <div className="flex items-center space-x-3 text-primary">
                <Smartphone size={22} />
                <span className="font-bold text-sm">Quick Log Setup Guide</span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                You can tap the back of your iPhone twice to instantly log any expense using natural voice or text!
              </p>

              <div className="space-y-2.5 pt-2 border-t border-border/60">
                <div className="flex items-start space-x-2 text-xs">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">1</span>
                  <span className="text-text-primary">Open iPhone <strong>Settings</strong> app.</span>
                </div>
                <div className="flex items-start space-x-2 text-xs">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">2</span>
                  <span className="text-text-primary">Go to <strong>Accessibility</strong> &rarr; <strong>Touch</strong>.</span>
                </div>
                <div className="flex items-start space-x-2 text-xs">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">3</span>
                  <span className="text-text-primary">Scroll to the very bottom and tap <strong>Back Tap</strong>.</span>
                </div>
                <div className="flex items-start space-x-2 text-xs">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">4</span>
                  <span className="text-text-primary">Tap <strong>Double Tap</strong> (or Triple Tap).</span>
                </div>
                <div className="flex items-start space-x-2 text-xs">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">5</span>
                  <span className="text-text-primary">Scroll down to the <strong>Shortcuts</strong> section and choose <strong>Quick Log (FinLens)</strong>.</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-surface border border-border space-y-3">
              <span className="font-bold text-xs uppercase tracking-wider text-text-secondary">
                Natural Language Phrases Supported
              </span>
              <div className="space-y-2">
                {[
                  "Spent ₹250 on lunch at Subway",
                  "Coffee 4.50 Starbucks",
                  "Paid 1200 electricity bill",
                  "Got 5000 freelance salary"
                ].map((example, idx) => (
                  <div 
                    key={idx} 
                    onClick={() => {
                      setActiveTab("tester");
                      handleTestParse(example);
                    }}
                    className="p-2.5 rounded-xl bg-background border border-border flex items-center justify-between text-xs cursor-pointer hover:border-primary/50 transition-colors"
                  >
                    <span className="font-mono text-text-primary">"{example}"</span>
                    <span className="text-[11px] text-primary font-semibold flex items-center space-x-1">
                      <span>Test</span>
                      <ArrowRight size={12} />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SMS Transaction Automation */}
        {activeTab === "sms" && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
              Bank & UPI SMS Automation
            </h3>

            <div className="p-4 rounded-2xl bg-surface border border-border space-y-3">
              <div className="flex items-center space-x-3 text-primary">
                <MessageSquare size={22} />
                <span className="font-bold text-sm">Automate SMS Capture</span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                Apple Shortcuts can run in the background whenever a bank SMS arrives. FinLens extracts the amount, merchant, reference ID, and date entirely on your device.
              </p>

              <div className="space-y-2.5 pt-2 border-t border-border/60">
                <div className="flex items-start space-x-2 text-xs">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">1</span>
                  <span className="text-text-primary">Open Apple's <strong>Shortcuts</strong> app.</span>
                </div>
                <div className="flex items-start space-x-2 text-xs">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">2</span>
                  <span className="text-text-primary">Tap the <strong>Automation</strong> tab at the bottom, then tap <strong>+</strong>.</span>
                </div>
                <div className="flex items-start space-x-2 text-xs">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">3</span>
                  <span className="text-text-primary">Select <strong>Message</strong> as the trigger.</span>
                </div>
                <div className="flex items-start space-x-2 text-xs">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">4</span>
                  <span className="text-text-primary">In <em>Message Contains</em>, type: <code className="bg-border px-1.5 py-0.5 rounded text-[11px] font-mono">debited, credited, spent, UPI</code></span>
                </div>
                <div className="flex items-start space-x-2 text-xs">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">5</span>
                  <span className="text-text-primary">Select <strong>Run Immediately</strong> and turn off <em>Notify When Run</em>.</span>
                </div>
                <div className="flex items-start space-x-2 text-xs">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">6</span>
                  <span className="text-text-primary">Add action: <strong>FinLens &rarr; Process Financial Message</strong> with input set to <strong>Shortcut Input</strong>.</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-surface border border-border space-y-2">
              <span className="font-bold text-xs uppercase tracking-wider text-text-secondary">
                Duplicate Protection Guaranteed
              </span>
              <p className="text-xs text-text-secondary leading-relaxed">
                FinLens uses deterministic fingerprinting (combining bank reference numbers, timestamp windows, amount, and account mask). If your bank or network sends duplicate SMS alerts, only one transaction is ever saved.
              </p>
            </div>
          </div>
        )}

        {/* TAB 4: Interactive Parser Tester */}
        {activeTab === "tester" && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
              Deterministic Parser Playground
            </h3>

            <div className="p-4 rounded-2xl bg-surface border border-border space-y-3">
              <label className="text-xs font-bold text-text-primary block">
                Message or Natural Language Text:
              </label>
              <textarea
                value={testInput}
                onChange={(e) => handleTestParse(e.target.value)}
                rows={3}
                className="w-full p-3 rounded-xl bg-background border border-border text-xs font-mono text-text-primary focus:outline-none focus:border-primary transition-colors"
                placeholder="Paste an SMS or type 'Spent 300 on groceries'..."
              />

              {/* Sample Quick Buttons */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={() => handleTestParse("Rs 450.00 debited from A/c XX1234 on 18-Oct-26 via UPI to SWIGGY Ref 429182749102")}
                  className="px-2.5 py-1 text-[11px] rounded-lg bg-background border border-border hover:border-primary transition-colors"
                >
                  Bank UPI SMS
                </button>
                <button
                  onClick={() => handleTestParse("Your a/c 9876 is credited by Rs 25000.00 on 01-Nov-26 by salary transfer")}
                  className="px-2.5 py-1 text-[11px] rounded-lg bg-background border border-border hover:border-primary transition-colors"
                >
                  Salary Credit
                </button>
                <button
                  onClick={() => handleTestParse("Spent $18.50 on lunch at Chipotle")}
                  className="px-2.5 py-1 text-[11px] rounded-lg bg-background border border-border hover:border-primary transition-colors"
                >
                  Natural Language
                </button>
              </div>
            </div>

            {/* Parser Output Card */}
            <div className="p-4 rounded-2xl bg-surface border border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs uppercase tracking-wider text-text-secondary">
                  Parsed Output
                </span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  parseResult?.success ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                }`}>
                  {parseResult?.success ? `Confidence: ${Math.round((parseResult.confidence || 0) * 100)}%` : "Not recognized"}
                </span>
              </div>

              {parseResult?.success ? (
                <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                  <div className="p-2.5 rounded-xl bg-background border border-border">
                    <span className="text-text-secondary block text-[11px]">Type</span>
                    <span className={`font-bold capitalize ${parseResult.type === "income" ? "text-emerald-500" : "text-red-500"}`}>
                      {parseResult.type}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-background border border-border">
                    <span className="text-text-secondary block text-[11px]">Amount</span>
                    <span className="font-bold text-text-primary text-sm">
                      {currencyConfig.symbol}{parseResult.amount}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-background border border-border">
                    <span className="text-text-secondary block text-[11px]">Merchant / Source</span>
                    <span className="font-bold text-text-primary truncate block">
                      {parseResult.merchant || "None"}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-background border border-border">
                    <span className="text-text-secondary block text-[11px]">Category</span>
                    <span className="font-bold text-primary truncate block">
                      {parseResult.category || "Uncategorized"}
                    </span>
                  </div>
                  {parseResult.referenceId && (
                    <div className="col-span-2 p-2.5 rounded-xl bg-background border border-border">
                      <span className="text-text-secondary block text-[11px]">Reference / UTR</span>
                      <span className="font-mono text-[11px] text-text-primary">
                        {parseResult.referenceId}
                      </span>
                    </div>
                  )}
                  {parseResult.accountMask && (
                    <div className="col-span-2 p-2.5 rounded-xl bg-background border border-border">
                      <span className="text-text-secondary block text-[11px]">Account Mask</span>
                      <span className="font-mono text-[11px] text-text-primary">
                        {parseResult.accountMask}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-text-secondary italic">
                  Could not extract financial transaction details from the provided text.
                </p>
              )}
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
