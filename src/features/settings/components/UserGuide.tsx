import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  ChevronLeft, ChevronRight, BookOpen, Home, History, 
  Wallet, Users, Repeat, Target, Sparkles, MessageSquare, 
  Bell, Database, Settings, HelpCircle 
} from "lucide-react";
import { isNativeApp } from "@/src/native/platform";

const GUIDE_SECTIONS = [
  {
    id: "getting-started",
    title: "1. Getting Started",
    icon: BookOpen,
    content: "Start using FinLens by adding your name and recording your first expense or income transaction directly—no bank account setup required."
  },
  {
    id: "home",
    title: "2. Home & Cash Flow",
    icon: Home,
    content: "The Home page shows your This Month Cash Flow (monthly income minus expenses and paid recurring bills), upcoming payments, receivables from People, and Simple Investments."
  },
  {
    id: "transactions",
    title: "3. Transactions",
    icon: History,
    content: "Use Expense for money you spend and Income for money you receive in a unified timeline. Transactions directly feed your Cash Flow and Budgets."
  },
  {
    id: "cash-flow-analytics",
    title: "4. Monthly Cash Flow",
    icon: Wallet,
    content: "Monthly Cash Flow shows only the income, expenses, recurring payments, and transactions recorded for the selected month—completely separate from Analytics."
  },
  {
    id: "people-groups",
    title: "5. People, Debts & Groups",
    icon: Users,
    content: "People and Debts are independent ledgers for money lent, borrowed, loans, EMIs, and repayments without altering your daily Expense/Income feed. Groups lets you split shared expenses and track settlements with friends."
  },
  {
    id: "payments-emis",
    title: "6. Recurring & Scheduled Bills",
    icon: Repeat,
    content: "Track monthly recurring bills with first due dates, payment deadlines, pause/resume/stop controls, and occurrence-level tracking. Marking a recurring item paid records the payment directly into Cash Flow and Budgets."
  },
  {
    id: "savings-budgets",
    title: "7. Savings, Budgets & Investments",
    icon: Target,
    content: "Savings Goals track contributions toward targets with dynamic monthly guidance. Budgets track spending against limits using Expense transactions and paid Recurring bills. Investments provides a clean, independent record of your investment entries."
  },
  {
    id: "ai-import",
    title: "8. Import Transactions",
    icon: Sparkles,
    content: "Import Transactions helps turn supported financial information into FinLens data. You can import information from screenshots, PDFs, spreadsheets, or text. Always review the extracted information before saving it."
  },
  {
    id: "ask-finlens",
    title: "9. Ask FinLens",
    icon: MessageSquare,
    content: "Ask FinLens lets you ask questions about your FinLens data in normal language. Examples:\n\n• \"How much did I spend this month?\"\n• \"What payments are coming up?\""
  },
  {
    id: "notifications",
    title: "10. Notifications",
    icon: Bell,
    content: "FinLens can remind you about upcoming payments. Notifications depend on your device and notification permissions."
  },
  {
    id: "backup-restore",
    title: "11. Backup & Restore",
    icon: Database,
    content: "Export creates a backup of your FinLens data. Import restores your data from a backup file. Keep your backup file somewhere safe."
  },
  {
    id: "settings",
    title: "12. Settings",
    icon: Settings,
    content: "Settings lets you manage your FinLens preferences, display name, categories, notifications, and backup/restore options."
  },
  {
    id: "shortcuts",
    title: "13. Shortcuts & Siri (iOS)",
    icon: Sparkles,
    content: "FinLens integrates with Apple Shortcuts and Siri on iOS:\n\n• **Siri Commands:** Ask Siri \"Log an expense with FinLens\", \"Check this month's spending\", or \"Check upcoming payments\".\n• **iPhone Back Tap:** Double-tap the back of your iPhone to log transactions using natural language (e.g. \"Spent 250 on lunch\").\n• **SMS Automations:** Automatically parse bank & UPI SMS debits and credits on-device with duplicate protection."
  },
  {
    id: "faq",
    title: "FAQ",
    icon: HelpCircle,
    content: "**Do I need a Google account?**\nNo, FinLens stores your data locally on your device by default, so you can use it without signing in.\n\n**How is This Month Cash Flow calculated?**\nThis Month Cash Flow is your monthly Income minus Expenses and paid Recurring payments.\n\n**Do People, Debts, Savings Goals, or Investments create Expenses automatically?**\nNo. Each of those modules stays independent with its own records and balances.\n\n**How do I back up my data?**\nUse Export in Settings -> Manage Data and keep the exported file safe.\n\n**Why didn't an upcoming payment reduce my Cash Flow?**\nScheduled recurring payments are projected only until you actually mark them paid."
  }
];

export function UserGuide({ onClose }: { onClose: () => void }) {
  const [selectedSection, setSelectedSection] = useState<typeof GUIDE_SECTIONS[0] | null>(null);
  const visibleSections = isNativeApp()
    ? GUIDE_SECTIONS
    : GUIDE_SECTIONS.filter((s) => s.id !== "shortcuts");

  return (
    <motion.div
      key="finlens-user-guide"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="absolute inset-0 z-50 bg-background flex flex-col h-full min-h-0 overflow-hidden"
    >
      <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
        <div className="px-6 pt-safe-top-8 pb-6 flex items-center justify-between">
          <div className="flex items-center">
            <button
              onClick={() => {
                if (selectedSection) setSelectedSection(null);
                else onClose();
              }}
              className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
            >
              <ChevronLeft size={24} />
            </button>
            <h1 className="text-[28px] font-bold text-white tracking-wide">
              {selectedSection ? "Guide Section" : "FinLens Guide"}
            </h1>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 pt-6 pb-32 bg-background">
        <AnimatePresence mode="wait">
          {!selectedSection ? (
            <motion.div
              key="list"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-[18px] font-bold text-text-primary tracking-tight">Everything you need to manage your money clearly.</h2>
                <p className="text-[14px] text-text-secondary font-medium mt-1 mb-6">Select a topic below to learn more.</p>
                
                <div className="bg-surface rounded-[24px] border border-border shadow-sm overflow-hidden flex flex-col">
                  {visibleSections.map((section, idx) => (
                    <button
                      key={section.id}
                      onClick={() => setSelectedSection(section)}
                      className={`flex items-center justify-between p-4 text-left hover:bg-black/5 transition-colors ${idx !== visibleSections.length - 1 ? 'border-b border-border/50' : ''}`}
                    >
                      <div className="flex items-center space-x-4">
                        <div className="w-10 h-10 bg-primary/5 rounded-full flex items-center justify-center text-primary flex-shrink-0">
                          <section.icon size={20} />
                        </div>
                        <span className="text-[16px] font-bold text-text-primary">{section.title}</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="detail"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <div className="bg-surface rounded-[28px] border border-border p-6 shadow-sm">
                <div className="flex items-center space-x-4 mb-6">
                  <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary flex-shrink-0">
                    <selectedSection.icon size={24} />
                  </div>
                  <h2 className="text-[20px] font-bold text-text-primary">{selectedSection.title}</h2>
                </div>
                
                <div className="space-y-4">
                  {selectedSection.content.split('\n\n').map((paragraph, idx) => (
                    <p key={idx} className="text-[15px] leading-relaxed text-text-secondary font-medium">
                      {paragraph.startsWith('**') ? (
                        <>
                          <strong className="text-text-primary">{paragraph.replace(/\*\*/g, '').split('\n')[0]}</strong>
                          <br />
                          {paragraph.split('\n').slice(1).join('\n')}
                        </>
                      ) : (
                        paragraph
                      )}
                    </p>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </motion.div>
  );
}
