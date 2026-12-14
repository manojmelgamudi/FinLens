import { NotificationPopupHandler } from "@/src/features/notifications/components/NotificationPopupHandler";
import { PageTransition } from "@/src/features/core/components/PageTransition";
import { NavigationProvider, useNavigationState } from "@/src/features/core/context/NavigationContext";
/** * @license * SPDX-License-Identifier: Apache-2.0 */ import React, { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Outlet,
  useLocation,
  Navigate,
  useNavigate
} from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { NotificationSettingsProvider } from "@/src/features/notifications/store/NotificationSettingsStore";
import { ThemeProvider } from "@/src/features/core/context/ThemeContext";
import { AuthProvider } from "@/src/features/auth/context/AuthContext";
import { AppLockProvider } from "@/src/features/auth/context/AppLockContext";
import { LockScreen } from "@/src/features/auth/components/LockScreen";
import { GlobalErrorBoundary } from "@/src/features/core/components/GlobalErrorBoundary";
import { CurrencyProvider, useCurrencySettings } from "@/src/features/core/context/CurrencyContext";

import { NativeActionProcessor } from "@/src/features/core/components/NativeActionProcessor";
import { isNativeApp } from "@/src/native";

const CurrencyReactiveContainer = ({ children }: { children: React.ReactNode }) => {
  const { currencyKey } = useCurrencySettings();
  return <div className="contents" key={currencyKey}>{children}</div>;
};



import { NotificationProvider } from "./features/notifications/store/NotificationStore";
import { NotificationCenter } from "./features/notifications/components/NotificationCenter";
import { NotificationRouter } from "./features/notifications/components/NotificationRouter";
import { NotificationGenerator } from "./features/notifications/services/NotificationGenerator";
import { ReminderEngine } from "./features/reminders/services/ReminderEngine";
import { PaymentReminderSync } from "@/src/features/notifications/services/PaymentReminderSync";
import { Daily9AMNotificationService } from "@/src/features/notifications/services/Daily9AMNotificationService";
import { PaymentNotificationDeepLinkHandler } from "@/src/features/notifications/components/PaymentNotificationDeepLinkHandler";
import { NotificationOnboardingModal } from "@/src/features/notifications/components/NotificationOnboardingModal";
import { useEffect, useRef, useState } from "react";
import { db } from "@/src/features/core/db/db";
import { loadDefaultCategories } from "@/src/features/core/utils/defaults";


import { SheetProvider } from "@/src/features/timeline/context/SheetContext";
import { WidgetSnapshotService } from "@/src/features/widgets/services/WidgetSnapshotService";
import { useAppLock } from "@/src/features/auth/context/AppLockContext";
import { ToastProvider } from "@/src/features/core/context/ToastContext";
import { Toaster } from "react-hot-toast";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { BottomNavigation } from "@/src/features/core/components/navigation/BottomNavigation";
import { Home } from "@/src/features/home/pages/Home";
import { TransactionsList } from "@/src/features/timeline/pages/TransactionsList";
import { AddTransaction } from "@/src/features/timeline/pages/AddTransaction";
import { Settings } from "@/src/features/settings/pages/Settings";
import { NotificationSettings } from "@/src/features/settings/pages/NotificationSettings";
import { SecuritySettings } from "@/src/features/settings/pages/SecuritySettings";
import { ShortcutsSettings } from "@/src/features/settings/pages/ShortcutsSettings";
import { BackupSettings } from "@/src/features/settings/pages/BackupSettings";
import { Profile } from "@/src/features/settings/pages/Profile";
import { People } from "@/src/features/people/pages/People";
import { PersonLedger } from "@/src/features/people/pages/PersonLedger";
import { GroupDetails } from "@/src/features/people/pages/GroupDetails";
import { ArchivedPeople } from "@/src/features/people/pages/ArchivedPeople";
import { LoansList } from "@/src/features/loans/pages/Loans";
import { RecurringList } from "@/src/features/recurring/pages/Recurring";
import { AddRecurring } from "@/src/features/recurring/pages/AddRecurring";
import { AccountsList } from "@/src/features/accounts/pages/Accounts";
import { BudgetsList } from "@/src/features/budgets/pages/Budgets";
import { Categories } from "@/src/features/categories/pages/Categories";
import { GlobalSearch } from "@/src/features/search/pages/GlobalSearch";
import { Onboarding } from "@/src/features/onboarding/pages/Onboarding";
import { PWAInstallPrompt } from "@/src/features/core/components/PWAInstallPrompt";
import { SplashScreen } from "@/src/features/core/components/SplashScreen";

