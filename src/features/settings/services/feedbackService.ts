import { feedbackConfig } from './feedbackConfig';

export interface FeedbackSubmission {
  feedbackType: string;
  area: string;
  message: string;
  rating?: number;
  allowContact: boolean;
  email?: string;
  appVersion?: string;
  platform?: string;
}

export class FeedbackServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FeedbackServiceError';
  }
}

class FeedbackService {
  /**
   * Submits feedback to the configured Google Form endpoint.
   * Google Forms submissions via browser are subject to CORS. We use `no-cors` mode,
   * which prevents reading the response body or exact status code. 
   * If the fetch promise resolves without a network error, we treat it as success.
   */
  async submitFeedback(data: FeedbackSubmission): Promise<void> {
    if (!navigator.onLine) {
      throw new FeedbackServiceError("You're offline. Connect to the internet to send your feedback.");
    }

    const { GOOGLE_FORM_ACTION_URL, ENTRY_IDS } = feedbackConfig;

    if (!GOOGLE_FORM_ACTION_URL || !ENTRY_IDS.FEEDBACK_TYPE || !ENTRY_IDS.FEEDBACK_MESSAGE) {
      console.warn("[Feedback] Google Forms configuration incomplete. Submission bypassed in development.");
      if (import.meta.env.DEV) {
        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, 800));
        return; // Simulate success in dev
      }
      throw new FeedbackServiceError("Feedback service is not yet configured. Please try again later.");
    }

    // Map internal state to Google Forms format
    const formData = new URLSearchParams();
    
    // Required fields
    formData.append(ENTRY_IDS.FEEDBACK_TYPE, data.feedbackType);
    formData.append(ENTRY_IDS.FEEDBACK_MESSAGE, data.message);
    
    // Optional/conditional fields
    if (ENTRY_IDS.AREA && data.area) {
      formData.append(ENTRY_IDS.AREA, data.area);
    }
    
    if (ENTRY_IDS.RATING && data.rating !== undefined) {
      formData.append(ENTRY_IDS.RATING, data.rating.toString());
    }
    
    if (ENTRY_IDS.CONTACT_PERMISSION) {
      formData.append(ENTRY_IDS.CONTACT_PERMISSION, data.allowContact ? "Yes" : "No");
    }
    
    if (ENTRY_IDS.EMAIL && data.allowContact && data.email) {
      formData.append(ENTRY_IDS.EMAIL, data.email);
    }
    
    if (ENTRY_IDS.APP_VERSION && data.appVersion) {
      formData.append(ENTRY_IDS.APP_VERSION, data.appVersion);
    }
    
    if (ENTRY_IDS.PLATFORM && data.platform) {
      formData.append(ENTRY_IDS.PLATFORM, data.platform);
    }

    try {
      if (import.meta.env.DEV) {
        console.log("[Feedback] SUBMISSION_STARTED");
      }
      
      // We use a native HTML form targeting an invisible iframe to submit.
      // This is the most bulletproof way to submit Google Forms cross-browser 
      // without encountering opaque fetch/CORS issues or dropped fields.
      const iframeName = 'hidden_iframe_' + Date.now();
      const iframe = document.createElement('iframe');
      iframe.name = iframeName;
      iframe.style.display = 'none';
      document.body.appendChild(iframe);
      
      const form = document.createElement('form');
      form.action = GOOGLE_FORM_ACTION_URL;
      form.method = 'POST';
      form.target = iframeName;
      form.style.display = 'none';
      
      for (const [key, value] of formData.entries()) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = value;
        form.appendChild(input);
      }
      
      document.body.appendChild(form);
      form.submit();
      
      if (import.meta.env.DEV) {
        console.log("[Feedback] SUBMISSION_SENT");
      }
      
      // Cleanup DOM
      setTimeout(() => {
        if (document.body.contains(form)) document.body.removeChild(form);
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 3000);
      
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("[Feedback] SUBMISSION_FAILED", error);
      }
      throw new FeedbackServiceError("We couldn't send your feedback right now.");
    }
  }
}

export const feedbackService = new FeedbackService();
