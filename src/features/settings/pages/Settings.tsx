import toast from "react-hot-toast";
import React, { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { useTheme } from "@/src/features/core/context/ThemeContext";
import { useCurrencySettings } from "@/src/features/core/context/CurrencyContext";
import { CURRENCIES } from "@/src/features/core/utils/CurrencyRegistry";
import {
  ChevronLeft,
  LogOut,
  User as UserIcon,
  Moon,
  Sun,
  Monitor,
  Download,
  Upload,
  Save,
  Bell,
  Trash2,
  Shield,
  Lock,
  
  Info,
  ChevronRight, IndianRupee,
  Target,
  Wallet,
  Landmark,
  Repeat,
  TrendingUp,
  HelpCircle, FileJson, FileSpreadsheet, X,
  Mail,
  BookOpen,
  Database,
  CheckCircle2,
  MessageSquare,
  CreditCard,
  Archive,
  LayoutGrid,
  PiggyBank,
  FileText,
  Globe,
  Sparkles,
  NotebookPen,
} from "lucide-react";
import { isNativeApp } from "@/src/native/platform";
import { motion, AnimatePresence } from "motion/react";
import { useAppLock } from "@/src/features/auth/context/AppLockContext";
import { useToast } from "@/src/features/core/context/ToastContext";
import { APP_LOGO } from "@/src/features/core/constants/branding";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { PWAInstallPrompt } from "@/src/features/core/components/PWAInstallPrompt";
import { FeedbackSuggestionsForm } from "../components/FeedbackSuggestionsForm";
import { UserGuide } from "../components/UserGuide";
import { GlobalStatementSheet } from "../components/GlobalStatementSheet";
import {
  downloadFinLensBackup,
  downloadFinLensBackupCSV,
  restoreFinLensBackup,
  resetFinLensData,
} from "@/src/features/core/services/backupService";
export function Settings() {
  const { user, signInWithGoogle, signOut, isLoading } = useAuth();
  const localName = localStorage.getItem("preferredLocalName");
  const localAvatar = localStorage.getItem("preferredLocalAvatar");
  const { theme, setTheme } = useTheme();
  /* Mock states for toggles */ const [_pinEnabled, _setPinEnabled] =
    useState(false);
    const backupInputRef = useRef<HTMLInputElement>(null);
    const [showCurrencySheet, setShowCurrencySheet] = useState(false);
    const { currencyConfig, setCurrency } = useCurrencySettings();

  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lowerName = (file.name || "").toLowerCase();
    const hasExtension = lowerName.includes(".");
    const isAllowedExt =
      !hasExtension ||
      lowerName.endsWith(".json") ||
      lowerName.endsWith(".csv") ||
      lowerName.endsWith(".pdf") ||
      lowerName.endsWith(".txt");

    if (!isAllowedExt) {
      toast.error("Please select a valid FinLens backup (.json, .csv, or .pdf) file.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const summary = await restoreFinLensBackup(text);
        
        setShowManageData(false);
        const details = Object.entries(summary.collections)
          .filter(([_, count]) => count > 0)
          .map(([key, count]) => `${key}: ${count}`)
          .join(", ");

        setActionDialog({
          title: "Import Successful",
          message: `Restored ${summary.totalImportedRecords} total items (${details || "No records"}). Preferences restored: ${summary.preferencesRestored.join(", ") || "None"}.`
        });
      } catch (err: any) {
        console.error(err);
        toast.error(err?.message || "Failed to restore backup.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };


  const [showExportOptions, setShowExportOptions] = useState(false);
  const handleExportSelection = async (type: 'json' | 'csv') => {
    try {
      setShowExportOptions(false);
      setShowManageData(false);
      if (type === 'json') {
        const payload = await downloadFinLensBackup();
        setActionDialog({
          title: "Export Successful",
          message: `Complete JSON backup created with ${payload.manifest?.totalRecords || 0} total items.`
        });
      } else if (type === 'csv') {
        await downloadFinLensBackupCSV();
        setActionDialog({
          title: "Export Successful",
          message: `CSV backup exported successfully.`
        });
      }
    } catch (err) {
      console.error(err);
      toast.error(`Failed to export ${type.toUpperCase()} backup.`);
    }
  };

  const handleBackupData = () => {
    setShowExportOptions(true);
  };


  
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const handleResetData = () => {
    setShowConfirmReset(true);
  };
  
  const confirmResetData = async () => {
    try {
      await resetFinLensData();
      setTheme("light");
      setActionDialog({
        title: "Reset Successful",
        message: "All your local financial data and preferences have been permanently cleared."
      });
    } catch (error) {
      console.error(error);
      toast.error("Failed to reset data.");
    }
    setShowConfirmReset(false);
  };
  const [showAbout, setShowAbout] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showManageData, setShowManageData] = useState(false);
  const [showStatementSheet, setShowStatementSheet] = useState(false);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [showUserGuide, setShowUserGuide] = useState(false);
  const [actionDialog, setActionDialog] = useState<{title: string; message: string} | null>(null);
  const handleAbout = () => setShowAbout(true);
  const handleHelp = () => setShowHelp(true);
  return (
    <>
      {" "}
      <AnimatePresence>
        {" "}
        {showHelp && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute inset-0 z-50"
          >
            <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
              <div className="bg-background">
                <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
                  <div className="px-6 pt-safe-top-8 pb-6 flex items-center justify-between">
                    <div className="flex items-center">
                      <button
                        onClick={() => setShowHelp(false)}
                        className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
                      >
                        <ChevronLeft size={24} />
                      </button>
                      <h1 className="text-[28px] font-bold text-white tracking-wide">
                        Help & Support
                      </h1>
                    </div>
                  </div>
                </header>
              </div>

              <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-4 space-y-6 bg-background">
              <section>
                <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1">
                  User Manual
                </h2>
                <div className="bg-surface rounded-[24px] border border-border shadow-sm overflow-hidden">
                  <button 
                    onClick={() => setShowUserGuide(true)} 
                    className="p-5 w-full flex items-center space-x-4 hover:bg-black/5 transition-colors text-left"
                  >
                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary flex-shrink-0">
                      <BookOpen size={20} />
                    </div>
                    <div>
                      <h3 className="text-[16px] font-bold text-text-primary">FinLens Guide</h3>
                      <p className="text-[14px] text-text-secondary mt-1">Everything you need to manage your money clearly.</p>
                    </div>
                  </button>
                </div>
              </section>

              <section>
                <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1">
                  Contact Support
                </h2>
                <div className="bg-surface rounded-[24px] border border-border shadow-sm overflow-hidden">
                  <a href="mailto:support.finlens.info@gmail.com" className="p-5 flex items-center justify-between hover:bg-background/50 transition-colors w-full text-left block">
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-success-bg rounded-full flex items-center justify-center text-success flex-shrink-0">
                        <Mail size={20} />
                      </div>
                      <div>
                        <h3 className="text-[16px] font-bold text-text-primary">Email Us</h3>
                        <p className="text-[14px] text-text-secondary mt-1">support.finlens.info@gmail.com</p>
                      </div>
                    </div>
                    <ChevronRight size={20} className="text-text-secondary" />
                  </a>
                </div>
              </section>


              </main>
            </div>
          </motion.div>
        )}
        
        {/* Native Feedback Form Overlay */}
        {showFeedbackForm && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute inset-0 z-[60]"
          >
            <FeedbackSuggestionsForm onClose={() => setShowFeedbackForm(false)} />
          </motion.div>
        )}

        {/* User Guide Overlay */}
        {showUserGuide && (
          <UserGuide onClose={() => setShowUserGuide(false)} />
        )}

        {showAbout && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute inset-0 z-50"
          >
            <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
              <div className="bg-background">
                <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
                  <div className="px-6 pt-safe-top-8 pb-6 flex items-center justify-between">
                    <div className="flex items-center">
                      <button
                        onClick={() => setShowAbout(false)}
                        className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
                      >
                        <ChevronLeft size={24} />
                      </button>
                      <h1 className="text-[28px] font-bold text-white tracking-wide">
                        About
                      </h1>
                    </div>
                  </div>
                </header>
              </div>

              <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-4 space-y-6 bg-background">
              <div className="flex flex-col items-center w-full max-w-sm mx-auto">
              {" "}
              <img
                src={APP_LOGO}
                alt="FinLens Logo"
                className="w-32 h-32 object-contain mb-6"
              />{" "}
              <h2 className="text-[28px] font-bold text-brand-gradient mb-1">
                FinLens
              </h2>{" "}
              <p className="text-[17px] text-text-secondary font-medium mb-8">
                Finance, Clearly.
              </p>{" "}
              <div className="bg-surface w-full rounded-[24px] border border-border shadow-sm p-6 space-y-4">
                {" "}
                <div className="flex justify-between items-center">
                  {" "}
                  <span className="text-text-secondary font-medium text-[15px]">
                    App Version
                  </span>{" "}
                  <span className="text-text-primary font-bold text-[15px]">
                    3.4.0
                  </span>{" "}
                </div>{" "}
                <div className="flex justify-between items-center">
                  {" "}
                  <span className="text-text-secondary font-medium text-[15px]">
                    Build Number
                  </span>{" "}
                  <span className="text-text-primary font-bold text-[15px]">
                    2026.07
                  </span>{" "}
                </div>{" "}
                <div className="flex justify-between items-center">
                  {" "}
                  <span className="text-text-secondary font-medium text-[15px]">
                    Copyright
                  </span>{" "}
                  <span className="text-text-primary font-bold text-[15px]">
                    &copy; 2026
                  </span>{" "}
                </div>{" "}
                <div className="pt-4 mt-4 border-t border-border/50 text-[14px] text-text-secondary leading-relaxed">
                  {" "}
                  FinLens is a secure, offline-first personal finance manager
                  designed to help you track finances clearly and
                  efficiently.{" "}
                </div>{" "}
              </div>{" "}
            </div>
              </main>
            </div>
          </motion.div>
        )}
        {showManageData && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute inset-0 z-50"
          >
            <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
              <div className="bg-background">
                <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
                  <div className="px-6 pt-safe-top-8 pb-6 flex items-center justify-between">
                    <div className="flex items-center">
                      <button
                        onClick={() => setShowManageData(false)}
                        className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
                      >
                        <ChevronLeft size={24} />
                      </button>
                      <h1 className="text-[28px] font-bold text-white tracking-wide">
                        Manage Data
                      </h1>
                    </div>
                  </div>
                </header>
              </div>

              <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-4 space-y-6 bg-background">
              <section>
                <div className="bg-surface rounded-[24px] border border-border shadow-sm divide-y divide-border/50 overflow-hidden">
                  <button
                    onClick={handleBackupData}
                    className="w-full p-5 flex items-center justify-between hover:bg-background/50 transition-colors"
                  >
                    <div className="flex items-center text-text-primary">
                      <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary mr-4">
                        <Upload size={20} />
                      </div>
                      <span className="text-[17px] font-bold">
                        Export Data
                      </span>
                    </div>
                    <ChevronRight size={20} className="text-text-secondary/50" />
                  </button>

                  <button
                    onClick={() => backupInputRef.current?.click()}
                    className="w-full p-5 flex items-center justify-between hover:bg-background/50 transition-colors"
                  >
                    <div className="flex items-center text-text-primary">
                      <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary mr-4">
                        <Download size={20} />
                      </div>
                      <span className="text-[17px] font-bold">
                        Import Data
                      </span>
                    </div>
                    <ChevronRight size={20} className="text-text-secondary/50" />
                  </button>

                  <Link
                    to="/backup"
                    className="w-full p-5 flex items-center justify-between hover:bg-background/50 transition-colors"
                  >
                    <div className="flex items-center text-text-primary">
                      <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary mr-4">
                        <Save size={20} />
                      </div>
                      <span className="text-[17px] font-bold">
                        Backup Data
                      </span>
                    </div>
                    <ChevronRight size={20} className="text-text-secondary/50" />
                  </Link>
                </div>
                <input
                  type="file"
                  accept="*/*"
                  ref={backupInputRef}
                  onChange={handleRestoreBackup}
                  className="hidden"
                />
              </section>
              </main>
            </div>
          </motion.div>
        )}
        
        {showConfirmReset && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="bg-surface rounded-3xl p-6 max-w-sm w-full shadow-2xl"
            >
              <h3 className="text-xl font-bold text-text-primary mb-3">Reset All Data?</h3>
              <p className="text-text-secondary mb-6 text-[15px]">
                This will permanently delete all your accounts, transactions, and settings. This action cannot be undone. Are you absolutely sure?
              </p>
              <div className="flex space-x-3">
                <button
                  onClick={() => setShowConfirmReset(false)}
                  className="flex-1 py-3 bg-border text-text-primary font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmResetData}
                  className="flex-1 py-3 bg-red-500 text-white font-bold rounded-xl"
                >
                  Yes, Reset
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {actionDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="bg-surface rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center"
            >
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 text-green-600">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-text-primary mb-2">{actionDialog.title}</h3>
              <p className="text-text-secondary mb-6 text-[15px]">
                {actionDialog.message}
              </p>
              <button
                onClick={() => setActionDialog(null)}
                className="w-full py-3 bg-border hover:bg-border text-text-primary font-bold rounded-xl transition-colors"
              >
                Okay
              </button>
            </motion.div>
          </motion.div>
        )}

        {showExportOptions && (
          <motion.div
            key="export-options-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex flex-col justify-end pointer-events-auto"
          >
            <div 
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
              onClick={() => setShowExportOptions(false)}
            />
            <motion.div
              initial={{ y: 30, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 30, opacity: 0, scale: 0.98 }}
              transition={{ type: "spring", damping: 26, stiffness: 300 }}
              className="relative w-[calc(100%-32px)] max-w-md mx-auto mb-[calc(max(20px,calc(env(safe-area-inset-bottom,16px)-4px))+68px+12px)] bg-surface rounded-[28px] overflow-hidden shadow-2xl border border-border/80 dark:border-white/10 z-10"
            >
              <div className="p-5 space-y-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-text-primary">Export Format</h2>
                  <button
                    onClick={() => setShowExportOptions(false)}
                    className="p-1.5 -mr-1 text-text-secondary hover:text-text-primary rounded-full hover:bg-background transition-colors active:scale-95"
                    aria-label="Close"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="space-y-3">
                  <button
                    onClick={() => handleExportSelection('json')}
                    className="w-full flex items-center p-4 bg-background rounded-[20px] border border-border hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors text-left group active:scale-[0.98]"
                  >
                    <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                      <FileJson size={24} />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-text-primary text-[16px]">JSON Format</h3>
                      <p className="text-[13px] text-text-secondary">Complete backup for restoration</p>
                    </div>
                  </button>

                  <button
                    onClick={() => handleExportSelection('csv')}
                    className="w-full flex items-center p-4 bg-background rounded-[20px] border border-border hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors text-left group active:scale-[0.98]"
                  >
                    <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                      <FileSpreadsheet size={24} />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-text-primary text-[16px]">Excel / CSV Spreadsheets</h3>
                      <p className="text-[13px] text-text-secondary">For Excel or Google Sheets</p>
                    </div>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}

        {showCurrencySheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col justify-end"
          >
            <div 
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
              onClick={() => setShowCurrencySheet(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative bg-surface rounded-t-[32px] shadow-2xl pb-safe z-50 max-h-[85vh] flex flex-col"
            >
              <div className="p-6 pb-2 flex justify-between items-center shrink-0">
                <h2 className="text-xl font-bold text-text-primary">Currency</h2>
              </div>
              <div className="p-6 pt-2 pb-[60px] overflow-y-auto no-scrollbar space-y-2">
                {CURRENCIES.map((c) => (
                  <button
                    key={c.code}
                    onClick={() => {
                      setCurrency(c.code);
                      toast.success(`Currency changed to ${c.code}`);
                      setShowCurrencySheet(false);
                    }}
                    className={`w-full flex items-center justify-between p-4 rounded-[20px] border transition-colors text-left ${
                      currencyConfig.code === c.code 
                        ? 'bg-primary/10 border-primary text-primary' 
                        : 'bg-background border-border hover:bg-background/80 text-text-primary'
                    }`}
                  >
                    <div className="flex items-center space-x-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-[18px] ${
                        currencyConfig.code === c.code ? 'bg-primary text-white' : 'bg-surface border border-border'
                      }`}>
                        {c.symbol}
                      </div>
                      <div>
                        <div className="font-bold">{c.name}</div>
                        <div className={`text-[13px] ${currencyConfig.code === c.code ? 'text-primary/80' : 'text-text-secondary'}`}>
                          {c.code}
                        </div>
                      </div>
                    </div>
                    {currencyConfig.code === c.code && (
                      <CheckCircle2 size={24} className="text-primary" />
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}

        <GlobalStatementSheet isOpen={showStatementSheet} onClose={() => setShowStatementSheet(false)} />
      </AnimatePresence>
      <AppLayout hideBottomNav={false} header={null} className="bg-surface p-0 overscroll-y-none">
        <div className="relative w-full min-h-full flex flex-col">
          <div className="absolute top-0 left-0 right-0 h-[380px] bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 z-0 rounded-b-[40px]" />
          
          <div className="relative z-10 pt-safe-top-8 flex flex-col flex-1">
            <div className="flex flex-row items-center mb-8 text-white px-6 w-full max-w-md mx-auto">
              <div className="w-14 h-14 rounded-full border-2 border-white/20 bg-surface/10 flex items-center justify-center overflow-hidden shadow-lg backdrop-blur-sm mr-4 shrink-0">
                {localAvatar ? (
                  <img src={localAvatar} alt="Profile" className="w-full h-full object-cover" />
                ) : user?.photoURL ? (
                  <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <UserIcon size={24} className="text-white" />
                )}
              </div>
              
              <div className="flex-1 min-w-0 flex flex-col justify-center text-left px-2">
                {user ? (
                  <>
                    <span className="text-[18px] font-bold tracking-wide truncate leading-tight text-white">
                      {user.displayName || "User"}
                    </span>
                    <span className="text-[14px] font-medium opacity-90 truncate leading-tight mt-0.5 text-white">
                      {user.email}
                    </span>
                  </>
                ) : localName ? (
                  <>
                    <span className="text-[18px] font-bold tracking-wide truncate leading-tight text-white">
                      {localName}
                    </span>
                    <span className="text-[14px] font-medium opacity-90 truncate leading-tight mt-0.5 text-white">
                      Local Account
                    </span>
                  </>
                ) : (
                  <button
                    onClick={signInWithGoogle}
                    className="w-full bg-surface/20 hover:bg-surface/30 active:scale-95 text-white px-5 py-3 rounded-2xl font-semibold transition-all flex items-center space-x-3 backdrop-blur-md shadow-sm border border-white/30 text-left"
                  >
                    <div className="bg-surface p-1.5 rounded-full flex items-center justify-center shrink-0">
                      <svg className="w-4 h-4" viewBox="0 0 24 24">
                        <path
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          fill="#4285F4"
                        />
                        <path
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          fill="#34A853"
                        />
                        <path
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                          fill="#FBBC05"
                        />
                        <path
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                          fill="#EA4335"
                        />
                      </svg>
                    </div>
                    <span className="truncate text-[15px]">Sign in with Google to Sync</span>
                  </button>
                )}
              </div>
            </div>

            <div className="bg-surface rounded-t-[40px] px-8 pt-8 pb-4 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] flex-1">
              <div className="space-y-8">
                <section>
                  <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">Account</h3>
                  <div className="flex flex-col">
                    <Link to="/profile" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <UserIcon size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Profile</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">Features</h3>
                  <div className="flex flex-col">
                    <Link to="/monthly-cash-flow" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <Landmark size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Monthly Cash Flow</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                    <Link to="/loans" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <CreditCard size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Debts</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                    <Link to="/recurring" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <Repeat size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Recurring Payments</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                    <Link to="/categories" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <LayoutGrid size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Categories</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                    <Link to="/budgets" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <Target size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Budgets</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                    <Link to="/savings" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <PiggyBank size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Savings Goals</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                    <Link to="/investments" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <TrendingUp size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Investments</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                    <Link to="/settings/financial-notes" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <NotebookPen size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Financial Notes</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                    <Link to="/settings/archived-accounts" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <Archive size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Archived Accounts</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">Preferences</h3>
                  
                  <div className="flex flex-col mb-4">
                    <button onClick={() => setShowCurrencySheet(true)} className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <Globe size={20} className="text-text-secondary" />
                        <div className="flex flex-col items-start text-left">
                           <span className="text-[16px] font-bold text-text-primary">Currency</span>
                           <span className="text-[13px] text-text-secondary mt-0.5">{currencyConfig.name} ({currencyConfig.symbol})</span>
                        </div>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </button>
                  </div>

                  <div className="mb-2">
                    <span className="text-[16px] font-bold text-text-primary">Appearance</span>
                  </div>
                  <div className="flex space-x-2 py-2">
                    <button
                      onClick={() => setTheme("light")}
                      className={`flex-1 flex flex-row items-center justify-center space-x-2 py-3 rounded-[20px] transition-all ${theme === "light" ? "bg-border shadow-sm border border-border text-text-primary font-bold" : "text-text-secondary hover:text-text-primary font-medium"}`}
                    >
                      <Sun size={18} />
                      <span className="text-[14px]">Light</span>
                    </button>
                    <button
                      onClick={() => setTheme("dark")}
                      className={`flex-1 flex flex-row items-center justify-center space-x-2 py-3 rounded-[20px] transition-all ${theme === "dark" ? "bg-border shadow-sm border border-border text-text-primary font-bold" : "text-text-secondary hover:text-text-primary font-medium"}`}
                    >
                      <Moon size={18} />
                      <span className="text-[14px]">Dark</span>
                    </button>
                    <button
                      onClick={() => setTheme("system")}
                      className={`flex-1 flex flex-row items-center justify-center space-x-2 py-3 rounded-[20px] transition-all ${theme === "system" ? "bg-border shadow-sm border border-border text-text-primary font-bold" : "text-text-secondary hover:text-text-primary font-medium"}`}
                    >
                      <Monitor size={18} />
                      <span className="text-[14px]">System</span>
                    </button>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">Notifications</h3>
                  <div className="flex flex-col">
                    <Link to="/settings/notifications" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <Bell size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Notifications</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                  </div>
                </section>

                {isNativeApp() && (
                  <section>
                    <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">Automation & Siri</h3>
                    <div className="flex flex-col">
                      <Link to="/settings/shortcuts" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                        <div className="flex items-center space-x-3">
                          <Sparkles size={20} className="text-text-secondary" />
                          <div className="flex flex-col items-start text-left">
                            <span className="text-[16px] font-bold text-text-primary">Shortcuts & Siri</span>
                            <span className="text-[13px] text-text-secondary mt-0.5">Quick Log, Back Tap & SMS Automation</span>
                          </div>
                        </div>
                        <ChevronRight size={18} className="text-text-secondary" />
                      </Link>
                    </div>
                  </section>
                )}

                <section>
                  <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">Security</h3>
                  <div className="flex flex-col">
                    <Link to="/settings/security" className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <Lock size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">App Lock</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </Link>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">Data & Sync</h3>
                  <div className="flex flex-col">
                    <button onClick={() => setShowStatementSheet(true)} className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <FileText size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Statements & Reports</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </button>
                    <button onClick={() => setShowManageData(true)} className="flex items-center justify-between py-4 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <Database size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Manage Data</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </button>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2">About</h3>
                  <div className="flex flex-col">
                    <button onClick={handleHelp} className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <HelpCircle size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Help & Support</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </button>
                    <button onClick={() => setShowFeedbackForm(true)} className="flex items-center justify-between py-4 border-b border-border/60 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <MessageSquare size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">Feedback & Suggestions</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </button>
                    <button onClick={handleAbout} className="flex items-center justify-between py-4 hover:opacity-70 transition-opacity">
                      <div className="flex items-center space-x-3">
                        <Info size={20} className="text-text-secondary" />
                        <span className="text-[16px] font-bold text-text-primary">About FinLens</span>
                      </div>
                      <ChevronRight size={18} className="text-text-secondary" />
                    </button>
                  </div>
                </section>
              </div>
            </div>
          </div>

        </div>
      </AppLayout>
    </>
  );
}