const ImportTransactions = lazy(() =>
  import("@/src/features/import/pages/ImportTransactions").then((module) => ({ default: module.ImportTransactions })),
);
// Removed SharePaymentReview
const Analytics = lazy(() =>
  import("@/src/features/analytics/pages/Analytics").then((module) => ({ default: module.Analytics })),
);
const AskFinLensPage = lazy(() =>
  import("@/src/features/analytics/pages/AskFinLensPage").then((module) => ({ default: module.AskFinLensPage })),
);
const FinancialReview = lazy(() =>
  import("@/src/features/analytics/pages/FinancialReview").then((module) => ({ default: module.FinancialReview })),
);
const Investments = lazy(() =>
  import("@/src/features/investments/pages/Investments").then((module) => ({ default: module.Investments })),
);
const SavingsGoals = lazy(() =>
  import("@/src/features/savings/pages/SavingsGoals").then((module) => ({ default: module.SavingsGoals })),
);
const CategoryAnalytics = lazy(() =>
  import("@/src/features/analytics/pages/CategoryAnalytics").then((module) => ({ default: module.CategoryAnalytics })),
);
const MerchantAnalytics = lazy(() =>
  import("@/src/features/analytics/pages/MerchantAnalytics").then((module) => ({ default: module.MerchantAnalytics })),
);
const NetWorthDetails = lazy(() =>
  import("@/src/features/analytics/pages/NetWorthDetails").then((module) => ({ default: module.NetWorthDetails })),
);
const FinancialOutlook = lazy(() =>
  import("@/src/features/analytics/pages/FinancialOutlook").then((module) => ({ default: module.FinancialOutlook })),
);
const WhatIfSimulator = lazy(() =>
  import("@/src/features/analytics/pages/WhatIfSimulator").then((module) => ({ default: module.WhatIfSimulator })),
);
const FinancialCalendar = lazy(() =>
  import("@/src/features/calendar/pages/FinancialCalendar").then((module) => ({ default: module.FinancialCalendar })),
);

try { NotificationGenerator.init(); } catch (e) { console.error(e); }
try { ReminderEngine.init(); } catch (e) { console.error(e); }
try { PaymentReminderSync.init(); } catch (e) { console.error(e); }
try { Daily9AMNotificationService.init(); } catch (e) { console.error(e); }

const withTransition = (Component, disableSwipeBack = false) => (
  <PageTransition disableSwipeBack={disableSwipeBack}>
    <Suspense fallback={<RouteFallback />}>
      <Component />
    </Suspense>
  </PageTransition>
);

