import React from "react";
import { ChevronLeft, LogOut, User as UserIcon, ShieldCheck, Bell } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { useToast } from "@/src/features/core/context/ToastContext";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { APP_LOGO } from "@/src/features/core/constants/branding";
import Cropper from "react-easy-crop";
import { getCroppedImg } from "@/src/features/core/utils/cropUtils";
import { isNativeApp } from "@/src/native/platform";

export function Profile() {
  const navigate = useNavigate();
  const { user, signInWithGoogle, signOut, isLoading } = useAuth();
  const { toast } = useToast();
  
  const txCount = useLiveQuery(() => db.transactions.filter(t => !t.isDeleted).count(), []) || 0;
  const goalCount = useLiveQuery(() => db.savingsGoals.filter(g => !g.isDeleted).count(), []) || 0;
  const loanCount = useLiveQuery(() => db.loans.filter(l => !l.isDeleted).count(), []) || 0;

  const [localName, setLocalName] = React.useState(localStorage.getItem("preferredLocalName") || "");
  const [localAvatar, setLocalAvatar] = React.useState(localStorage.getItem("preferredLocalAvatar") || "");
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(false);

  React.useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      setNotificationsEnabled(true);
    }
  }, []);

  const [crop, setCrop] = React.useState({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = React.useState(null);
  const [isCropModalOpen, setIsCropModalOpen] = React.useState(false);
  const [imageToCrop, setImageToCrop] = React.useState<string | null>(null);
  const [showConfirmReset, setShowConfirmReset] = React.useState(false);

  const onCropComplete = React.useCallback((croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setImageToCrop(base64);
        setIsCropModalOpen(true);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleCropSave = async () => {
    if (!imageToCrop || !croppedAreaPixels) return;
    try {
      const croppedImage = await getCroppedImg(imageToCrop, croppedAreaPixels);
      setLocalAvatar(croppedImage);
      setIsCropModalOpen(false);
      setImageToCrop(null);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveLocalProfile = () => {
    localStorage.setItem("preferredLocalName", localName);
    localStorage.setItem("preferredLocalAvatar", localAvatar);
    toast("Local profile saved!", "success");
  };

  const handleFactoryReset = async () => {
    try {
      if (user) {
        await signOut();
      }
      localStorage.clear();
      sessionStorage.clear();
      
      // Close dexie connection before deleting
      db.close();
      
      // Attempt to delete via indexedDB directly to avoid dexie hanging
      const req = indexedDB.deleteDatabase("FinLensDB");
      req.onsuccess = () => {
        window.location.replace('/');
      };
      req.onerror = () => {
        console.error("Failed to delete IndexedDB");
        window.location.replace('/');
      };
      
      // Fallback timeout in case events don't fire
      setTimeout(() => {
        window.location.replace('/');
      }, 2000);
      
    } catch (e) {
      console.error("Failed to factory reset", e);
      window.location.replace('/');
    }
  };

  const [isConnecting, setIsConnecting] = React.useState(false);

  // Auto-reset connecting state after 5 seconds if login has not succeeded
  React.useEffect(() => {
    let timer: any;
    if (isConnecting) {
      timer = setTimeout(() => {
        setIsConnecting(false);
      }, 5000);
    }
    return () => clearTimeout(timer);
  }, [isConnecting]);

  // Reset if user is successfully logged in
  React.useEffect(() => {
    if (user) {
      setIsConnecting(false);
    }
  }, [user]);

  // Reset when window or app regains focus (e.g. Google dialog closed or dismissed)
  React.useEffect(() => {
    const handleFocus = () => {
      if (!user) {
        setTimeout(() => {
          if (!user) {
            setIsConnecting(false);
          }
        }, 500);
      }
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    let appListenerHandle: any = null;
    if (isNativeApp()) {
      import('@capacitor/app').then(({ App }) => {
        appListenerHandle = App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            handleFocus();
          }
        });
      }).catch(console.error);
    }

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
      if (appListenerHandle) {
        appListenerHandle.then((h: any) => h?.remove?.()).catch(() => {});
      }
    };
  }, [user]);

  const handleGoogleSignIn = async () => {
    setIsConnecting(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      console.error(e);
    } finally {
      setTimeout(() => {
        setIsConnecting(false);
      }, 500);
    }
  };

  const buttonConnecting = isConnecting || (isLoading && !user);

  return (
    <div className="flex flex-col absolute inset-0 w-full bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
          <div className="px-6 pt-safe-top-8 pb-6 flex items-center">
            <button
              onClick={() => navigate(-1)}
              className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
            >
              <ChevronLeft size={24} />
            </button>
            <h1 className="text-[28px] font-bold text-white tracking-wide">
              Profile
            </h1>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] space-y-8 bg-background">
        <section>
          <div className="bg-surface rounded-[24px] border border-border shadow-sm">
            {!user ? (
              <div className="p-6 flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 bg-border rounded-full flex items-center justify-center text-text-secondary mb-4 border border-border shadow-sm">
                  <UserIcon size={32} />
                </div>
                <h3 className="text-[17px] font-bold text-text-primary mb-2">
                  Not Signed In
                </h3>
                <p className="text-[14px] text-text-secondary mb-6 leading-relaxed">
                  FinLens runs on your local storage to maintain privacy. If you want to access your data across other devices, sign in with Google to sync your data securely.
                </p>
                <button
                  onClick={handleGoogleSignIn}
                  disabled={buttonConnecting}
                  className="w-full py-3.5 bg-border border border-border text-text-primary rounded-[16px] font-bold shadow-sm transition-all disabled:opacity-50 flex items-center justify-center active:scale-[0.98]"
                >
                  <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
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
                  {buttonConnecting ? "Connecting..." : "Continue with Google"}
                </button>
                
                <div className="w-full mt-8 pt-8 border-t border-border flex flex-col items-start text-left">
                  <h4 className="text-[15px] font-bold text-text-primary mb-1">Use a Local Profile</h4>
                  <p className="text-[13px] text-text-secondary mb-4 leading-relaxed">
                    Set a preferred name and picture to display across the app if you choose to remain offline.
                  </p>
                  <div className="flex flex-col w-full space-y-3">
                    <input 
                      type="text" 
                      placeholder="e.g. My Finances" 
                      value={localName} 
                      onChange={(e) => setLocalName(e.target.value)} 
                      className="w-full px-4 py-3 bg-background border border-border rounded-[12px] text-[15px] font-medium text-text-primary focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder:font-normal" 
                    />
                    
                    <div className="flex items-center space-x-3 w-full">
                      <label className={`flex-1 cursor-pointer border rounded-[12px] px-4 py-3 text-[14px] font-medium text-center transition-colors ${localAvatar ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 text-emerald-700 hover:bg-emerald-100' : 'bg-background border-border text-text-secondary hover:bg-border'}`}>
                        {localAvatar ? (
                          <div className="flex items-center justify-center space-x-2">
                            <img src={localAvatar} alt="Attached" className="w-5 h-5 rounded-full object-cover border border-emerald-200" />
                            <span>Image Attached</span>
                          </div>
                        ) : (
                          "Choose Picture"
                        )}
                        <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                      </label>
                      
                      <button 
                        onClick={handleSaveLocalProfile} 
                        className="px-6 py-3 bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-400 text-white rounded-[12px] font-bold text-[15px] shadow-sm hover:opacity-90 transition-opacity"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowConfirmReset(true)}
                    className="w-full py-3 mt-8 bg-red-500/10 text-red-500 rounded-[14px] font-bold transition-colors flex items-center justify-center hover:bg-red-500/20 text-[15px]"
                  >
                    Delete Account
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-0">
                <div className="p-6 flex flex-col items-center border-b border-border">
                  <div className="w-24 h-24 bg-border rounded-full overflow-hidden border-4 border-surface shadow-sm mb-4 relative">
                    {localAvatar ? (
                      <img
                        src={localAvatar}
                        alt="Profile"
                        className="w-full h-full object-cover"
                      />
                    ) : user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt="Profile"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-text-secondary">
                        <UserIcon size={40} />
                      </div>
                    )}
                    <div className="absolute bottom-0 right-0 bg-success w-5 h-5 rounded-full border-2 border-surface" />
                  </div>
                  <h2 className="text-[22px] font-bold text-text-primary text-center">
                    {user.displayName || "User"}
                  </h2>
                  <p className="text-[15px] font-medium text-text-secondary text-center mb-4">
                    {user.email}
                  </p>
                  
                  <button
                    onClick={() => setShowConfirmReset(true)}
                    className="w-full py-2.5 mb-6 bg-red-500/10 text-red-500 rounded-[14px] font-bold transition-colors flex items-center justify-center hover:bg-red-500/20 text-[15px]"
                  >
                    Delete Account
                  </button>
                  
                  <div className="w-full grid grid-cols-3 gap-4 mb-2">
                    <div className="flex flex-col items-center p-3 bg-border rounded-2xl border border-border">
                      <span className="text-xl font-bold text-text-primary">{txCount}</span>
                      <span className="text-xs font-medium text-text-secondary mt-1">Transactions</span>
                    </div>
                    <div className="flex flex-col items-center p-3 bg-border rounded-2xl border border-border">
                      <span className="text-xl font-bold text-text-primary">{goalCount}</span>
                      <span className="text-xs font-medium text-text-secondary mt-1">Goals</span>
                    </div>
                    <div className="flex flex-col items-center p-3 bg-border rounded-2xl border border-border">
                      <span className="text-xl font-bold text-text-primary">{loanCount}</span>
                      <span className="text-xs font-medium text-text-secondary mt-1">Debts</span>
                    </div>
                  </div>
                </div>
                
                <div className="p-2 space-y-1">


                  <div className="px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center text-text-secondary">
                      <ShieldCheck size={18} className="mr-3" />
                      <span className="text-[15px]">Account Status</span>
                    </div>
                    <span className="text-[15px] font-medium text-success">
                      Verified
                    </span>
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between border-t border-border">
                    <div className="flex items-center text-text-secondary">
                      <Bell size={18} className="mr-3" />
                      <div className="flex flex-col">
                        <span className="text-[15px] text-text-primary">Notifications</span>
                        <span className="text-xs text-text-secondary">Get alerts for upcoming payments</span>
                      </div>
                    </div>
                    <button
                      disabled={notificationsEnabled}
                      onClick={async () => {
                        const { PushNotificationService } = await import("@/src/features/notifications/services/PushNotificationService");
                        const token = await PushNotificationService.requestPermissionAndGetToken();
                        if (token) {
                          setNotificationsEnabled(true);
                          toast("Push notifications enabled!", "success");
                        } else {
                          toast("Failed to enable push notifications. Please check your browser permissions.", "error");
                        }
                      }}
                      className={`px-3 py-1.5 text-sm font-bold rounded-lg transition-colors ${
                        notificationsEnabled 
                          ? "bg-success/20 text-success cursor-default" 
                          : "bg-border text-text-primary hover:bg-surface-hover"
                      }`}
                    >
                      {notificationsEnabled ? "Enabled" : "Enable"}
                    </button>
                  </div>
                </div>
                
                <div className="p-4 border-t border-border">
                  <button
                    onClick={signOut}
                    className="w-full py-3.5 bg-danger-bg text-red-500 rounded-[16px] font-bold shadow-sm transition-colors flex items-center justify-center hover:bg-danger/20"
                  >
                    <LogOut size={20} className="mr-2" />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {isCropModalOpen && imageToCrop && (
        <div className="absolute inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4">
          <div className="relative w-full h-[60vh] max-w-md mx-auto mb-6 bg-black rounded-xl overflow-hidden">
            <Cropper
              image={imageToCrop}
              crop={crop}
              zoom={zoom}
              aspect={1}
              cropShape="round"
              showGrid={false}
              onCropChange={setCrop}
              onCropComplete={onCropComplete}
              onZoomChange={setZoom}
            />
          </div>
          <div className="w-full max-w-md mx-auto px-4 flex flex-col space-y-4">
            <input
              type="range"
              value={zoom}
              min={1}
              max={3}
              step={0.1}
              aria-labelledby="Zoom"
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
            <div className="flex space-x-4">
              <button
                onClick={() => {
                  setIsCropModalOpen(false);
                  setImageToCrop(null);
                }}
                className="flex-1 py-3 bg-primary text-primary-foreground rounded-xl font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleCropSave}
                className="flex-1 py-3 bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-400 text-white rounded-xl font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {showConfirmReset && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowConfirmReset(false)} />
          <div className="relative w-full max-w-sm bg-surface rounded-[28px] p-6 shadow-xl border border-border">
            <h3 className="text-xl font-bold text-text-primary mb-3">Delete Account?</h3>
            <p className="text-[15px] text-text-secondary leading-relaxed mb-6">
              This will permanently delete all your transactions, accounts, and settings from this device. This action cannot be undone.
            </p>
            <div className="flex space-x-3">
              <button
                onClick={() => setShowConfirmReset(false)}
                className="flex-1 py-3.5 bg-border text-text-primary rounded-xl font-bold active:scale-95 transition-transform"
              >
                Cancel
              </button>
              <button
                onClick={handleFactoryReset}
                className="flex-1 py-3.5 bg-red-500 text-white rounded-xl font-bold active:scale-95 transition-transform"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
