import React, { useRef } from "react";
import { Camera, Image as ImageIcon, FolderOpen } from "lucide-react";
import { SafeSheetLayout } from "./SafeSheetLayout";
import { captureReceiptPhoto, selectReceiptFromGallery } from "@/src/native/receipt";
import { isNativeApp } from "@/src/native/platform";
import toast from "react-hot-toast";

interface ReceiptSourcePickerProps {
  onClose: () => void;
  onFileSelected: (file: File) => void;
}

export function ReceiptSourcePicker({ onClose, onFileSelected }: ReceiptSourcePickerProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);

  const handleNativeAction = async (action: () => Promise<File>) => {
    try {
      const file = await action();
      onFileSelected(file);
      onClose();
    } catch (err: any) {
      if (err.message !== "USER_CANCELLED") {
        console.error("Receipt picker error:", err);
        toast.error(err.message || "Failed to select image");
      }
    }
  };

  const onWebFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
      onClose();
    }
    // reset the input so same file can be selected again if needed
    e.target.value = '';
  };

  const handleTakeAPhoto = () => {
    if (isNativeApp()) {
      handleNativeAction(captureReceiptPhoto);
    } else {
      cameraInputRef.current?.click();
    }
  };

  const handleChooseFromGallery = () => {
    if (isNativeApp()) {
      handleNativeAction(selectReceiptFromGallery);
    } else {
      galleryInputRef.current?.click();
    }
  };

  const handleChooseFromFiles = () => {
    filesInputRef.current?.click();
  };

  return (
    <>
      <SafeSheetLayout
        onClose={onClose}
        isDragEnabled={true}
      >
        <div className="flex flex-col px-4 pb-8 pt-4">
          <h2 className="text-[22px] font-bold text-text-primary mb-6 text-center">Attach Receipt</h2>
          
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleTakeAPhoto}
              className="w-full flex items-center px-4 py-4 bg-surface rounded-2xl active:bg-background transition-colors border border-black/[0.03] dark:border-white/5 shadow-sm"
            >
              <div className="w-12 h-12 bg-blue-500/10 rounded-full flex items-center justify-center mr-4 shrink-0">
                <Camera className="text-blue-500" size={24} />
              </div>
              <div className="flex flex-col items-start text-left">
                <span className="text-[17px] font-bold text-text-primary">Take a Photo</span>
                <span className="text-[14px] text-text-secondary mt-0.5">Capture a new receipt</span>
              </div>
            </button>

            <button
              type="button"
              onClick={handleChooseFromGallery}
              className="w-full flex items-center px-4 py-4 bg-surface rounded-2xl active:bg-background transition-colors border border-black/[0.03] dark:border-white/5 shadow-sm"
            >
              <div className="w-12 h-12 bg-emerald-500/10 rounded-full flex items-center justify-center mr-4 shrink-0">
                <ImageIcon className="text-emerald-500" size={24} />
              </div>
              <div className="flex flex-col items-start text-left">
                <span className="text-[17px] font-bold text-text-primary">Choose from Gallery</span>
                <span className="text-[14px] text-text-secondary mt-0.5">Select an existing photo</span>
              </div>
            </button>

            <button
              type="button"
              onClick={handleChooseFromFiles}
              className="w-full flex items-center px-4 py-4 bg-surface rounded-2xl active:bg-background transition-colors border border-black/[0.03] dark:border-white/5 shadow-sm"
            >
              <div className="w-12 h-12 bg-purple-500/10 rounded-full flex items-center justify-center mr-4 shrink-0">
                <FolderOpen className="text-purple-500" size={24} />
              </div>
              <div className="flex flex-col items-start text-left">
                <span className="text-[17px] font-bold text-text-primary">Choose from Files</span>
                <span className="text-[14px] text-text-secondary mt-0.5">Browse files on your device</span>
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full mt-6 py-4 bg-transparent text-text-secondary font-bold text-[17px] active:text-text-primary transition-colors"
          >
            Cancel
          </button>
        </div>
      </SafeSheetLayout>

      {/* Hidden inputs for Web/PWA or Files */}
      {!isNativeApp() && (
        <>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            ref={cameraInputRef}
            onChange={onWebFileInput}
          />
          <input
            type="file"
            accept="image/*"
            className="hidden"
            ref={galleryInputRef}
            onChange={onWebFileInput}
          />
        </>
      )}
      <input
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        ref={filesInputRef}
        onChange={onWebFileInput}
      />
    </>
  );
}
