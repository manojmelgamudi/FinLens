import React, { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import {
  X,
  ChevronLeft,
  Zap,
  ZapOff,
  Image as ImageIcon,
  Edit3,
  Camera,
  AlertCircle,
  RefreshCw,
  HelpCircle,
  CheckCircle2,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { parseUPIUri } from "../utils/upiParser";
import { UPIQRData } from "../types/upi";

interface UPIScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onQRDetected: (data: UPIQRData) => void;
  onOpenHistory?: () => void;
}

export function UPIScannerModal({
  isOpen,
  onClose,
  onQRDetected,
  onOpenHistory,
}: UPIScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [hasTorch, setHasTorch] = useState<boolean>(false);
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);
  const [showManualEntry, setShowManualEntry] = useState<boolean>(false);
  const [manualVpa, setManualVpa] = useState<string>("");
  const [manualName, setManualName] = useState<string>("");
  const [manualAmount, setManualAmount] = useState<string>("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [isProcessingFile, setIsProcessingFile] = useState<boolean>(false);
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);

  const animationFrameId = useRef<number | null>(null);
  const isScanningRef = useRef<boolean>(true);

  // Stop camera tracks cleanly
  const stopCamera = () => {
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
      animationFrameId.current = null;
    }
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    setIsTorchOn(false);
    setHasTorch(false);
  };

  // Start device camera
  const startCamera = async () => {
    setCameraError(null);
    stopCamera();

    // Check mediaDevices support
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        "Camera access is not supported by this browser. Please upload a QR image from your gallery or enter the UPI ID manually."
      );
      return;
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      setStream(mediaStream);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.setAttribute("playsinline", "true"); // Crucial for iOS Safari PWA
        await videoRef.current.play();
      }

      // Check flashlight (torch) capability
      const videoTrack = mediaStream.getVideoTracks()[0];
      if (videoTrack && videoTrack.getCapabilities) {
        const capabilities = videoTrack.getCapabilities() as any;
        if (capabilities && capabilities.torch) {
          setHasTorch(true);
        }
      }

      isScanningRef.current = true;
      requestAnimationFrame(scanVideoFrame);
    } catch (err: any) {
      console.warn("[UPIScanner] Camera access error:", err);
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        setCameraError(
          "Camera permission was denied. Please allow camera access in your device/browser settings, or enter UPI ID manually."
        );
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        setCameraError("No camera found on this device.");
      } else if (err.name === "NotReadableError" || err.name === "TrackStartError") {
        setCameraError("Camera is currently in use by another application.");
      } else {
        setCameraError("Unable to access camera. Please enter UPI details manually.");
      }
    }
  };

  // Real-time video frame scanning loop
  const scanVideoFrame = () => {
    if (!isScanningRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "dontInvert",
        });

        if (code && code.data) {
          const parsed = parseUPIUri(code.data);
          if (parsed.success && parsed.data) {
            // Valid UPI QR code found!
            isScanningRef.current = false;
            setScanFeedback("UPI QR Detected!");

            // Play subtle vibration if supported
            if (typeof navigator !== "undefined" && navigator.vibrate) {
              navigator.vibrate([40, 30, 40]);
            }

            stopCamera();
            setTimeout(() => {
              onQRDetected(parsed.data!);
            }, 300);
            return;
          }
        }
      }
    }

    if (isScanningRef.current) {
      animationFrameId.current = requestAnimationFrame(scanVideoFrame);
    }
  };

  // Toggle Torch / Flashlight
  const toggleTorch = async () => {
    if (!stream) return;
    const track = stream.getVideoTracks()[0];
    if (track && (track.applyConstraints as any)) {
      try {
        const nextState = !isTorchOn;
        await (track as any).applyConstraints({
          advanced: [{ torch: nextState }],
        });
        setIsTorchOn(nextState);
      } catch (e) {
        console.warn("[UPIScanner] Torch toggle failed:", e);
      }
    }
  };

  // Handle image upload from gallery
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingFile(true);
    setCameraError(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const tempCanvas = document.createElement("canvas");
        tempCanvas.width = img.width;
        tempCanvas.height = img.height;
        const ctx = tempCanvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          setIsProcessingFile(false);
          setCameraError("Failed to process uploaded image.");
          return;
        }

        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
        const code = jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: "attemptBoth",
        });

        setIsProcessingFile(false);

        if (code && code.data) {
          const parsed = parseUPIUri(code.data);
          if (parsed.success && parsed.data) {
            stopCamera();
            onQRDetected(parsed.data);
          } else {
            setCameraError(
              parsed.error || "The image contains a QR code, but it is not a valid UPI payment QR."
            );
          }
        } else {
          setCameraError(
            "No QR code found in the selected image. Please ensure the QR code is clearly visible and try again."
          );
        }
      };
      img.onerror = () => {
        setIsProcessingFile(false);
        setCameraError("Failed to load the selected image file.");
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Submit manual UPI ID
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setManualError(null);

    const vpa = manualVpa.trim();
    if (!vpa) {
      setManualError("Please enter a valid UPI ID (e.g. someone@okaxis).");
      return;
    }

    if (!/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(vpa)) {
      setManualError("Invalid UPI ID format. Standard format is username@bank (e.g. name@okhdfcbank).");
      return;
    }

    const amt = manualAmount ? parseFloat(manualAmount) : undefined;
    if (amt !== undefined && (isNaN(amt) || amt <= 0)) {
      setManualError("Amount must be greater than 0.");
      return;
    }

    const manualQRData: UPIQRData = {
      pa: vpa,
      pn: manualName.trim() || undefined,
      am: amt,
      cu: "INR",
      isDynamic: false,
      rawUri: `upi://pay?pa=${encodeURIComponent(vpa)}`,
    };

    stopCamera();
    onQRDetected(manualQRData);
  };

  useEffect(() => {
    if (isOpen) {
      setShowManualEntry(false);
      setCameraError(null);
      setScanFeedback(null);
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[120] bg-black/95 flex flex-col justify-between overflow-hidden touch-none"
      >
        {/* Hidden Canvas for QR decoding */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Hidden File Input for Gallery Image */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileUpload}
        />

        {/* Scanner Header with Top-Left Back Button */}
        <div className="pt-safe-top-6 px-5 pb-4 flex items-center justify-between z-20 bg-gradient-to-b from-black/80 to-transparent">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="p-2.5 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white transition-all backdrop-blur-md flex items-center justify-center"
              aria-label="Back"
            >
              <ChevronLeft size={22} />
            </button>
            <div>
              <h2 className="text-white font-bold text-base tracking-wide flex items-center gap-1.5">
                Scan UPI QR
              </h2>
              <p className="text-white/60 text-xs">Point camera at any merchant or friend's QR</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasTorch && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`p-2.5 rounded-full transition-all backdrop-blur-md active:scale-95 ${
                  isTorchOn ? "bg-amber-400 text-black font-bold shadow-lg shadow-amber-400/40" : "bg-white/10 text-white hover:bg-white/20"
                }`}
                title={isTorchOn ? "Turn Flash Off" : "Turn Flash On"}
              >
                {isTorchOn ? <Zap size={18} fill="currentColor" /> : <ZapOff size={18} />}
              </button>
            )}

            {onOpenHistory && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-white/90 text-xs font-semibold backdrop-blur-md transition-all"
              >
                History
              </button>
            )}
          </div>
        </div>

        {/* Camera Viewport & Frame Area */}
        <div className="relative flex-1 flex flex-col items-center justify-center px-6">
          {/* Active Camera Video */}
          {!cameraError && (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}

          {/* Scanner Overlay Box */}
          {!cameraError && (
            <div className="relative w-[280px] h-[280px] max-w-[80vw] max-h-[80vw] z-10 flex items-center justify-center">
              {/* Glowing Corner Accents */}
              <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-cyan-400 rounded-tl-2xl drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
              <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-cyan-400 rounded-tr-2xl drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
              <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-cyan-400 rounded-bl-2xl drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
              <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-cyan-400 rounded-br-2xl drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]" />

              {/* Animated Laser Scanning Line */}
              <motion.div
                className="absolute left-2 right-2 h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#22d3ee]"
                animate={{
                  top: ["10%", "88%", "10%"],
                }}
                transition={{
                  repeat: Infinity,
                  duration: 2.2,
                  ease: "easeInOut",
                }}
              />

              {/* Success Feedback Flash */}
              {scanFeedback && (
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="absolute inset-0 bg-cyan-500/20 backdrop-blur-[2px] rounded-2xl flex flex-col items-center justify-center gap-2 border border-cyan-400"
                >
                  <CheckCircle2 size={40} className="text-cyan-400 animate-pulse" />
                  <span className="text-white font-bold text-sm tracking-wide bg-black/60 px-3 py-1 rounded-full">
                    {scanFeedback}
                  </span>
                </motion.div>
              )}
            </div>
          )}

          {/* Subtitle / Hint */}
          {!cameraError && (
            <p className="mt-6 text-white/75 text-xs text-center z-10 bg-black/50 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/10">
              Supports PhonePe, Google Pay, Paytm, BHIM & any UPI QR
            </p>
          )}

          {/* Camera Permission / Error Fallback State */}
          {cameraError && (
            <div className="z-10 bg-surface/90 border border-border backdrop-blur-xl p-6 rounded-3xl max-w-sm text-center shadow-2xl space-y-4">
              <div className="w-14 h-14 bg-red-500/10 text-red-500 rounded-2xl mx-auto flex items-center justify-center">
                <AlertCircle size={30} />
              </div>
              <h3 className="text-text-primary font-bold text-base">Camera Unavailable</h3>
              <p className="text-text-secondary text-xs leading-relaxed">{cameraError}</p>
              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={startCamera}
                  className="w-full py-2.5 px-4 rounded-xl bg-primary text-white text-xs font-bold flex items-center justify-center gap-2 hover:opacity-90 active:scale-98 transition-all"
                >
                  <RefreshCw size={15} />
                  <span>Retry Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 px-4 rounded-xl bg-surface border border-border text-text-primary text-xs font-semibold flex items-center justify-center gap-2 hover:bg-surface-hover active:scale-98 transition-all"
                >
                  <ImageIcon size={15} />
                  <span>Upload QR from Gallery</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualEntry(true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-surface border border-border text-text-primary text-xs font-semibold flex items-center justify-center gap-2 hover:bg-surface-hover active:scale-98 transition-all"
                >
                  <Edit3 size={15} />
                  <span>Enter UPI ID Manually</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Actions Bar */}
        <div className="pb-[calc(env(safe-area-inset-bottom,16px)+16px)] px-6 pt-4 flex items-center justify-around z-20 bg-gradient-to-t from-black/90 via-black/60 to-transparent">
          {/* Gallery Button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessingFile}
            className="flex flex-col items-center gap-1.5 text-white/80 hover:text-white active:scale-95 transition-all"
          >
            <div className="w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center backdrop-blur-md border border-white/10">
              <ImageIcon size={22} />
            </div>
            <span className="text-[11px] font-medium tracking-wide">
              {isProcessingFile ? "Reading..." : "Upload QR"}
            </span>
          </button>

          {/* Manual Entry Button */}
          <button
            type="button"
            onClick={() => setShowManualEntry(true)}
            className="flex flex-col items-center gap-1.5 text-white/80 hover:text-white active:scale-95 transition-all"
          >
            <div className="w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center backdrop-blur-md border border-white/10">
              <Edit3 size={22} />
            </div>
            <span className="text-[11px] font-medium tracking-wide">Manual ID</span>
          </button>
        </div>

        {/* Manual UPI ID Entry Modal */}
        <AnimatePresence>
          {showManualEntry && (
            <motion.div
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              className="absolute inset-x-0 bottom-0 z-30 bg-surface rounded-t-[32px] p-6 pb-[calc(env(safe-area-inset-bottom,16px)+20px)] border-t border-border shadow-2xl max-w-lg mx-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowManualEntry(false)}
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-border/60 text-text-secondary hover:text-text-primary active:scale-95 transition-all -ml-1"
                    aria-label="Back to Camera"
                  >
                    <ChevronLeft size={22} />
                  </button>
                  <div>
                    <h3 className="text-text-primary font-bold text-lg">Enter UPI ID</h3>
                    <p className="text-text-secondary text-xs mt-0.5">
                      Pay any person or merchant Virtual Payment Address (VPA)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowManualEntry(false)}
                  className="p-2 rounded-full hover:bg-border/60 text-text-secondary"
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleManualSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-1.5">
                    UPI ID / VPA <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={manualVpa}
                    onChange={(e) => {
                      setManualVpa(e.target.value);
                      setManualError(null);
                    }}
                    placeholder="e.g. merchant@okhdfcbank or 9876543210@paytm"
                    className="w-full px-4 py-3 rounded-2xl bg-background border border-border text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-primary focus:outline-none"
                    autoFocus
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-1.5">
                      Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={manualName}
                      onChange={(e) => setManualName(e.target.value)}
                      placeholder="e.g. Ramesh Stores"
                      className="w-full px-4 py-3 rounded-2xl bg-background border border-border text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-1.5">
                      Amount (₹ Optional)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="1"
                      value={manualAmount}
                      onChange={(e) => setManualAmount(e.target.value)}
                      placeholder="e.g. 250"
                      className="w-full px-4 py-3 rounded-2xl bg-background border border-border text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                {manualError && (
                  <p className="text-xs text-red-500 font-medium flex items-center gap-1.5">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{manualError}</span>
                  </p>
                )}

                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowManualEntry(false)}
                    className="flex-1 py-3 px-4 rounded-xl bg-border/60 text-text-primary font-bold text-sm hover:bg-border transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500 text-white font-bold text-sm shadow-md shadow-cyan-500/20 active:scale-98 transition-transform"
                  >
                    Proceed to Pay
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}

