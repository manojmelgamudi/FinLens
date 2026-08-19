import toast from "react-hot-toast";
import React, { createContext, useContext, useState, useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { type UserProfile } from "@/src/features/core/types/types";
import { auth, googleProvider } from "@/src/features/core/db/firebase";
import { 
  signInWithPopup, 
  signInWithRedirect, 
  getRedirectResult, 
  signOut as firebaseSignOut, 
  onAuthStateChanged 
} from "firebase/auth";
import { syncEngine } from "@/src/features/sync/services/SyncEngine";

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Playwright E2E Bypass
    if (localStorage.getItem('E2E_TEST_MODE') === 'true') {
      setUser({
        uid: 'playwright-test-user',
        displayName: 'Test User',
        email: 'test@example.com',
        photoURL: '',
      });
      setIsLoading(false);
      return;
    }

    // Process redirect result if returning from signInWithRedirect
    getRedirectResult(auth).catch((err) => {
      console.warn("Redirect authentication result info:", err);
    });

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || "User",
          email: firebaseUser.email || "",
          photoURL: firebaseUser.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(firebaseUser.displayName || 'User')}&background=random`,
        });
        
        // Trigger initial sync upon login/restoring session
        syncEngine.triggerSync().catch(console.error);

        // Link WebPush installation subscription to Google user account
        import("@/src/features/notifications/services/WebPushManager").then(({ WebPushManager }) => {
          WebPushManager.linkAccount(firebaseUser.uid).catch(console.error);
        });
        import("@/src/features/notifications/services/PaymentReminderSync").then(({ PaymentReminderSync }) => {
          PaymentReminderSync.syncUpcomingPaymentReminders(firebaseUser.uid).catch(console.error);
        });
      } else {
        setUser(null);
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    setIsLoading(true);

    if (Capacitor.isNativePlatform()) {
      try {
        const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
        await FirebaseAuthentication.signInWithGoogle();
        return;
      } catch (nativeError: any) {
        console.error("Native Google Sign-In failed:", nativeError);
        alert("Native Sign-In failed: " + (nativeError?.message || "Please check GoogleService-Info.plist configuration."));
        setIsLoading(false);
        return;
      }
    }

    try {
      googleProvider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      console.error("Failed to sign in with Google via popup:", error);
      
      const isIframe = typeof window !== "undefined" && window.self !== window.top;

      if (isIframe || error?.code === 'auth/popup-blocked' || error?.code === 'auth/popup-closed-by-user' || error?.message?.includes('400') || error?.message?.includes('malformed')) {
        // Fallback to redirect mode if inside an iframe or popup blocked
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectError: any) {
          console.error("Redirect auth also failed:", redirectError);
        }
      }

      setIsLoading(false);
      
      if (error?.code === 'auth/unauthorized-domain') {
        const confirmOpen = window.confirm(
          "Domain Not Authorized: This preview URL is not added to Authorized Domains in Firebase Console.\n\nWould you like to open the app directly in a new window tab?"
        );
        if (confirmOpen) {
          window.open(window.location.href, '_blank');
        }
      } else if (isIframe) {
        const confirmOpen = window.confirm(
          "Google Sign-In is blocked in embedded iFrames (Error 400).\n\nWould you like to open FinLens in a new tab to complete Google Sign-In?"
        );
        if (confirmOpen) {
          window.open(window.location.href, '_blank');
        }
      } else if (error?.code !== 'auth/popup-closed-by-user') {
        alert("Sign in issue: " + (error?.message || "Please open the app in a new tab to sign in with Google."));
      }
    }
  };

  const signOut = async () => {
    setIsLoading(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
        await FirebaseAuthentication.signOut();
      }
      await firebaseSignOut(auth);
    } catch (error) {
      console.error("Failed to sign out:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, signInWithGoogle, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
