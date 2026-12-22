import { useToast } from "@/src/features/core/context/ToastContext";
import React, { createContext, useContext, useState, useEffect } from "react";
import { isNativeApp, signInWithNativeGoogle, signOutNativeGoogle, getNativeCurrentUser } from "@/src/native";
import { type UserProfile } from "@/src/features/core/types/types";
import { auth, googleProvider } from "@/src/features/core/db/firebase";
import { 
  signInWithPopup, 
  signInWithRedirect, 
  signInWithCredential, 
  GoogleAuthProvider,
  getRedirectResult, 
  signOut as firebaseSignOut, 
  onAuthStateChanged 
} from "firebase/auth";
import { syncEngine } from "@/src/features/sync/services/SyncEngine";
import { WebPushManager } from "@/src/features/notifications/services/WebPushManager";
import { PaymentReminderSync } from "@/src/features/notifications/services/PaymentReminderSync";

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem("finlens_auth_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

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

    // On native iOS/Android, restore from native Firebase Auth session
    if (isNativeApp()) {
      getNativeCurrentUser().then((nativeUser) => {
        if (nativeUser) {
          const profile: UserProfile = {
            uid: nativeUser.uid,
            displayName: nativeUser.displayName || "Google User",
            email: nativeUser.email || "",
            photoURL: nativeUser.photoUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(nativeUser.displayName || 'Google User')}&background=random`,
          };
          setUser(profile);
          try {
            localStorage.setItem("finlens_auth_user", JSON.stringify(profile));
          } catch (e) {}
        }
      }).catch(console.error);

      import('@capacitor-firebase/authentication').then(({ FirebaseAuthentication }) => {
        FirebaseAuthentication.addListener('authStateChange', ({ user: nativeUser }) => {
          if (nativeUser) {
            const profile: UserProfile = {
              uid: nativeUser.uid,
              displayName: nativeUser.displayName || "Google User",
              email: nativeUser.email || "",
              photoURL: nativeUser.photoUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(nativeUser.displayName || 'Google User')}&background=random`,
            };
            setUser(profile);
            try {
              localStorage.setItem("finlens_auth_user", JSON.stringify(profile));
            } catch (e) {}
          } else if (!auth.currentUser) {
            setUser(null);
            localStorage.removeItem("finlens_auth_user");
          }
        }).catch(console.error);
      }).catch(console.error);
    }

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const profile: UserProfile = {
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || "User",
          email: firebaseUser.email || "",
          photoURL: firebaseUser.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(firebaseUser.displayName || 'User')}&background=random`,
        };
        setUser(profile);
        try {
          localStorage.setItem("finlens_auth_user", JSON.stringify(profile));
        } catch (e) {}
        
        // Start real-time listeners & trigger initial sync upon login/restoring session
        syncEngine.startRealtimeSync(firebaseUser.uid);
        syncEngine.triggerSync().catch(console.error);

        // Link WebPush installation subscription to Google user account
        WebPushManager.linkAccount(firebaseUser.uid).catch(console.error);
        PaymentReminderSync.syncUpcomingPaymentReminders().catch(console.error);
      } else {
        if (!isNativeApp()) {
          syncEngine.stopRealtimeSync();
          setUser(null);
          localStorage.removeItem("finlens_auth_user");
        }
      }
      setIsLoading(false);
    });

    const handleAppFocus = () => {
      // If returning to the app and still marked as loading without an authenticated user, reset loading
      setTimeout(() => {
        if (!auth.currentUser && !user) {
          setIsLoading(false);
        }
      }, 500);
    };

    window.addEventListener("focus", handleAppFocus);
    document.addEventListener("visibilitychange", handleAppFocus);

    let appListenerHandle: any = null;
    if (isNativeApp()) {
      import('@capacitor/app').then(({ App }) => {
        appListenerHandle = App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            handleAppFocus();
          }
        });
      }).catch(console.error);
    }

    return () => {
      unsubscribe();
      window.removeEventListener("focus", handleAppFocus);
      document.removeEventListener("visibilitychange", handleAppFocus);
      if (appListenerHandle) {
        appListenerHandle.then((h: any) => h?.remove?.()).catch(() => {});
      }
    };
  }, []);

  const signInWithGoogle = async () => {
    setIsLoading(true);

    // Safety timeout: if after 6 seconds sign-in has not concluded with an authenticated user, auto-reset
    const safetyTimeout = setTimeout(() => {
      if (!auth.currentUser && !user) {
        setIsLoading(false);
      }
    }, 6000);

    const finish = () => {
      clearTimeout(safetyTimeout);
      setIsLoading(false);
    };

    if (isNativeApp()) {
      try {
        const nativeResult = await signInWithNativeGoogle();
        
        // 1. Immediately update user state from native user object
        if (nativeResult?.user) {
          const profile: UserProfile = {
            uid: nativeResult.user.uid,
            displayName: nativeResult.user.displayName || "Google User",
            email: nativeResult.user.email || "",
            photoURL: nativeResult.user.photoUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(nativeResult.user.displayName || 'Google User')}&background=random`,
          };
          setUser(profile);
          try {
            localStorage.setItem("finlens_auth_user", JSON.stringify(profile));
          } catch (e) {}
          toast("Signed in with Google successfully!", "success");
        }

        // 2. Also bridge to Firebase Web JS SDK if idToken is returned
        if (nativeResult?.idToken) {
          try {
            const credential = GoogleAuthProvider.credential(nativeResult.idToken);
            const userCred = await signInWithCredential(auth, credential);
            if (userCred?.user && !nativeResult.user) {
              const profile: UserProfile = {
                uid: userCred.user.uid,
                displayName: userCred.user.displayName || "Google User",
                email: userCred.user.email || "",
                photoURL: userCred.user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(userCred.user.displayName || 'Google User')}&background=random`,
              };
              setUser(profile);
              localStorage.setItem("finlens_auth_user", JSON.stringify(profile));
              toast("Signed in with Google successfully!", "success");
            }
          } catch (webError) {
            console.warn("Notice: Web SDK sync with credential:", webError);
          }
        }

        finish();
        return;
      } catch (nativeError: any) {
        console.error("Native Google Sign-In error:", nativeError);
        finish();
        const errorMsg = nativeError?.message || String(nativeError);
        // User cancelled or dismissed sign-in dialog (code 12501, cancelled, etc.)
        if (
          errorMsg.toLowerCase().includes("cancel") || 
          errorMsg.includes("12501") || 
          nativeError?.code === "12501" ||
          nativeError?.code === "10"
        ) {
          return;
        }
        toast("Sign in issue: " + (nativeError?.message || "Google Sign-In failed."), "error");
        return;
      }
    }

    try {
      googleProvider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(auth, googleProvider);
      clearTimeout(safetyTimeout);
    } catch (error: any) {
      console.error("Failed to sign in with Google via popup:", error);
      
      const isIframe = typeof window !== "undefined" && window.self !== window.top;

      if (isIframe || error?.code === 'auth/popup-blocked' || error?.code === 'auth/popup-closed-by-user' || error?.message?.includes('400') || error?.message?.includes('malformed')) {
        // Fallback to redirect mode if inside an iframe or popup blocked
        try {
          await signInWithRedirect(auth, googleProvider);
          finish();
          return;
        } catch (redirectError: any) {
          console.error("Redirect auth also failed:", redirectError);
        }
      }

      finish();
      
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
        toast("Sign in issue: " + (error?.message || "Please open the app in a new tab to sign in with Google."), "error");
      }
    }
  };

  const signOut = async () => {
    setIsLoading(true);
    try {
      syncEngine.stopRealtimeSync();
      localStorage.removeItem("finlens_auth_user");
      if (isNativeApp()) {
        await signOutNativeGoogle();
      }
      await firebaseSignOut(auth);
      setUser(null);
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
