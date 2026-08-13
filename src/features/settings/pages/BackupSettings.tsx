import React, { useState, useEffect, useRef } from "react";
import { ChevronLeft, Cloud, CloudOff, RefreshCw, CheckCircle2, AlertCircle, Shield, Download, Upload, Save } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { syncEngine } from "@/src/features/sync/services/SyncEngine";
import { useToast } from "@/src/features/core/context/ToastContext";
import {
  downloadFinLensBackup,
  restoreFinLensBackup,
} from "@/src/features/core/services/backupService";

export function BackupSettings() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [syncStatus, setSyncStatus] = useState<string>("idle");
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Listen to sync engine status
    const unsubscribe = syncEngine.onSyncStatusChange((status) => {
      setSyncStatus(status);
      if (status === 'success') {
        // routine sync event
      } else if (status === 'error') {
        toast("Sync failed.", "error");
      }
    });
    
    // Check initial status
    if (!navigator.onLine) {
      setSyncStatus("offline");
    } else if (!user) {
      setSyncStatus("idle");
    }

    return () => unsubscribe();
  }, [user]);

  const handleSyncNow = async () => {
    console.log("Sync Now clicked (Forcing Push)");
    await syncEngine.triggerSync(true, true);
  };

  const handleLocalExport = async () => {
    try {
      const payload = await downloadFinLensBackup();
      toast(`Backup exported successfully (${payload.manifest.totalRecords} records).`, "success");
    } catch (err: any) {
      console.error(err);
      toast("Failed to export JSON backup.", "error");
    }
  };

  const handleLocalImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const summary = await restoreFinLensBackup(text);
        toast(`Restored ${summary.totalImportedRecords} records successfully!`, "success");
      } catch (err: any) {
        console.error(err);
        toast(err?.message || "Failed to restore backup.", "error");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const getLastSyncTime = () => {
    if (!user) return null;
    const timeStr = localStorage.getItem(`last_sync_${user.uid}`);
    if (!timeStr) return null;
    const time = parseInt(timeStr, 10);
    if (isNaN(time) || time === 0) return null;
    return new Date(time).toLocaleString();
  };

  const lastSync = getLastSyncTime();

  return (
    <div className="flex flex-col h-full bg-[#F8F9FB] overflow-hidden relative">
      <div className="bg-[#F8F9FB]">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
          <div className="px-6 pt-28 pb-6 flex items-center">
            <button
              onClick={() => navigate(-1)}
              className="p-2 -ml-2 mr-2 text-white hover:bg-white/20 rounded-full transition-colors"
            >
              <ChevronLeft size={24} />
            </button>
            <h1 className="text-[28px] font-bold text-white tracking-wide">
              Backup & Restore
            </h1>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-4 space-y-8 bg-[#F8F9FB]">
        <section className="space-y-6">
          {/* Offline / Local JSON Backup Card */}
          <div className="bg-white rounded-[24px] border border-gray-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center">
                <Save size={20} />
              </div>
              <div>
                <h3 className="text-[17px] font-bold text-gray-900">
                  Local JSON Backup
                </h3>
                <p className="text-[13px] text-gray-500">
                  Offline-first complete system backup & restore
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={handleLocalExport}
                className="py-3 px-4 bg-gray-900 text-white rounded-[16px] font-semibold text-sm flex items-center justify-center space-x-2 hover:bg-gray-800 transition-colors"
              >
                <Download size={18} />
                <span>Export JSON</span>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="py-3 px-4 bg-gray-100 text-gray-900 border border-gray-200 rounded-[16px] font-semibold text-sm flex items-center justify-center space-x-2 hover:bg-gray-200 transition-colors"
              >
                <Upload size={18} />
                <span>Import JSON</span>
              </button>

              <input
                type="file"
                accept=".json"
                ref={fileInputRef}
                onChange={handleLocalImport}
                className="hidden"
              />
            </div>
          </div>

          <div className="space-y-6">
            {/* Cloud Sync Status Button */}
            <button
              disabled
              className="w-full p-5 flex items-center justify-between bg-white rounded-[24px] border border-gray-200 shadow-sm disabled:opacity-100"
            >
              <div className="flex items-center space-x-4">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center shadow-sm border ${syncStatus === 'syncing' ? 'bg-blue-50 border-blue-200 text-blue-500' : syncStatus === 'success' ? 'bg-success-bg border-success/20 text-success' : syncStatus.startsWith('error') ? 'bg-danger-bg border-danger/20 text-red-500' : 'bg-gray-100 border-gray-200 text-gray-500'}`}>
                  {syncStatus === 'syncing' ? (
                    <RefreshCw size={24} className="animate-spin" />
                  ) : syncStatus === 'success' ? (
                    <CheckCircle2 size={24} />
                  ) : syncStatus.startsWith('error') ? (
                    <AlertCircle size={24} />
                  ) : syncStatus === 'offline' ? (
                    <CloudOff size={24} />
                  ) : (
                    <Cloud size={24} />
                  )}
                </div>
                <div className="text-left">
                  <h3 className="text-[17px] font-bold text-gray-900">
                    Cloud Sync
                  </h3>
                  <p className="text-[14px] font-medium text-gray-500">
                    {syncStatus === 'syncing' && "Syncing..."}
                    {syncStatus === 'success' && "Active & up to date"}
                    {syncStatus === 'error' && "Sync failed"}
                    {syncStatus === 'offline' && "Offline"}
                    {syncStatus === 'idle' && (user ? "Ready" : "Sign in to sync")}
                  </p>
                </div>
              </div>
            </button>

            {/* Sync Details Panel */}
            <div className="bg-white rounded-[24px] border border-gray-200 p-5 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-[14px] font-medium text-gray-500">Current Status</span>
                <p className={`text-[14px] font-bold ${syncStatus.startsWith('error') ? 'text-red-500' : syncStatus === 'success' ? 'text-success' : 'text-gray-900'} max-w-[200px] text-right truncate`}>
                  {syncStatus === 'syncing' && "Syncing..."}
                  {syncStatus === 'success' && "Success"}
                  {syncStatus.startsWith('error') && `Failed: ${syncStatus.split(':')[1] || 'Unknown error'}`}
                  {syncStatus === 'offline' && "Offline"}
                  {syncStatus === 'idle' && (user ? "Ready" : "Not signed in")}
                </p>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-[14px] font-medium text-gray-500">Last Synced</span>
                <span className="text-[14px] font-bold text-gray-900">
                  {lastSync || "Never"}
                </span>
              </div>
            </div>

            {/* Sync Now Button */}
            <button
              onClick={handleSyncNow}
              disabled={syncStatus === 'syncing' || !user || !navigator.onLine}
              className="w-full py-3.5 bg-brand-gradient text-black rounded-[16px] font-bold shadow-sm transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center"
            >
              {syncStatus === 'syncing' ? (
                <>
                  <RefreshCw size={18} className="mr-2 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <RefreshCw size={18} className="mr-2" />
                  Sync Now
                </>
              )}
            </button>

            {user && (
              <div className="flex items-center justify-center space-x-1.5 text-[12px] text-gray-500 mt-3 opacity-80">
                <Shield size={14} className="text-success" />
                <span>Your data is end-to-end encrypted and completely private.</span>
              </div>
            )}

            {!user && (
              <p className="text-[13px] text-gray-500 text-center mt-2">
                Please sign in from the Profile page to enable cloud sync.
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
