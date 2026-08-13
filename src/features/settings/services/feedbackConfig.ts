/**
 * Configuration for the FinLens Native Feedback integration with Google Forms.
 * 
 * IMPORTANT: You must update these values with the actual endpoints and entry IDs
 * from your Google Form before submissions will work.
 */
export const feedbackConfig = {
  // The action URL from the Google Form (e.g. https://docs.google.com/forms/d/e/.../formResponse)
  GOOGLE_FORM_ACTION_URL: "",
  
  // Entry IDs for each field in the Google Form
  ENTRY_IDS: {
    FEEDBACK_TYPE: "",       // e.g. "entry.123456789"
    AREA: "",                // e.g. "entry.123456789"
    FEEDBACK_MESSAGE: "",    // e.g. "entry.123456789"
    RATING: "",              // e.g. "entry.123456789"
    CONTACT_PERMISSION: "",  // e.g. "entry.123456789"
    EMAIL: "",               // e.g. "entry.123456789"
    APP_VERSION: "",         // e.g. "entry.123456789"
    PLATFORM: ""             // e.g. "entry.123456789"
  }
};
