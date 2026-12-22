import React, { useState } from "react";
import { ChevronLeft, MessageSquare, Star, CheckCircle } from "lucide-react";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { FilterChip } from "@/src/features/core/components/FilterChip";
import { feedbackService } from "../services/feedbackService";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { motion, AnimatePresence } from "motion/react";
import { useToast } from "@/src/features/core/context/ToastContext";

interface FeedbackSuggestionsFormProps {
  onClose: () => void;
}

const FEEDBACK_TYPES = [
  "Suggestion",
  "Feature Request",
  "UI / UX Feedback",
  "Improvement",
  "Something I Like",
  "Other"
];

const AREAS = [
  "General",
  "Home",
  "Timeline",
  "People",
  "Analytics",
  "Investments",
  "Budgets",
  "Goals",
  "Recurring Payments",
  "Subscriptions",
  "Smart Import",
  "Ask FinLens",
  "Settings & More",
  "Other"
];

export function FeedbackSuggestionsForm({ onClose }: FeedbackSuggestionsFormProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [feedbackType, setFeedbackType] = useState<string>("");
  const [area, setArea] = useState<string>("General");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState<number>(0);
  const [allowContact, setAllowContact] = useState(false);
  const [email, setEmail] = useState(user?.email || "");
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async () => {
    if (!feedbackType) {
      toast("Please select a feedback type", "error");
      return;
    }
    
    if (!message.trim() || message.length < 5) {
      toast("Please enter a meaningful feedback message", "error");
      return;
    }
    
    if (allowContact && !email.trim()) {
      toast("Please enter an email address", "error");
      return;
    }
    
    // Basic email validation if provided and allowed
    if (allowContact && email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast("Please enter a valid email address", "error");
      return;
    }

    setIsSubmitting(true);
    
    try {
      await feedbackService.submitFeedback({
        feedbackType,
        area,
        message,
        rating: rating > 0 ? rating : undefined,
        allowContact,
        email: allowContact ? email : undefined,
        appVersion: "v3.4.0", // Extracted from current app info
        platform: /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream 
          ? (window.matchMedia('(display-mode: standalone)').matches ? 'iOS PWA' : 'iOS Browser')
          : /Android/.test(navigator.userAgent) 
            ? (window.matchMedia('(display-mode: standalone)').matches ? 'Android PWA' : 'Android Browser')
            : 'Desktop Browser'
      });
      
      setIsSuccess(true);
    } catch (error: any) {
      toast(error.message || "We couldn't send your feedback right now.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Instead of early return, we render the dialog on top of the form
  // when isSuccess is true, to match the requested dialog behavior.

  return (
    <AppLayout
      disableScrollRestore
      className="bg-background pb-4 px-5 py-6"
      header={
        <div className="bg-background">
          <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
            <div className="px-6 pt-safe-top-8 pb-6 flex items-center">
              <button
                onClick={onClose}
                className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
                aria-label="Back"
              >
                <ChevronLeft size={24} />
              </button>
              <h1 className="text-[28px] font-bold text-white tracking-wide">
                Feedback
              </h1>
            </div>
          </header>
        </div>
      }
    >
      <div className="space-y-8 bg-background">
        {/* Header Intro */}
        <div>
          <h2 className="text-[24px] font-bold text-text-primary mb-2">
            Help improve FinLens
          </h2>
          <p className="text-[15px] text-text-secondary">
            Share an idea, suggestion, or something you'd like us to improve.
          </p>
        </div>

        {/* Feedback Type */}
        <section>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3">
            Feedback Type *
          </label>
          <div className="flex flex-wrap gap-2">
            {FEEDBACK_TYPES.map((type) => (
              <FilterChip
                key={type}
                label={type}
                isActive={feedbackType === type}
                onClick={() => setFeedbackType(type)}
              />
            ))}
          </div>
        </section>

        {/* Area */}
        <section>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3">
            Area
          </label>
          <div className="relative">
            <select
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="w-full h-[52px] bg-surface border border-border rounded-2xl px-4 text-[15px] text-text-primary focus:outline-none focus:border-primary appearance-none"
            >
              {AREAS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-text-secondary">
              <ChevronLeft size={20} className="-rotate-90" />
            </div>
          </div>
        </section>

        {/* Message */}
        <section>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3">
            Your Feedback *
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us what you think..."
            className="w-full h-32 bg-surface border border-border rounded-2xl p-4 text-[15px] text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary resize-none"
            maxLength={3000}
          />
          <div className="text-right mt-1">
            <span className="text-[12px] text-text-secondary">
              {message.length}/3000
            </span>
          </div>
        </section>

        {/* Rating */}
        <section>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3">
            Your Experience
          </label>
          <div className="flex items-center space-x-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className={`p-2 rounded-full transition-colors ${
                  rating >= star ? "text-[#f59e0b]" : "text-border"
                }`}
                aria-label={`${star} out of 5`}
              >
                <Star
                  size={32}
                  fill={rating >= star ? "currentColor" : "none"}
                  strokeWidth={rating >= star ? 0 : 2}
                />
              </button>
            ))}
          </div>
        </section>

        {/* Contact Permission */}
        <section className="bg-surface rounded-[24px] border border-border shadow-sm overflow-hidden p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="pr-4">
              <h3 className="text-[16px] font-bold text-text-primary">
                Can we contact you about this feedback?
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setAllowContact(!allowContact)}
              className={`w-12 h-7 shrink-0 rounded-full transition-colors relative flex items-center px-1 ${
                allowContact ? "bg-brand-gradient border-transparent" : "bg-border border border-border"
              }`}
            >
              <motion.div
                layout
                className={`w-5 h-5 rounded-full shadow-sm ${
                  allowContact ? "bg-black" : "bg-text-secondary"
                }`}
                animate={{ x: allowContact ? 20 : 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
              />
            </button>
          </div>

          {/* Email Field */}
          {allowContact && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="pt-2"
            >
              <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full h-[52px] bg-border border border-border rounded-xl px-4 text-[15px] text-text-primary focus:outline-none focus:border-primary"
              />
            </motion.div>
          )}
        </section>

        {/* Submit */}
        <section className="pt-4 pb-8">
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full h-[56px] bg-brand-gradient text-black font-bold rounded-[20px] shadow-sm flex items-center justify-center active:scale-[0.98] transition-transform disabled:opacity-70 disabled:active:scale-100"
          >
            {isSubmitting ? "Submitting..." : "Submit Feedback"}
          </button>
          <p className="text-center text-[12px] text-text-secondary mt-4 px-4">
            Please don't include passwords, account numbers, or other sensitive financial information.
          </p>
        </section>
      </div>

      {/* Success Dialog */}
      <AnimatePresence>
        {isSuccess && [
            <motion.div
              key="feedback-success-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-[110] backdrop-blur-sm"
            />,
            <motion.div
              key="feedback-success-dialog"
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-sm bg-surface rounded-[28px] p-6 shadow-2xl z-[120] border border-border flex flex-col items-center text-center"
            >
              <div className="w-16 h-16 bg-success/10 rounded-full flex items-center justify-center text-success mb-4">
                <CheckCircle size={32} />
              </div>
              <h3 className="text-[20px] font-bold text-text-primary mb-2">Feedback Submitted</h3>
              <p className="text-[15px] text-text-secondary mb-8 leading-relaxed">
                Thank you for helping us improve FinLens! Your ideas make a difference.
              </p>
              <button
                onClick={onClose}
                className="w-full py-3.5 bg-brand-gradient text-black rounded-[16px] font-bold shadow-sm active:scale-95 transition-transform"
              >
                Done
              </button>
            </motion.div>,
        ]}
      </AnimatePresence>
    </AppLayout>
  );
}
