import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronLeft, Check, PieChart, Users, Repeat, Image, FileText, FileSpreadsheet, MessageSquare, Smartphone } from "lucide-react";
import { APP_LOGO } from "@/src/features/core/constants/branding";
import { Button } from "@/src/features/core/components/Button";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { usePWAInstall } from "@/src/features/pwa/hooks/usePWAInstall";

interface OnboardingProps {
  onComplete: () => void;
}

export function Onboarding({ onComplete }: OnboardingProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [localName, setLocalName] = useState("");
  const { user, signInWithGoogle } = useAuth();
  const { isInstalled, isIOS, isIOSSafari, canPrompt, installStatus, promptInstall } = usePWAInstall();
  const [showIOSInstructions, setShowIOSInstructions] = useState(false);

  useEffect(() => {
    if (user?.displayName && !localName) {
      setLocalName(user.displayName);
    }
  }, [user?.displayName]);



  const prevStep = () => {
    if (currentStep > 0) {
      setDirection(-1);
      setCurrentStep((prev) => prev - 1);
    }
  };

  const finishOnboarding = () => {
    if (localName.trim()) {
      localStorage.setItem("preferredLocalName", localName.trim());
    }
    onComplete();
  };

  const variants = {
    enter: (direction: number) => {
      return {
        x: direction > 0 ? "100%" : "-100%",
        opacity: 0,
      };
    },
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1,
    },
    exit: (direction: number) => {
      return {
        zIndex: 0,
        x: direction < 0 ? "100%" : "-100%",
        opacity: 0,
      };
    },
  };

  const swipeConfidenceThreshold = 10000;
  const swipePower = (offset: number, velocity: number) => {
    return Math.abs(offset) * velocity;
  };

  const basePages = [
    // 0: Welcome
    <div key="page-0" className="flex flex-col items-center justify-center h-full text-center px-6">
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.1 }}>
        <img src={APP_LOGO} alt="FinLens Logo" className="w-24 h-24 mb-6 mx-auto shadow-xl object-contain rounded-[22px]" />
      </motion.div>
      <h2 className="text-2xl font-bold text-white/95 tracking-tight mb-6">FinLens</h2>
      <h1 className="text-4xl font-bold text-white tracking-tight mb-3">Finance, Clearly.</h1>
      <p className="text-[17px] text-white/80 font-medium">Your money, organized in one simple place.</p>
    </div>,

    // 1: See your money clearly
    <div key="page-1" className="flex flex-col items-center justify-center h-full text-center px-6">
      <div className="w-20 h-20 bg-surface/10 rounded-full flex items-center justify-center mb-8 backdrop-blur-md">
        <PieChart size={40} className="text-white" />
      </div>
      <h1 className="text-3xl font-bold text-white tracking-tight mb-4">See your money clearly.</h1>
      <p className="text-[17px] text-white/80 font-medium leading-relaxed max-w-[280px]">
        Track income, expenses, and payments in one simple view.
      </p>
    </div>,

    // 2: More than expenses
    <div key="page-2" className="flex flex-col items-center justify-center h-full text-center px-6">
      <div className="flex space-x-4 mb-8">
        <div className="w-14 h-14 bg-surface/10 rounded-full flex items-center justify-center backdrop-blur-md">
          <Users size={28} className="text-white" />
        </div>
        <div className="w-14 h-14 bg-surface/10 rounded-full flex items-center justify-center backdrop-blur-md">
          <Repeat size={28} className="text-white" />
        </div>
      </div>
      <h1 className="text-3xl font-bold text-white tracking-tight mb-4">More than expenses.</h1>
      <p className="text-[17px] text-white/80 font-medium leading-relaxed max-w-[300px]">
        Manage people, groups, debts, investments, savings goals, budgets, and accounts in one place.
      </p>
    </div>,

    // 3: Start without an account
    <div key="page-3" className="flex flex-col items-center justify-center h-full text-center px-6">
      <div className="w-20 h-20 bg-surface/10 rounded-full flex items-center justify-center mb-8 backdrop-blur-md">
        <Check size={40} className="text-white" />
      </div>
      <h1 className="text-3xl font-bold text-white tracking-tight mb-4">No account required.</h1>
      <p className="text-[17px] text-white/80 font-medium leading-relaxed max-w-[280px] mb-8">
        Your data is stored securely on this device. You can start right away.
      </p>
      
      {!user ? (
        <button 
          onClick={() => {
            signInWithGoogle().then(() => nextStep()).catch(console.error);
          }}
          className="px-6 py-3 bg-surface/5 hover:bg-surface/10 text-white rounded-2xl font-semibold transition-colors flex items-center space-x-3 backdrop-blur-md border border-white/10"
        >
          <svg className="w-5 h-5 opacity-80" viewBox="0 0 24 24">
            <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          <span className="opacity-90">Optional: Sign in with Google</span>
        </button>
      ) : (
        <div className="px-6 py-3 bg-surface/10 text-white rounded-2xl font-semibold backdrop-blur-md flex items-center space-x-2 border border-white/20">
           <Check size={18} />
           <span>Signed in as {user.displayName || "Google User"}</span>
        </div>
      )}
    </div>,

    // 4: Import existing
    <div key="page-4" className="flex flex-col items-center justify-center h-full text-center px-6">
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="w-12 h-12 bg-surface/10 rounded-xl flex items-center justify-center backdrop-blur-md">
          <Image size={24} className="text-white" />
        </div>
        <div className="w-12 h-12 bg-surface/10 rounded-xl flex items-center justify-center backdrop-blur-md">
          <FileText size={24} className="text-white" />
        </div>
        <div className="w-12 h-12 bg-surface/10 rounded-xl flex items-center justify-center backdrop-blur-md">
          <FileSpreadsheet size={24} className="text-white" />
        </div>
        <div className="w-12 h-12 bg-surface/10 rounded-xl flex items-center justify-center backdrop-blur-md">
          <MessageSquare size={24} className="text-white" />
        </div>
      </div>
      <h1 className="text-3xl font-bold text-white tracking-tight mb-4">Import Transactions.</h1>
      <p className="text-[17px] text-white/80 font-medium leading-relaxed max-w-[300px]">
        Scan receipts, copy-paste bank statements, or type naturally. FinLens uses AI to automatically categorize and log it.
      </p>
    </div>,

    // 5: Personalize
    <div key="page-5" className="flex flex-col items-center justify-center h-full text-center px-6 w-full">
      <h1 className="text-3xl font-bold text-white tracking-tight mb-4">What should we call you?</h1>
      <p className="text-[17px] text-white/80 font-medium mb-10">
        Choose a name for your FinLens experience.
      </p>
      <div className="w-full max-w-[280px]">
        <input
          type="text"
          value={localName}
          onChange={(e) => setLocalName(e.target.value)}
          placeholder="e.g. Kiran"
          className="w-full bg-surface/20 border border-white/30 text-white placeholder-white/50 rounded-2xl px-5 py-4 text-center text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-white/50 backdrop-blur-md"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              nextStep();
            }
          }}
        />
      </div>
    </div>,

    // 6: You're all set
    <div key="page-6" className="flex flex-col items-center justify-center h-full text-center px-6">
      <div className="w-20 h-20 bg-surface rounded-full flex items-center justify-center mb-8 shadow-lg">
        <Check size={40} className="text-brand-primary text-emerald-500" />
      </div>
      <h1 className="text-4xl font-bold text-white tracking-tight mb-4">You're all set.</h1>
      <p className="text-[17px] text-white/80 font-medium leading-relaxed max-w-[280px]">
        Start by adding your first income or expense.
      </p>
    </div>
  ];

  const pwaPage = (
    <div key="page-pwa" className="flex flex-col items-center justify-center h-full text-left px-6 w-full overflow-y-auto pb-6 scrollbar-hide" style={{ touchAction: 'pan-y' }}>
      <div className="w-14 h-14 bg-surface/10 rounded-full flex items-center justify-center mb-4 backdrop-blur-md self-center shrink-0">
        <Smartphone size={28} className="text-white" />
      </div>
      
      {isInstalled ? (
        <>
          <h1 className="text-[26px] font-bold text-white tracking-tight mb-2 text-center leading-tight">FinLens is ready</h1>
          <p className="text-white/80 text-center mb-6 text-[14px]">
            FinLens is already installed on your device.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-[26px] font-bold text-white tracking-tight mb-2 text-center leading-tight">Add FinLens to Your Home Screen</h1>
          <p className="text-white/80 text-center mb-6 text-[14px]">
            Add FinLens to your Home Screen for quick access and an app-like experience.
          </p>

          {installStatus === "success" ? (
            <div className="bg-white/10 rounded-2xl p-6 backdrop-blur-sm border border-white/5 w-full text-center mb-8">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-3">
                <Check size={24} />
              </div>
              <h3 className="text-white font-semibold text-[18px] mb-2">✓ FinLens added</h3>
              <p className="text-white/70 text-[14px] leading-relaxed">
                FinLens is now available from your Home Screen.
              </p>
            </div>
          ) : (
            <div className="w-full flex flex-col items-center mt-4">
              <Button 
                onClick={() => {
                  if (canPrompt) {
                    promptInstall();
                  } else {
                    setShowIOSInstructions(true);
                  }
                }}
                className="bg-white text-black border border-black/20 hover:bg-gray-100 font-bold active:scale-95 py-4 px-8 rounded-[20px] shadow-xl text-[16px] w-full mb-4"
              >
                Add FinLens to Home Screen
              </Button>
            </div>
          )}
          
          {showIOSInstructions && (
            <div className="w-full flex flex-col space-y-3 pb-8 mt-4">
              {isIOSSafari ? (
                <>
                  <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-sm border border-white/5 w-full text-center mb-2">
                    <p className="text-white text-[14px] leading-relaxed">
                      To install on Safari:
                    </p>
                  </div>
                  {[
                    { step: 1, title: "Tap the Share button", desc: "It looks like a square with an arrow pointing up." },
                    { step: 2, title: "Select Add to Home Screen", desc: "Scroll down the list to find it." },
                    { step: 3, title: "Tap Add", desc: "Confirm the installation." }
                  ].map((item) => (
                    <div key={item.step} className="flex items-start bg-white/10 rounded-2xl p-3 backdrop-blur-sm border border-white/5 shrink-0">
                      <div className="w-6 h-6 rounded-full bg-surface text-emerald-600 flex items-center justify-center font-bold text-[13px] shrink-0 mt-0.5 shadow-sm">
                        {item.step}
                      </div>
                      <div className="ml-3">
                        <h3 className="text-white font-semibold text-[15px]">{item.title}</h3>
                        <p className="text-white/70 text-[13px] leading-tight mt-0.5">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-sm border border-white/5 w-full text-center">
                  <p className="text-white text-[14px] leading-relaxed">
                    To add FinLens to your Home Screen, open this page in a browser that supports Add to Home Screen, then use that browser's menu.
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );

  const pages = [...basePages];
  pages.splice(pages.length - 1, 0, pwaPage);

  const nextStep = () => {
    if (currentStep < pages.length - 1) {
      setDirection(1);
      setCurrentStep((prev) => prev + 1);
    } else {
      finishOnboarding();
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-500 flex flex-col overflow-hidden">
      {/* Top Bar */}
      <div className="absolute top-0 left-0 right-0 px-5 pt-[calc(env(safe-area-inset-top,0px)+64px)] flex justify-between items-center z-50">
        {currentStep > 0 && currentStep < pages.length - 1 ? (
          <button onClick={prevStep} className="p-2 text-white/80 hover:text-white transition-colors rounded-full hover:bg-surface/10">
            <ChevronLeft size={28} />
          </button>
        ) : <div className="w-11" />}
        
        <div className="w-11" />
      </div>

      {/* Pages */}
      <div className="flex-1 relative">
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={currentStep}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              x: { type: "spring", stiffness: 300, damping: 30 },
              opacity: { duration: 0.2 }
            }}
            className="absolute inset-0 w-full h-full"
          >
            {pages[currentStep]}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Area */}
      <div className="pb-[max(0px,32px)] px-6 pt-6 flex flex-col items-center z-50">
        {/* Indicators */}
        <div className="flex space-x-2 mb-8">
          {pages.map((_, idx) => (
            <div 
              key={idx} 
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === currentStep ? "w-6 bg-surface" : "w-2 bg-surface/30"
              }`} 
            />
          ))}
        </div>

        {/* Buttons */}
        <div className="w-full max-w-sm">
          <Button 
            fullWidth 
            onClick={nextStep}
            className="bg-white text-black font-bold hover:bg-gray-100 active:scale-95 py-4 rounded-[20px] shadow-lg text-[18px] tracking-wide border-0"
          >
            {currentStep === 0 ? "Get Started" : currentStep === pages.length - 1 ? "Start Using FinLens" : currentStep === pages.length - 2 ? "Skip" : "Continue"}
          </Button>
        </div>
      </div>
    </div>
  );
}
