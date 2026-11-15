import React, { useState } from "react";
import {
  X,
  ChevronLeft,
  Smartphone,
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
  HelpCircle,
  ArrowRight,
} from "lucide-react";
import { motion } from "motion/react";
import { UPIAppOption, UPIQRData } from "../types/upi";
import {
  UPI_APPS,
  isAndroidDevice,
  isIOSDevice,
  copyPaymentDetailsToClipboard,
} from "../utils/upiAppLauncher";

interface UPIAppSelectorModalProps {
  amount: number;
  qrData: UPIQRData;
  onSelectApp: (app: UPIAppOption) => void;
  onCancel: () => void;
  onBack?: () => void;
}

export function UPIAppSelectorModal({
  amount,
  qrData,
  onSelectApp,
  onCancel,
  onBack,
}: UPIAppSelectorModalProps) {
  const isIOS = isIOSDevice();
  const isAndroid = isAndroidDevice();
  const [copied, setCopied] = useState(false);

  const handleCopyDetails = async () => {
    const success = await copyPaymentDetailsToClipboard(
      qrData.pa,
      amount,
      qrData.pn
    );
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ y: "100%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: "100%", opacity: 0 }}
        transition={{ type: "spring", stiffness: 350, damping: 32 }}
        className="w-full max-w-lg bg-surface rounded-t-[32px] sm:rounded-[32px] max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-border"
      >
        {/* Header with Top-Left Back Button */}
        <div className="shrink-0 px-5 pt-5 pb-4 border-b border-border/60 flex items-center justify-between bg-surface">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack || onCancel}
              className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface-hover text-text-secondary hover:text-text-primary active:scale-95 transition-all -ml-1.5"
              aria-label="Back"
            >
              <ChevronLeft size={24} />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Smartphone size={18} />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-text-primary tracking-tight">Choose UPI App</h2>
                <p className="text-xs text-text-secondary">Pay ₹{amount.toFixed(2)} to {qrData.pn || qrData.pa}</p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-full hover:bg-border/60 text-text-secondary transition-colors"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-6 space-y-4">
          {/* Platform Guidance Banner */}
          <div className="p-3.5 rounded-2xl bg-background border border-border text-xs text-text-secondary leading-relaxed">
            {isAndroid ? (
              <p>
                <strong>Android:</strong> You can select <strong>Any UPI App</strong> to let Android show all installed apps, or tap a specific app below.
              </p>
            ) : isIOS ? (
              <p>
                <strong>iPhone (iOS):</strong> Tap your preferred UPI app to open it directly. If it doesn't open automatically, copy the details below and pay directly in your app.
              </p>
            ) : (
              <p>
                Select your preferred UPI app or launch the generic UPI deep link handler on your device.
              </p>
            )}
          </div>

          {/* List of UPI App Options */}
          <div className="space-y-2.5">
            {UPI_APPS.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => onSelectApp(app)}
                className="w-full p-4 rounded-2xl bg-background border border-border/80 hover:border-primary/50 flex items-center justify-between transition-all active:scale-[0.99] group text-left"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-sm"
                    style={{ backgroundColor: app.color }}
                  >
                    {app.name.substring(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <span className="font-bold text-sm text-text-primary group-hover:text-primary transition-colors block">
                      {app.name}
                    </span>
                    <span className="text-[11px] text-text-secondary">
                      {app.isGeneric ? "Presents Android OS app chooser" : `Launch ${app.name} directly`}
                    </span>
                  </div>
                </div>

                <div className="p-1.5 rounded-full bg-surface text-text-secondary group-hover:text-primary transition-colors">
                  <ExternalLink size={16} />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Sticky Action Footer - Copy UPI Details Fallback (Always accessible above bottom navigation bar) */}
        <div className="shrink-0 p-4 px-6 border-t border-border/60 bg-surface pb-[calc(env(safe-area-inset-bottom,16px)+12px)] shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
          <button
            type="button"
            onClick={handleCopyDetails}
            className="w-full py-3.5 px-4 rounded-2xl bg-background border border-border/80 hover:border-primary/50 hover:bg-surface-hover flex items-center justify-center gap-2 text-xs font-bold text-text-primary transition-all active:scale-[0.98] shadow-sm"
          >
            {copied ? (
              <>
                <Check size={16} className="text-emerald-500" />
                <span className="text-emerald-500 font-semibold">Copied UPI ID & Amount to Clipboard!</span>
              </>
            ) : (
              <>
                <Copy size={16} className="text-primary" />
                <span>Copy UPI ID & Amount (Manual Fallback)</span>
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