function RouteFallback() {
  return (
    <div className="flex-1 w-full h-full bg-background px-5 pt-12 animate-pulse">
      <div className="h-8 w-40 rounded-xl bg-surface" />
      <div className="mt-8 space-y-4">
        <div className="h-32 rounded-[28px] bg-surface" />
        <div className="h-24 rounded-[28px] bg-surface" />
        <div className="h-24 rounded-[28px] bg-surface" />
      </div>
    </div>
  );
}
function AnimatedRoutes() {
  const location = useLocation();
  const { direction } = useNavigationState();
  const showBottomNav = ["/", "/transactions", "/people", "/analytics", "/settings"].includes(location.pathname);
  
  // Clean up any lingering pointer-events or scroll locks from unmounted Radix/Vaul sheets
  useEffect(() => {
    document.body.style.pointerEvents = '';
    document.body.removeAttribute('data-scroll-locked');
  }, [location.pathname]);

  const navigate = useNavigate();

  return (
    <div className="relative flex-1 w-full h-full flex flex-col">
      {/* Routes must keep a stable identity. Keying this tree by location.key
          remounted every page on back/forward and caused the visible flash. */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        <AnimatePresence initial={false} custom={direction}>
          <Routes location={location}>
          <Route path="/backup" element={withTransition(BackupSettings)} />
          <Route path="/profile" element={withTransition(Profile)} />
          <Route path="/" element={<Layout />}>
            <Route index element={withTransition(Home, true)} />
            <Route path="transactions" element={withTransition(TransactionsList, true)} />
            <Route path="people" element={withTransition(People, true)} />
            <Route path="settings" element={withTransition(Settings, true)} />
          </Route>
          <Route path="/settings/notifications" element={withTransition(NotificationSettings)} />
          <Route path="/loans" element={withTransition(LoansList)} />
          <Route path="/recurring" element={withTransition(RecurringList)} />
          <Route path="/accounts" element={withTransition(AccountsList)} />
          <Route path="/categories" element={withTransition(Categories)} />
          <Route path="/budgets" element={withTransition(BudgetsList)} />
          <Route path="/analytics" element={withTransition(Analytics, true)} />
          <Route path="/analytics/ask" element={<Navigate to="/search" replace />} />
          <Route path="/analytics/category/:categoryId" element={withTransition(CategoryAnalytics)} />
          <Route path="/analytics/merchant/:merchantId" element={withTransition(MerchantAnalytics)} />
          <Route path="/analytics/net-worth" element={withTransition(NetWorthDetails)} />
          <Route path="/analytics/review" element={withTransition(FinancialReview)} />
          <Route path="/analytics/outlook" element={withTransition(FinancialOutlook)} />
          <Route path="/analytics/what-if" element={withTransition(WhatIfSimulator)} />
          <Route path="/investments" element={withTransition(Investments)} />
          <Route path="/savings" element={withTransition(SavingsGoals)} />
          <Route path="/search" element={withTransition(GlobalSearch)} />
          <Route path="/settings" element={withTransition(Settings, true)} />
          <Route path="/settings/backup" element={withTransition(BackupSettings)} />
          <Route path="/settings/security" element={withTransition(SecuritySettings)} />
          <Route path="/settings/shortcuts" element={withTransition(ShortcutsSettings)} />
          <Route path="/settings/archived-accounts" element={withTransition(ArchivedPeople)} />
          <Route path="/calendar" element={withTransition(FinancialCalendar)} />
          <Route path="/import" element={withTransition(ImportTransactions)} />
          <Route path="/add" element={withTransition(AddTransaction)} />
          <Route path="/edit/:id" element={withTransition(AddTransaction)} />
          <Route path="/recurring/add" element={withTransition(AddRecurring)} />
          <Route path="/recurring/edit/:id" element={withTransition(AddRecurring)} />
          <Route path="/person/:id" element={withTransition(PersonLedger)} />
          <Route path="/group/:id" element={withTransition(GroupDetails)} />

          <Route path="/transactions/:id" element={<NotificationRouter type="transaction" />} />
          <Route path="/recurring/:id" element={<NotificationRouter type="bill" />} />
          <Route path="/budgets/:id" element={<NotificationRouter type="budget" />} />
          <Route path="/people/:id" element={<NotificationRouter type="person" />} />
          <Route path="/savings-goals/:id" element={<NotificationRouter type="saving" />} />
          
          {/* Catch-all route to redirect unmatched paths (e.g. /index.html from Capacitor) to Home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {showBottomNav && <BottomNavigation />}
      </AnimatePresence>
    </div>
  );
}
function Layout() {
  return (
    <Outlet />
  );
}
export default function App() {
  const initialized = useRef(false);
  const [showSplash, setShowSplash] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState<boolean | null>(null);

  useEffect(() => {
    import("@/src/native").then(({ initializeAppLifecycle }) => {
      initializeAppLifecycle(
        () => console.log('FinLens native app resumed'),
        () => {
          console.log('FinLens native app paused');
          WidgetSnapshotService.triggerSnapshotUpdate(true);
        }
      );
    });
    
    const handleSync = () => {
      WidgetSnapshotService.triggerSnapshotUpdate();
    };
    window.addEventListener('trigger-sync', handleSync);
    
    // Initial load
    WidgetSnapshotService.triggerSnapshotUpdate();
    
    return () => {
      window.removeEventListener('trigger-sync', handleSync);
    };
  }, []);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const init = async () => {
      await loadDefaultCategories();
      try {
        const defaultAccount = await db.accounts.get("default_cash");
        if (!defaultAccount) {
          await db.accounts.add({
            id: "default_cash",
            name: "Cash",
            type: "cash",
            color: "#4ade80",
            balance: 0,
            allowNegativeBalance: true,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        }
      } catch (e) {
        console.error("Failed to init default data", e);
      }
      
      try {
        const allTx = await db.transactions.toArray();
        const pendingMap = new Map<string, any[]>();
        const toDelete: string[] = [];
        const seen = new Set<string>();

        for (const tx of allTx) {
          if (tx.isDeleted) continue;
          
          if (tx.isPending && tx.recurringItemId) {
            // Group pending transactions by recurringItemId AND occurrence date
            const key = `${tx.recurringItemId}-${tx.date}`;
            if (!pendingMap.has(key)) pendingMap.set(key, []);
            pendingMap.get(key)!.push(tx);
          } else {
            // Deduplicate regular identical bugs
            const key = `${tx.amount}-${tx.category}-${tx.type}-${tx.date}-${tx.note || ""}`;
            if (seen.has(key)) {
              toDelete.push(tx.id!);
            } else {
              seen.add(key);
            }
          }
        }
        
        // Process pending duplicates
        for (const [key, txs] of pendingMap.entries()) {
          if (txs.length > 1) {
            // Sort by createdAt ascending to keep the oldest
            txs.sort((a, b) => a.createdAt - b.createdAt);
            // Delete all except the first one
            for (let i = 1; i < txs.length; i++) {
              toDelete.push(txs[i].id);
            }
          }
        }

        if (toDelete.length > 0) {
          await Promise.all(toDelete.map(id => db.transactions.update(id, { isDeleted: true })));
          console.log("Cleaned up duplicate transactions:", toDelete.length);
        }

        const hasCompleted = localStorage.getItem("finlens_onboarding_completed") === "true";
        if (!hasCompleted) {
          const txCount = await db.transactions.count();
          if (txCount > 0) {
            localStorage.setItem("finlens_onboarding_completed", "true");
            setShowOnboarding(false);
          } else {
            setShowOnboarding(true);
          }
        } else {
          setShowOnboarding(false);
        }

        // Hide splash after init completes
        setTimeout(() => {
          setShowSplash(false);
          import('@capacitor/splash-screen').then(({ SplashScreen }) => {
            SplashScreen.hide().catch(console.error);
          }).catch(console.error);
        }, 300);

      } catch (e) {
        console.error("Duplicate cleanup failed", e);
      }
    };
    init();
  }, []);
  
  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 360, damping: 32, mass: 0.7 }}>
    <CurrencyProvider>
    <ThemeProvider defaultTheme="system">
      <ToastProvider>
      <AuthProvider>
        <NotificationSettingsProvider>
        <NotificationProvider>
        <AppLockProvider>
          <AppLockWrapper>
            <BrowserRouter basename={isNativeApp() ? "" : (window.location.pathname.startsWith('/app') ? '/app' : '')}>
              <NavigationProvider>
              <SheetProvider>
                <div className="app-shell pwa-fullscreen fixed inset-0 w-full h-full sm:bg-zinc-900 sm:flex sm:items-center sm:justify-center">
                  <CurrencyReactiveContainer>
                    <div className="app-viewport transform w-full h-full bg-background relative selection:bg-primary/20">

                      <Toaster position="top-center" containerStyle={{ top: 'var(--finlens-toast-top-inset, calc(env(safe-area-inset-top, 0px) + 20px))', zIndex: 999999 }} />
                      <GlobalErrorBoundary>
                        <NativeActionProcessor />
                        <NotificationPopupHandler />
                        <PaymentNotificationDeepLinkHandler />
                        <NotificationOnboardingModal />
                        {showOnboarding === false && <AnimatedRoutes />}
                        <AnimatePresence>
                          {showOnboarding === true && (
                            <Onboarding onComplete={() => {
                              localStorage.setItem("finlens_onboarding_completed", "true");
                              setShowOnboarding(false);
                            }} />
                          )}
                        </AnimatePresence>
                      </GlobalErrorBoundary>
                      <NotificationCenter />
                      <PWAInstallPrompt />
                      <LockScreen />
                      <AnimatePresence>{showSplash && <SplashScreen />}</AnimatePresence>
                    </div>
                  </CurrencyReactiveContainer>
                </div>
              </SheetProvider>
            </NavigationProvider>
            </BrowserRouter>
          </AppLockWrapper>
        </AppLockProvider>
        </NotificationProvider>
        </NotificationSettingsProvider>
      </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
    </CurrencyProvider>
    </MotionConfig>
  );
}

function AppLockWrapper({ children }: { children: React.ReactNode }) {
  const { isChecking } = useAppLock();
  if (isChecking) {
    return <SplashScreen />; // Render splash while checking lock status
  }
  return <>{children}</>;
}
