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
      
      const response = await fetch(GOOGLE_FORM_ACTION_URL, {
        method: "POST",
        mode: "no-cors",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: formData.toString()
      });

      if (import.meta.env.DEV) {
        console.log("[Feedback] SUBMISSION_SENT", response);
      }
      
      // With 'no-cors', response.ok is always false and status is 0. 
      // If we reach this line without a network exception, we assume the payload was sent successfully.
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("[Feedback] SUBMISSION_FAILED", error);
      }
      throw new FeedbackServiceError("We couldn't send your feedback right now.");
    }
  }
}

export const feedbackService = new FeedbackService();
